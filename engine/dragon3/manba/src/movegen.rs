//! Legal move generation.
//!
//! Captures are mandatory, so a position has either only captures or only
//! quiet moves. Any complete capture sequence may be chosen; captured pieces
//! stay on the board until the sequence ends; a man that reaches the last rank
//! while capturing goes on as a king at once.
//!
//! Every list holds each distinct *outcome* once (see [`Move`]).

use crate::bitboard::{Bits, FILE_A, FILE_H, INNER, RAY};
use crate::board::{Black, Board, Color, Position, Side, White};
use crate::moves::{Move, MoveList};
use crate::tables::line_entry;

/// Squares from which a man could jump, one set per direction (in the order
/// of `bitboard::step`), whether or not a man stands there.
#[inline(always)]
fn jump_origins(enemy: u32, empty: u32) -> [u32; 4] {
    let e = enemy & INNER;
    [
        (e & empty.rotate_right(7)).rotate_right(7),
        (e & empty.rotate_right(1)).rotate_right(1),
        (e & empty.rotate_left(7)).rotate_left(7),
        (e & empty.rotate_left(1)).rotate_left(1),
    ]
}

#[inline(always)]
fn union(sets: [u32; 4]) -> u32 {
    sets[0] | sets[1] | sets[2] | sets[3]
}

/// Enemy pieces a king on `sq` can jump right now.
#[inline(always)]
fn king_targets(sq: u32, occ: u32, enemy: u32) -> u32 {
    (line_entry(sq, 0, occ).targets | line_entry(sq, 1, occ).targets) & enemy
}

/// Squares reached by quiet moves of men, as (left step, right step).
#[inline(always)]
fn man_targets<S: Side>(men: u32, empty: u32) -> (u32, u32) {
    if S::WHITE {
        (men.rotate_left(7) & empty & !FILE_H, men.rotate_left(1) & empty & !FILE_A)
    } else {
        (men.rotate_right(1) & empty & !FILE_H, men.rotate_right(7) & empty & !FILE_A)
    }
}

/// Whether the side `S` has a capture.
#[inline(always)]
pub fn has_capture<S: Side>(b: &Board) -> bool {
    let (own, enemy, occ) = (b.own::<S>(), b.enemy::<S>(), b.occupied());
    if own & !b.kings & union(jump_origins(enemy, !occ)) != 0 {
        return true;
    }
    Bits(own & b.kings).any(|sq| king_targets(sq, occ, enemy) != 0)
}

/// Whether the side `S` could make a quiet move if it had no capture.
#[inline(always)]
pub fn has_quiet<S: Side>(b: &Board) -> bool {
    let occ = b.occupied();
    let (l, r) = man_targets::<S>(b.own::<S>() & !b.kings, !occ);
    l | r != 0 || Bits(b.own::<S>() & b.kings).any(|sq| king_reach(sq, occ) != 0)
}

/// Whether the side `S` has any legal move.
#[inline(always)]
pub fn has_move<S: Side>(b: &Board) -> bool {
    has_quiet::<S>(b) || has_capture::<S>(b)
}

/// Fills `list` with the legal moves of `S`; returns whether they are captures.
#[inline(always)]
pub fn generate<S: Side>(b: &Board, list: &mut MoveList) -> bool {
    list.clear();
    if captures::<S>(b, list) {
        return true;
    }
    quiets::<S>(b, list);
    false
}

/// Appends all captures; returns whether there are any.
#[inline(always)]
pub fn captures<S: Side>(b: &Board, list: &mut MoveList) -> bool {
    list_or_count_captures::<S, true>(b, list).0
}

/// Lists the captures of `S`. With `LIST` off, single jumps by men are only
/// counted, in the second result.
#[inline(always)]
fn list_or_count_captures<S: Side, const LIST: bool>(b: &Board, list: &mut MoveList) -> (bool, u32) {
    let (own, enemy, occ) = (b.own::<S>(), b.enemy::<S>(), b.occupied());
    let men = own & !b.kings;
    let origins = jump_origins(enemy, !occ);
    let any = union(origins);
    let mut found = false;
    let mut counted = 0;

    if men & any != 0 {
        found = true;
        counted = men_captures::<S, LIST>(men, origins, enemy, occ, list);
    }
    for sq in Bits(own & b.kings) {
        let targets = king_targets(sq, occ, enemy);
        if targets != 0 {
            found = true;
            king_captures(sq, targets, enemy, occ, list);
        }
    }
    (found, counted)
}

