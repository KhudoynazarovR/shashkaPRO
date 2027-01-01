//! The squares a move goes over, for its text.
//!
//! A [`Move`] says where it ends and what it takes, but not the way. A way has to follow the rules at every jump: where some
//! landing squares allow going on, one of those has to be chosen, also behind the last piece taken.

use crate::bitboard::{RANK_1, RANK_8, neighbour};
use crate::board::{Board, Color};
use crate::moves::Move;

/// A capture whose way is looked for. A square of 32 stands for none.
struct Search {
    /// All pieces but the capturing one. Captured ones stay until the end.
    occ: u32,
    enemy: u32,
    /// Where men become kings.
    last: u32,
    to: u32,
    captured: u32,
    king_after: bool,
}

impl Search {
    /// The piece that a jump from `at` in direction `dir` takes.
    fn victim(&self, king: bool, taken: u32, at: u32, dir: usize) -> u32 {
        let mut over = neighbour(at, dir);
        while king && over < 32 && self.occ & (1 << over) == 0 {
            over = neighbour(over, dir);
        }
        if over == 32 || self.enemy & !taken & (1 << over) == 0 {
            return 32;
        }
        let behind = neighbour(over, dir);
        if behind < 32 && self.occ & (1 << behind) == 0 { over } else { 32 }
    }

    fn can_jump(&self, king: bool, taken: u32, at: u32) -> bool {
        self.victim(king, taken, at, 0) < 32
            || self.victim(king, taken, at, 1) < 32
            || self.victim(king, taken, at, 2) < 32
            || self.victim(king, taken, at, 3) < 32
    }

    /// Whether the capture can go on from some landing square behind `over`, which is among `taken`.
    fn goes_on(&self, king: bool, taken: u32, over: u32, dir: usize) -> bool {
        let mut land = neighbour(over, dir);
        while land < 32 && self.occ & (1 << land) == 0 {
            if self.can_jump(king || self.last & (1 << land) != 0, taken, land) {
                return true;
            }
            land = if king { neighbour(land, dir) } else { 32 };
        }
        false
    }

    /// Adds landing squares to `path` until the capture is complete and `accept` takes the whole path. If there are none, `path`
    /// is as before.
    fn find<F: Fn(&[u32]) -> bool>(&self, king: bool, taken: u32, at: u32, path: &mut Vec<u32>, accept: &F) -> bool {
        if !self.can_jump(king, taken, at) {
            return at == self.to && taken == self.captured && king == self.king_after && accept(path);
        }
        for dir in 0..4 {
            let over = self.victim(king, taken, at, dir);
            if over == 32 || self.captured & (1 << over) == 0 {
                continue;
            }
            let after = taken | (1 << over);
            let must_go_on = self.goes_on(king, after, over, dir);
            let mut land = neighbour(over, dir);
            while land < 32 && self.occ & (1 << land) == 0 {
                let crowned = king || self.last & (1 << land) != 0;
                if !must_go_on || self.can_jump(crowned, after, land) {
                    path.push(land);
                    if self.find(crowned, after, land, path, accept) {
                        return true;
                    }
                    path.pop();
                }
                land = if king { neighbour(land, dir) } else { 32 };
            }
        }
        false
    }
}

/// The first way to play the legal move `m` that `accept` takes: all landing squares of a capture, or the one square of a move
/// that takes nothing.
pub fn find_path<F: Fn(&[u32]) -> bool>(b: &Board, side: Color, m: Move, accept: &F) -> Option<Vec<u32>> {
    let mut path = Vec::new();
    if m.captured() == 0 {
        path.push(m.to());
        return if accept(&path) { Some(path) } else { None };
    }
    let (enemy, last) = match side {
        Color::White => (b.black, RANK_8),
        Color::Black => (b.white, RANK_1),
    };
    let occ = b.occupied() & !m.from_bit();
    let search = Search { occ, enemy, last, to: m.to(), captured: m.captured(), king_after: m.king_after() != 0 };
    if search.find(b.kings & m.from_bit() != 0, 0, m.from(), &mut path, accept) { Some(path) } else { None }
}

/// A way to play the legal move `m`.
pub fn path(b: &Board, side: Color, m: Move) -> Vec<u32> {
    find_path(b, side, m, &|_: &[u32]| true).unwrap_or_default()
}
