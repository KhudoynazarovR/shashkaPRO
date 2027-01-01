//! Endgame principles: hand-written knowledge of endings, by method, not by
//! tables.
//!
//! A principle recognises a material, and for it *replaces* the evaluation with a
//! score that follows a staged plan, so that the search steps from one stage
//! to the next. Only the board and the side to move are seen, never the
//! clock or the ply: `Cached` and the transposition table keep values by
//! board and side alone. A win by method is worth the more the sooner it comes
//! (`within`).
//!
//! They speak where no network for endings is asked (`Who`): with more pieces than
//! it knows, or in an engine that has none. That of champion 6 is for five pieces or
//! fewer, and its errors are smaller than those of any rule here.
//!
//! Three kings against a lone king, Petrov's triangle, judged by where the lone
//! king can go and not by where it stands:
//!
//! 1. the main road a1-h8 is ours, the lone king is off it; if it holds the
//!    road against three pieces the game is a draw (five-move rule);
//! 2. the double roads a7-g1 and b8-h2 are shut to it: each one that it can
//!    still go to without being taken costs 6 plies;
//! 3. our kings stand on the key squares c5 d6 e3 f4, each worth 3 plies, and
//!    not on d4 or e5 between them. That steers the search and is no fact about
//!    lengths: without it the engine wins 0.2 plies later (1,000 starts);
//! 4. it has two ways to go, then one: 4 and 10 plies. The search sees the catch
//!    from here.
//!
//! The four steps set the order, and say roughly how many plies are left (`three`),
//! 6 too many on average. In the exam of lab/endings, with 25,000 nodes a move, that
//! wins 1.0 plies later than the shortest way. With a stage for each road that we hold it was 3.0, and the network
//! of champion 6 needs 0.7.
//!
//! Three pieces or more against a lone king, with men and a king: a run to the
//! crown until three kings stand, then Petrov's triangle. Won by method while the
//! lone king cannot stop it:
//!
//! 1. a king of ours keeps the main road and nothing hangs, now and a move
//!    later, whatever the lone king does;
//! 2. a king and two men only: the king does not stand on the main road ahead
//!    of its own man, which shuts it in, and the men are not both on one of
//!    three low lines or under it, where the lone king holds them both.
//!
//! With three pieces the way to the end is then 16 plies and 3 for each row the
//! men have to go, give or take 4, and it hardly matters where the kings stand
//! (shortest wins computed offline, without those of 9 plies or less). So the
//! score is the rows, at a higher price than that, or waiting looks as good as
//! crowning, and a little for the double roads that our kings hold meanwhile.
//!
//! Four pieces or more against a lone king, a king among them: won wherever the
//! lone king stands, the main road too. Of 3.9 million boards with four pieces where
//! nothing hangs and we are to move, 115 are not won, and most of these have a single
//! king and men on h4 g5 h6 (`HELD`): that is a draw, and the rule is silent there; with three pieces and the lone king on
//! that road, 6 of 7 are not (tables, offline). The spare piece saves time as well:
//! with the lone king to move a win takes about 11 plies with three kings and a man
//! and 14 with two kings and two men, and 19 to 43 with three pieces. So nothing is
//! given up for less than the catch, and nobody waits for the main road: `four`
//! counts the ways that the lone king has left, and the rows that the men have to go.
//! A row costs 4 plies with a single king, and half as much with every king more.
//!
//! With at most two squares left to go to the lone king is nearly caught, and the
//! search looks a ply further there (`hemmed`), as it does after a check in chess,
//! also where the network for endings is asked. Only a search that starts with a
//! lone king does: before, it matters more whether such an ending is reached than
//! how soon it is over.
//!
//! Kings against a lone man: won while the man is far from the crown. Every
//! quiet position is won by the tables when the man has 4 rows to go against
//! one king, 3 against two and 2 against three or more, each one less if the
//! kings move; nearer, it may crown and draw. This is what the catch of a king
//! leaves against a king and a man.
//!
//! Three or more kings against a king and one or two men: not always won, so
//! the network judges it, and two principles guide the kings:
//!
//! 1. push the king off its lines: every diagonal it can still go to safely
//!    counts for it, and every safe square on them;
//! 2. the shot: give a king so that they must take, and take the king or the
//!    men so that what is left is won by a principle above.
//!
//! Three kings against a king and a man on h8 (a1 for the other side): the man
//! shuts the main road, so its king can be driven off it. `ladder` has the
//! steps, `locked` the point of them: from f4, h4 and e7 a king is given on f6,
//! and the king that must take it stands on g7 behind its own man, lost to the
//! two that are left. Against any defence the next step is at most 9 plies
//! away, mostly 5 (tables, offline).
//!
//! Two kings and a man on c3 against a king and a man on a3 (f6 and h6 for the
//! other side): the win can take 29 of the 30 plies the rules allow, and the
//! long ones pass through one set-up, `gate`: kings on e5 and on f2 or b6. From
//! there it is at most 14 plies against any king (tables, offline). The search
//! takes the set-up for won when it can be reached in time, once in a game.

use crate::bitboard::{Bits, MAIN_ROAD, RANK_OF, square};
use crate::board::{Black, Board, Side, White};
use crate::eval::Evaluator;
use crate::eval::ends::{END, Ends};
use crate::movegen::{captures, has_capture, king_reach, man_quiets, quiets};
use crate::moves::{Move, MoveList};
use crate::score::{EVAL_LIMIT, HURRY, METHOD, per_ply};

/// One square, from its name.
const fn at(name: &[u8; 2]) -> u32 {
    1 << square((name[0] - b'a') as u32, (name[1] - b'1') as u32)
}

const fn set(names: &[&[u8; 2]]) -> u32 {
    let (mut m, mut i) = (0, 0);
    while i < names.len() {
        m |= at(names[i]);
        i += 1;
    }
    m
}

