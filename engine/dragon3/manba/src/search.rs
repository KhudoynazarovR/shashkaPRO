//! Principal variation search.
//!
//! What is particular to draughts:
//!
//! * Captures are mandatory, so a position with captures is never evaluated:
//!   below depth 0 all captures are searched until the position is quiet.
//! * A single legal move costs no depth, nor does the move of a lone king with
//!   at most two squares where it is safe.
//! * There is no null move: zugzwang is everywhere. ProbCut replaces it, but
//!   only from depth 8: near the leaves it costs more than it saves. Matches
//!   with short searches alone would have thrown it out (+14 Elo without it at
//!   5,000 nodes a move, -10 at 100,000).
//! * Combinations start with quiet moves that *offer* a piece. Sparing those
//!   from reductions sounds right and cost 22 Elo: the history finds them.
//!
//! Pruning has to be tested with long searches too. Skipping late quiet moves
//! by their number won 6 Elo at 5,000 nodes a move and nothing at 50,000.
//!
//! The weaker side of an ending takes none of these shortcuts (`stubborn`). It
//! loses to shots that give pieces away, and those look bad to every estimate:
//! a win in 9 plies was still unseen after 15 plies of depth. With a network
//! that knows how long an ending lasts it does reduce late moves: the depth is
//! then worth more, 0.3 to 1.2 plies a game.
//!
//! An analysis (`Params::analysis`) is for a person who wants to know what is in
//! a position, combinations above all. There a sacrifice is only seen to win
//! when the search reaches the end of a long line in which one side has hardly
//! a choice. So depth is given back where there are few moves (`credit`), and a
//! quiet move that offers a piece which can be taken in one way is neither
//! skipped nor reduced. In eight runs with noise the sacrifice of Boyko's problem
//! (play/wasm/src/lib.rs) was found with 71,000 to 109,000 nodes. Without this it
//! took 108,000 to 4 million, and three runs had not found it after 8 million.
//! Ordinary moves get fewer nodes for it: an earlier version of this did as well
//! on ordinary positions as with a third fewer nodes. So games are not played
//! like that.

use crate::bitboard::MAIN_ROAD;
use crate::board::{Black, Board, Color, DRAW_PLIES, Position, Side, White};
use crate::egdb::{Outcome, Tables, decode};
use crate::eval::Evaluator;
use crate::hash::hash;
use crate::mirror;
use crate::movegen::{captures, generate, has_capture, has_quiet, quiets};
use crate::moves::{MAX_MOVES, Move, MoveList};
use crate::params::Params;
use crate::score::{DRAW, EVAL_LIMIT, HURRY, INFINITE, MAX_PLY, METHOD, TABLE_WIN, WIN, is_decisive, per_ply};
use crate::tt::{Bound, Entry, NO_MOVE, Table};
use core::hint::select_unpredictable;
use core::mem::MaybeUninit;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering::Relaxed};
use std::time::Instant;

pub mod lines;

/// How many nodes pass between two looks at the clock and the stop flag.
const CHECK_INTERVAL: u64 = 1024;
/// The same for the stop flag in the helper threads. The answer waits for
/// them, but looking more often costs more: with 64, four threads searched 3 to
/// 5% fewer nodes a second in short searches.
const STOP_INTERVAL: u64 = 1024;
/// Longest material-balance clock: 60 turns for each player.
const GAME_TAIL: usize = 120;
/// A `goal` of the evaluator, reached: more than the network gives an ending
/// that is only better, less than a win by method.
const GOAL: i32 = 2500;
/// So many quiet plies on the clock make no difference to the side that is to
/// win an ending of a known length: it keeps what it learned about a position.
/// Later a win from the table may come after the draw.
const LATE: u32 = 20;
/// The plies that a win from a `goal` may take: 14, and one to spare.
const GOAL_PLIES: u32 = 15;

/// What all threads of one search have in common.
pub struct Shared<'a> {
    pub table: &'a Table,
    pub tables: Option<&'a Tables>,
    /// What can end the search from outside.
    pub cancel: Option<Cancel<'a>>,
    /// Set by the main thread when the search is over.
    pub stop: AtomicBool,
    /// Nodes of finished check intervals, over all threads.
    pub nodes: OwnLine<AtomicU64>,
}

impl<'a> Shared<'a> {
    pub const fn new(table: &'a Table, tables: Option<&'a Tables>, cancel: Option<Cancel<'a>>) -> Shared<'a> {
        Shared { table, tables, cancel, stop: AtomicBool::new(false), nodes: OwnLine(AtomicU64::new(0)) }
    }
}

/// A flag that somebody sets, and somebody to be asked: see `Limits`.
#[derive(Clone, Copy)]
pub struct Cancel<'a> {
    pub flag: Option<&'a AtomicBool>,
    pub ask: Option<fn(u64) -> bool>,
}

impl Cancel<'_> {
    /// `nodes` are those of this search so far, over all threads.
    pub fn is_set(self, nodes: u64) -> bool {
        self.flag.is_some_and(|flag| flag.load(Relaxed)) || self.ask.is_some_and(|ask| ask(nodes))
    }
}

/// Alone on its cache line (two, as they are fetched in pairs): all threads
/// write it all the time, and would take from each other what is next to it.
#[repr(align(128))]
pub struct OwnLine<T>(pub T);

/// State of one thread that is worth keeping from move to move.
pub struct Memory<E> {
    eval: E,
    history: Box<History>,
    lessons: Box<Lessons>,
    killers: [[Move; 2]; MAX_PLY],
    path: Box<[Board; GAME_TAIL + MAX_PLY + 1]>,
    pv: Box<[Line; MAX_PLY + 1]>,
    /// Plies, in 1024ths, by depth and number of moves already searched.
    reductions: Box<[[i16; 64]; 64]>,
    params: Params,
}

/// What belongs to one way of searching: `Memory` without the evaluation, which is
/// the same for all, and without what every search writes anew.
pub struct Habits {
    history: Box<History>,
    lessons: Box<Lessons>,
    reductions: Box<[[i16; 64]; 64]>,
    params: Params,
}

impl Habits {
    pub fn new(params: Params) -> Habits {
        let (history, lessons) = (Box::new(History::new()), Box::new(Lessons::new()));
        Habits { history, lessons, reductions: reductions(&params), params }
    }

    pub fn forget(&mut self) {
        *self.history = History::new();
        *self.lessons = Lessons::new();
    }
}

fn reductions(params: &Params) -> Box<[[i16; 64]; 64]> {
    let mut reductions = Box::new([[0; 64]; 64]);
    for (depth, row) in reductions.iter_mut().enumerate().skip(1) {
        for (index, r) in row.iter_mut().enumerate().skip(1) {
            let growth = (depth as f64).ln() * (index as f64).ln();
            *r = (params.lmr_base as f64 + params.lmr_slope as f64 * growth) as i16;
        }
    }
    reductions
}

#[derive(Clone, Copy)]
struct Line {
    len: usize,
    moves: [Move; MAX_PLY],
}

impl<E> Memory<E> {
    #[cfg(feature = "visited")]
    pub fn evaluator(&mut self) -> &mut E {
        &mut self.eval
    }

    pub fn new(eval: E, params: Params) -> Memory<E> {
        let Habits { history, lessons, reductions, params } = Habits::new(params);
        Memory {
            eval,
            history,
            lessons,
            killers: [[Move::NONE; 2]; MAX_PLY],
            path: Box::new([Board { white: 0, black: 0, kings: 0 }; GAME_TAIL + MAX_PLY + 1]),
            pv: Box::new([Line { len: 0, moves: [Move::NONE; MAX_PLY] }; MAX_PLY + 1]),
            reductions,
            params,
        }
    }

    pub fn forget(&mut self) {
        *self.history = History::new();
        *self.lessons = Lessons::new();
    }

    /// Another way of searching takes over, and the way until now waits in `habits`.
    pub fn exchange(&mut self, habits: &mut Habits) {
        core::mem::swap(&mut self.history, &mut habits.history);
        core::mem::swap(&mut self.lessons, &mut habits.lessons);
        core::mem::swap(&mut self.reductions, &mut habits.reductions);
        core::mem::swap(&mut self.params, &mut habits.params);
    }
}

/// How far the lengths of a network for endings were off in this game, by where
/// the hunted king and the men stand: 16ths of a point, below 0 where wins last
/// longer than it says.
///
/// The winner goes to the position that looks nearest to the end, and so to the
/// largest error of the network within its reach. If a win does not come nearer
/// there, all positions with the king and the men on these squares are to look as
/// far as they are. Finer keys, with the kings of the winner, taught less, and
/// the men alone led astray.
struct Lessons([i16; 1 << LESSON_BITS]);

const LESSON_BITS: u32 = 13;
/// The largest error that is believed: 16 plies.
const LARGEST_ERROR: i32 = 16 * HURRY - 1;

impl Lessons {
    const fn new() -> Lessons {
        Lessons([0; 1 << LESSON_BITS])
    }

    /// The place for `b` with `S` to move, `hunted` the pieces of the weaker side.
    #[inline(always)]
    fn place<S: Side>(b: &Board, hunted: u32) -> usize {
        let men = b.occupied() & !b.kings;
        let pieces = hunted as u64 | (men as u64) << 32;
        let mixed = (pieces.wrapping_mul(0x9E37_79B9_7F4A_7C15) ^ S::COLOR as u64).wrapping_mul(0xD6E8_FEB8_6659_FD93);
        (mixed >> (64 - LESSON_BITS)) as usize
    }
}

