//! The public face of the engine.

use crate::board::{Black, Board, Color, Position, White};
use crate::egdb::{Outcome, Tables};
use crate::eval::Evaluator;
use crate::eval::cached::Cached;
use crate::eval::endgame::{Endgame, Who, gate, weaker};
use crate::eval::ends::{Ends, Scale};
use crate::eval::hce::Handcrafted;
use crate::eval::nnue::{Network, Nnue};
use crate::moves::Move;
use crate::params::Params;
use crate::score::{MAX_PLY, WIN, is_decisive};
use crate::search::lines::{SPARE, study};
use crate::search::{Budget, Cancel, Habits, Iteration, Memory, Pace, RootMove, Shared, Task, held, root_moves, search};
use crate::tt::Table;
use std::collections::TryReserveError;
use std::mem::DropGuard;
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering::Relaxed};
use std::time::{Duration, Instant};

/// When to stop thinking. Every set limit applies; with none set the search
/// runs until it is stopped. WebAssembly in a browser has no clock: there the
/// limits of time do nothing, and `Info::time` is zero.
#[derive(Clone, Debug, Default)]
pub struct Limits {
    pub depth: Option<u32>,
    pub nodes: Option<u64>,
    /// Exact time for this move.
    pub move_time: Option<Duration>,
    /// The search also ends when it has found a win and more depth would hardly
    /// find a shorter one. That is for programs that want a move: without it a
    /// search does the same work whatever it finds.
    pub until_won: bool,
    /// Remaining time and increment of the side to move; the engine decides
    /// how much of it to spend.
    pub clock: Option<(Duration, Duration)>,
    /// The search ends soon after this flag is set from any thread, and at once
    /// if the report sets it. The engine never changes it: one that is set
    /// already ends the search as soon as there is a move to play.
    pub stop: Option<Arc<AtomicBool>>,
    /// Asked every thousand nodes or so whether to end the search, and told how many nodes it has taken: for a program that nobody
    /// can reach meanwhile, as in WebAssembly. It can look at a clock of its own, and let others work before it answers. Once it has
    /// said yes it should not say no again: a second look (`Params::second_look`) asks, too, before and after.
    pub ask: Option<fn(u64) -> bool>,
}

impl Limits {
    pub fn depth(depth: u32) -> Limits {
        Limits { depth: Some(depth), ..Default::default() }
    }
    pub fn nodes(nodes: u64) -> Limits {
        Limits { nodes: Some(nodes), ..Default::default() }
    }
    pub fn move_time(time: Duration) -> Limits {
        Limits { move_time: Some(time), ..Default::default() }
    }

    fn cancel(&self) -> Cancel<'_> {
        Cancel { flag: self.stop.as_deref(), ask: self.ask }
    }

    fn budget(&self, start: Option<Instant>) -> Budget {
        let mut budget = Budget {
            depth: self.depth.unwrap_or(u32::MAX).max(1),
            nodes: self.nodes.unwrap_or(u64::MAX),
            soft: None,
            hard: self.move_time.and_then(|t| start?.checked_add(t)),
        };
        if let (Some((left, increment)), Some(start)) = (self.clock, start) {
            let usable = left.saturating_sub(Duration::from_millis(20).min(left / 4));
            let share = usable / 30 + increment * 3 / 4;
            let soft = start + share.min(usable / 2);
            let hard = start + (share * 4).min(usable / 2);
            budget.soft = Some(soft);
            budget.hard = Some(budget.hard.map_or(hard, |h| h.min(hard)));
        }
        budget
    }
}

/// `None` where the platform has no clock.
fn now() -> Option<Instant> {
    cfg_select! {
        all(target_family = "wasm", target_os = "unknown") => None,
        _ => Some(Instant::now()),
    }
}

#[derive(Clone, Debug)]
pub struct Options {
    /// Number of threads that search, at least one.
    pub threads: usize,
    /// Transposition table size in KiB.
    pub hash_kb: usize,
    /// Endgame tables. Any number of engines can share them.
    pub tables: Option<Arc<Tables>>,
    /// Plays a drawn or lost position that the tables know by them alone, for
    /// programs that only want its score or its result. Without it the tables
    /// choose the moves that hold, and a search without them finds the one that
    /// resists the longest or sets the other side a task.
    pub tables_alone: bool,
    /// Shared like the tables; `None` uses the hand-written evaluation.
    pub network: Option<Arc<Network>>,
    /// A second network, for endings of at most `end_pieces` pieces: it takes
    /// the place of `network` and of the principles there, and says how long a
    /// win takes (`eval::ends`).
    pub end_network: Option<Arc<Network>>,
    /// Without `end_network` it means nothing.
    pub end_pieces: u32,
    /// How the output of `end_network` is to be read.
    pub end_scale: Scale,
    /// With `end_network` and `endgame`: a side that has three kings against a
    /// lone king to move at the root plays by Petrov's triangle, not by the
    /// network. That takes a ply longer than a good network does, and wins where
    /// a poor one lets the lone king go.
    pub end_triangle: bool,
    /// With `end_network`: it is asked only in searches of the weaker side of an
    /// ending of at most 6 pieces.
    pub end_weaker: bool,
    /// With `end_weaker`: the stronger side asks it too, and both of equal ones,
    /// once at most `end_pieces` pieces are left.
    pub end_stronger: bool,
    /// Numbers of the search.
    pub params: Params,
    /// Endgame principles (`eval::endgame`) before the evaluation, such as
    /// Petrov's triangle. Off by default, so that training data and matches
    /// stay as they were.
    pub endgame: bool,
}

impl Options {
    /// Champion 6: both networks, and the settings that belong to them. Hash,
    /// threads and tables stay as they are. In its matches only the weaker side of
    /// an ending asked the second network, now the stronger one does too.
    #[must_use]
    pub fn champion6(mut self, network: Arc<Network>, endings: Arc<Network>) -> Options {
        (self.network, self.end_network) = (Some(network), Some(endings));
        (self.endgame, self.end_weaker, self.end_stronger, self.end_scale.cap) = (true, true, true, 110);
        // Its network is good enough: three kings win 0.7 half-moves later than
        // the shortest way with it, by the triangle 1.0.
        self.end_triangle = false;
        let known = self.params.set("pace", 1) && self.params.set("soft_pieces", 24);
        debug_assert!(known);
        self
    }

    /// Which searches ask `end_network`.
    fn who(&self) -> Who {
        let weaker = self.end_weaker && self.params.analysis == 0;
        Who { by_triangle: self.end_triangle && self.endgame, weaker, stronger: self.end_stronger }
    }
}

impl Default for Options {
    fn default() -> Options {
        Options {
            threads: 1,
            hash_kb: 64 << 10,
            tables: None,
            tables_alone: false,
            network: None,
            end_network: None,
            end_pieces: 5,
            end_scale: Scale::default(),
            end_triangle: true,
            end_weaker: false,
            end_stronger: false,
            params: Params::default(),
            endgame: false,
        }
    }
}

/// Progress report and final result of a search.
#[derive(Clone, Debug)]
#[non_exhaustive]
pub struct Info {
    /// Last completed depth.
    pub depth: u32,
    /// For the side to move, on the scale of [`crate::score`].
    pub score: i32,
    /// Nodes over all threads.
    pub nodes: u64,
    pub time: Duration,
    /// Principal variation; its first move is the move to play. Empty only
    /// when the side to move has no legal move.
    pub pv: Vec<Move>,
}

pub use crate::search::lines::{Line, Study, Wanted, Worth};