pub const DOUBLE_A7G1: u32 = set(&[b"a7", b"b6", b"c5", b"d4", b"e3", b"f2", b"g1"]);
pub const DOUBLE_B8H2: u32 = set(&[b"b8", b"c7", b"d6", b"e5", b"f4", b"g3", b"h2"]);
pub const TRIPLE_A3F8: u32 = set(&[b"a3", b"b4", b"c5", b"d6", b"e7", b"f8"]);
pub const TRIPLE_C1H6: u32 = set(&[b"c1", b"d2", b"e3", b"f4", b"g5", b"h6"]);
pub const KOSYAK: u32 = set(&[b"a5", b"b6", b"c7", b"d8", b"e1", b"f2", b"g3", b"h4", b"b4", b"c3", b"d2", b"e7", b"f6", b"g5"]);
/// All diagonals of two squares or more: the five roads, the four sides of the
/// kosyak, the short sides of the triple roads and the two at the corners.
const LINES: [u32; 13] = [
    MAIN_ROAD,
    DOUBLE_A7G1,
    DOUBLE_B8H2,
    TRIPLE_A3F8,
    TRIPLE_C1H6,
    set(&[b"a5", b"b6", b"c7", b"d8"]),
    set(&[b"e1", b"f2", b"g3", b"h4"]),
    set(&[b"a5", b"b4", b"c3", b"d2", b"e1"]),
    set(&[b"d8", b"e7", b"f6", b"g5", b"h4"]),
    set(&[b"a3", b"b2", b"c1"]),
    set(&[b"f8", b"g7", b"h6"]),
    set(&[b"a7", b"b8"]),
    set(&[b"g1", b"h2"]),
];
/// The only squares off the five roads.
pub const CORNERS: u32 = set(&[b"a5", b"d8", b"e1", b"h4"]);
/// Where a double road crosses a triple road.
pub const KEY: u32 = set(&[b"c5", b"d6", b"e3", b"f4"]);
/// Between the key squares. With three kings one of ours is better kept off them,
/// with a fourth piece it stands well.
const CENTRE: u32 = set(&[b"d4", b"e5"]);
/// Three kings or more against a lone king that they beat are worth this or more.
pub const WON: i32 = 5000;
/// The most squares that a king can go to.
const MOST_ROOM: i32 = 13;
/// The lone king is to move and every move of it is taken.
const CAUGHT: i32 = 6400;
/// A draw by principle: what `search::drawn_score` gives three kings against one.
pub const DRAWN: i32 = 18;
/// The same for two kings against one.
const PAIR_DRAWN: i32 = 9;
/// The half-moves of a run to the crown: at the end of it, and for every row to go
/// until three kings stand. More than it takes, so that crowning is never put off.
const RUN: i32 = 30;
const ROW: i32 = 6;
/// Three men that a lone king holds together with their only king: a draw, as a rule.
const HELD: u32 = set(&[b"h4", b"g5", b"h6"]);
/// The low lines, each with what lies under it: a5-e1, e1-h4, and d2-f4.
const LOW: [u32; 3] = [
    set(&[b"a5", b"b4", b"c3", b"d2", b"e1", b"a3", b"b2", b"c1", b"a1"]),
    set(&[b"e1", b"f2", b"g3", b"h4", b"g1", b"h2"]),
    set(&[b"d2", b"e3", b"f4", b"f2", b"g3"]),
];
/// Kings against a man far from the crown: as sure as a caught king, and the
/// man must move, so the search finds its capture.
const RUN_DOWN: i32 = CAUGHT;
/// The shot is there: three plies from such an ending, and less than having it.
const SHOT: i32 = CAUGHT - 200;
// Two men have at most 14 rows to go.
const _: () = assert!(within(RUN + 14 * ROW) > METHOD + 60 * per_ply(WON));
const _: () = assert!(CAUGHT < EVAL_LIMIT && within(MOST) >= WON);
// And `four` at most: all ways open, one king, and three men at the start.
const _: () = assert!(within(4 * 3 + 2 + 7 * (4 + 2 + 1)) >= WON);

/// An evaluator that plays some endings by method, or by a network of their own.
#[derive(Debug)]
pub struct Endgame<E> {
    eval: E,
    /// Whether the principles are used.
    on: bool,
    ends: Option<Box<Ends>>,
    /// The boards of at most so many pieces are for `ends`: 0 without it.
    most: u32,
    /// The same in this search: 0 if it is one by Petrov's triangle.
    few: u32,
    /// Which searches ask `ends`.
    who: Who,
    /// Whether this search is about the catch of a lone king.
    chase: bool,
}

/// Which searches ask the network for endings.
#[derive(Clone, Copy, Debug)]
pub struct Who {
    /// Not that of a side with three kings against a lone king: it plays by the
    /// triangle.
    pub by_triangle: bool,
    /// Only those of the weaker side of an ending,
    pub weaker: bool,
    /// and all others, once the root has few enough pieces: also where no side is the
    /// weaker one, as with three men against a king, which either may win.
    pub stronger: bool,
}

impl Who {
    /// Whether a search of `S` from `root` asks a network for boards of at most
    /// `most` pieces.
    pub fn asks<S: Side>(self, root: &Board, most: u32) -> bool {
        let stronger = || self.stronger && root.piece_count() <= most;
        !(self.by_triangle && triangle::<S>(root)) && (!self.weaker || weaker::<S>(root) || stronger())
    }
}

impl<E> Endgame<E> {
    pub fn new(eval: E, on: bool) -> Endgame<E> {
        let who = Who { by_triangle: false, weaker: false, stronger: false };
        Endgame { eval, on, ends: None, most: 0, few: 0, who, chase: false }
    }

    #[cfg(feature = "visited")]
    pub(crate) fn inner(&mut self) -> &mut E {
        &mut self.eval
    }

    /// With a network for the endings of at most `most` pieces, which then need
    /// no principle, in the searches that `who` says.
    pub fn with_ends(self, ends: Ends, most: u32, who: Who) -> Endgame<E> {
        let who = Who { by_triangle: who.by_triangle && self.on, ..who };
        Endgame { ends: Some(Box::new(ends)), most, few: most, who, ..self }
    }
}

impl<E: Evaluator> Evaluator for Endgame<E> {
    #[inline(always)]
    fn evaluate<S: Side>(&mut self, b: &Board, ply: usize) -> i32 {
        if self.measured(b)
            && let Some(ends) = &mut self.ends
        {
            return ends.evaluate::<S>(b, ply);
        }
        if !self.on {
            return self.eval.evaluate::<S>(b, ply);
        }
        // In here, so that `Cached` keeps what the principles say: they try many
        // moves, and were an eighth of the time in endings.
        self.eval.judged::<S>(b, ply, || principle::<S>(b), |score| if hunted(b) { score + guide::<S>(b) } else { score })
    }

    #[inline(always)]
    fn note<S: Side>(&mut self, b: &Board) {
        self.eval.note::<S>(b);
    }

    #[inline(always)]
    fn prepare<S: Side>(&self, b: &Board) {
        match &self.ends {
            Some(ends) if self.measured(b) => ends.prepare::<S>(b),
            _ => self.eval.prepare::<S>(b),
        }
    }

    fn begin<S: Side>(&mut self, root: &Board) {
        let asked = self.who.asks::<S>(root, self.most);
        self.few = if asked { self.most } else { 0 };
        self.chase = self.on && (lone::<S>(root) || lone::<S::Opp>(root));
    }

    fn everywhere(&mut self) {
        self.few = self.most;
    }

    #[inline(always)]
    fn measured(&self, b: &Board) -> bool {
        b.piece_count() <= self.few
    }

    #[inline(always)]
    fn fades(&self) -> bool {
        self.on
    }

    #[inline(always)]
    fn careful<S: Side>(&self, b: &Board) -> bool {
        self.on && (known(b) || escorted(b))
    }

    #[inline(always)]
    fn hemmed<S: Side>(&self, b: &Board) -> bool {
        self.chase && lone::<S>(b) && few_ways::<S>(b)
    }