/// How often quiet moves were good, by side, origin and destination.
struct History {
    butterfly: [[i16; 1024]; 2],
}

const HISTORY_LIMIT: i32 = 8192;

impl History {
    const fn new() -> History {
        History { butterfly: [[0; 1024]; 2] }
    }

    #[inline(always)]
    fn get<S: Side>(&self, m: Move) -> i32 {
        self.butterfly[S::COLOR as usize][m.from_to()] as i32
    }

    /// Moves a value towards ±limit by `bonus`, more slowly the closer it is.
    #[inline(always)]
    fn update<S: Side>(&mut self, m: Move, bonus: i32) {
        let h = &mut self.butterfly[S::COLOR as usize][m.from_to()];
        *h += (bonus - *h as i32 * bonus.abs() / HISTORY_LIMIT) as i16;
    }
}

/// How a search limited by nodes spends them (`Params::pace`). A move that has
/// stayed the best for some depths with a steady score is played early; an
/// unclear one gets more. Together about as many nodes as without.
pub struct Pace {
    /// `Pace::usual`.
    usual: u64,
    /// For how many depths the best move has been the same.
    kept: u32,
    last: Move,
    score: i32,
}

impl Pace {
    /// The nodes of a usual search with this limit.
    pub const fn usual(nodes: u64) -> u64 {
        nodes / 10 * 11
    }

    fn new(nodes: u64) -> Pace {
        Pace { usual: Pace::usual(nodes), kept: 0, last: Move::NONE, score: 0 }
    }

    /// After a depth: the nodes allowed from now on, 0 to stop here.
    fn after(&mut self, nodes: u64, best: Move, score: i32, limit: u64) -> u64 {
        const STEADY: i32 = 8;
        let part = nodes as f64 / self.usual as f64;
        let change = score - self.score;
        self.kept = if best == self.last { self.kept + 1 } else { 0 };
        (self.last, self.score) = (best, score);
        if part >= 0.25 && self.kept >= 6 && change.abs() <= STEADY {
            return 0;
        }
        let limit = if part >= 0.3 && (self.kept < 2 || change <= -STEADY) {
            2 * self.usual
        } else if part < 1.0 {
            self.usual
        } else {
            limit
        };
        if nodes >= limit { 0 } else { limit }
    }
}

/// Limits in the form the search checks them.
#[derive(Clone, Copy)]
pub struct Budget {
    pub depth: u32,
    pub nodes: u64,
    /// No new iteration is started after this.
    pub soft: Option<Instant>,
    /// The search is abandoned at this point.
    pub hard: Option<Instant>,
}

#[derive(Clone)]
pub struct RootMove {
    pub mv: Move,
    pub score: i32,
    pub pv: Vec<Move>,
}

/// What one thread has to do, see `search`.
pub struct Task<'a> {
    pub root: &'a Position,
    /// The boards before it, oldest first.
    pub game: &'a [Board],
    /// The moves to choose from, at least one.
    pub moves: Vec<Move>,
    pub first_depth: u32,
    pub budget: Budget,
    /// Whether this thread owns the clock and the node limit.
    pub main: bool,
}

/// State of a finished iteration.
pub struct Iteration<'a> {
    pub depth: u32,
    pub nodes: u64,
    pub best: &'a RootMove,
}

/// Both clocks of the draw rules in one number: the low half counts the plies
/// without a capture or a move by a man, the high half those without a capture.
#[derive(Clone, Copy)]
struct Clock(u32);

impl Clock {
    #[inline(always)]
    fn quiet(self) -> u32 {
        self.0 & 0xFFFF
    }

    #[inline(always)]
    fn same_pieces(self) -> usize {
        (self.0 >> 16) as usize
    }

    #[inline(always)]
    fn after(self, m: Move) -> Clock {
        let next = if m.is_irreversible() { (self.0 | 0xFFFF) + 1 } else { self.0 + 0x1_0001 };
        Clock(if m.is_capture() { 0 } else { next })
    }
}

/// Whether children are made one move ahead of their turn. It only helps where
/// `prefetch` does something; WebAssembly needs 0.7% more instructions with it.
const AHEAD: bool = cfg!(target_arch = "x86_64");

/// Up to this depth the estimate alone can end a search.
const SHALLOW: i32 = 3;

struct Searcher<'a, E> {
    shared: &'a Shared<'a>,
    /// That of `shared`.
    table: &'a Table,
    memory: &'a mut Memory<E>,
    budget: Budget,
    /// The thread that owns the clock and the node limit.
    main: bool,
    nodes: u64,
    flushed: u64,
    next_check: u64,
    stopped: bool,
    /// Pieces on the largest board in the endgame tables, 0 without any.
    covered: u32,
    /// The side to move at the root is the weaker one of an ending: no forward
    /// pruning, so that it sees what it must avoid.
    stubborn: bool,
    /// The side to move at the root is to win an ending of a known length: it
    /// remembers what it learned about it, move after move.
    learning: bool,
    /// Whether White is to move at the root.
    white: bool,
    /// Late moves are reduced: also for the weaker side if a network knows how
    /// long the ending lasts.
    reducing: bool,
    /// `Params::analysis`.
    analysing: bool,
    /// For an analysis, by ply: the quarters of a ply that `credit` has given on
    /// the way there and that have not made a whole one yet.
    quarters: [u8; MAX_PLY + 1],
}

impl<'a, E: Evaluator> Searcher<'a, E> {
    fn new(shared: &'a Shared<'a>, memory: &'a mut Memory<E>, budget: Budget, main: bool) -> Self {
        let next_check = if main { CHECK_INTERVAL.min(budget.nodes) } else { STOP_INTERVAL };
        memory.killers = [[Move::NONE; 2]; MAX_PLY];
        let covered = shared.tables.map_or(0, Tables::max_pieces);
        let analysing = memory.params.analysis != 0;
        Searcher {
            shared,
            table: shared.table,
            memory,
            budget,
            main,
            nodes: 0,
            flushed: 0,
            next_check,
            stopped: false,
            covered,
            stubborn: false,
            learning: false,
            white: true,
            reducing: true,
            analysing,
            quarters: [0; MAX_PLY + 1],
        }
    }

    /// Looks at what the root, `S` to move, asks of the search.
    fn begin<S: Side>(&mut self, root: &Board) {
        self.memory.eval.begin::<S>(root);
        if self.analysing {
            self.memory.eval.everywhere();
        }
        self.white = S::WHITE;
        self.stubborn = self.memory.eval.stubborn::<S>(root);
        let measured = self.memory.eval.measured(root);
        self.learning = !self.stubborn && measured;
        self.reducing = !self.stubborn || measured;
    }

    /// Puts the game before `root` on the path, and looks at what `root` asks of the search.
    fn open(&mut self, root: &Position, game: &[Board]) {
        let tail = &game[game.len().saturating_sub(GAME_TAIL)..];
        // Boards of an earlier search must not look like repetitions.
        self.memory.path[..GAME_TAIL - tail.len()].fill(Board { white: 0, black: 0, kings: 0 });
        self.memory.path[GAME_TAIL - tail.len()..GAME_TAIL].copy_from_slice(tail);
        self.memory.path[GAME_TAIL] = root.board;
        match root.side {
            Color::White => self.begin::<White>(&root.board),
            Color::Black => self.begin::<Black>(&root.board),
        }
    }

    /// Iterative deepening from `root`. `game` holds the boards before it,
    /// oldest first. Returns the moves, best first; `moves` must not be empty.
    fn run(
        &mut self,
        root: &Position,
        game: &[Board],
        moves: Vec<Move>,
        first_depth: u32,
        mut report: impl FnMut(Iteration),
    ) -> Vec<RootMove> {
        self.open(root, game);
        let mut list: Vec<RootMove> = moves.into_iter().map(|mv| RootMove { mv, score: -INFINITE, pv: vec![mv] }).collect();
        let mut score = 0;
        let paced = self.main && self.memory.params.pace != 0 && self.budget.nodes < u64::MAX && root.board.piece_count() > 7;
        let mut pace = paced.then(|| Pace::new(self.budget.nodes));
        if let Some(pace) = &pace {
            self.budget.nodes = pace.usual;
        }
        for depth in first_depth..=self.budget.depth.min(MAX_PLY as u32 - 1) {
            score = match root.side {
                Color::White => self.aspire::<White>(root, &mut list, depth as i32, score),
                Color::Black => self.aspire::<Black>(root, &mut list, depth as i32, score),
            };
            if self.stopped {
                break;
            }
            let nodes = self.shared.nodes.0.load(Relaxed) + self.nodes - self.flushed;
            report(Iteration { depth, nodes, best: &list[0] });
            // The report may have asked for the end. The next look would come up to `CHECK_INTERVAL` nodes into another depth.
            if self.shared.cancel.is_some_and(|cancel| cancel.is_set(nodes)) {
                break;
            }
            if let Some(pace) = &mut pace {
                let limit = pace.after(nodes, list[0].mv, score, self.budget.nodes);
                // A single move is played at once, but an analysis asks what it is worth.
                if limit == 0 || list.len() == 1 && !self.analysing {
                    break;
                }
                self.budget.nodes = limit;
            }
            if self.main && self.budget.soft.is_some_and(|t| list.len() == 1 || Instant::now() >= t) {
                break;
            }
            // The report may have ended the search.
            if self.shared.stop.load(Relaxed) {
                break;
            }
        }
        self.flush();
        list
    }