/// Captures by men. The first jump is done for all men at once, and so is the
/// question whether it can continue: the only square the jump vacates is the
/// origin, and from the landing square the origin is reachable only over the
/// piece just captured. So `origins` of the unchanged board is exact here, and
/// only real multi-jumps and promotions need the recursive search.
#[inline(never)]
fn men_captures<S: Side, const LIST: bool>(men: u32, origins: [u32; 4], enemy: u32, occ: u32, list: &mut MoveList) -> u32 {
    let continues = union(origins) | S::PROMOTION;
    let landings = [
        (men & origins[0]).rotate_left(14),
        (men & origins[1]).rotate_left(2),
        (men & origins[2]).rotate_right(14),
        (men & origins[3]).rotate_right(2),
    ];
    if LIST && union(landings) & continues == 0 {
        // Single jumps only, and most often a single one: a loop for every
        // direction would mispredict which of them it is.
        let mut jumps = landings.iter().rev().fold(0, |set, &l| set << 32 | l as u128);
        while jumps != 0 {
            list.push(SINGLE_JUMPS[jumps.trailing_zeros() as usize % 128]);
            jumps &= jumps - 1;
        }
        return 0;
    }
    let mut counted = 0;
    for (dir, (landings, (over, back))) in landings.into_iter().zip(JUMP_OFFSETS).enumerate() {
        let ends = landings & !continues;
        if LIST {
            for to in Bits(ends) {
                let mid = 1u32.wrapping_shl(to.wrapping_add(over));
                let from = to.wrapping_add(back) & 31;
                list.push(Move::new(from, to, mid, false, true));
            }
        } else {
            counted += ends.count_ones();
        }
        for to in Bits(landings & continues) {
            let mid = 1u32.wrapping_shl(to.wrapping_add(over));
            let from = to.wrapping_add(back) & 31;
            let mut seq = Sequence::new(from, occ, enemy, list);
            if (S::PROMOTION >> to) & 1 != 0 {
                seq.promoted(1 << to, dir & 1, mid);
            } else {
                seq.man::<S>(1 << to, mid);
            }
        }
    }
    counted
}

/// Offsets from the landing square back to the captured piece and to the
/// origin, modulo 32, by direction.
const JUMP_OFFSETS: [(u32, u32); 4] = [(25, 18), (31, 30), (7, 14), (1, 2)];

/// Jumps of men that end at once, by direction and landing square.
static SINGLE_JUMPS: [Move; 128] = {
    let mut table = [Move::NONE; 128];
    let mut i = 0;
    while i < 128 {
        let (to, (over, back)) = (i % 32, JUMP_OFFSETS[i as usize / 32]);
        table[i as usize] = Move::new((to + back) % 32, to, 1 << ((to + over) % 32), false, true);
        i += 1;
    }
    table
};

#[inline(never)]
fn king_captures(from: u32, targets: u32, enemy: u32, occ: u32, list: &mut MoveList) {
    let mut seq = Sequence::new(from, occ, enemy, list);
    for (dir, rays) in RAY.iter().enumerate() {
        let target = targets & rays[from as usize];
        if target != 0 {
            seq.king(target, dir, 0);
        }
    }
}

/// Appends all quiet moves to a list without captures. Only legal when there
/// is no capture.
///
/// The list cannot overflow, whatever the board: `k` own pieces leave at most
/// `32 - k` empty squares, and none reaches more than 13 of them, so there are
/// at most `19 * 13 = 247` moves.
#[inline(always)]
pub fn quiets<S: Side>(b: &Board, list: &mut MoveList) {
    man_quiets::<S>(b, list);
    let occ = b.occupied();
    for from in Bits(b.own::<S>() & b.kings) {
        for to in Bits(king_reach(from, occ)) {
            list.push(Move::new(from, to, 0, true, false));
        }
    }
}

/// The quiet moves of men alone; they come first in `quiets`.
#[inline(always)]
pub fn man_quiets<S: Side>(b: &Board, list: &mut MoveList) {
    assert!(list.is_empty());
    let (left, right) = man_targets::<S>(b.own::<S>() & !b.kings, !b.occupied());
    // One loop for both directions: how often it runs is hard to predict.
    let mut targets = left as u64 | (right as u64) << 32;
    while targets != 0 {
        list.push(MAN_QUIETS[S::COLOR as usize][targets.trailing_zeros() as usize]);
        targets &= targets - 1;
    }
}

/// Quiet moves of men, by side and destination, steps to the right 32 after
/// those to the left.
static MAN_QUIETS: [[Move; 64]; 2] = [man_quiet_table::<White>(), man_quiet_table::<Black>()];

const fn man_quiet_table<S: Side>() -> [Move; 64] {
    let mut table = [Move::NONE; 64];
    let mut i = 0;
    while i < 64 {
        let to = i % 32;
        let back = if S::WHITE { [7, 1] } else { [31, 25] }[i as usize / 32];
        table[i as usize] = Move::new((to + 32 - back) % 32, to, 0, S::PROMOTION >> to & 1 != 0, true);
        i += 1;
    }
    table
}