    #[inline(always)]
    fn stubborn<S: Side>(&self, root: &Board) -> bool {
        self.on && weaker::<S>(root)
    }

    #[inline(always)]
    fn proved<S: Side>(&self, b: &Board) -> Option<i32> {
        (self.on && !self.measured(b) && locked::<S>(b)).then_some(SHOT)
    }

    #[inline(always)]
    fn goal<S: Side>(&self, b: &Board) -> bool {
        self.on && !self.measured(b) && gate::<S>(b)
    }
}

/// Whether a principle knows the material: two kings or more against a lone
/// king, or kings against a lone man. A few bit operations, as it is asked at
/// every node.
#[inline(always)]
fn known(b: &Board) -> bool {
    let (white, black) = (b.white.count_ones(), b.black.count_ones());
    let kings = |p: u32| p & !b.kings == 0;
    if white == 1 && black == 1 {
        return b.kings.count_ones() == 1;
    }
    white.min(black) == 1 && white.max(black) >= 2 && if white == 1 { kings(b.black) } else { kings(b.white) }
}

/// Whether `S` has three kings or more against a lone king, and no man.
pub fn triangle<S: Side>(b: &Board) -> bool {
    b.occupied() == b.kings && b.own::<S>().count_ones() >= 3 && b.enemy::<S>().count_ones() == 1
}

/// Up to so many pieces the weaker side of an ending is `stubborn`: as many as
/// the tables of the examiner have.
const FEW: u32 = 6;

/// Whether `S` is the weaker side of an ending, a king counted as three men.
pub fn weaker<S: Side>(b: &Board) -> bool {
    let worth = |p: u32| p.count_ones() + 2 * (p & b.kings).count_ones();
    b.piece_count() <= FEW && worth(b.own::<S>()) < worth(b.enemy::<S>())
}

/// Men and a king, three pieces or more, against a lone king.
#[inline(always)]
fn escorted(b: &Board) -> bool {
    let (white, black) = (b.white.count_ones(), b.black.count_ones());
    let (many, lone) = if white == 1 { (b.black, b.white) } else { (b.white, b.black) };
    white.min(black) == 1 && white.max(black) >= 3 && lone & b.kings != 0 && many & b.kings != 0 && many & !b.kings != 0
}

/// Whether `S` has a king and nothing else, against three pieces or more with a
/// king.
#[inline(always)]
fn lone<S: Side>(b: &Board) -> bool {
    let (own, enemy) = (b.own::<S>(), b.enemy::<S>());
    own.count_ones() == 1 && own & b.kings != 0 && enemy.count_ones() >= 3 && enemy & b.kings != 0
}

/// Whether the lone king of `S` has at most two squares to go to where it is not
/// taken at once: the catch is near, and hangs on every move.
#[inline(never)]
fn few_ways<S: Side>(b: &Board) -> bool {
    let b = if S::WHITE { b.flipped() } else { *b };
    let mut safe =
        Bits(king_reach(b.black.trailing_zeros(), b.occupied())).filter(|&to| !has_capture::<White>(&with_king(&b, to)));
    safe.nth(2).is_none()
}

/// Three kings or more against a king and one or two men: not always won, as
/// a man can run to the crown or shield its king, so the network judges it,
/// and the guide shows the way to the catch.
#[inline(always)]
fn hunted(b: &Board) -> bool {
    let kings = |p: u32| p & !b.kings == 0 && p.count_ones() >= 3;
    let king_and_men = |p: u32| (p & b.kings).count_ones() == 1 && (2..=3).contains(&p.count_ones());
    (kings(b.white) && king_and_men(b.black)) || (kings(b.black) && king_and_men(b.white))
}

/// The guide for the side to move `S` in a `hunted` ending.
#[inline(never)]
fn guide<S: Side>(b: &Board) -> i32 {
    if b.own::<S>() & !b.kings == 0 { guidance::<S>(b) } else { -guidance::<S::Opp>(b) }
}

/// For the side `T` with the kings: how far the enemy king is pushed off its
/// lines, the men left where they stand.
fn guidance<T: Side>(b: &Board) -> i32 {
    if let Some(step) = ladder::<T>(b) {
        return RUNG * step;
    }
    let (kings, enemy) = (b.own::<T>(), b.enemy::<T>());
    let lone = enemy & b.kings;
    let safe = |to: u32| {
        let here = 1 << to;
        let after = if T::WHITE {
            Board { white: kings, black: here | (enemy & !lone), kings: kings | here }
        } else {
            Board { white: here | (enemy & !lone), black: kings, kings: kings | here }
        };
        !has_capture::<T>(&after)
    };
    let free = Bits(king_reach(lone.trailing_zeros(), b.occupied())).filter(|&to| safe(to)).fold(0, |m, to| m | 1u32 << to);
    let lines = LINES.iter().filter(|&&line| line & free != 0).count() as i32;
    let room = free.count_ones() as i32;
    GUIDE - GUIDE_LINE * lines + GUIDE_ROOM * (MOST_ROOM - room).max(0)
}

/// The key set-up of `T` with two kings and a man on c3 against a king and a
/// man on a3: the kings on e5 and on f2 or b6.
#[inline(always)]
pub fn gate<T: Side>(b: &Board) -> bool {
    b.piece_count() == 5 && b.kings.count_ones() == 3 && gated::<T>(b)
}

#[inline(never)]
fn gated<T: Side>(b: &Board) -> bool {
    let b = if T::WHITE { *b } else { b.flipped() };
    let kings = b.white & b.kings;
    b.white & !b.kings == at(b"c3")
        && b.black & !b.kings == at(b"a3")
        && (kings == const { set(&[b"e5", b"f2"]) } || kings == const { set(&[b"e5", b"b6"]) })
}

/// For every step of the `ladder`.
const RUNG: i32 = 60;
const CORNER: u32 = at(b"h8");
/// The squares next to the man in the corner, on the lines that cross the road.
const BESIDE: u32 = set(&[b"h6", b"f8"]);

/// The steps against a king and a single man on h8, for the side `T` with the
/// kings: the gate, the full gate, the press, the main road, a king beside the
/// man, the clamp with f6. `None` for any other man.
fn ladder<T: Side>(b: &Board) -> Option<i32> {
    let b = if T::WHITE { *b } else { b.flipped() };
    if b.black & !b.kings != CORNER {
        return None;
    }
    let (kings, lone) = (b.white, b.black & b.kings);
    let any = |squares: u32| kings & squares != 0;
    let all = |squares: u32| kings & squares == squares;
    let beside = any(BESIDE);
    Some(if lone & MAIN_ROAD == 0 && any(MAIN_ROAD) {
        4 + beside as i32 + (beside && any(at(b"f6"))) as i32
    } else if beside {
        0
    } else if all(const { set(&[b"f4", b"h4", b"e7"]) }) || all(const { set(&[b"d6", b"d8", b"g5"]) }) {
        3
    } else if all(const { set(&[b"f4", b"h4"]) }) && any(const { set(&[b"a3", b"b4", b"c5", b"d6"]) })
        || all(const { set(&[b"d6", b"d8"]) }) && any(const { set(&[b"c1", b"d2", b"e3", b"f4"]) })
    {
        2
    } else {
        (any(const { set(&[b"d8", b"h4"]) }) && any(DOUBLE_B8H2 & !MAIN_ROAD)) as i32
    })
}