/// What `Engine::analyse` has found so far.
#[derive(Clone, Debug)]
#[non_exhaustive]
pub struct Analysis {
    /// Last completed depth.
    pub depth: u32,
    /// Nodes since the analysis of this position began, over all threads and calls.
    pub nodes: u64,
    /// Time of this call.
    pub time: Duration,
    /// Best first: as many as were asked for, or fewer if there are fewer moves or the first depth was not finished. After a call
    /// that ended in the middle of a depth some are from the depth before. None if the side to move has no legal move.
    pub lines: Vec<Line>,
    /// The value of every move, best first, if [`Wanted::every`] asks for it. Without that, what is known by the way: at the first
    /// depth not of every move.
    pub all: Vec<Worth>,
    /// So many moves are searched already at the depth after the last completed one.
    pub searched: usize,
    /// Nothing is left to be learned: every line leads to the end of the game, or there is no move.
    pub solved: bool,
}

impl Info {
    pub fn best(&self) -> Option<Move> {
        self.pv.first().copied()
    }
}

#[cfg(feature = "visited")]
use crate::eval::visited::Visited;
#[cfg(not(feature = "visited"))]
type Visited<E> = E;

#[cfg(feature = "visited")]
fn evaluator<E>(eval: E) -> Visited<E> {
    Visited::new(eval)
}
#[cfg(not(feature = "visited"))]
fn evaluator<E>(eval: E) -> E {
    eval
}

fn part<T>(all: &mut [T], n: usize) -> &mut [T] {
    let n = n.min(all.len());
    &mut all[..n]
}

/// Per-thread state, for every kind of evaluation.
enum Threads {
    Network(Vec<Memory<Visited<Endgame<Nnue>>>>),
    Deep(Vec<Memory<Visited<Endgame<Cached<Nnue>>>>>),
    Handcrafted(Vec<Memory<Visited<Endgame<Handcrafted>>>>),
}

/// A search with its memory: the transposition table and what its threads have
/// learned. It is made once and used for many positions.
pub struct Engine {
    table: Table,
    tables: Option<Arc<Tables>>,
    tables_alone: bool,
    threads: Threads,
    position: Position,
    /// Boards of the game before `position`.
    game: Vec<Board>,
    endgame: bool,
    /// Whether the game had reached the key set-up of an ending, `gate`, at the
    /// last search.
    reached: bool,
    /// What decides whether the network for endings is asked: `Options::who`
    /// and `end_pieces`. `None` without such a network.
    ends: Option<(Who, u32)>,
    second: Option<Second>,
    /// How far the analysis of `position` is, and whether the table is ready for it.
    study: Option<Study>,
    ready: bool,
    /// So many of `threads` search.
    active: usize,
}

impl core::fmt::Debug for Engine {
    fn fmt(&self, f: &mut core::fmt::Formatter<'_>) -> core::fmt::Result {
        f.debug_struct("Engine").field("position", &self.position).finish_non_exhaustive()
    }
}

impl Engine {
    /// Fails when there is no memory for the transposition table.
    pub fn new(options: &Options) -> Result<Engine, TryReserveError> {
        Engine::with_cache(options, true)
    }

    /// `new`, where `cache` says whether a deep network has `Cached` before
    /// it. Without, for tests, the engine must search the same.
    fn with_cache(options: &Options, cache: bool) -> Result<Engine, TryReserveError> {
        fn memories<E>(options: &Options, eval: impl Fn() -> E) -> Vec<Memory<Visited<Endgame<E>>>> {
            let memory = |_| {
                let mut eval = Endgame::new(eval(), options.endgame);
                if let Some(network) = &options.end_network {
                    eval = eval.with_ends(Ends::new(network.clone(), options.end_scale), options.end_pieces, options.who());
                }
                Memory::new(evaluator(eval), options.params.clone())
            };
            (0..options.threads.max(1)).map(memory).collect()
        }
        let threads = match &options.network {
            Some(network) if cache && network.is_deep() => {
                Threads::Deep(memories(options, || Cached::new(Nnue::new(network.clone()))))
            }
            Some(network) => Threads::Network(memories(options, || Nnue::new(network.clone()))),
            None => Threads::Handcrafted(memories(options, || Handcrafted)),
        };
        Ok(Engine {
            table: Table::new(options.hash_kb)?,
            tables: options.tables.clone(),
            tables_alone: options.tables_alone,
            threads,
            position: Position::START,
            game: Vec::new(),
            endgame: options.endgame,
            reached: false,
            ends: options.end_network.as_ref().map(|_| (options.who(), options.end_pieces)),
            second: Second::new(&options.params)?,
            study: None,
            ready: false,
            active: options.threads.max(1),
        })
    }

    /// How many of the threads of `Options` the next searches use. The table and what the threads have learned stay.
    pub fn use_threads(&mut self, n: usize) {
        self.active = n.max(1);
    }

    /// Forgets everything learned from earlier positions.
    pub fn new_game(&mut self) {
        (self.study, self.ready) = (None, false);
        self.table.clear();
        match &mut self.threads {
            Threads::Network(t) => t.iter_mut().for_each(Memory::forget),
            Threads::Deep(t) => t.iter_mut().for_each(Memory::forget),
            Threads::Handcrafted(t) => t.iter_mut().for_each(Memory::forget),
        }
        if let Some(second) = &mut self.second {
            second.forget();
        }
    }

    /// Sets the position to search: `start` followed by `moves`. The moves
    /// must be legal; the search uses them to see repetitions.
    pub fn set_position(&mut self, start: Position, moves: &[Move]) {
        (self.study, self.ready) = (None, false);
        self.game.clear();
        self.position = moves.iter().fold(start, |p, &m| {
            self.game.push(p.board);
            p.make(m)
        });
    }

    pub fn position(&self) -> &Position {
        &self.position
    }

    /// Boards evaluated since the last call, with the side to move as White:
    /// every `interval`th, where `interval` is what the last call said. The
    /// first call only begins.
    #[cfg(feature = "visited")]
    pub fn visited(&mut self, interval: u32) -> Vec<Board> {
        match &mut self.threads {
            Threads::Network(t) => t.iter_mut().flat_map(|m| m.evaluator().take(interval)).collect(),
            Threads::Deep(t) => t.iter_mut().flat_map(|m| m.evaluator().take(interval)).collect(),
            Threads::Handcrafted(t) => t.iter_mut().flat_map(|m| m.evaluator().take(interval)).collect(),
        }
    }

    /// Exchanges the evaluations that two engines with the same network and the
    /// same `endgame` remember. One that is to search boards which the other has just visited
    /// then needs fewer of its own. It finds the same.
    #[cfg(feature = "visited")]
    pub fn swap_evaluations(&mut self, other: &mut Engine) {
        assert_eq!(self.endgame, other.endgame, "what is remembered includes the endgame principles");
        if let (Threads::Deep(a), Threads::Deep(b)) = (&mut self.threads, &mut other.threads) {
            for (a, b) in a.iter_mut().zip(b) {
                a.evaluator().inner().inner().swap(b.evaluator().inner().inner());
            }
        }
    }

    /// Permille of the transposition table used by the current search.
    pub fn hash_full(&self) -> usize {
        self.table.permille_used()
    }

    /// Whether a side has, or had since the last capture or move of a man, the
    /// key set-up of an ending.
    fn gated(&self) -> bool {
        let quiet = self.game.iter().rev().take(self.position.quiet_plies as usize);
        quiet.chain([&self.position.board]).any(|b| gate::<White>(b) || gate::<Black>(b))
    }