    /// One iteration with a window around the previous score.
    fn aspire<S: Side>(&mut self, root: &Position, list: &mut [RootMove], depth: i32, previous: i32) -> i32 {
        let width = self.memory.params.aspiration;
        let mut width = if depth >= 5 && !is_decisive(previous) { width } else { INFINITE };
        let mut alpha = (previous - width).max(-INFINITE);
        let mut beta = (previous + width).min(INFINITE);
        loop {
            let score = self.root::<S>(root, list, depth, alpha, beta);
            if self.stopped || (alpha < score && score < beta) {
                return score;
            }
            width *= 4;
            if width > 400 {
                width = INFINITE;
            }
            if score <= alpha {
                alpha = (score - width).max(-INFINITE);
            } else {
                beta = (score + width).min(INFINITE);
            }
        }
    }

    /// Both clocks at the root, whose game is on the path.
    fn clock(&self, root: &Position) -> Clock {
        let pieces = root.board.piece_count();
        let same = self.memory.path[..GAME_TAIL].iter().rev().take_while(|b| b.piece_count() == pieces).count();
        // A draw is a draw, however far the counter of a given position is.
        Clock((same as u32) << 16 | root.quiet_plies.min(DRAW_PLIES))
    }

    /// Searches the root moves in order and keeps the best in front.
    fn root<S: Side>(&mut self, root: &Position, list: &mut [RootMove], depth: i32, mut alpha: i32, beta: i32) -> i32 {
        let mut best = -INFINITE;
        if self.count_node() {
            return best;
        }
        let new_depth = if list.len() == 1 { depth } else { depth - 1 };
        let clock = self.clock(root);
        for i in 0..list.len() {
            let m = list[i].mv;
            let child = root.board.make::<S>(m);
            let clock = clock.after(m);
            let key = self.key::<S::Opp>(hash::<S::Opp>(&child), &child, clock);
            let mut score = -INFINITE;
            if i > 0 {
                score = -self.search::<S::Opp, false>(&child, key, clock, new_depth, 1, -alpha - 1, -alpha, NO_MOVE);
            }
            if i == 0 || score > alpha {
                score = -self.search::<S::Opp, true>(&child, key, clock, new_depth, 1, -beta, -alpha, NO_MOVE);
            }
            if self.stopped {
                return best;
            }
            list[i].score = if i == 0 || score > alpha { score } else { -INFINITE };
            if score > best {
                best = score;
                if i == 0 || score > alpha {
                    let line = &self.memory.pv[1];
                    list[i].pv.truncate(1);
                    list[i].pv.extend_from_slice(&line.moves[..line.len]);
                    // Moves that were best before stay right behind this one.
                    list[..=i].rotate_right(1);
                }
                alpha = alpha.max(score);
                if alpha >= beta {
                    break;
                }
            }
        }
        best
    }

    /// Score of `b` for the side to move `S`, searched `depth` plies deep.
    ///
    /// `key` is the `node_key` of this node, only used for a positive depth.
    /// The move with the index `excluded` is left out; there must be others.
    /// Fail-soft: the result may lie outside the window.
    ///
    /// Inline, so that the many leaves do not pass through `node`, which saves
    /// registers and sets up room for a move list.
    #[allow(clippy::too_many_arguments, reason = "a struct costs a percent of the time")]
    #[inline(always)]
    fn search<S: Side, const PV: bool>(
        &mut self,
        b: &Board,
        key: u64,
        clock: Clock,
        depth: i32,
        ply: usize,
        alpha: i32,
        beta: i32,
        excluded: usize,
    ) -> i32 {
        if PV {
            self.memory.pv[ply].len = 0;
        }
        if depth <= 0 {
            self.quiesce::<S>(b, clock, ply, alpha, beta)
        } else {
            self.node::<S, PV>(b, key, clock, depth, ply, alpha, beta, excluded)
        }
    }