/// Two kings, to move, against a king on g7 behind its own man on h8: won with
/// a king on e7 and one on c1-f4, or on g5 and a3-d6 (tables, offline, no
/// exception). It takes nine plies to see, so the search takes it as decided.
#[inline(always)]
fn locked<S: Side>(b: &Board) -> bool {
    if b.piece_count() != 4 {
        return false;
    }
    let b = if S::WHITE { *b } else { b.flipped() };
    let pair = |guard: u32, line: u32| b.white & guard != 0 && b.white & line != 0;
    b.white & !b.kings == 0
        && b.black == at(b"g7") | CORNER
        && b.black & b.kings == at(b"g7")
        && (pair(at(b"e7"), const { set(&[b"c1", b"d2", b"e3", b"f4"]) })
            || pair(at(b"g5"), const { set(&[b"a3", b"b4", b"c5", b"d6"]) }))
}

/// A line the enemy king has lost, and a square of room. In the men exam (three
/// kings against king and man, hard starts, 25k nodes) no guide won 60%,
/// Petrov's roads and the room 65%, the lines and the room 75%, and with the
/// shot 87%; roads on top of that did worse.
const GUIDE_LINE: i32 = 32;
const GUIDE_ROOM: i32 = 4;
/// Keeps a won ending above a drawn one however many lines are left.
const GUIDE: i32 = 120;

/// The shot in a `hunted` ending, for the side to move `S`: it has one, or it
/// has the lone king and every move of it loses at once.
#[inline(never)]
fn shooting<S: Side>(b: &Board) -> Option<i32> {
    let mut list = MoveList::new();
    quiets::<S>(b, &mut list);
    if b.own::<S>() & !b.kings == 0 && b.own::<S>().count_ones() >= 3 {
        let hit = |&m: &Move| {
            let after = b.make::<S>(m);
            if !has_capture::<S::Opp>(&after) {
                return false;
            }
            let mut replies = MoveList::new();
            captures::<S::Opp>(&after, &mut replies);
            replies.iter().all(|&r| takes_and_wins::<S>(&after.make::<S::Opp>(r)))
        };
        list.iter().any(hit).then_some(SHOT)
    } else {
        list.iter().all(|&m| takes_and_wins::<S::Opp>(&b.make::<S>(m))).then_some(-SHOT)
    }
}

/// Whether `T` can take so that nothing is left, or an ending won by principle
/// in which nothing of ours hangs.
fn takes_and_wins<T: Side>(b: &Board) -> bool {
    if !has_capture::<T>(b) {
        return false;
    }
    let mut list = MoveList::new();
    captures::<T>(b, &mut list);
    list.iter().any(|&m| {
        let left = b.make::<T>(m);
        left.enemy::<T>() == 0
            || known(&left) && !has_capture::<T::Opp>(&left) && recognise::<T::Opp>(&left).is_some_and(|score| score <= -WON)
    })
}

/// The score by principle for the side to move `S`, `None` for any other
/// material.
#[inline(always)]
pub fn principle<S: Side>(b: &Board) -> Option<i32> {
    if locked::<S>(b) {
        Some(SHOT)
    } else if known(b) {
        recognise::<S>(b)
    } else if hunted(b) {
        shooting::<S>(b)
    } else if escorted(b) {
        let strong = b.enemy::<S>().count_ones() == 1;
        // White is the side with the men.
        let score = if strong == S::WHITE { run(b, strong) } else { run(&b.flipped(), strong) };
        if strong { score } else { score.map(|s| -s) }
    } else {
        None
    }
}

#[inline(never)]
fn recognise<S: Side>(b: &Board) -> Option<i32> {
    let (own, enemy) = (b.own::<S>(), b.enemy::<S>());
    let lone_king = |p: u32| p.count_ones() == 1 && p & b.kings == p;
    let lone_man = |p: u32| p.count_ones() == 1 && p & b.kings == 0;
    let kings = |p: u32, n: u32| p & !b.kings == 0 && p.count_ones() >= n;
    if lone_man(enemy) && kings(own, 1) {
        far::<S>(b, true).then_some(RUN_DOWN)
    } else if lone_man(own) && kings(enemy, 1) {
        far::<S::Opp>(b, false).then_some(-RUN_DOWN)
    } else if lone_king(enemy) && kings(own, 3) {
        petrov::<S>(b, true)
    } else if lone_king(own) && kings(enemy, 3) {
        petrov::<S::Opp>(b, false).map(|s| -s)
    } else if lone_king(enemy) && kings(own, 2) {
        Some(pair::<S>(b, true))
    } else if lone_king(own) && kings(enemy, 2) {
        Some(-pair::<S::Opp>(b, false))
    } else {
        None
    }
}

/// Whether the lone man of the side against `T` is too far from the crown to
/// save the game (see the module's note: tables, offline, no exception).
fn far<T: Side>(b: &Board, kings_to_move: bool) -> bool {
    let rank = RANK_OF[b.enemy::<T>().trailing_zeros() as usize] as u32;
    // Black men crown on the first row, White men on the eighth.
    let rows = if T::WHITE { rank } else { 7 - rank };
    let need = match b.own::<T>().count_ones() {
        1 => 4,
        2 => 3,
        _ => 2,
    };
    rows >= need - kings_to_move as u32
}

/// The catch: a quiet move of `T` after which the lone king must take, and is
/// taken wherever it lands.
fn shot<T: Side>(b: &Board) -> bool {
    let mut list = MoveList::new();
    quiets::<T>(b, &mut list);
    list.iter().any(|&m| {
        let after = b.make::<T>(m);
        let mut replies = MoveList::new();
        captures::<T::Opp>(&after, &mut replies) && replies.iter().all(|&r| has_capture::<T>(&after.make::<T::Opp>(r)))
    })
}

/// Whether every move of the lone king lands where it is taken.
fn cornered<T: Side>(b: &Board) -> bool {
    let (kings, lone) = (b.own::<T>(), b.enemy::<T>());
    Bits(king_reach(lone.trailing_zeros(), b.occupied())).all(|to| {
        let here = 1 << to;
        let after = if T::WHITE {
            Board { white: kings, black: here, kings: kings | here }
        } else {
            Board { white: here, black: kings, kings: kings | here }
        };
        has_capture::<T>(&after)
    })
}

/// Two kings against one: a draw (five-move rule) unless it is caught now.
fn pair<T: Side>(b: &Board, strong_to_move: bool) -> i32 {
    let caught = if strong_to_move { shot::<T>(b) } else { cornered::<T>(b) };
    if caught { CAUGHT } else { PAIR_DRAWN }
}