    /// Searches the current position. `report` is called after every
    /// completed depth.
    pub fn go(&mut self, limits: &Limits, report: impl FnMut(&Info)) -> Info {
        // Before the table is emptied, which can take longer than a short search.
        let start = now();
        self.prepare(false);
        self.ready = false;
        let n = self.active;
        let (job, threads, second) = self.job();
        match threads {
            Threads::Network(t) => job.think(part(t, n), second, start, limits, report),
            Threads::Deep(t) => job.think(part(t, n), second, start, limits, report),
            Threads::Handcrafted(t) => job.think(part(t, n), second, start, limits, report),
        }
    }

    /// Looks for the best moves of the current position, each with its score and what follows, and for what else is [`Wanted`]: a
    /// number asks for so many lines. `report` is called whenever something is new and after every completed depth.
    ///
    /// Called again for the same position it goes on where it was, also if something else is wanted, and many short calls find the
    /// same as a long one with hardly more nodes. So a program that cannot stop a search from outside makes them short. The game,
    /// `pace` and `until_won` make no difference to it: a position with a single move is searched like any other. It ends by itself
    /// only when it is `solved` or at the largest depth, which is 127.
    pub fn analyse(&mut self, wanted: impl Into<Wanted>, limits: &Limits, report: impl FnMut(&Analysis)) -> Analysis {
        let start = now();
        if !self.ready {
            self.prepare(true);
            self.ready = true;
        }
        let mut study = self.study.take().unwrap_or_else(|| Study::new(self.position.legal_moves()));
        study.want(wanted.into());
        let (job, threads, _) = self.job();
        let analysis = match threads {
            Threads::Network(t) => job.study(t, start, limits, &mut study, report),
            Threads::Deep(t) => job.study(t, start, limits, &mut study, report),
            Threads::Handcrafted(t) => job.study(t, start, limits, &mut study, report),
        };
        self.study = Some(study);
        analysis
    }

    /// Takes the analysis of the current position away, so that it can go on later: see `resume`.
    pub fn leave(&mut self) -> Option<Study> {
        self.study.take()
    }

    /// Goes on with an analysis that `leave` gave. To be called after `set_position` with the same position and the same moves before
    /// it. What the table still knows of it helps.
    ///
    /// # Panics
    ///
    /// If it is about a position with other moves.
    pub fn resume(&mut self, study: Study) {
        let moves = self.position.legal_moves();
        assert!(moves.len() == study.moves() && moves.iter().all(|&m| study.has(m)), "an analysis of another position");
        self.study = Some(study);
    }

    /// Before the first search of a position. An analysis goes to and fro between the positions of a game, so it does not empty the
    /// table for the set-up below but keeps the scores apart that count it and those that do not.
    fn prepare(&mut self, analysis: bool) {
        // The set-up counts as won until it is reached. Then the table must
        // forget those scores.
        let reached = self.endgame && self.gated();
        // The scores of the two networks do not compare, nor do those of the weaker
        // side, which looks at every move. Each kind of search has its own, so that
        // an engine which is asked about both sides in turn remembers both.
        let board = &self.position.board;
        let (weak, asked) = match self.position.side {
            Color::White => (weaker::<White>(board), self.ends.is_some_and(|(who, most)| who.asks::<White>(board, most))),
            Color::Black => (weaker::<Black>(board), self.ends.is_some_and(|(who, most)| who.asks::<Black>(board, most))),
        };
        self.table.keep_apart((self.endgame && weak) as u64 | (asked as u64) << 1 | ((analysis && reached) as u64) << 2);
        if reached && !self.reached && !analysis {
            self.table.clear();
        }
        // After the clear: before it, this search would start at another age
        // than without the clear, and the next new game would not empty the table.
        self.table.next_age();
        self.reached = reached && (!analysis || self.reached);
    }

    fn job(&mut self) -> (Job<'_>, &mut Threads, Option<&mut Second>) {
        let job = Job {
            table: &self.table,
            tables: self.tables.as_deref(),
            tables_alone: self.tables_alone,
            position: &self.position,
            game: &self.game,
        };
        (job, &mut self.threads, self.second.as_mut())
    }
}

/// A second look at a position in which the first search sees no win (`Params::second_look`).
///
/// A win that begins with a quiet move and gives pieces away looks bad until the search has gone all the way, so its first move
/// gets no nodes that would show it. An analysis (`Params::analysis`) finds such moves many times sooner, but plays worse
/// otherwise. So it only proposes: with a share of the nodes it says which move it would play. If that is another one, the
/// position after it is searched as for a game, where such a win shows soon, and only if that says clearly more than the first
/// search is the move changed. With champion 6.1, `end_weaker` false, 500,000 nodes and a share of 25% that happened in 2 of 3,000
/// positions from games where a good move is hard to find, and neither move was worse. Of 64 hidden wins it found about 50 instead of 43. A share of 25% is
/// too small for 100,000 nodes: the analysis needs about 80,000 for a long sacrifice, as in the test of play/wasm.
///
/// It has a table and habits of its own. So as long as it changes no move, the first search finds move after move what it finds without.
struct Second {
    /// In percent of the nodes of the first search.
    share: u64,
    table: Table,
    analysis: Habits,
    /// The first way of searching, for the position after the move.
    check: Habits,
}

impl Second {
    /// A table of 4 MB found hardly more: 21 instead of 20 of 68.
    const TABLE_KB: usize = 1 << 10;
    /// With fewer pieces the first search sees enough.
    const FEWEST: u32 = 8;
    /// A first search that says so much has found the win.
    const CLEAR: i32 = 300;
    /// The check has to say so much more than the first search.
    const MARGIN: i32 = 60;
    /// Halfway through, a check that says less than the first search by more than this ends, after a quarter by three times this.
    const HOPE: i32 = 40;

    fn new(params: &Params) -> Result<Option<Second>, TryReserveError> {
        if params.second_look == 0 {
            return Ok(None);
        }
        let check = Params { pace: 0, ..params.clone() };
        // Offers come right after moves that look winning for the other side: they are not to end there.
        let analysis = Params { analysis: 1, soft_rfp: 120, ..check.clone() };
        let table = Table::new(Second::TABLE_KB)?;
        Ok(Some(Second { share: params.second_look as u64, table, analysis: Habits::new(analysis), check: Habits::new(check) }))
    }

    fn forget(&mut self) {
        self.table.clear();
        self.analysis.forget();
        self.check.forget();
    }

    /// Whether a position is worth it, after a first search with this result. `nodes` is its limit.
    fn wanted(job: &Job, info: &Info, nodes: u64) -> bool {
        let moves = job.position.legal_moves();
        // A search in doubt has taken many more nodes already. So up to a share of 31% the longest answer takes no longer than
        // without a second look.
        moves.len() > 1
            && !moves[0].is_capture()
            && job.position.board.piece_count() >= Second::FEWEST
            && info.score < Second::CLEAR
            // Where everything loses, no other move holds out longer than the one of the proof.
            && !is_decisive(info.score)
            && info.nodes <= Pace::usual(nodes)
    }