    /// `search` for a positive depth.
    #[allow(clippy::too_many_arguments, reason = "a struct costs a percent of the time")]
    fn node<S: Side, const PV: bool>(
        &mut self,
        b: &Board,
        key: u64,
        clock: Clock,
        mut depth: i32,
        ply: usize,
        mut alpha: i32,
        mut beta: i32,
        excluded: usize,
    ) -> i32 {
        if self.count_node() {
            return 0;
        }
        let seen = self.seen(b, clock, ply);
        if let Some(score) = self.known::<S>(b, clock, ply, seen) {
            return score;
        }

        // Nothing better than winning right away, nothing worse than having
        // lost already.
        alpha = alpha.max(ply as i32 - WIN);
        beta = beta.min(WIN - ply as i32 - 1);

        // The score that a table entry lets the node return at once. The tests
        // are branches on purpose: the processor guesses and goes on while the
        // entry is on its way. Selects, which cannot be guessed wrong, were 4%
        // slower in middlegames.
        let cut_off = |found: Option<Entry>| {
            let e = found?;
            let cut = match e.bound {
                Bound::Exact => true,
                Bound::Lower => e.score >= beta,
                Bound::Upper => e.score <= alpha,
            };
            if PV || !cut || e.depth < depth || alpha >= beta || ply >= MAX_PLY - 1 || excluded != NO_MOVE {
                return None;
            }
            Some(if seen > 0 { DRAW } else { e.score })
        };

        // The table comes first, as a cut-off here needs no moves: only
        // positions that have some get into it.
        let found = self.table.probe(key, ply);
        if let Some(score) = cut_off(found) {
            return score;
        }
        let mut list = MoveList::new();
        let capturing = captures::<S>(b, &mut list);
        let mut table_move = found.map_or(NO_MOVE, |e| e.best);
        if !capturing && !has_quiet::<S>(b) {
            return ply as i32 - WIN;
        }
        if let Some(score) = self.settled::<S>(b, capturing, seen, ply) {
            return score;
        }
        if alpha >= beta {
            return alpha;
        }

        // Either the node is new and its moves are in poor order, or no move was
        // ever good enough here. Both deserve less effort.
        let poor = (table_move == NO_MOVE) & (depth >= self.memory.params.iir_depth) & !(capturing & (list.len() == 1));
        depth -= poor as i32;

        // Only the pruning rules ask for an estimate, so the depths between
        // them do without.
        let shallow = depth <= SHALLOW;
        let mut estimate = 0;
        let p = &self.memory.params;
        let (rfp_margin, futility_base, futility_slope, probcut_depth) = if b.piece_count() as i32 <= p.soft_pieces {
            (p.soft_rfp, 150, 120, i32::MAX)
        } else {
            (p.rfp_margin, p.futility_base, p.futility_slope, p.probcut_depth)
        };
        // The stages of an endgame principle are cliffs to the estimate: no pruning by it.
        let careful = self.stubborn || self.memory.eval.careful::<S>(b);
        if !PV && shallow && !careful && !capturing && excluded == NO_MOVE && !is_decisive(beta) && !has_capture::<S::Opp>(b) {
            if let Some(score) = self.clear_cut::<S>(b, -INFINITE, beta + rfp_margin * depth) {
                return score;
            }
        }
        if !careful && !capturing && !PV && (shallow || depth >= probcut_depth) {
            estimate = self.evaluate::<S>(b, ply);
            if self.learning {
                estimate = self.mend::<S>(b, estimate);
            }
            if let Some(e) = found {
                let tighter = match e.bound {
                    Bound::Exact => true,
                    Bound::Lower => e.score > estimate,
                    Bound::Upper => e.score < estimate,
                };
                if tighter && !is_decisive(e.score) {
                    estimate = e.score;
                }
            }
            // Without its best move the position is worth less than estimated.
            let prune = excluded == NO_MOVE && !is_decisive(beta);
            let params = &self.memory.params;
            if shallow {
                if prune && estimate - rfp_margin * depth >= beta && !has_capture::<S::Opp>(b) {
                    return estimate;
                }
            } else if prune && estimate >= beta {
                // ProbCut: a much shallower search that clears beta by a
                // margin is trusted.
                let raised = beta + params.probcut_base + params.probcut_slope * depth;
                let score = self.search::<S, false>(b, key, clock, depth / 2 - 1, ply, raised - 1, raised, NO_MOVE);
                if self.stopped {
                    return 0;
                }
                if score >= raised {
                    return if is_decisive(score) { beta } else { score };
                }
            }
        }

        // Only now, because most nodes have ended above.
        if !capturing {
            quiets::<S>(b, &mut list);
        }
        let mirrored = self.mirrored(b);
        if mirrored && table_move != NO_MOVE {
            table_move = mirror::index(b, &list, table_move);
        }
        self.memory.path[GAME_TAIL + ply] = *b;
        let mut free = list.len() == 1 || !capturing && self.memory.eval.hemmed::<S>(b);
        if self.analysing {
            let quarters = self.quarters[ply] + if free { 0 } else { credit(capturing, list.len()) };
            free |= quarters >= 4;
            self.quarters[ply + 1] = quarters % 4;
        }
        let new_depth = if free { depth } else { depth - 1 };
        let mut extension = 0;
        if depth >= self.memory.params.singular_depth
            && let Some(e) = found
            && excluded == NO_MOVE
            && list.len() > 1
            && table_move < list.len()
            && e.depth >= depth - 3
            && e.bound != Bound::Upper
            && !is_decisive(e.score)
            && ply < MAX_PLY / 2
        {
            // Is the table move the only good one? If a shallow search of the
            // others stays well below its score, it is searched deeper.
            let target = e.score - self.memory.params.singular_margin * depth / 16;
            let score = self.search::<S, false>(b, key, clock, (depth - 1) / 2, ply, target - 1, target, table_move);
            if self.stopped {
                return 0;
            }
            if score < target {
                extension = 1;
            } else if target >= beta {
                // Two moves seem good enough for a cut-off.
                return target;
            }
        }
        // After ProbCut and the search for a singular move, which change the
        // history.
        let mut order = Order::new();
        let mut top = (0, NO_KEY);
        if list.len() > 1 {
            top = if capturing { order.captures(&list, b) } else { order.quiets::<S, E>(&list, self.memory, ply) };
            top = order.promote(table_move, top);
        }
        if excluded != NO_MOVE {
            top = order.without(excluded);
        }
        let old_alpha = alpha;
        // Asked again for every move, so what does not change is made before.
        let futile =
            if careful || capturing || PV || !shallow { i32::MAX } else { estimate + futility_base + futility_slope * depth };
        let reducing = !capturing && (2..=24).contains(&depth) && self.reducing;

        let mut best = -INFINITE;
        let mut best_index = NO_MOVE;
        let mut tried = [MaybeUninit::<u8>::uninit(); MAX_MOVES];
        let mut searched = 0;
        // Every child is made before the one ahead of it is searched, and what
        // it will need of the table and of `Cached` arrives during that search.
        // Waiting for these is the largest single cost of the search.
        let inner = new_depth > 0;
        let (first, second) = top;
        let mut child = self.child::<S>(first, &list, b, clock, inner);
        let mut next = if AHEAD { self.child::<S>(second, &list, b, clock, inner) } else { child };

        loop {
            let late = searched > 0 && best > -EVAL_LIMIT;
            if late && futile <= alpha {
                // True for all the other moves as well. An analysis goes on with
                // the offers among them.
                if !self.analysing || self.memory.eval.measured(b) {
                    break;
                }
                let key = order.offer::<S>(child.order, &list, b);
                if key == NO_KEY {
                    break;
                }
                if key != child.order {
                    child = self.child::<S>(key, &list, b, clock, inner);
                    if AHEAD {
                        next = self.child::<S>(order.below(key), &list, b, clock, inner);
                    }
                }
            }
            let index = (child.order & 255) as usize;
            let m = list[index];

            let mut reduction = 0;
            if late && reducing {
                let params = &self.memory.params;
                reduction = self.memory.reductions[depth.min(63) as usize][searched.min(63)] as i32;
                if PV {
                    reduction -= params.lmr_pv;
                }
                reduction -= (self.memory.history.get::<S>(m) * params.lmr_history) >> 10;
                reduction = (reduction >> 10).clamp(0, (new_depth - 1).max(0));
                if self.analysing && reduction > 0 && offers::<S>(&child.board) {
                    reduction = 0;
                }
            }
            tried[searched].write(index as u8);

            let Child { board, clock: child_clock, key: child_key, .. } = child;
            let mut score;
            if searched == 0 {
                // An extension belongs to the table move, which comes first.
                score = -self.search::<S::Opp, PV>(
                    &board,
                    child_key,
                    child_clock,
                    new_depth + extension,
                    ply + 1,
                    -beta,
                    -alpha,
                    NO_MOVE,
                );
            } else {
                if PV {
                    // A null-window search writes no line. If its score is
                    // final, the one of an earlier move must not be taken.
                    self.memory.pv[ply + 1].len = 0;
                }
                score = -self.search::<S::Opp, false>(
                    &board,
                    child_key,
                    child_clock,
                    new_depth - reduction,
                    ply + 1,
                    -alpha - 1,
                    -alpha,
                    NO_MOVE,
                );
                if (score > alpha) & (reduction > 0) {
                    score = -self.search::<S::Opp, false>(
                        &board,
                        child_key,
                        child_clock,
                        new_depth,
                        ply + 1,
                        -alpha - 1,
                        -alpha,
                        NO_MOVE,
                    );
                }
                if PV && score > alpha && score < beta {
                    score =
                        -self.search::<S::Opp, true>(&board, child_key, child_clock, new_depth, ply + 1, -beta, -alpha, NO_MOVE);
                }
            }
            if self.stopped {
                return 0;
            }
            searched += 1;

            best = best.max(score);
            if score > alpha {
                best_index = index;
                alpha = score;
                if PV {
                    self.extend_pv(ply, m);
                }
                if score >= beta {
                    if !capturing {
                        // SAFETY: each of the `searched` rounds wrote one.
                        let tried = unsafe { tried.get_unchecked(..searched).assume_init_ref() };
                        self.reward::<S>(&list, tried, depth, ply);
                    }
                    break;
                }
            }
            if !AHEAD {
                next = self.child::<S>(if searched == 1 { second } else { order.below(child.order) }, &list, b, clock, inner);
            }
            if next.order == NO_KEY {
                break;
            }
            child = next;
            if AHEAD {
                next = self.child::<S>(order.below(child.order), &list, b, clock, inner);
            }
        }

        if excluded != NO_MOVE {
            // Not the value of the position.
            return best;
        }
        let bound = if best >= beta {
            Bound::Lower
        } else if best > old_alpha {
            Bound::Exact
        } else {
            Bound::Upper
        };
        if mirrored && best_index != NO_MOVE {
            best_index = mirror::number(b, &list, best_index);
        }
        self.table.store(key, ply, Entry { score: best, depth, bound, best: best_index });
        if self.learning && !capturing {
            self.learn::<S>(b, ply, depth, best, bound);
        }
        best
    }

    /// Resolves captures until the position is quiet, then evaluates it.
    ///
    /// Most nodes of the tree are here. They stay away from the transposition
    /// table: the trees are tiny, and one cache miss costs more than they do.
    fn quiesce<S: Side>(&mut self, b: &Board, clock: Clock, ply: usize, alpha: i32, beta: i32) -> i32 {
        if self.count_node() {
            return 0;
        }
        let seen = self.seen(b, clock, ply);
        if let Some(score) = self.known::<S>(b, clock, ply, seen) {
            return score;
        }
        let capturing = has_capture::<S>(b);
        if !capturing && !has_quiet::<S>(b) {
            return ply as i32 - WIN;
        }
        if let Some(score) = self.settled::<S>(b, capturing, seen, ply) {
            return score;
        }
        if capturing {
            self.exchange::<S>(b, ply, alpha, beta)
        } else if self.learning {
            self.recall::<S>(b, clock, ply, alpha, beta)
        } else {
            if let Some(score) = self.clear_cut::<S>(b, alpha, beta) {
                return score;
            }
            let score = self.evaluate::<S>(b, ply);
            self.fade::<S>(b, score, clock)
        }
    }

    /// Dragon 3: a bound from the cheap evaluation where the window is far from it.
    #[inline(always)]
    fn clear_cut<S: Side>(&self, b: &Board, alpha: i32, beta: i32) -> Option<i32> {
        let margin = self.memory.params.lazy;
        if margin == 0 || b.kings != 0 || b.piece_count() < 8 {
            return None;
        }
        let rough = Evaluator::evaluate::<S>(&mut crate::eval::hce::Handcrafted, b, 0);
        if rough - margin >= beta {
            return Some(rough - margin);
        }
        if rough + margin <= alpha {
            return Some(rough + margin);
        }
        None
    }

    /// Whether the table has one entry for this board and its mirrors.
    #[inline(always)]
    fn mirrored(&self, b: &Board) -> bool {
        self.learning && b.occupied() == b.kings
    }

    /// The estimate for `learning`: what the table knows from a deeper search, of
    /// this move or an earlier one, or else the network with its `Lessons`.
    #[inline(never)]
    fn recall<S: Side>(&mut self, b: &Board, clock: Clock, ply: usize, alpha: i32, beta: i32) -> i32 {
        // A draw may have been a repetition, on a way that is not this one.
        let found = self.table.probe(self.key::<S>(hash::<S>(b), b, clock), ply).filter(|e| e.score != DRAW);
        if let Some(e) = found
            && match e.bound {
                Bound::Exact => true,
                Bound::Lower => e.score >= beta,
                Bound::Upper => e.score <= alpha,
            }
        {
            return e.score;
        }
        let score = self.evaluate::<S>(b, ply);
        let score = self.mend::<S>(b, score);
        match found {
            Some(e) if e.bound == Bound::Lower => score.max(e.score),
            Some(e) => score.min(e.score),
            None => score,
        }
    }

    #[inline(always)]
    fn lesson<S: Side>(&self, b: &Board) -> usize {
        Lessons::place::<S>(b, if self.white { b.black } else { b.white })
    }

    /// The length that the network says, corrected by the `Lessons`.
    #[inline(always)]
    fn mend<S: Side>(&self, b: &Board, score: i32) -> i32 {
        if score.abs() <= METHOD || is_decisive(score) {
            return score;
        }
        let more = self.memory.lessons.0[self.lesson::<S>(b)] as i32 / 16;
        (score.abs() + more).clamp(METHOD + 1, EVAL_LIMIT) * score.signum()
    }