/// What a win by method is worth that takes so many half-moves, as in `ends`.
const fn within(plies: i32) -> i32 {
    END - HURRY * plies
}

/// The half-moves that `three` says at most.
const MOST: i32 = 34;

/// Three kings against a lone king that can go to the squares `free`: the
/// half-moves to the end, about.
fn three(kings: u32, lone: u32, free: u32) -> i32 {
    if kings & MAIN_ROAD == 0 || lone & MAIN_ROAD != 0 {
        return 26;
    }
    let ways = match free.count_ones() {
        1 => 10,
        2 => 4,
        _ => 0,
    };
    20 + 6 * crossed(free) - 3 * (kings & KEY).count_ones() as i32 + 2 * (kings & CENTRE != 0) as i32 - ways
}

/// How many double roads the lone king can go to.
fn crossed(free: u32) -> i32 {
    (free & DOUBLE_A7G1 != 0) as i32 + (free & DOUBLE_B8H2 != 0) as i32
}

/// Four pieces or more, a king among them, against a lone king that can go to
/// the squares `free`: a win by method, by the half-moves to the end, about.
fn four(kings: u32, men: u32, lone: u32, free: u32) -> i32 {
    let road = (kings & MAIN_ROAD != 0 && lone & MAIN_ROAD == 0) as i32;
    let net = 4 * free.count_ones().min(3) as i32 + crossed(free) - 2 * road - 2 * (kings & CENTRE != 0) as i32;
    // The men run one after the other, and each finds a king more.
    let mut rows = [0; 12];
    Bits(men).zip(&mut rows).for_each(|(man, rows)| *rows = 7 - RANK_OF[man as usize] as i32);
    rows[..men.count_ones() as usize].sort_unstable();
    let run: i32 = (kings.count_ones()..).zip(rows).map(|(kings, rows)| rows * (4 >> (kings - 1))).sum();
    within((net + run).max(4))
}

/// The rows that the two leading men have to go, 7 for one that is not there.
fn leading(men: u32) -> (i32, i32) {
    Bits(men)
        .map(|man| 7 - RANK_OF[man as usize] as i32)
        .fold((7, 7), |(first, second), rows| if rows < first { (rows, first) } else { (first, second.min(rows)) })
}

/// The run of White's men to the crown against a lone king, from White's point
/// of view: a win by method, or `None` if the lone king may stop it.
#[inline(never)]
fn run(b: &Board, strong_to_move: bool) -> Option<i32> {
    let (kings, men) = (b.white & b.kings, b.white & !b.kings);
    let reach = king_reach(b.black.trailing_zeros(), b.occupied());
    let free = Bits(reach).filter(|&to| !has_capture::<White>(&with_king(b, to))).fold(0, |m, to| m | 1u32 << to);
    if if strong_to_move { shot::<White>(b) } else { free == 0 } {
        return Some(CAUGHT);
    }
    if b.white.count_ones() >= 4 {
        if kings.count_ones() == 1 && men == HELD {
            return None;
        }
        return Some(four(kings, men, b.black, free));
    }
    if kings.count_ones() == 1 && men.count_ones() == 2 {
        let ahead = |man: u32| Bits(kings & MAIN_ROAD).any(|king| RANK_OF[king as usize] > RANK_OF[man as usize]);
        if Bits(men & MAIN_ROAD).any(ahead) || LOW.iter().any(|&low| men & !low == 0) {
            return None;
        }
    }
    if !if strong_to_move { keeps(b, true) } else { lasts(b, true) } {
        return None;
    }
    let (first, second) = leading(men);
    let rows = if kings.count_ones() == 1 { first + second } else { first };
    // The kings do not wait for it: they take the roads.
    let held = |line: u32| (kings & line != 0 && b.black & line == 0) as i32;
    let roads = held(DOUBLE_A7G1) + held(DOUBLE_B8H2);
    Some(within(RUN + ROW * rows - 2 * roads))
}

/// The board with Black's lone king on another square.
fn with_king(b: &Board, to: u32) -> Board {
    Board { white: b.white, black: 1 << to, kings: b.white & b.kings | 1 << to }
}

/// Whether White, to move, has a quiet move that leaves a king of it on the
/// main road and nothing hanging, and if `again`, for one round more.
fn keeps(b: &Board, again: bool) -> bool {
    let firm = |b: &Board| b.white & b.kings & MAIN_ROAD != 0 && !has_capture::<Black>(b);
    // It hardly ever has no such move then.
    if !again && firm(b) {
        return true;
    }
    let suits = |after: &Board| firm(after) && (!again || lasts(after, false));
    // Mostly one of the first moves will do, so the kings' are not listed.
    let mut men = MoveList::new();
    man_quiets::<White>(b, &mut men);
    let kings = b.white & b.kings;
    men.iter().any(|&m| suits(&b.make::<White>(m)))
        || Bits(kings).any(|from| {
            let left = 1u32 << from;
            let road = if kings & !left & MAIN_ROAD != 0 { !0 } else { MAIN_ROAD };
            Bits(king_reach(from, b.occupied()) & road)
                .any(|to| suits(&Board { white: b.white ^ left | 1 << to, black: b.black, kings: b.kings ^ left | 1 << to }))
        })
}

/// The same with the lone king to move.
fn lasts(b: &Board, again: bool) -> bool {
    Bits(king_reach(b.black.trailing_zeros(), b.occupied())).all(|to| {
        let after = with_king(b, to);
        has_capture::<White>(&after) || keeps(&after, again)
    })
}