/// Squares a king on `sq` slides to.
#[inline(always)]
pub fn king_reach(sq: u32, occ: u32) -> u32 {
    line_entry(sq, 0, occ).reach | line_entry(sq, 1, occ).reach
}

/// Number of legal moves, without listing the quiet ones.
#[inline(always)]
pub fn count_moves<S: Side>(b: &Board, list: &mut MoveList) -> u64 {
    list.clear();
    let (found, counted) = list_or_count_captures::<S, false>(b, list);
    if found {
        return list.len() as u64 + counted as u64;
    }
    let occ = b.occupied();
    let own = b.own::<S>();
    let (l, r) = man_targets::<S>(own & !b.kings, !occ);
    let mut n = l.count_ones() + r.count_ones();
    for sq in Bits(own & b.kings) {
        n += king_reach(sq, occ).count_ones();
    }
    n as u64
}

/// One capturing piece: the part of the state that is fixed for its sequences.
struct Sequence<'a> {
    from: u32,
    /// Occupancy without the capturing piece. Captured pieces stay in it.
    occ: u32,
    enemy: u32,
    list: &'a mut MoveList,
}

impl<'a> Sequence<'a> {
    #[inline(always)]
    fn new(from: u32, occ: u32, enemy: u32, list: &'a mut MoveList) -> Self {
        Sequence { from, occ: occ & !(1 << from), enemy, list }
    }

    /// Continues a man standing on the single bit `at`.
    fn man<S: Side>(&mut self, at: u32, captured: u32) {
        let targets = self.enemy & INNER & !captured;
        let empty = !self.occ;
        let mut stopped = true;
        macro_rules! jump {
            ($rotate:ident, $n:literal, $line:literal) => {
                let mid = at.$rotate($n) & targets;
                let land = mid.$rotate($n) & empty;
                if land != 0 {
                    stopped = false;
                    if land & S::PROMOTION != 0 {
                        self.promoted(land, $line, captured | mid);
                    } else {
                        self.man::<S>(land, captured | mid);
                    }
                }
            };
        }
        jump!(rotate_left, 7, 0);
        jump!(rotate_left, 1, 1);
        jump!(rotate_right, 7, 0);
        jump!(rotate_right, 1, 1);
        if stopped {
            self.emit(at.trailing_zeros(), captured, false);
        }
    }

    /// A man has just landed on the last rank along `line`: it is a king now.
    /// The line it came from ends here, so only the other one can go on.
    fn promoted(&mut self, at: u32, line: usize, captured: u32) {
        let sq = at.trailing_zeros();
        let other = line ^ 1;
        let targets = line_entry(sq, other, self.occ).targets & self.enemy & !captured;
        if targets == 0 {
            return self.emit(sq, captured, true);
        }
        for dir in [other, other + 2] {
            let target = targets & RAY[dir][sq as usize];
            if target != 0 {
                self.king(target, dir, captured);
            }
        }
    }

    /// A king jumps the single piece `target` in direction `dir`.
    ///
    /// All landing squares are handled together: a further piece on the same
    /// line is reachable from every one of them and is visited once, and the
    /// crossing line is looked up for each.
    fn king(&mut self, target: u32, dir: usize, captured: u32) {
        let captured = captured | target;
        let free = self.enemy & !captured;
        let line = dir & 1;
        let other = line ^ 1;
        let over = target.trailing_zeros();
        let beyond = RAY[dir][over as usize];
        let e = line_entry(over, line, self.occ);
        let landings = e.reach & beyond;
        let ahead = e.targets & beyond & free;
        let mut stopped = true;
        if ahead != 0 {
            stopped = false;
            self.king(ahead, dir, captured);
        }
        for sq in Bits(landings) {
            let targets = line_entry(sq, other, self.occ).targets & free;
            if targets != 0 {
                stopped = false;
                for d in [other, other + 2] {
                    let t = targets & RAY[d][sq as usize];
                    if t != 0 {
                        self.king(t, d, captured);
                    }
                }
            }
        }
        if stopped {
            for sq in Bits(landings) {
                self.emit(sq, captured, true);
            }
        }
    }

    #[inline(always)]
    fn emit(&mut self, to: u32, captured: u32, king_after: bool) {
        let m = Move::new(self.from, to, captured, king_after, true);
        // Different paths to one outcome need a closed loop, which takes at
        // least four captures.
        if captured.count_ones() >= 4 && self.list.contains(&m) {
            return;
        }
        self.list.push(m);
    }
}

/// Legal moves of a position whose side to move is only known at run time.
pub fn legal_moves(p: &Position, list: &mut MoveList) -> bool {
    match p.side {
        Color::White => generate::<White>(&p.board, list),
        Color::Black => generate::<Black>(&p.board, list),
    }
}