    /// Compares what a search has found with what the network says.
    fn learn<S: Side>(&mut self, b: &Board, ply: usize, depth: i32, best: i32, bound: Bound) {
        let said = self.look::<S>(b, ply);
        let said = said - per_ply(said) * ply as i32;
        let length = |score: i32| score.abs() > METHOD && !is_decisive(score);
        if !length(said) || !length(best) || (said < 0) != (best < 0) {
            return;
        }
        let mended = self.mend::<S>(b, said);
        if bound == Bound::Lower && best <= mended || bound == Bound::Upper && best >= mended {
            return;
        }
        let error = (best.abs() - said.abs()).clamp(-LARGEST_ERROR, LARGEST_ERROR) * 16;
        let place = self.lesson::<S>(b);
        let lesson = &mut self.memory.lessons.0[place];
        *lesson += ((error - *lesson as i32) * depth.min(16) / 128) as i16;
    }

    /// From 14 quiet plies on, an evaluation shrinks by a fifth every 4 plies,
    /// as `node_key` tells those clocks apart: a won ending is then worth more
    /// after a capture or a man move than after shuffling kings to the draw.
    /// An endgame principle measures its progress itself and does not fade, nor
    /// does an ending of a known length: a capture would look like progress.
    #[inline(always)]
    fn fade<S: Side>(&self, b: &Board, score: i32, clock: Clock) -> i32 {
        let quiet = clock.quiet() as i32;
        if quiet < 14 || !self.memory.eval.fades() || self.memory.eval.careful::<S>(b) || self.memory.eval.measured(b) {
            return score;
        }
        score * (32 - 4 * (quiet / 4)).max(0) / 20
    }

    /// The part of `quiesce` for positions with captures, on its own because
    /// about two thirds have none and need no room for lists.
    #[inline(never)]
    fn exchange<S: Side>(&mut self, b: &Board, ply: usize, mut alpha: i32, beta: i32) -> i32 {
        let mut list = MoveList::new();
        captures::<S>(b, &mut list);
        if let [only] = *list {
            return -self.quiesce::<S::Opp>(&b.make::<S>(only), Clock(0), ply + 1, -beta, -alpha);
        }
        let mut order = Order::new();
        let (mut current, second) = order.captures(&list, b);
        let mut next = second;
        let mut best = -INFINITE;
        loop {
            let child = b.make::<S>(list[(current & 255) as usize]);
            let score = -self.quiesce::<S::Opp>(&child, Clock(0), ply + 1, -beta, -alpha);
            if self.stopped {
                return 0;
            }
            best = best.max(score);
            alpha = alpha.max(score);
            if alpha >= beta || next == NO_KEY {
                return best;
            }
            current = next;
            next = order.below(current);
        }
    }

    /// The `node_key` of a position with this hash, `S` to move.
    #[inline(always)]
    fn key<S: Side>(&self, own: u64, b: &Board, clock: Clock) -> u64 {
        let end_clock = self.memory.params.end_clock;
        let own = if self.mirrored(b) { hash::<S>(&mirror::first_image(b)) } else { own };
        if self.learning && end_clock != 2 && clock.quiet() < LATE {
            return own;
        }
        node_key(own, clock, end_clock == 2 || end_clock != 0 && self.stubborn && self.memory.eval.measured(b))
    }

    /// The position after the move with this key of `Order`. `inner` says that it
    /// uses the table. What it will need is asked for. `NO_KEY` gives a child that
    /// nobody looks at, which costs less than a branch.
    #[inline(always)]
    fn child<S: Side>(&self, order: i32, list: &MoveList, b: &Board, clock: Clock, inner: bool) -> Child {
        let m = list[(order & 255) as usize];
        let (board, clock) = (b.make::<S>(m), clock.after(m));
        if !inner {
            self.memory.eval.prepare::<S::Opp>(&board);
            return Child { order, board, clock, key: 0 };
        }
        // Once for `prepare` and `key`: each made its own before, as the
        // compiler does not see through the branches between them.
        let hash = hash::<S::Opp>(&board);
        self.memory.eval.prepare::<S::Opp>(&board);
        let key = self.key::<S::Opp>(hash, &board, clock);
        self.table.prefetch(key);
        Child { order, board, clock, key }
    }

    /// The evaluation of a position without captures; a win by method is worth
    /// less the later it comes.
    #[inline(always)]
    fn evaluate<S: Side>(&mut self, b: &Board, ply: usize) -> i32 {
        self.memory.eval.note::<S>(b);
        let value = self.look::<S>(b, ply);
        value - per_ply(value) * ply as i32
    }

    /// Asks the evaluator. Not inline, though a call is a few instructions more:
    /// it is 1.6 KB, and without it in `node` and `quiesce` a search needs 1% fewer
    /// cycles, with a plain network 2.5%.
    #[inline(never)]
    fn look<S: Side>(&mut self, b: &Board, ply: usize) -> i32 {
        self.memory.eval.evaluate::<S>(b, ply)
    }

    /// The value of a position that needs no search, given that the side to
    /// move has a move: a repetition, or too deep.
    #[inline(always)]
    fn settled<S: Side>(&mut self, b: &Board, capturing: bool, seen: usize, ply: usize) -> Option<i32> {
        if seen > 0 {
            return Some(DRAW);
        }
        if ply >= MAX_PLY - 1 {
            return Some(self.too_deep::<S>(b, capturing, ply));
        }
        None
    }

    /// Apart from `settled`, as hardly any search gets here.
    #[cold]
    #[inline(never)]
    fn too_deep<S: Side>(&mut self, b: &Board, capturing: bool, ply: usize) -> i32 {
        if capturing { DRAW } else { self.evaluate::<S>(b, ply) }
    }

    /// How often this position occurred before, on the path or in the game.
    #[inline(always)]
    fn seen(&self, b: &Board, clock: Clock, ply: usize) -> usize {
        if clock.quiet() < 4 { 0 } else { self.repeated(b, clock.quiet() as usize, ply) }
    }

    /// The same for 4 quiet plies or more. Only kings moved in them, so where the
    /// pieces are the same, the kings are.
    #[inline(never)]
    fn repeated(&self, b: &Board, quiet: usize, ply: usize) -> usize {
        let here = GAME_TAIL + ply;
        let before = &self.memory.path[here - quiet.min(DRAW_PLIES as usize)..=here - 4];
        let pieces = |b: &Board| b.white as u64 | (b.black as u64) << 32;
        before.iter().rev().step_by(2).filter(|q| pieces(q) == pieces(b)).count()
    }

    /// The score, for the side to move, of a `goal` that the other side has
    /// reached with plies enough left on the clock to win from there. `None` if
    /// it was reached in the game already, or something can be taken.
    #[inline(never)]
    fn reached<S: Side>(&self, b: &Board, clock: Clock, ply: usize) -> Option<i32> {
        if clock.quiet() > DRAW_PLIES - GOAL_PLIES || has_capture::<S>(b) || has_capture::<S::Opp>(b) {
            return None;
        }
        // The boards of the game with the same men, the root among them.
        let before = (clock.quiet() as usize).saturating_sub(ply).min(GAME_TAIL);
        let game = &self.memory.path[GAME_TAIL - before..=GAME_TAIL];
        (!game.iter().any(|b| self.memory.eval.goal::<S::Opp>(b))).then_some(ply as i32 - GOAL)
    }

    /// The score of a position that the rules, the tables or a principle decide.
    #[inline(always)]
    fn known<S: Side>(&self, b: &Board, clock: Clock, ply: usize, seen: usize) -> Option<i32> {
        if ply > 0
            && self.memory.eval.goal::<S::Opp>(b)
            && let Some(score) = self.reached::<S>(b, clock, ply)
        {
            return Some(score);
        }
        // No rule applies earlier than this: neither the third repetition nor
        // the shortest deadline, five moves against a lone king.
        if clock.quiet() >= 8 || clock.same_pieces() >= 9 || b.piece_count() <= self.covered {
            self.decided::<S>(b, clock, ply, seen)
        } else {
            // The clock is a guess to the processor, so it is asked last.
            let proved = self.memory.eval.proved::<S>(b)?;
            (ply > 0 && clock.quiet() <= 2).then_some(proved - ply as i32)
        }
    }

    /// Prioritize actual draw deadlines over a table score. Older table files
    /// only describe the 30-ply clock. A capture resets the material clock.
    #[inline(always)]
    fn deadline<S: Side>(&self, b: &Board, clock: Clock, ply: usize, seen: usize) -> bool {
        if clock.quiet() >= DRAW_PLIES || seen >= 2 {
            return true;
        }
        if b.white & b.kings == 0 || b.black & b.kings == 0 {
            return false;
        }
        // What `game::draw` says, which needs a list of all these boards: that
        // was an eighth of the time in endings. Between captures a side never
        // has fewer kings than before, so the first board speaks for the others.
        let before = |plies: usize| (clock.same_pieces() >= plies).then(|| &self.memory.path[GAME_TAIL + ply - plies]);
        let count = b.piece_count();
        if b.own::<S>().count_ones() == 1 {
            // The moves against a lone king are counted when it is its turn.
            // Three pieces have five moves only while it is on the main road.
            let on_road = || (1..9).all(|i| five_moves::<S>(&self.memory.path[GAME_TAIL + ply - i]));
            if five_moves::<S>(b) && before(9).is_some_and(five_moves::<S>) && (count < 4 || on_road()) && !retaken::<S>(b)
                || before(29).is_some_and(three_kings::<S>)
            {
                return true;
            }
        }
        let kings = |b: &Board| ((b.white & b.kings).count_ones(), (b.black & b.kings).count_ones());
        match count {
            4 | 5 => before(60),
            6 | 7 => before(120),
            _ => None,
        }
        .is_some_and(|first| kings(first) == kings(b))
    }