    /// What is to be played after a first search with this result, and all the nodes. `nodes` is the limit.
    fn look<E: Evaluator>(&mut self, job: &Job, memory: &mut Memory<E>, info: Info, nodes: u64, limits: &Limits) -> Info {
        let share = nodes / 100 * self.share;
        let first = info.best();
        let goal = info.score + Second::MARGIN;
        let (looked, best) = self.search(job, memory, limits, share, None, |it, spent| {
            Some(it.best.mv) != first && it.best.score >= goal && spent >= 0.25
        });
        let info = Info { nodes: info.nodes + looked, ..info };
        let Some(best) = best.filter(|best| Some(best.mv) != first) else { return info };
        let (mut kept, mut said) = (0, Info { score: -WIN, pv: vec![best.mv], ..info.clone() });
        let (checked, reply) = self.search(job, memory, limits, share / 2 * 5, Some(best.mv), |it, spent| {
            (said.depth, said.score) = (it.depth + 1, -it.best.score);
            said.pv.truncate(1);
            said.pv.extend_from_slice(&it.best.pv);
            kept = if said.score >= goal { kept + 1 } else { 0 };
            let hope = if spent >= 0.5 { Second::HOPE } else { 3 * Second::HOPE };
            spent >= 0.25 && (kept >= 2 || said.score < info.score - hope)
        });
        if reply.is_none() {
            // The move has won.
            said.score = WIN - 1;
        }
        // One that was ended from outside has checked nothing.
        let ended = limits.cancel().is_set(info.nodes + checked);
        let info = if said.score >= goal && !ended { said } else { info };
        Info { nodes: info.nodes + checked, ..info }
    }

    /// A search of the position, as an analysis, or of the one after the move `after`, as a check, until `enough`, which also gets
    /// the part of the nodes that is spent. The nodes and the best move.
    fn search<E: Evaluator>(
        &mut self,
        job: &Job,
        memory: &mut Memory<E>,
        limits: &Limits,
        nodes: u64,
        after: Option<Move>,
        mut enough: impl FnMut(&Iteration, f64) -> bool,
    ) -> (u64, Option<RootMove>) {
        let root = after.map_or(*job.position, |m| job.position.make(m));
        let game: Vec<Board> = job.game.iter().copied().chain(after.map(|_| job.position.board)).collect();
        let moves = root.legal_moves();
        if moves.is_empty() {
            return (0, None);
        }
        // Their scores do not compare.
        self.table.keep_apart(after.is_some() as u64);
        self.table.next_age();
        let habits = if after.is_some() { &mut self.check } else { &mut self.analysis };
        let shared = Shared::new(&self.table, job.tables, Some(limits.cancel()));
        let budget = Budget { depth: u32::MAX, nodes: nodes.max(1), soft: None, hard: None };
        memory.exchange(habits);
        let task = Task { root: &root, game: &game, moves, first_depth: 1, budget, main: true };
        let list = search(&shared, memory, task, |it| {
            // `enough` first: it also keeps what this depth says, and a proof counts more than all before it.
            if enough(&it, it.nodes as f64 / budget.nodes as f64) || is_decisive(it.best.score) {
                shared.stop.store(true, Relaxed);
            }
        });
        memory.exchange(habits);
        (shared.nodes.0.load(Relaxed), list.into_iter().next())
    }
}

/// One call of `Engine::go` or `Engine::analyse`.
struct Job<'a> {
    table: &'a Table,
    tables: Option<&'a Tables>,
    tables_alone: bool,
    position: &'a Position,
    game: &'a [Board],
}