/// Petrov's triangle for the side `T` with the kings, from its point of view.
fn petrov<T: Side>(b: &Board, strong_to_move: bool) -> Option<i32> {
    let (kings, lone) = (b.own::<T>(), b.enemy::<T>());
    let occ = b.occupied();
    let from = lone.trailing_zeros();
    // Whether the lone king could stand on `to` without being taken at once.
    let safe = |to: u32| {
        let here = 1 << to;
        let after = if T::WHITE {
            Board { white: kings, black: here, kings: kings | here }
        } else {
            Board { white: here, black: kings, kings: kings | here }
        };
        !has_capture::<T>(&after)
    };
    let reach = king_reach(from, occ);
    // The catch comes before every other principle.
    let free = Bits(reach).filter(|&to| safe(to)).fold(0, |m, to| m | 1u32 << to);
    if if strong_to_move { shot::<T>(b) } else { free == 0 } {
        return Some(CAUGHT);
    }
    // A lone king holds the main road against three pieces (five-move rule)
    // while no king of ours stands on it and it can go to a safe square of
    // it; when we are to move, it must already stand there. One that must
    // leave the road is lost. Four kings take it off the road in at most
    // nine plies (tables, offline).
    if kings.count_ones() > 3 {
        return Some(four(kings, 0, lone, free));
    }
    let ours = kings & MAIN_ROAD != 0;
    let holds = !ours && (!strong_to_move || lone & MAIN_ROAD != 0) && Bits(reach & MAIN_ROAD).any(safe);
    if holds {
        return Some(DRAWN);
    }
    Some(within(three(kings, lone, free)))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::board::Position;

    #[test]
    fn masks() {
        assert_eq!(DOUBLE_A7G1, 0x8112_2440);
        assert_eq!(DOUBLE_B8H2, 0x0224_4881);
        assert_eq!(TRIPLE_A3F8, 0x0000_03F0);
        assert_eq!(TRIPLE_C1H6, 0x0FC0_0000);
        assert_eq!(KOSYAK, 0x448F_F122);
        assert_eq!(CORNERS, 0x0009_9000);
        assert_eq!(KEY, 0x0300_00C0);
        assert_eq!(!(MAIN_ROAD | DOUBLE_A7G1 | DOUBLE_B8H2 | TRIPLE_A3F8 | TRIPLE_C1H6), CORNERS);
    }

    /// Won by method whenever a king of ours stands on the main road, also
    /// before it does; found wrong by the tables, offline.
    #[test]
    fn the_road_is_ours_or_held() {
        let score = |fen: &str| {
            let p: Position = fen.parse().unwrap();
            if p.side == crate::Color::White { principle::<White>(&p.board) } else { principle::<Black>(&p.board) }.unwrap()
        };
        for fen in ["W:WKf6,Kg7,Kd4:BKe5", "W:WKe5,Kf6,Kg7:BKh8", "W:WKc5,Kf4,Kd2:BKa5", "W:WKh8,Ka1,Kd2:BKd8"] {
            assert!(score(fen) >= WON, "{fen}");
        }
        for fen in ["B:WKe5,Ka1,Kc3:BKa3", "B:WKf6,Kg7,Kh8:BKe5"] {
            assert!(score(fen) <= -WON, "{fen}");
        }
        // Nothing of ours on the road, and the lone king on it or going there.
        assert_eq!(score("W:WKc5,Kf4,Kd2:BKd4"), DRAWN);
        assert_eq!(score("B:WKc5,Kf4,Kd2:BKd4"), -DRAWN);
    }

    #[test]
    fn only_the_weaker_side_of_an_ending_is_stubborn() {
        let stubborn = |on: bool, fen: &str| {
            let p: Position = fen.parse().unwrap();
            let e = Endgame::new(crate::eval::hce::Handcrafted, on);
            (e.stubborn::<White>(&p.board), e.stubborn::<Black>(&p.board))
        };
        assert_eq!(stubborn(true, "B:WKa1,Kc1,c3:BKh4,h6"), (false, true));
        assert_eq!(stubborn(true, "B:WKa1,c3:BKh4,Kd8,h6"), (true, false));
        assert_eq!(stubborn(true, "B:WKa1,c3:BKh4,h6"), (false, false));
        assert_eq!(stubborn(false, "B:WKa1,Kc1,c3:BKh4,h6"), (false, false));
        // Seven pieces are too many.
        assert_eq!(stubborn(true, "B:WKa1,Kc1,c3,e3:BKh4,h6,f8"), (false, false));
    }

    #[test]
    fn colours_are_symmetric() {
        for fen in ["W:WKh8,Ka1,Kd2:BKd8", "B:WKc3,Kc5,Kf4:BKh4", "W:WKb2,Kc5,Kf4:BKg7"] {
            let p: Position = fen.parse().unwrap();
            let f = p.board.flipped();
            assert_eq!(principle::<White>(&p.board), principle::<Black>(&f), "{fen}");
            assert_eq!(principle::<Black>(&p.board), principle::<White>(&f), "{fen}");
        }
    }

    #[test]
    fn kings_run_a_far_man_down() {
        let score = |fen: &str| {
            let p: Position = fen.parse().unwrap();
            if p.side == crate::Color::White { principle::<White>(&p.board) } else { principle::<Black>(&p.board) }
        };
        // Two kings: 2 rows to go are enough if they move, 3 if the man moves.
        assert_eq!(score("W:WKa1,Kh8:Bd4"), Some(RUN_DOWN)); // d4: 3 rows from the crown
        assert_eq!(score("B:WKa1,Kh8:Bd4"), Some(-RUN_DOWN));
        assert_eq!(score("W:WKa1,Kh8:Bc3"), Some(RUN_DOWN));
        assert_eq!(score("B:WKa1,Kh8:Bc3"), None);
        assert_eq!(score("W:WKa1,Kh8:Bd2"), None);
        // Three kings: 1 row if they move, 2 if the man moves.
        assert_eq!(score("W:WKa1,Kh8,Ka7:Bd2"), Some(RUN_DOWN));
        assert_eq!(score("B:WKa1,Kh8,Ka7:Bd2"), None);
        assert_eq!(score("B:WKa1,Kh8,Ka7:Bc3"), Some(-RUN_DOWN));
        // White's man runs the other way.
        assert_eq!(score("B:We5:BKa1,Kh8"), Some(RUN_DOWN)); // e5: 3 rows from White's crown
        assert_eq!(score("B:We7:BKa1,Kh8"), None);
        // With a king beside the men, no principle: the network judges, guided.
        assert_eq!(score("W:WKa1,Kh8,Kc7:BKa5,a7"), None);
    }

    #[test]
    fn every_line_is_a_diagonal() {
        // Every square is on two lines, but a1 and h8 on one.
        for (sq, rank) in RANK_OF.iter().enumerate() {
            let lines = LINES.iter().filter(|&&l| l & 1 << sq != 0).count();
            assert_eq!(lines, if MAIN_ROAD & 1 << sq != 0 && [0, 7].contains(rank) { 1 } else { 2 }, "{sq}");
        }
    }

    #[test]
    fn the_guide_pushes_the_king_off_its_lines() {
        let guided = |fen: &str| {
            let p: Position = fen.parse().unwrap();
            assert!(hunted(&p.board), "{fen}");
            assert_eq!(guide::<Black>(&p.board), -guide::<White>(&p.board), "{fen}");
            assert_eq!(guide::<Black>(&p.board.flipped()), guide::<White>(&p.board), "{fen}");
            guide::<White>(&p.board)
        };
        // From W:WKa3,Kd6,Ke3:BKa5,a7: the black king is kept in the corner d8, or it is let out to e1.
        let held = guided("B:WKb2,Ka5,Kd6:BKd8,a7");
        let loose = guided("B:WKe3,Ke5,Ke7:BKe1,a7");
        assert!(held > loose, "{held} {loose}");
    }

    #[test]
    fn the_shot_is_seen() {
        let score = |fen: &str| {
            let p: Position = fen.parse().unwrap();
            let f = p.board.flipped();
            let (ours, theirs) = if p.side == crate::Color::White {
                (principle::<White>(&p.board), principle::<Black>(&f))
            } else {
                (principle::<Black>(&p.board), principle::<White>(&f))
            };
            assert_eq!(ours, theirs, "{fen}");
            ours
        };
        // 1. d6-c7! d8:b6 2. a5:c7, and the man alone is run down.
        assert_eq!(score("W:WKb2,Ka5,Kd6:BKd8,a7"), Some(SHOT));
        // The man b4 can be taken, but then the king takes b2.
        assert_eq!(score("B:WKb2,Kc3,Kd4:BKa1,a5"), None);
        // The same as the first without the king on a5.
        assert_eq!(score("W:WKb2,Kd2,Kd6:BKa5,a7"), None);
    }

    #[test]
    fn the_men_run_while_the_road_is_ours() {
        let score = |fen: &str| {
            let p: Position = fen.parse().unwrap();
            let f = p.board.flipped();
            let (ours, theirs) = if p.side == crate::Color::White {
                (principle::<White>(&p.board), principle::<Black>(&f))
            } else {
                (principle::<Black>(&p.board).map(|s| -s), principle::<White>(&f).map(|s| -s))
            };
            assert_eq!(ours, theirs, "{fen}");
            ours
        };
        // A won ending in which the score did not move for 15 moves: every row
        // gone is a step up, and so is each crown.
        let way = [
            "B:Wh2,Ka1,a3:BKf8", "B:Wg3,Ka1,a3:BKf8", "B:Wg3,Ka1,a5:BKf8", "B:Wg3,Ka1,b6:BKf8", "B:Wg3,Ka1,a7:BKf8",
            "B:Wg3,Ka1,Kb8:BKf8", "B:Wh4,Ka1,Kb8:BKf8", "B:Wh6,Ka1,Kb8:BKc1", "B:Wg7,Ka1,Kb8:BKc1", "B:WKh8,Ka1,Kb8:BKc1",
        ];
        for (fen, next) in way.iter().zip(&way[1..]) {
            let (before, after) = (score(fen).unwrap(), score(next).unwrap());
            assert!(METHOD < before && before < after && after < CAUGHT, "{fen} {before}, {next} {after}");
        }
        assert!(WON <= score(way[9]).unwrap());
        // Drawn by the tables: both men held on e1-h4, the king shut in by its
        // man, the road lost, a man lost.
        for fen in ["B:WKa1,g1,h2:BKd8", "B:Wf6,Kh8,d2:BKf8", "B:WKb8,a3,f4:BKa1", "B:WKg7,c5,d4:BKc1"] {
            assert_eq!(score(fen), None, "{fen}");
        }
    }

    #[test]
    fn one_king_stops_a_man_with_four_rows_to_go() {
        let score = |fen: &str| {
            let p: crate::board::Position = fen.parse().unwrap();
            if p.side == crate::board::Color::White { principle::<White>(&p.board) } else { principle::<Black>(&p.board) }
        };
        assert_eq!(score("W:WKa1:Bh4"), Some(RUN_DOWN));
        assert_eq!(score("W:WKa1:Bg3"), None);
        assert_eq!(score("B:WKa1:Bg5"), Some(-RUN_DOWN));
        assert_eq!(score("B:WKa1:Bh4"), None);
        assert_eq!(score("B:Wa5:BKh8"), Some(RUN_DOWN));
    }

    #[test]
    fn the_gate_is_the_set_up_of_either_side() {
        let gate = |fen: &str| {
            let b = fen.parse::<crate::board::Position>().unwrap().board;
            (super::gate::<White>(&b), super::gate::<Black>(&b))
        };
        assert_eq!(gate("B:WKe5,Kf2,c3:BKh8,a3"), (true, false));
        assert_eq!(gate("B:WKe5,Kb6,c3:BKd8,a3"), (true, false));
        assert_eq!(gate("W:WKa1,h6:BKd4,Kc7,f6"), (false, true));
        for fen in ["B:WKe5,Kg1,c3:BKh8,a3", "B:WKe5,Kf2,c3:BKh8,a5", "B:WKe5,Kf2,c3:Bh8,a3", "B:WKe5,Kf2,c3:BKh8,Kd8,a3"] {
            assert_eq!(gate(fen), (false, false), "{fen}");
        }
    }

    #[test]
    fn a_king_behind_its_own_man_in_the_corner_is_locked_in() {
        let locked = |fen: &str| {
            let p: crate::board::Position = fen.parse().unwrap();
            if p.side == crate::board::Color::White { super::locked::<White>(&p.board) } else { super::locked::<Black>(&p.board) }
        };
        for fen in ["W:WKf4,Ke7:BKg7,h8", "W:WKc1,Ke7:BKg7,h8", "W:WKg5,Ka3:BKg7,h8", "B:WKb2,a1:BKc5,Kd2"] {
            assert!(locked(fen), "{fen}");
        }
        for fen in ["B:WKf4,Ke7:BKg7,h8", "W:WKf4,Kd8:BKg7,h8", "W:WKf4,Ke7:BKf6,h8", "W:WKf4,Ke7,Ka1:BKg7,h8"] {
            assert!(!locked(fen), "{fen}");
        }
    }

    #[test]
    fn the_ladder_drives_the_king_off_the_road_its_own_man_shuts() {
        let step = |fen: &str| ladder::<White>(&fen.parse::<crate::board::Position>().unwrap().board);
        assert_eq!(step("W:WKa1,Kc1,Ke1:BKb4,h6"), None);
        let steps = [
            "Kf4,Ke1,Kc1:BKa1", "Kg3,Kh4,Ka7:BKa1", "Kf4,Kh4,Kd6:BKa1", "Kf4,Kh4,Ke7:BKa1", "Ka1,Kc1,Ke1:BKb8",
            "Ka1,Kh6,Ke1:BKb8", "Kf6,Kh6,Ke1:BKb8",
        ];
        for (i, men) in steps.iter().enumerate() {
            assert_eq!(step(&format!("B:W{men},h8")), Some(i as i32), "{men}");
        }
    }

    /// What the principles say for White, whoever is to move, and the same with the
    /// colours changed.
    fn for_white(fen: &str) -> Option<i32> {
        let p: Position = fen.parse().unwrap();
        let f = p.board.flipped();
        let (own, other) = if p.side == crate::Color::White {
            (principle::<White>(&p.board), principle::<Black>(&f))
        } else {
            (principle::<Black>(&p.board).map(|s| -s), principle::<White>(&f).map(|s| -s))
        };
        assert_eq!(own, other, "{fen}");
        own
    }

    /// Four pieces need no main road, three do.
    #[test]
    fn a_spare_piece_wins_wherever_the_lone_king_stands() {
        for (four, three) in [("W:WKc5,Kf4,Kd2,a3:BKe5", "W:WKc5,Kf4,Kd2:BKe5"), ("B:WKg1,Kc1,a3,c3:BKh8", "B:WKg1,Kc1,a3:BKh8")]
        {
            assert!(for_white(four).unwrap() > METHOD + 60 * per_ply(WON), "{four}");
            assert!(for_white(three).is_none_or(|score| score <= DRAWN), "{three}");
        }
        // Men alone: no principle.
        assert_eq!(for_white("W:Wa1,c1,e1,g1:BKh8"), None);
        // With a single king the first man goes before the second, and a crown is a step too.
        let way = [
            "B:WKa1,g1,a3,c3:BKf8", "B:WKa1,g1,a3,b4:BKf8", "B:WKa1,g1,c3,a5:BKf8", "B:WKa1,g1,c3,a7:BKf8",
            "B:WKa1,g1,c3,Kb8:BKd2",
        ];
        for (fen, next) in way.iter().zip(&way[1..]) {
            assert!(for_white(fen) < for_white(next), "{fen} {:?}, {next} {:?}", for_white(fen), for_white(next));
        }
    }

    /// Three kings: what the lone king can still go to counts, first the double
    /// roads, then its last two ways out.
    /// Three men on h4 g5 h6 and one king are held by a lone king (tables, offline):
    /// the rule for four pieces does not call it won, and it does for a second king
    /// or for one man elsewhere.
    #[test]
    fn three_men_that_a_lone_king_holds_are_no_win() {
        let score = |fen: &str| {
            let b = fen.parse::<Position>().unwrap().board;
            let scores = [principle::<White>(&b), principle::<Black>(&b).map(|s| -s)];
            let f = b.flipped();
            assert_eq!(scores, [principle::<Black>(&f), principle::<White>(&f).map(|s| -s)], "{fen}");
            scores
        };
        assert_eq!(score("W:WKe1,h4,g5,h6:BKa1"), [None; 2]);
        for fen in ["W:WKe1,Kh4,g5,h6:BKa1", "W:WKe1,h4,g3,h6:BKa1"] {
            assert!(score(fen).iter().all(|s| s.is_some_and(|s| s >= WON)), "{fen}");
        }
    }

    #[test]
    fn three_kings_take_the_ways_of_the_lone_king() {
        let kings = set(&[b"a1", b"c5", b"f4"]);
        let lone = at(b"e1");
        let plies = |free: &[&[u8; 2]]| three(kings, lone, set(free));
        assert!(plies(&[b"f2", b"g3", b"h4"]) > plies(&[b"h4", b"a5", b"b4"]));
        assert!(plies(&[b"h4", b"a5", b"b4"]) > plies(&[b"h4", b"a5"]) && plies(&[b"h4", b"a5"]) > plies(&[b"h4"]));
        // Kings on the key squares, and none between them.
        let stand = |kings: &[&[u8; 2]]| three(set(kings), lone, set(&[b"h4", b"a5", b"b4"]));
        assert!(stand(&[b"a1", b"c5", b"f4"]) < stand(&[b"a1", b"c5", b"h2"]));
        assert!(stand(&[b"a1", b"c5", b"h2"]) < stand(&[b"d4", b"c5", b"h2"]));
        // The road is not ours, or not ours alone.
        assert!(stand(&[b"a3", b"c5", b"f4"]) > stand(&[b"a1", b"a3", b"h2"]));
        for lone in 0..32 {
            for free in [0, !0, DOUBLE_A7G1, DOUBLE_B8H2, 1, 3] {
                assert!((1..=MOST).contains(&three(kings, 1 << lone, free)));
            }
        }
    }

    /// While the men run the kings take roads, and that is worth less than a row.
    #[test]
    fn the_kings_take_roads_while_a_man_runs() {
        let (idle, busy) = (for_white("B:WKa1,Kb2,a3:BKf8").unwrap(), for_white("B:WKa1,Kb6,a3:BKf8").unwrap());
        assert!(idle < busy, "{idle} {busy}");
        assert!(busy < for_white("B:WKa1,Kb2,a5:BKf8").unwrap());
    }

    /// The search looks further when a lone king has at most two ways to go, and
    /// only if the game is about a lone king already.
    #[test]
    fn a_lone_king_with_two_ways_is_hemmed() {
        let board = |fen: &str| fen.parse::<Position>().unwrap().board;
        let hemmed = |root: &str, fen: &str| {
            let (root, b) = (board(root), board(fen));
            let mut e = Endgame::new(crate::eval::hce::Handcrafted, true);
            e.begin::<White>(&root);
            let black = e.hemmed::<Black>(&b);
            e.begin::<Black>(&root.flipped());
            assert_eq!(e.hemmed::<White>(&b.flipped()), black, "{fen}");
            assert!(!e.hemmed::<White>(&b), "{fen}: not the side with the kings");
            black
        };
        let (near, far) = ("B:WKa1,Kc5,Kf4:BKe1", "B:WKa1,Kb2,Kc1:BKf8");
        assert!(hemmed(near, near));
        assert!(!hemmed(near, far));
        assert!(!hemmed("W:WKa1,Kc5,Kf4:BKe1,h6", near));
        assert!(!hemmed(near, "B:WKa1,Kc5,Kf4:BKe1,h6"));
        let mut off = Endgame::new(crate::eval::hce::Handcrafted, false);
        off.begin::<White>(&board(near));
        assert!(!off.hemmed::<Black>(&board(near)));
    }

    /// Who asks the network for endings of at most five pieces, in either colour.
    #[test]
    fn the_stronger_side_asks_the_network_with_few_pieces() {
        let asks = |who: Who, fen: &str| {
            let b = fen.parse::<Position>().unwrap().board;
            let both = (who.asks::<White>(&b, 5), who.asks::<Black>(&b, 5));
            assert_eq!((who.asks::<Black>(&b.flipped(), 5), who.asks::<White>(&b.flipped(), 5)), both, "{fen}");
            both
        };
        let champion = Who { by_triangle: false, weaker: true, stronger: true };
        assert_eq!(asks(champion, "W:WKa1,Kc1,c3:BKh8,h6"), (true, true));
        assert_eq!(asks(champion, "W:WKa1,Kc1,Ke1:BKh8"), (true, true));
        // Six pieces: the first network knows more.
        assert_eq!(asks(champion, "W:WKa1,Kc1,c3,e3:BKh8,h6"), (false, true));
        assert_eq!(asks(champion, "W:WKa1,c3,e3:BKh8,h6,f6"), (false, false));
        // Equal sides ask it too, as either may win.
        assert_eq!(asks(champion, "W:Wa1,c3,f6:BKe3"), (true, true));
        assert_eq!(asks(champion, "W:WKa1,c3:BKh8,h6"), (true, true));
        assert_eq!(asks(Who { stronger: false, ..champion }, "W:WKa1,c3:BKh8,h6"), (false, false));
        assert_eq!(asks(Who { stronger: false, ..champion }, "W:WKa1,Kc1,c3:BKh8,h6"), (false, true));
        assert_eq!(asks(Who { by_triangle: true, ..champion }, "W:WKa1,Kc1,Ke1:BKh8"), (false, true));
    }
}