    /// Table estimate after checking the current path for an earlier deadline.
    #[inline(never)]
    fn decided<S: Side>(&self, b: &Board, clock: Clock, ply: usize, seen: usize) -> Option<i32> {
        if self.deadline::<S>(b, clock, ply, seen) {
            return Some(if crate::movegen::has_move::<S>(b) { DRAW } else { ply as i32 - WIN });
        }
        let tables = self.shared.tables?;
        if !tables.covers(b) {
            return None;
        }
        Some(match decode(tables.probe::<S>(b), clock.quiet()) {
            Outcome::Win(t) => TABLE_WIN - ply as i32 - t as i32,
            Outcome::Loss(0) => ply as i32 - WIN,
            Outcome::Loss(t) => ply as i32 + t as i32 - TABLE_WIN,
            // A drawn position keeps a trace of its material, so that the
            // engine still prefers the better side of a draw.
            Outcome::Draw => drawn_score::<S>(b),
        })
    }

    /// Counts a node; true when the search has to be abandoned.
    ///
    /// One comparison is all: `next_check` is 0 once the search has stopped.
    #[inline(always)]
    fn count_node(&mut self) -> bool {
        self.nodes += 1;
        self.nodes >= self.next_check && self.check_limits()
    }

    #[inline(always)]
    fn extend_pv(&mut self, ply: usize, m: Move) {
        let [line, next] = &mut self.memory.pv[ply..ply + 2] else { unreachable!() };
        line.moves[0] = m;
        line.moves[1..=next.len].copy_from_slice(&next.moves[..next.len]);
        line.len = next.len + 1;
    }

    /// Learns from a cut-off by the last of the `tried` quiet moves, after the
    /// others had failed to bring it.
    fn reward<S: Side>(&mut self, list: &MoveList, tried: &[u8], depth: i32, ply: usize) {
        let Some((&good, failed)) = tried.split_last() else { return };
        let m = list[good as usize];
        let killers = &mut self.memory.killers[ply];
        if killers[0] != m {
            killers[1] = killers[0];
            killers[0] = m;
        }
        let params = &self.memory.params;
        let bonus = (depth * depth * params.history_slope).min(params.history_max);
        self.memory.history.update::<S>(m, bonus);
        for &i in failed {
            self.memory.history.update::<S>(list[i as usize], -bonus);
        }
    }

    fn flush(&mut self) -> u64 {
        let fresh = self.nodes - self.flushed;
        self.flushed = self.nodes;
        self.shared.nodes.0.fetch_add(fresh, Relaxed) + fresh
    }

    #[cold]
    fn check_limits(&mut self) -> bool {
        if self.stopped {
            self.nodes -= 1;
            return true;
        }
        let next = if self.main {
            let total = self.flush();
            if total >= self.budget.nodes
                || self.shared.cancel.is_some_and(|cancel| cancel.is_set(total))
                || self.budget.hard.is_some_and(|t| Instant::now() >= t)
            {
                self.shared.stop.store(true, Relaxed);
            }
            CHECK_INTERVAL.min(self.budget.nodes.saturating_sub(total).max(1))
        } else {
            if self.nodes - self.flushed >= CHECK_INTERVAL {
                self.flush();
            }
            STOP_INTERVAL
        };
        self.stopped = self.shared.stop.load(Relaxed);
        self.next_check = if self.stopped { 0 } else { self.nodes + next };
        self.stopped
    }
}

/// Iterative deepening. Returns the moves, best first.
pub fn search<E: Evaluator>(shared: &Shared, memory: &mut Memory<E>, task: Task, report: impl FnMut(Iteration)) -> Vec<RootMove> {
    let Task { root, game, moves, first_depth, budget, main } = task;
    Searcher::new(shared, memory, budget, main).run(root, game, moves, first_depth, report)
}

/// Score of a drawn table position: a few hundredths of a man per man that the
/// side to move is ahead.
#[inline(always)]
fn drawn_score<S: Side>(b: &Board) -> i32 {
    let worth = |pieces: u32| (pieces.count_ones() + 2 * (pieces & b.kings).count_ones()) as i32;
    3 * (worth(b.own::<S>()) - worth(b.enemy::<S>()))
}

/// Whether `S` has a lone king and the other side, with a king, five moves to
/// take it: `game::limit`.
#[inline(always)]
fn five_moves<S: Side>(b: &Board) -> bool {
    let (lone, many) = (b.own::<S>(), b.enemy::<S>());
    let few = many.count_ones() <= if lone & MAIN_ROAD != 0 { 3 } else { 2 };
    few && lone.count_ones() == 1 && lone & b.kings != 0 && many & b.kings != 0
}

/// Whether `S` has a lone king against three kings or more.
#[inline(always)]
fn three_kings<S: Side>(b: &Board) -> bool {
    let lone = b.own::<S>();
    lone.count_ones() == 1 && lone & b.kings != 0 && (b.enemy::<S>() & b.kings).count_ones() >= 3
}

/// What an analysis gives back for a node with so many moves, in quarters of a ply.
/// The numbers were chosen on 331 hard wins. With them alone the move that wins was
/// found with 0.8 to 0.9 times the nodes, and seen to win with 0.85 times.
#[inline(always)]
const fn credit(capturing: bool, moves: usize) -> u8 {
    match (capturing, moves) {
        (false, 2) => 3,
        (false, 3) | (true, 2) => 2,
        (false, 4) => 1,
        _ => 0,
    }
}

/// Whether `S` has just offered a piece: the other side must take, in one way.
#[inline(always)]
fn offers<S: Side>(b: &Board) -> bool {
    let mut list = MoveList::new();
    has_capture::<S::Opp>(b) && captures::<S::Opp>(b, &mut list) && list.len() == 1
}

/// Whether `S` must take and is taken wherever it lands.
fn retaken<S: Side>(b: &Board) -> bool {
    let mut list = MoveList::new();
    captures::<S>(b, &mut list) && list.iter().all(|&m| has_capture::<S::Opp>(&b.make::<S>(m)))
}

/// Table key of a node, whose position has the hash `h`. Positions close to the
/// draw limit are kept apart from the same position with a fresh counter; early
/// on the counter is ignored.
/// Not so where every ply counts, `exact`: a deep search would take the length
/// of a win from a node whose clock has more plies left than this one.
#[inline(always)]
fn node_key(h: u64, clock: Clock, exact: bool) -> u64 {
    let clock = match clock.quiet() as u64 {
        quiet if exact => quiet,
        quiet if quiet < 14 => return h,
        quiet => quiet / 4,
    };
    h ^ clock.wrapping_mul(0x9E6C_63D0_876A_3F6B)
}

/// A position one move further.
#[derive(Clone, Copy)]
struct Child {
    /// The key of the move in `Order`.
    order: i32,
    board: Board,
    clock: Clock,
    /// The `node_key`, or 0 if it does not use the table.
    key: u64,
}

/// Puts moves in order, from the most to the least promising.
///
/// A key is a score with the move's index in its low byte, so no two are equal
/// and the next move is the largest key below the last one. That is a masked
/// maximum, which vectorises, without any writing. A sort would spend its time
/// on mispredicted branches, as the scores come in no particular order.
struct Order {
    keys: [MaybeUninit<i32>; MAX_MOVES + LANES],
    /// Number of moves.
    len: usize,
}

/// Below every real key. As the result of a search for a key: there is none.
const NO_KEY: i32 = i32::MIN;
/// Keys are compared in groups; the last group is filled up with `NO_KEY`.
const LANES: usize = 16;

impl Order {
    /// An empty order. It is filled in place, because returning a filled one
    /// copies the whole kilobyte.
    #[inline(always)]
    const fn new() -> Order {
        Order { keys: [MaybeUninit::uninit(); MAX_MOVES + LANES], len: 0 }
    }

    /// Takes the scores of all moves and returns the two largest keys.
    #[inline(always)]
    fn fill(&mut self, list: &MoveList, score: impl Fn(Move) -> i32) -> (i32, i32) {
        self.len = list.len();
        let (mut largest, mut second) = (NO_KEY, NO_KEY);
        for (i, (slot, &m)) in self.keys.iter_mut().zip(list.iter()).enumerate() {
            let key = score(m) << 8 | i as i32;
            slot.write(key);
            let more = key > largest;
            second = select_unpredictable(more, largest, second.max(key));
            largest = select_unpredictable(more, key, largest);
        }
        self.keys[list.len()..][..LANES].write_copy_of_slice(&[NO_KEY; LANES]);
        (largest, second)
    }

    /// Puts the move at index `first` before all others; an index outside the
    /// list does nothing. Takes and returns the two largest keys.
    #[inline(always)]
    fn promote(&mut self, first: usize, (largest, second): (i32, i32)) -> (i32, i32) {
        if first >= self.len {
            return (largest, second);
        }
        let key = 1 << 30 | first as i32;
        self.keys[first].write(key);
        (key, if (largest & 255) as usize == first { second } else { largest })
    }