impl Job<'_> {
    /// `run`, and a second look where it is wanted.
    fn think<E: Evaluator + Send>(
        &self,
        threads: &mut [Memory<E>],
        second: Option<&mut Second>,
        start: Option<Instant>,
        limits: &Limits,
        mut report: impl FnMut(&Info),
    ) -> Info {
        let mut info = self.run(threads, start, limits, &mut report);
        // Only a limit of nodes says what a share of the search is, and a second look watches no clock but the one behind `ask`.
        let Limits { nodes: Some(nodes), depth: None, move_time: None, clock: None, .. } = limits else { return info };
        let ended = limits.cancel().is_set(info.nodes);
        if let Some(second) = second.filter(|_| !ended && Second::wanted(self, &info, *nodes)) {
            info = second.look(self, &mut threads[0], info, *nodes, limits);
            info.time = start.map_or(Duration::ZERO, |start| start.elapsed());
            // Also if the move stays: the last report has all the nodes.
            report(&info);
        }
        info
    }

    fn shared<'a>(&'a self, tables: Option<&'a Tables>, limits: &'a Limits) -> Shared<'a> {
        Shared::new(self.table, tables, Some(limits.cancel()))
    }

    /// Lets the other threads search the same position from `first_depth` on, for what they leave in the table.
    fn help<'scope, 'env, E: Evaluator + Send>(
        &'env self,
        scope: &'scope std::thread::Scope<'scope, 'env>,
        shared: &'env Shared<'env>,
        helpers: &'env mut [Memory<E>],
        moves: &[Move],
        first_depth: u32,
    ) {
        for (i, memory) in helpers.iter_mut().enumerate() {
            let moves = moves.to_vec();
            let budget = Budget { depth: MAX_PLY as u32, nodes: u64::MAX, soft: None, hard: None };
            // Every other helper starts a ply deeper, so the threads
            // spread over two depths and feed each other.
            let first_depth = first_depth + (i as u32 + 1) % 2;
            scope.spawn(move || {
                let task = Task { root: self.position, game: self.game, moves, first_depth, budget, main: false };
                search(shared, memory, task, |_| {});
            });
        }
    }

    fn study<E: Evaluator + Send>(
        &self,
        threads: &mut [Memory<E>],
        start: Option<Instant>,
        limits: &Limits,
        found: &mut Study,
        mut report: impl FnMut(&Analysis),
    ) -> Analysis {
        let before = found.nodes;
        let said = |study: &Study, nodes: u64| Analysis {
            depth: study.depth,
            nodes: before + nodes,
            time: start.map_or(Duration::ZERO, |start| start.elapsed()),
            lines: study.lines.clone(),
            all: study.worths(),
            searched: study.searched(),
            solved: study.solved(),
        };
        if found.solved() {
            return said(found, 0);
        }
        let shared = self.shared(self.tables, limits);
        let (first, helpers) = threads.split_first_mut().expect("at least one thread");
        let moves = self.position.legal_moves();
        std::thread::scope(|scope| {
            let _stop = DropGuard::new((), |()| shared.stop.store(true, Relaxed));
            self.help(scope, &shared, helpers, &moves, found.depth + 1);
            let budget = limits.budget(start);
            study(&shared, first, (self.position, self.game), found, budget, |study, nodes| report(&said(study, nodes)));
        });
        let nodes = shared.nodes.0.load(Relaxed);
        found.nodes += nodes;
        said(found, nodes)
    }

    fn run<E: Evaluator + Send>(
        &self,
        threads: &mut [Memory<E>],
        start: Option<Instant>,
        limits: &Limits,
        mut report: impl FnMut(&Info),
    ) -> Info {
        let elapsed = || start.map_or(Duration::ZERO, |start| start.elapsed());
        let mut last = Info { depth: 0, score: 0, nodes: 0, time: Duration::ZERO, pv: Vec::new() };
        let moves = root_moves(self.position, self.tables);
        if moves.is_empty() {
            last.score = -WIN;
            return last;
        }
        let shared = |tables| self.shared(tables, limits);
        let budget = limits.budget(start);
        let (first, helpers) = threads.split_first_mut().expect("at least one thread");
        // The tables count to the next capture or man move and not to the end, so to them all moves of a lost position look
        // alike, and all that keep a draw. They choose the moves and say the score, and the rest is searched without them. A won
        // position is not: that search may let the win go.
        let outcome = self.tables.filter(|_| !self.tables_alone).and_then(|t| t.outcome(self.position));
        let known = matches!(outcome, Some(Outcome::Draw | Outcome::Loss(_)));
        let (moves, verdict) = if known {
            let (moves, score) = held(&shared(self.tables), first, self.position, self.game, moves);
            (moves, Some(score))
        } else {
            (moves, None)
        };
        let shared = shared(self.tables.filter(|_| !known));
        // A loss by the tables has a line of one move: a longer one would pass for the way to the end.
        let said = |m: &RootMove| match verdict {
            Some(score) => (score, if is_decisive(score) { vec![m.mv] } else { m.pv.clone() }),
            None => (m.score, m.pv.clone()),
        };
        let best = std::thread::scope(|scope| {
            // The scope waits for the helpers, which run until they are told
            // to stop. That must happen even if this thread panics.
            let _stop = DropGuard::new((), |()| shared.stop.store(true, Relaxed));
            self.help(scope, &shared, helpers, &moves, 1);
            let task = Task { root: self.position, game: self.game, moves, first_depth: 1, budget, main: true };
            let list = search(&shared, first, task, |it| {
                let (score, pv) = said(it.best);
                last = Info { depth: it.depth, score, nodes: it.nodes, time: elapsed(), pv };
                report(&last);
                if limits.until_won && last.score >= WIN - last.depth as i32 + SPARE {
                    shared.stop.store(true, Relaxed);
                }
            });
            list.into_iter().next().expect("the root has moves")
        });
        last.nodes = shared.nodes.0.load(Relaxed);
        last.time = elapsed();
        // An unfinished iteration may already have found something better.
        if last.pv.first() != Some(&best.mv) {
            (last.score, last.pv) = said(&best);
        }
        last
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::eval::nnue::tests::{random_deep_file, random_file};

    /// Games of a few moves from some positions: the nodes, score and line of
    /// every search, and with the feature `visited` the boards it evaluated.
    fn games(engine: &mut Engine, limits: &Limits) -> Vec<(u64, i32, Vec<Move>, Vec<Board>)> {
        let mut results = vec![];
        for fen in [
            "W:Wa1,c1,e1,g1,b2,d2,f2,h2,a3,c3,e3,g3:Bb6,d6,f6,h6,a7,c7,e7,g7,b8,d8,f8,h8",
            "B:Wa3,c3,d2,e3,f2,g3,h4,e1,g1:Ba5,b6,c5,d6,f6,h6,e7,g7,f8",
            "W:WKa1,c3,e1,h2:BKb8,d6,h6,g7",
        ] {
            engine.new_game();
            let start: Position = fen.parse().unwrap();
            let mut moves = vec![];
            for _ in 0..4 {
                engine.set_position(start, &moves);
                #[cfg(feature = "visited")]
                engine.visited(7);
                let info = engine.go(limits, |_| {});
                #[cfg(feature = "visited")]
                let boards = engine.visited(7);
                #[cfg(not(feature = "visited"))]
                let boards = vec![];
                let Some(best) = info.best() else { break };
                results.push((info.nodes, info.score, info.pv, boards));
                moves.push(best);
            }
        }
        results
    }

    /// The move that an engine with this second look plays, and what it says.
    fn looked(fen: &str, second_look: i32, nodes: u64) -> (String, Info) {
        let params = Params { second_look, soft_pieces: 24, ..Default::default() };
        let mut engine = Engine::new(&Options { params, hash_kb: 4 << 10, ..Default::default() }).unwrap();
        engine.set_position(fen.parse().unwrap(), &[]);
        let mut said = vec![];
        let info = engine.go(&Limits::nodes(nodes), |info| said.push((info.score, info.pv.clone())));
        if info.nodes > nodes {
            assert_eq!(said.last(), Some(&(info.score, info.pv.clone())), "{fen}: a second look reports its answer");
        }
        (engine.position().move_text(info.best().unwrap()), info)
    }

    /// Puzzles 487, 557, 2121 and 3277 of the collection. Their first moves are quiet, and pieces are given after them. The check
    /// proves that they win, and a proof is not lost: it is played and said.
    #[test]
    fn a_second_look_plays_a_win_that_it_has_proved() {
        let mut missed = 0;
        for (fen, best) in [
            ("W:Wc1,b2,a3,b6,f6,e7:Bf2,h2,d4,f4,b8,d8,f8", "a3-b4"),
            ("W:Wa1,b2,e3,b4,g5:Bf4,b6,h6,g7", "b2-a3"),
            ("W:We1,b2,h2,a3,h4:Bb4,f4,c5,g7", "e1-f2"),
            ("W:Wa1,c1,e1,g1,f2,f4,e5:Bb2,d2,a3,c3,e3,b4,d4,e7,g7", "e5-d6"),
        ] {
            let (first, _) = looked(fen, 0, 20_000);
            let (second, info) = looked(fen, 50, 20_000);
            missed += (first != best) as u32;
            assert!(second == best && info.score > 0 && is_decisive(info.score), "{fen}: {second}, {}", info.score);
            // All its nodes: a half for the look, and at most two and a half times that for the check.
            assert!(info.nodes <= 55_000, "{fen}: {} nodes", info.nodes);
        }
        assert!(missed > 0, "the first search finds them all, so this shows nothing");
    }

    /// Where the first search has proved a loss, its move holds out longest, and a second look keeps it.
    #[test]
    fn a_second_look_leaves_a_proved_loss_alone() {
        for fen in [
            "B:Wa1,c1,e1,g1,d2,h4,f6:Bb2,f2,h2,a3,c3,e3,g3,b4,f4,a5,h6,f8",
            "B:Wa1,c1,e1,h2,h4,f6:Bb2,d2,f2,a3,c3,e3,g3,b4,d4,a5,f8",
            "B:Wb2,h2,a3,g3,h4:Bb4,f4,c5,f6",
        ] {
            let (first, second) = (looked(fen, 0, 20_000), looked(fen, 50, 20_000));
            assert!(first.1.score < 0 && is_decisive(first.1.score), "{fen}: {}", first.1.score);
            assert_eq!((second.0, second.1.score, second.1.nodes), (first.0, first.1.score, first.1.nodes), "{fen}");
        }
    }

    /// Whoever answers for the clock (`Limits::ask`) ends all of it: the first search, the look and the check.
    #[test]
    fn a_second_look_ends_when_it_is_asked_to() {
        let fen = "W:Wc1,b2,a3,b6,f6,e7:Bf2,h2,d4,f4,b8,d8,f8";
        let run = |ask: Option<fn(u64) -> bool>| {
            let params = Params { second_look: 50, soft_pieces: 24, ..Default::default() };
            let mut engine = Engine::new(&Options { params, hash_kb: 4 << 10, ..Default::default() }).unwrap();
            engine.set_position(fen.parse().unwrap(), &[]);
            let info = engine.go(&Limits { ask, ..Limits::nodes(20_000) }, |_| {});
            (engine.position().move_text(info.best().unwrap()), info.nodes)
        };
        let whole = run(None);
        assert_eq!(whole.0, "a3-b4");
        assert_eq!(run(Some(|_| false)), whole, "a clock that says nothing changes nothing");
        assert!(run(Some(|_| true)).1 <= 2 * 1024, "{:?}", run(Some(|_| true)));
        assert!(run(Some(|nodes| nodes >= 15_000)).1 <= 17_000, "no second look after the time is over");
    }

    /// Until it changes a move, a second look leaves no trace: the first search says the same as in an engine without, move after
    /// move. With another limit beside that of nodes there is none.
    #[test]
    fn a_second_look_leaves_the_first_search_alone() {
        let network = Arc::new(Network::from_bytes(&random_deep_file(&mut 5, 128, 128)).unwrap());
        let (mut looked, mut changed) = (0, 0);
        for (network, end_network) in [(None, None), (Some(network.clone()), Some(network))] {
            let mut engines = [0, 50].map(|second_look| {
                let params = Params { second_look, pace: 1, ..Default::default() };
                let options = Options {
                    network: network.clone(),
                    end_network: end_network.clone(),
                    end_weaker: true,
                    params,
                    ..Default::default()
                };
                Engine::new(&Options { hash_kb: 1 << 10, endgame: true, ..options }).unwrap()
            });
            let nodes = Limits::nodes(6_000);
            let depth = Limits { depth: Some(8), ..nodes.clone() };
            let time = Limits { move_time: Some(Duration::from_secs(60)), ..nodes.clone() };
            let clock = Limits { clock: Some((Duration::from_secs(6_000), Duration::ZERO)), ..nodes.clone() };
            for (limits, alone) in [(nodes, true), (depth, false), (time, false), (clock, false)] {
                engines.iter_mut().for_each(Engine::new_game);
                let (start, mut moves) = (Position::START, vec![]);
                for _ in 0..60 {
                    let [without, with] = engines.each_mut().map(|engine| {
                        engine.set_position(start, &moves);
                        let mut said = vec![];
                        let info = engine.go(&limits, |info| said.push((info.depth, info.score, info.nodes, info.pv.clone())));
                        (info, said)
                    });
                    let Some(best) = without.0.best() else { break };
                    let other = with.0.best() != Some(best);
                    // What the first search said, and one more line if there was a second look.
                    let more = with.0.nodes > without.0.nodes;
                    assert_eq!(with.1[..without.1.len()], without.1);
                    assert_eq!(with.1.len(), without.1.len() + more as usize);
                    assert!(!more || with.1.last().unwrap().2 == with.0.nodes);
                    if !other {
                        assert_eq!((with.0.depth, with.0.score, &with.0.pv), (without.0.depth, without.0.score, &without.0.pv));
                    }
                    changed += other as u32;
                    // A usual first search, a half for the look, and two and a half times that for the check.
                    assert!(with.0.nodes <= without.0.nodes.max(6_600 + 3_000 + 7_500), "{} nodes", with.0.nodes);
                    looked += more as u32;
                    assert!(alone || with.0.nodes == without.0.nodes);
                    moves.push(best);
                }
            }
        }
        assert!(looked > 20 && changed > 0, "{looked} looks, {changed} moves changed");
    }

    /// The cache of a deep network changes nothing but the time, with the endgame
    /// principles before it or without.
    #[test]
    fn the_cache_makes_no_difference() {
        for (seed, cases) in [(3, 1), (4, 128)] {
            let network = Arc::new(Network::from_bytes(&random_deep_file(&mut { seed }, 128, cases)).unwrap());
            for endgame in [false, true] {
                let options = Options { network: Some(network.clone()), hash_kb: 16 << 10, endgame, ..Default::default() };
                let run = |cache| games(&mut Engine::with_cache(&options, cache).unwrap(), &Limits::nodes(20_000));
                assert_eq!(run(true), run(false), "{cases} cases, principles {endgame}");
            }
        }
    }

    /// Nor does the cache of another engine.
    #[cfg(feature = "visited")]
    #[test]
    fn swapped_evaluations_make_no_difference() {
        let network = Arc::new(Network::from_bytes(&random_deep_file(&mut 7, 128, 128)).unwrap());
        let options = Options { network: Some(network), hash_kb: 1 << 10, ..Default::default() };
        let engine = || Engine::new(&options).unwrap();
        let (long, short) = (Limits::nodes(20_000), Limits::nodes(3_000));
        let alone = (games(&mut engine(), &long), games(&mut engine(), &short));
        // Each gets what the one before remembered. Every engine plays once, as
        // which boards it hands out depends on how many it has evaluated.
        let (mut a, mut b, mut c) = (engine(), engine(), engine());
        assert!(games(&mut a, &long) == alone.0);
        b.swap_evaluations(&mut a);
        assert!(games(&mut b, &short) == alone.1);
        c.swap_evaluations(&mut b);
        assert!(games(&mut c, &long) == alone.0);
    }

    /// What the principles say is remembered with the rest, so an engine without
    /// them must not get it.
    #[cfg(feature = "visited")]
    #[test]
    #[should_panic(expected = "endgame principles")]
    fn evaluations_with_principles_stay_apart() {
        let engine = |endgame| Engine::new(&Options { endgame, hash_kb: 1, ..Default::default() }).unwrap();
        engine(true).swap_evaluations(&mut engine(false));
    }

    /// The weaker side of a lost ending does not step into a shot. The moves
    /// named here lose in 7 plies or 5, the best in 27 or more (solved exactly,
    /// offline); with its usual shortcuts the search played them.
    #[test]
    fn the_weaker_side_sees_the_shots() {
        for (fen, losing) in [
            ("B:Wb2,Kc3,Ke3:BKh4", ["h4-e1", "h4-f2", "h4-f6", "h4-g5"]),
            ("B:Wb2,Kc3,Kc5:BKg3", ["g3-e1", "g3-d6", "g3-e5", "g3-f2"]),
            ("B:WKc1,b4,Kd4:BKd8", ["d8-a5", "d8-e7", "d8-b6", "d8-f6"]),
        ] {
            let mut engine = Engine::new(&Options { endgame: true, hash_kb: 4 << 10, ..Default::default() }).unwrap();
            engine.set_position(fen.parse().unwrap(), &[]);
            let best = engine.go(&Limits::nodes(100_000), |_| {}).best().unwrap();
            let played = engine.position().move_text(best);
            assert!(!losing.contains(&played.as_str()), "{fen}: {played}");
        }
    }

    /// Endgame principles change nothing where they do not apply. Trades in the
    /// last of the games, an ending, lead to a run to the crown. Those in the
    /// second leave a lone king deep in its searches: what the searches say stays
    /// the same, but not which boards they evaluate.
    #[test]
    fn endgame_principles_leave_other_positions_alone() {
        let run = |endgame| {
            games(&mut Engine::new(&Options { endgame, hash_kb: 4 << 10, ..Default::default() }).unwrap(), &Limits::nodes(20_000))
        };
        let (with, without) = (run(true), run(false));
        assert!(with[..4] == without[..4]);
        assert!(with[4..8].iter().zip(&without[4..8]).all(|(a, b)| (a.0, a.1, &a.2) == (b.0, b.1, &b.2)));
    }

    /// Three kings catch a lone king within the fifteen-move rule by Petrov's
    /// method, also when the lone king defends with the same principles. The
    /// positions are hard ones: 10 to 13 moves with best play.
    #[test]
    fn three_kings_catch_a_lone_king_by_principle() {
        for fen in ["W:WKh8,Ka1,Kd2:BKd8", "W:WKh2,Kf4,Kc7:BKa3", "W:WKa1,Kd2,Kh8:BKd8", "W:WKb4,Kh4,Ke7:BKa7"] {
            let mut engine = Engine::new(&Options { endgame: true, hash_kb: 4 << 10, ..Default::default() }).unwrap();
            let mut history: Vec<Position> = vec![fen.parse().unwrap()];
            let mut moves = vec![];
            while crate::game::result(&history).is_none() && moves.len() < 40 {
                engine.set_position(history[0], &moves);
                let best = engine.go(&Limits::nodes(25_000), |_| {}).best().unwrap();
                history.push(history.last().unwrap().make(best));
                moves.push(best);
            }
            // The rules count again after a sacrifice of the catch.
            assert_eq!(crate::game::result(&history), Some("White wins"), "{fen}");
        }
    }

    /// The score after a short search with endgame principles or without.
    fn score(fen: &str, moves: &[&str], endgame: bool) -> i32 {
        let mut engine = Engine::new(&Options { endgame, hash_kb: 4 << 10, ..Default::default() }).unwrap();
        let start: Position = fen.parse().unwrap();
        let (mut position, mut played) = (start, vec![]);
        for text in moves {
            let m = position.parse_move(text).unwrap();
            position = position.make(m);
            played.push(m);
        }
        engine.set_position(start, &played);
        engine.go(&Limits::nodes(2_000), |_| {}).score
    }

    /// The king is given on f6, and the one that takes it is locked in on g7.
    #[test]
    fn a_locked_king_ends_the_search() {
        let press = "W:WKf4,Kh4,Ke7:BKa1,h8";
        assert!(score(press, &[], true) > 6000);
        assert!(score(press, &[], false) < 6000);
    }

    /// The key set-up against a man on a3 counts as won before the game has
    /// reached it, and not from then on.
    #[test]
    fn a_goal_counts_until_it_is_reached() {
        let before = "W:WKe5,Kg1,c3:BKh6,a3";
        assert!((2400..=2500).contains(&score(before, &[], true)), "{}", score(before, &[], true));
        assert!(score(before, &[], false) < 2000);
        for line in [&["g1-f2"][..], &["g1-f2", "h6-c1"], &["g1-f2", "h6-c1", "f2-g1", "c1-h6"]] {
            assert!(score(before, line, true).abs() < 2000, "{line:?}: {}", score(before, line, true));
        }
    }

    /// A network that says `output` about every board.
    fn constant(output: i32) -> Arc<Network> {
        use crate::eval::nnue::{BUCKETS, QA, QB, SCALE};
        let mut bytes = random_file(&mut 1, 128);
        let biases = bytes.len() - 64;
        bytes[64..biases].fill(0);
        for i in 0..BUCKETS {
            // Rounded up, as the division rounds down.
            let bias = (output * QA * QB + SCALE - 1) / SCALE;
            bytes[biases + 4 * i..][..4].copy_from_slice(&bias.to_le_bytes());
        }
        Arc::new(Network::from_bytes(&bytes).unwrap())
    }

    /// With few pieces the second network is asked instead of the first and of
    /// the principles, and the plies of the search are added to its length.
    #[test]
    fn the_network_for_endings_says_how_long_they_last() {
        let options = Options { hash_kb: 1 << 10, network: Some(constant(50)), endgame: true, ..Default::default() };
        let score = |options: &Options, fen: &str, depth: u32| {
            let mut engine = Engine::new(options).unwrap();
            engine.set_position(fen.parse().unwrap(), &[]);
            engine.go(&Limits::depth(depth), |_| {}).score
        };
        let with = |end_pieces| Options { end_network: Some(constant(1300)), end_pieces, ..options.clone() };
        // Men who do not meet within four plies: thirty plies, and those of the
        // search. Whoever moves then has won.
        let men = "W:Wa1,c1,e1:Bf8,h8";
        for depth in 1..=4 {
            let sign = if depth % 2 == 0 { 1 } else { -1 };
            let here = score(&with(5), men, depth);
            assert_eq!((here.signum(), crate::eval::ends::plies(here)), (sign, Some(30 + depth)), "{here}");
            // Another scale: 1300 are 80 plies then.
            let scale = Scale { base: 1200, step: 5, cap: 100, sure: 1100 };
            let other = score(&Options { end_scale: scale, ..with(5) }, men, depth);
            assert_eq!(crate::eval::ends::plies(other), Some(80 + depth));
            // Too many pieces for it, or no such network.
            assert_eq!(score(&with(4), men, depth), sign * 50);
            assert_eq!(score(&options, men, depth), sign * 50);
        }
        // The clock of quiet moves takes nothing away before it has run out.
        let first = Options { network: Some(constant(-50)), ..options.clone() };
        let both = Options { end_network: Some(constant(-1300)), ..first.clone() };
        for (options, fades) in [(first, true), (both, false)] {
            let at = |quiet: u32| score(&options, &format!("W:WKa1,Kc1:BKf8,h6:{quiet}"), 1);
            assert_eq!(at(22) != at(0), fades);
        }
        // What the principles know at once about a locked king and about the way
        // to a win is not asked either.
        for on in [false, true] {
            let mut eval = Endgame::new(Handcrafted, true);
            if on {
                eval = eval.with_ends(
                    Ends::new(constant(1300), Scale::default()),
                    5,
                    Who { by_triangle: true, weaker: false, stronger: false },
                );
            }
            let locked: Position = "W:WKf4,Ke7:BKg7,h8".parse().unwrap();
            assert_eq!(eval.proved::<White>(&locked.board).is_none(), on);
            let gate: Position = "B:WKe5,Kf2,c3:BKh8,a3".parse().unwrap();
            assert_eq!(eval.goal::<White>(&gate.board), !on);
        }
        // Three kings, for which there is a principle.
        let kings: Position = "W:WKa1,Kc1,Kg1:BKa5".parse().unwrap();
        let mut eval = Endgame::new(Handcrafted, true);
        let principle = eval.evaluate::<White>(&kings.board, 0);
        assert!(principle != Scale::default().read(1300));
        eval = eval.with_ends(
            Ends::new(constant(1300), Scale::default()),
            5,
            Who { by_triangle: true, weaker: false, stronger: false },
        );
        assert_eq!(eval.evaluate::<White>(&kings.board, 0), Scale::default().read(1300));
        // It stays if the side with the kings begins the search with them.
        eval.begin::<White>(&kings.board);
        assert_eq!(eval.evaluate::<White>(&kings.board, 0), principle);
        eval.begin::<Black>(&kings.board);
        assert_eq!(eval.evaluate::<White>(&kings.board, 0), Scale::default().read(1300));
        eval.begin::<White>(&kings.board);
        eval.begin::<White>(&men.parse::<Position>().unwrap().board);
        assert_eq!(eval.evaluate::<White>(&kings.board, 0), Scale::default().read(1300));
    }

    /// A new game right after a search that emptied the table itself, with the
    /// key set-up on the board, still starts with an empty table.
    #[test]
    fn a_new_game_forgets_a_search_that_emptied_the_table() {
        let options = Options { endgame: true, hash_kb: 1 << 10, ..Default::default() };
        let run = |games| {
            let mut engine = Engine::new(&options).unwrap();
            engine.set_position("B:WKe5,Kf2,c3:BKh8,a3".parse().unwrap(), &[]);
            let mut last = None;
            for _ in 0..games {
                engine.new_game();
                let info = engine.go(&Limits::depth(8), |_| {});
                last = Some((info.nodes, info.score, info.pv));
            }
            last
        };
        assert_eq!(run(2), run(1));
    }

    /// Emptying the table is a part of the time: no memory is written faster than this.
    #[test]
    fn the_clock_runs_while_the_table_is_emptied() {
        let mut engine = Engine::new(&Options { endgame: true, hash_kb: 64 << 10, ..Default::default() }).unwrap();
        engine.go(&Limits::nodes(1), |_| {});
        engine.set_position("B:WKe5,Kf2,c3:BKh8,a3".parse().unwrap(), &[]);
        let time = engine.go(&Limits::nodes(1), |_| {}).time;
        assert!(time > Duration::from_micros(300), "{time:?}");
    }

    /// An engine that is asked about both sides of an ending in turn finds nothing of the one
    /// in a search of the other, and what it knew of a side is still there.
    #[test]
    fn each_side_of_an_ending_has_its_own_memory() {
        let run = |options: &Options, sides: &str| {
            let mut engine = Engine::new(options).unwrap();
            let mut last = None;
            for side in sides.chars() {
                // Only the table is to go from one search to the next.
                engine.threads = Engine::new(&Options { hash_kb: 1, ..options.clone() }).unwrap().threads;
                engine.set_position(format!("{side}:WKa1,Kc1,c3:BKh8,h6").parse().unwrap(), &[]);
                let info = engine.go(&Limits::depth(8), |_| {});
                last = Some((info.nodes, info.score, info.pv));
            }
            last
        };
        let plain = Options { hash_kb: 1 << 10, endgame: true, ..Default::default() };
        let both = Options { end_network: Some(constant(1300)), end_weaker: true, end_stronger: true, ..plain.clone() };
        for options in [plain, both] {
            for (side, turns) in [("W", "WBW"), ("B", "BWB")] {
                let (first, again) = (run(&options, side), run(&options, &side.repeat(2)));
                assert_ne!(again, first);
                assert_eq!(run(&options, turns), again);
                assert_eq!(run(&options, &turns[1..]), first);
            }
        }
    }

    /// With `end_weaker` the network for endings is asked by the weaker side of
    /// an ending alone: the stronger searches as without it, and finds nothing of
    /// the other kind of search in the same game.
    #[test]
    fn only_the_weaker_side_asks_the_network_for_endings() {
        let plain = Options { hash_kb: 1 << 10, network: Some(constant(50)), endgame: true, ..Default::default() };
        let with = Options { end_network: Some(constant(1300)), end_weaker: true, ..plain.clone() };
        let run = |options: &Options, fens: &[&str]| {
            let mut engine = Engine::new(options).unwrap();
            let searches = fens.iter().map(|fen| {
                engine.set_position(fen.parse().unwrap(), &[]);
                let info = engine.go(&Limits::depth(6), |_| {});
                (info.score, info.nodes, info.best())
            });
            searches.collect::<Vec<_>>()
        };
        // White has two kings and a man, Black a king and a man.
        let (stronger, weaker) = ("W:WKa1,Kc1,c3:BKh8,h6", "B:WKa1,Kc1,c3:BKh8,h6");
        assert_eq!(run(&with, &[stronger]), run(&plain, &[stronger]));
        assert_ne!(run(&with, &[weaker]), run(&plain, &[weaker]));
        // Seven pieces, equal pieces: nobody asks it.
        for fen in ["B:WKa1,Kc1,c3,e1,g1:BKh8,h6", "W:WKa1,c3:BKh8,h6"] {
            assert_eq!(run(&with, &[fen]), run(&plain, &[fen]), "{fen}");
        }
        assert_eq!(run(&with, &[stronger, weaker])[1], run(&with, &[weaker])[0]);
        assert_eq!(run(&with, &[weaker, stronger])[1], run(&with, &[stronger])[0]);
    }

    /// `pace` spends about the nodes of the limit, never more than twice and a
    /// tenth, and leaves small endings and other limits as they are.
    #[test]
    fn pace_keeps_to_its_limits() {
        let run = |pace, fen: &str, limits: Limits| {
            let mut options = Options { hash_kb: 4 << 10, ..Default::default() };
            assert!(options.params.set("pace", pace));
            let mut engine = Engine::new(&options).unwrap();
            engine.set_position(fen.parse().unwrap(), &[]);
            engine.go(&limits, |_| {}).nodes
        };
        let small = "W:Wa1,c1,Kc3:BKh8,h6,f8,b8";
        assert_eq!(run(1, small, Limits::nodes(50_000)), run(0, small, Limits::nodes(50_000)));
        let start = Position::START.to_string();
        assert_eq!(run(1, &start, Limits::depth(8)), run(0, &start, Limits::depth(8)));
        let nodes = run(1, &start, Limits::nodes(50_000));
        assert!((10_000..=111_000).contains(&nodes), "{nodes}");
    }

    /// Three kings against a lone king win by Petrov's triangle, whatever the
    /// network for endings says, also right after a search with it. That is
    /// not so on request, and not for the lone king.
    #[test]
    fn the_triangle_needs_no_network() {
        let hunt = "W:WKh8,Ka1,Kd2:BKd8";
        let run = |end_network: Option<Arc<Network>>, end_triangle, before: &str, fen: &str| {
            let options = Options { hash_kb: 1 << 10, end_network, end_triangle, endgame: true, ..Default::default() };
            let mut engine = Engine::new(&options).unwrap();
            if !before.is_empty() {
                engine.set_position(before.parse().unwrap(), &[]);
                engine.go(&Limits::nodes(5_000), |_| {});
                engine.threads = Engine::new(&options).unwrap().threads;
            }
            engine.set_position(fen.parse().unwrap(), &[]);
            let info = engine.go(&Limits::nodes(20_000), |_| {});
            (info.nodes, info.score, info.pv)
        };
        let wrong = Some(constant(-1300));
        let expected = run(None, true, "", hunt);
        assert_eq!(run(wrong.clone(), true, "", hunt), expected);
        assert_eq!(run(wrong.clone(), true, "W:WKh8,Ka1,Kd2:BKd8,h4", hunt), expected);
        assert!(run(wrong.clone(), false, "", hunt) != expected);
        let flight = "B:WKh8,Ka1,Kd2:BKd8";
        assert!(run(wrong, true, "", flight) != run(None, true, "", flight));
    }

    /// With more pieces than it is for, and too many to get there, a network
    /// for endings changes nothing.
    #[test]
    fn a_network_for_endings_leaves_other_positions_alone() {
        let end_network = Some(Arc::new(Network::from_bytes(&random_deep_file(&mut 9, 128, 1)).unwrap()));
        let network = Some(Arc::new(Network::from_bytes(&random_deep_file(&mut 4, 128, 1)).unwrap()));
        let run = |end_network| {
            let options = Options {
                network: network.clone(),
                end_network,
                end_pieces: 3,
                endgame: true,
                hash_kb: 4 << 10,
                ..Default::default()
            };
            games(&mut Engine::new(&options).unwrap(), &Limits::nodes(5_000))
        };
        let (with, without) = (run(end_network), run(None));
        assert!(with[..4] == without[..4]);
        // The last game has eight pieces, and soon fewer.
        assert!(with[8..] != without[8..]);
    }

    /// The one option for champion 6 is the same as its settings one by one,
    /// and those are not what the engine does without them.
    #[test]
    fn champion_6_is_its_networks_and_its_settings() {
        let [network, endings] =
            [4, 9].map(|mut seed| Arc::new(Network::from_bytes(&random_deep_file(&mut seed, 128, 1)).unwrap()));
        let plain = || Options {
            hash_kb: 4 << 10,
            network: Some(network.clone()),
            end_network: Some(endings.clone()),
            ..Default::default()
        };
        let mut by_hand = Options { endgame: true, end_weaker: true, end_stronger: true, end_triangle: false, ..plain() };
        by_hand.end_scale.cap = 110;
        assert!(by_hand.params.set("pace", 1) && by_hand.params.set("soft_pieces", 24));
        let champion = Options { hash_kb: 4 << 10, ..Default::default() }.champion6(network.clone(), endings.clone());
        let [champion, by_hand, plain] =
            [champion, by_hand, plain()].map(|o| games(&mut Engine::new(&o).unwrap(), &Limits::nodes(3_000)));
        assert!(champion == by_hand);
        assert!(champion != plain);
    }
}