    /// Big captures first, kings count most.
    #[inline(always)]
    fn captures(&mut self, list: &MoveList, b: &Board) -> (i32, i32) {
        self.fill(list, |m| {
            let taken = m.captured();
            (taken.count_ones() * 2 + (taken & b.kings).count_ones() * 5 + m.king_after()) as i32
        })
    }

    #[inline(always)]
    fn quiets<S: Side, E>(&mut self, list: &MoveList, memory: &Memory<E>, ply: usize) -> (i32, i32) {
        let killers = memory.killers[ply];
        self.fill(list, |m| {
            let score = memory.history.get::<S>(m);
            let score = if m == killers[1] { 1 << 19 } else { score };
            if m == killers[0] { 1 << 20 } else { score }
        })
    }

    /// Takes a move out and returns the two largest keys that are left.
    #[cold]
    #[inline(never)]
    fn without(&mut self, index: usize) -> (i32, i32) {
        self.keys[index].write(NO_KEY);
        let largest = self.below(i32::MAX);
        (largest, self.below(largest))
    }

    /// The first key from this one on whose move offers a piece, or `NO_KEY`.
    #[inline(never)]
    fn offer<S: Side>(&self, mut key: i32, list: &MoveList, b: &Board) -> i32 {
        while key != NO_KEY && !offers::<S>(&b.make::<S>(list[(key & 255) as usize])) {
            key = self.below(key);
        }
        key
    }

    /// The largest key below `last`.
    #[inline(always)]
    fn below(&self, last: i32) -> i32 {
        // SAFETY: `fill` initialised the first `len + LANES` keys.
        let keys = unsafe { self.keys.get_unchecked(..self.len.next_multiple_of(LANES)).assume_init_ref() };
        let mut best = [NO_KEY; LANES];
        for group in keys.as_chunks::<LANES>().0 {
            for (best, &key) in best.iter_mut().zip(group) {
                *best = (*best).max(if key < last { key } else { NO_KEY });
            }
        }
        best.into_iter().fold(NO_KEY, i32::max)
    }
}

/// The legal root moves. In a won table position only those that make the
/// fastest progress are left, so that the win is converted before the draw
/// counter runs out.
pub fn root_moves(p: &Position, tables: Option<&Tables>) -> Vec<Move> {
    fn run<S: Side>(p: &Position, tables: Option<&Tables>) -> Vec<Move> {
        let mut list = MoveList::new();
        generate::<S>(&p.board, &mut list);
        let all = list.to_vec();
        let Some(tables) = tables.filter(|t| t.covers(&p.board)) else { return all };
        let Outcome::Win(t) = decode(tables.probe::<S>(&p.board), p.quiet_plies) else { return all };
        all.into_iter()
            .filter(|&m| {
                let child = p.board.make::<S>(m);
                if child.enemy::<S>() == 0 {
                    return true;
                }
                match decode(tables.probe::<S::Opp>(&child), 0) {
                    Outcome::Loss(after) => m.is_irreversible() || after < t,
                    _ => false,
                }
            })
            .collect()
    }
    match p.side {
        Color::White => run::<White>(p, tables),
        Color::Black => run::<Black>(p, tables),
    }
}

/// For a root that the tables of `shared` know as drawn or lost: the moves that keep the best result there is, and the score of it.
/// The rules of draws are asked first, as in every search. But a draw that the tables know too is preferred to one that
/// only a rule brings: nothing is given away on the last move before it.
pub fn held<E: Evaluator>(
    shared: &Shared,
    memory: &mut Memory<E>,
    root: &Position,
    game: &[Board],
    moves: Vec<Move>,
) -> (Vec<Move>, i32) {
    let budget = Budget { depth: 1, nodes: u64::MAX, soft: None, hard: None };
    let mut score =
        |m| search(shared, memory, Task { root, game, moves: vec![m], first_depth: 1, budget, main: false }, |_| {})[0].score;
    let scored: Vec<_> = moves.into_iter().map(|m| (m, score(m))).collect();
    let best = scored.iter().map(|&(_, score)| score).max().expect("the root has moves");
    let kind = |score: i32| if is_decisive(score) { score.signum() } else { 0 };
    let mut kept: Vec<_> = scored.into_iter().filter(|&(_, score)| kind(score) == kind(best)).map(|(m, _)| m).collect();
    let safe = |m: &Move| !matches!(shared.tables.and_then(|t| t.outcome(&root.make(*m))), Some(Outcome::Win(_)));
    if kept.iter().any(safe) {
        kept.retain(safe);
    }
    (kept, best)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::eval::hce::Handcrafted;

    struct Rng(u64);

    impl Rng {
        fn below(&mut self, n: usize) -> usize {
            self.0 ^= self.0 << 13;
            self.0 ^= self.0 >> 7;
            self.0 ^= self.0 << 17;
            (self.0 >> 32) as usize % n
        }
    }

    /// `known`, which skips what cannot apply, finds the same draws as the
    /// rules in random games with few pieces.
    #[test]
    fn draws_are_those_of_the_rules() {
        let table = Table::new(64).unwrap();
        let shared =
            Shared { table: &table, tables: None, cancel: None, stop: AtomicBool::new(false), nodes: OwnLine(AtomicU64::new(0)) };
        let mut memory = Memory::new(Handcrafted, Params::default());
        let mut rng = Rng(77);
        let mut reasons = std::collections::BTreeMap::new();
        for start in
            ["W:WKa1,Ka3:BKh6", "B:WKa1,Ka3,Kc1:BKh6", "W:WKa1,Kc1,Ke1,a3:BKh6", "W:WKg1,a3:BKb8,h6", "B:WKg1,a1,a3:BKb8,h6,h8"]
        {
            for _ in 0..60 {
                let mut p: Position = start.parse().unwrap();
                let mut history = vec![p];
                let mut clock = Clock(0);
                for ply in 0..MAX_PLY - 1 {
                    memory.path[GAME_TAIL + ply] = p.board;
                    let budget = Budget { depth: 1, nodes: 1, soft: None, hard: None };
                    let searcher = Searcher::new(&shared, &mut memory, budget, false);
                    let known = match p.side {
                        Color::White => searcher.known::<White>(&p.board, clock, ply, searcher.seen(&p.board, clock, ply)),
                        Color::Black => searcher.known::<Black>(&p.board, clock, ply, searcher.seen(&p.board, clock, ply)),
                    };
                    let moves = p.legal_moves();
                    let reason = crate::game::draw(&history);
                    let expected = reason.map(|_| if moves.is_empty() { ply as i32 - WIN } else { DRAW });
                    assert_eq!(known, expected, "{p} after {ply} plies");
                    assert_eq!(clock.quiet(), p.quiet_plies);
                    if known.is_some() || moves.is_empty() {
                        *reasons.entry(reason).or_insert(0) += 1;
                        break;
                    }
                    // Games that last: nothing is offered if that is possible.
                    let offers = |m: Move| p.make(m).legal_moves().iter().any(|reply| reply.is_capture());
                    let calm: Vec<Move> = moves.iter().copied().filter(|&m| !offers(m)).collect();
                    let moves = if calm.is_empty() { moves } else { calm };
                    let m = moves[rng.below(moves.len())];
                    (p, clock) = (p.make(m), clock.after(m));
                    history.push(p);
                }
            }
        }
        // The five reasons, and the games without a draw.
        assert_eq!(reasons.len(), 6, "{reasons:?}");
    }

    #[test]
    fn order_is_a_sort() {
        let p: Position = "W:WKd4,Kg3,Kb2:Ba7".parse().unwrap();
        let mut list = MoveList::new();
        quiets::<White>(&p.board, &mut list);
        assert!(list.len() > LANES);
        let mut rng = Rng(5);
        for first in (0..list.len()).chain([NO_MOVE]) {
            let scores: Vec<i32> = (0..list.len()).map(|_| rng.below(9) as i32 - 4).collect();
            let mut order = Order::new();
            let top = order.fill(&list, |m| scores[list.iter().position(|&other| other == m).unwrap()]);
            let (largest, second) = order.promote(first, top);
            let walk = |order: &Order, mut key| {
                let mut seen = vec![];
                while key != NO_KEY {
                    seen.push((key & 255) as usize);
                    key = order.below(key);
                }
                seen
            };
            let mut sorted: Vec<usize> = (0..list.len()).collect();
            sorted.sort_by_key(|&i| (i != first, -scores[i], std::cmp::Reverse(i)));
            assert_eq!(walk(&order, largest), sorted);
            assert_eq!(order.below(largest), second);
            let out = sorted.remove(0);
            let (largest, second) = order.without(out);
            assert_eq!(walk(&order, largest), sorted);
            assert_eq!(order.below(largest), second);
        }
    }

    /// Endings of one piece against one, solved by going through them all:
    /// plies to the end for the side to move, odd if it wins, even if it
    /// loses, `None` if neither. The clock is left out.
    struct Solved(std::collections::HashMap<(Board, Color), Option<i32>>);

    impl Solved {
        fn new() -> Solved {
            let mut all = vec![];
            for (w, b, kings) in (0..32 * 32 * 4).map(|i| (i % 32, i / 32 % 32, i / 1024)) {
                let (white, black) = (1u32 << w, 1u32 << b);
                let kings = (if kings & 1 != 0 { white } else { 0 }) | if kings & 2 != 0 { black } else { 0 };
                let stuck = white & !kings & crate::bitboard::RANK_8 | black & !kings & crate::bitboard::RANK_1;
                if w != b && stuck == 0 {
                    let board = Board { white, black, kings };
                    all.extend([Color::White, Color::Black].map(|side| Position { board, side, quiet_plies: 0 }));
                }
            }
            let mut found: std::collections::HashMap<_, _> = all.iter().map(|p| ((p.board, p.side), None)).collect();
            for plies in 0.. {
                let value = |found: &std::collections::HashMap<_, Option<i32>>, p: &Position| {
                    if p.board.white == 0 || p.board.black == 0 { Some(0) } else { found[&(p.board, p.side)] }
                };
                let new: Vec<_> = all
                    .iter()
                    .filter(|p| found[&(p.board, p.side)].is_none())
                    .filter(|p| {
                        let after: Vec<_> = p.legal_moves().into_iter().map(|m| value(&found, &p.make(m))).collect();
                        if plies % 2 == 1 {
                            after.contains(&Some(plies - 1))
                        } else {
                            after.iter().all(|a| a.is_some_and(|a| a % 2 == 1))
                        }
                    })
                    .map(|p| (p.board, p.side))
                    .collect();
                if new.is_empty() && plies > 1 {
                    return Solved(found);
                }
                found.extend(new.into_iter().map(|key| (key, Some(plies))));
            }
            unreachable!()
        }
    }

    /// Says how long they last, as a perfect network for endings would.
    struct Perfect<'a>(&'a Solved);

    impl Evaluator for Perfect<'_> {
        fn evaluate<S: Side>(&mut self, b: &Board, _ply: usize) -> i32 {
            let scale = crate::eval::ends::Scale::default();
            let output = |plies: i32| scale.base + scale.step * (scale.cap - plies);
            scale.read(self.0.0[&(*b, S::COLOR)].map_or(0, |a| if a % 2 == 1 { output(a) } else { -output(a) }))
        }
        fn measured(&self, _b: &Board) -> bool {
            true
        }
        fn stubborn<S: Side>(&self, root: &Board) -> bool {
            self.0.0[&(*root, S::COLOR)].is_some_and(|plies| plies % 2 == 0)
        }
        fn fades(&self) -> bool {
            true
        }
    }

    /// Where a network for endings says how long a win takes, every number of
    /// quiet plies has a key of its own; elsewhere only late ones, in fours.
    #[test]
    fn the_clock_is_in_the_key_of_a_measured_ending() {
        let board = "W:WKa1,Ka3:BKh6".parse::<Position>().unwrap().board;
        let keys = |exact| (0..30).map(|quiet| node_key(hash::<White>(&board), Clock(quiet), exact)).collect::<Vec<_>>();
        let different = |mut keys: Vec<u64>| {
            keys.sort();
            keys.dedup();
            keys.len()
        };
        assert_eq!(different(keys(true)), 30);
        assert_eq!(different(keys(false)), 1 + 5);
        assert_eq!(keys(true)[0], keys(false)[0]);
    }

    /// With exact lengths at the leaves a search of any depth finds the
    /// shortest win and the longest defence, and its score says how long it
    /// takes: the plies played and the plies to go add up, in the table too.
    /// The winner begins every ending without what he learned in others, as in a game.
    /// If he keeps it, a way that he knows already may hide a shorter one, but no win
    /// is given away: that a position was a repetition elsewhere is not believed.
    #[test]
    fn exact_lengths_make_exact_play() {
        exact_play(false);
        exact_play(true);
    }

    fn exact_play(kept: bool) {
        let solved = Solved::new();
        let mut table = Table::new(1 << 10).unwrap();
        let mut memory = Memory::new(Perfect(&solved), Params::default());
        let (mut count, mut longest) = (0, 0);
        // The memory of one search goes into the next, so they have to come in the same order every time.
        let mut endings: Vec<_> = solved.0.iter().collect();
        endings.sort_unstable_by_key(|((b, side), _)| (b.white, b.black, b.kings, *side as u8));
        for (&(board, side), &plies) in endings {
            let root = Position { board, side, quiet_plies: 0 };
            let (Some(plies), moves) = (plies, root_moves(&root, None)) else { continue };
            if moves.len() < 2 {
                continue;
            }
            if !kept && plies % 2 == 1 {
                table.next_age();
                table.clear();
                memory.forget();
            }
            for depth in 1..=4 {
                let shared = Shared {
                    table: &table,
                    tables: None,
                    cancel: None,
                    stop: AtomicBool::new(false),
                    nodes: OwnLine(AtomicU64::new(0)),
                };
                let budget = Budget { depth, nodes: u64::MAX, soft: None, hard: None };
                let list = Searcher::new(&shared, &mut memory, budget, true).run(&root, &[], moves.clone(), 1, |_| {});
                let (score, next) = (list[0].score, root.make(list[0].mv));
                let left =
                    if next.board.white == 0 || next.board.black == 0 { Some(0) } else { solved.0[&(next.board, next.side)] };
                if kept {
                    assert_eq!(
                        left.is_some_and(|left| left % 2 == 0),
                        plies % 2 == 1,
                        "{root} at depth {depth}: {}",
                        root.move_text(list[0].mv)
                    );
                    continue;
                }
                assert_eq!(left, Some(plies - 1), "{root} at depth {depth}: {}", root.move_text(list[0].mv));
                assert_eq!(score > 0, plies % 2 == 1, "{root}: {score}");
                let seen = if is_decisive(score) { WIN - score.abs() } else { crate::eval::ends::plies(score).unwrap() as i32 };
                assert_eq!(seen, plies, "{root} at depth {depth}: {score}");
            }
            count += 1;
            longest = longest.max(plies);
        }
        assert!(count > 1000 && longest > 8, "{count} endings, at most {longest} plies");
    }

    /// Says that every ending is won in so many plies by the side with more kings.
    struct Same(i32);

    impl Evaluator for Same {
        fn evaluate<S: Side>(&mut self, b: &Board, _ply: usize) -> i32 {
            let scale = crate::eval::ends::Scale::default();
            let won = scale.read(scale.base + scale.step * (scale.cap - self.0));
            if (b.own::<S>() & b.kings).count_ones() > 1 { won } else { -won }
        }
        fn measured(&self, _b: &Board) -> bool {
            true
        }
        fn stubborn<S: Side>(&self, root: &Board) -> bool {
            (root.own::<S>() & root.kings).count_ones() < 2
        }
    }

    /// A win that lasts longer than the network said is a lesson for all boards
    /// with the hunted king and the men on the same squares, but not for others like it. It
    /// is the winner's alone, and is forgotten with the game.
    #[test]
    fn a_lesson_is_about_the_hunted_king_and_the_men() {
        fn check<S: Side>() {
            let board = |fen: &str| {
                let b = fen.parse::<Position>().unwrap().board;
                if S::WHITE { b } else { b.flipped() }
            };
            let table = Table::new(1).unwrap();
            let shared = Shared {
                table: &table,
                tables: None,
                cancel: None,
                stop: AtomicBool::new(false),
                nodes: OwnLine(AtomicU64::new(0)),
            };
            let budget = Budget { depth: 1, nodes: u64::MAX, soft: None, hard: None };
            let mut memory = Memory::new(Same(10), Params::default());
            let (root, same) = (board("W:WKa1,Kc1,c3:BKh8,h6"), board("W:WKe1,Kd8,c3:BKh8,h6"));
            let swapped = board("W:WKa1,Kc1,c3:Bh8,Kh6");
            let others =
                [swapped, board("W:WKa1,Kc1,c3:BKf8,h6"), board("W:WKa1,Kc1,e3:BKh8,h6"), board("W:WKa1,Kc1,c3:BKh8,h4")];
            {
                let mut searcher = Searcher::new(&shared, &mut memory, budget, true);
                searcher.begin::<S>(&root);
                assert!(searcher.learning);
                let said = searcher.evaluate::<S>(&root, 0);
                // A draw is no lesson about lengths, and a bound that agrees is none.
                searcher.learn::<S>(&root, 0, 16, DRAW, Bound::Exact);
                searcher.learn::<S>(&root, 0, 16, said - HURRY, Bound::Lower);
                assert_eq!(searcher.mend::<S>(&root, said), said);
                for _ in 0..99 {
                    searcher.learn::<S>(&root, 0, 16, said - 8 * HURRY, Bound::Exact);
                }
                let mended = searcher.mend::<S>(&root, said);
                assert!((said - 8 * HURRY..said - 7 * HURRY).contains(&mended), "{said} {mended}");
                assert_eq!(searcher.mend::<S>(&same, said), mended);
                assert!(others.iter().all(|b| searcher.mend::<S>(b, said) == said));
                // What is no length stays as it is.
                assert_eq!(searcher.mend::<S>(&root, 100), 100);
            }
            memory.forget();
            let mut searcher = Searcher::new(&shared, &mut memory, budget, true);
            searcher.begin::<S>(&root);
            let said = searcher.evaluate::<S>(&root, 0);
            assert_eq!(searcher.mend::<S>(&root, said), said);
            searcher.begin::<S::Opp>(&root);
            assert!(!searcher.learning && searcher.stubborn);
        }
        check::<White>();
        check::<Black>();
    }
}
