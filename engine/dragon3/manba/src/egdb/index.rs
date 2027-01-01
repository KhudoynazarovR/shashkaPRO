//! Numbering of endgame positions.
//!
//! Positions are grouped into balances: how many men and kings each side has,
//! the side to move being "white". Inside a balance the number is
//!
//! ```text
//! (white men, black men) | white kings on the free squares | black kings on the rest
//! ```
//!
//! each part being the colexicographic rank of a subset. Men never stand on
//! their promotion rank, so 28 squares are enough for them; placements where
//! men of both colours overlap are the only holes.
//!
//! Men come first because they change rarely: positions that differ only in
//! king moves are close to each other in memory.

use crate::board::{Board, Side};

/// Largest supported total number of pieces.
pub const MAX_PIECES: usize = 7;

const fn binomials() -> [[u32; 33]; MAX_PIECES + 1] {
    let mut t = [[0; 33]; MAX_PIECES + 1];
    let mut n = 0;
    while n <= 32 {
        t[0][n] = 1;
        let mut k = 1;
        while k <= MAX_PIECES {
            if n > 0 {
                t[k][n] = t[k - 1][n - 1] + t[k][n - 1];
            }
            k += 1;
        }
        n += 1;
    }
    t
}

/// `CHOOSE[k][n]`: number of k-subsets of n things.
pub static CHOOSE: [[u32; 33]; MAX_PIECES + 1] = binomials();

/// Rank of a set among all sets of the same size that lie `within` some
/// squares, ordered as integers; for Black after a turn of the board.
///
/// Counting the squares before each member replaces `pext`, which is slow on
/// AMD processors before Zen 3.
#[inline(always)]
pub fn rank<S: Side>(mut set: u32, within: u32) -> u32 {
    debug_assert!(set.count_ones() as usize <= MAX_PIECES);
    let mut r = 0;
    for choose in &CHOOSE[1..] {
        if set == 0 {
            break;
        }
        let (member, before) = if S::WHITE {
            let member = set.isolate_lowest_one();
            (member, member - 1)
        } else {
            let member = set.isolate_highest_one();
            (member, !(member | (member - 1)))
        };
        r += choose[(within & before).count_ones() as usize];
        set ^= member;
    }
    r
}

/// Men and kings of the side to move ("white") and of the other side.
#[derive(Clone, Copy, PartialEq, Eq, Debug, Hash)]
pub struct Balance {
    pub white_men: usize,
    pub white_kings: usize,
    pub black_men: usize,
    pub black_kings: usize,
}

/// Number of slots in a table indexed by `Balance::slot`.
pub const SLOTS: usize = (MAX_PIECES + 1).pow(4);

impl Balance {
    #[inline(always)]
    pub fn slot(&self) -> usize {
        const N: usize = MAX_PIECES + 1;
        ((self.white_men * N + self.white_kings) * N + self.black_men) * N + self.black_kings
    }

    pub fn pieces(&self) -> usize {
        self.white_men + self.white_kings + self.black_men + self.black_kings
    }

    /// The same balance seen by the other side.
    pub fn mirrored(&self) -> Balance {
        Balance {
            white_men: self.black_men,
            white_kings: self.black_kings,
            black_men: self.white_men,
            black_kings: self.white_kings,
        }
    }

    /// Ways to place the men of both colours, overlaps included.
    pub fn men_placements(&self) -> usize {
        CHOOSE[self.white_men][28] as usize * CHOOSE[self.black_men][28] as usize
    }

    /// Ways to place the kings once the men stand.
    pub fn king_placements(&self) -> usize {
        let free = 32 - self.white_men - self.black_men;
        CHOOSE[self.white_kings][free] as usize * CHOOSE[self.black_kings][free - self.white_kings] as usize
    }

    pub fn size(&self) -> usize {
        self.men_placements() * self.king_placements()
    }

    /// All balances with exactly `pieces` pieces and none of the sides empty,
    /// in an order in which every quiet move and promotion leads to the same
    /// balance or an earlier one: fewer men first.
    pub fn all(pieces: usize) -> Vec<Balance> {
        let mut list = Vec::new();
        for white_men in 0..=pieces {
            for white_kings in 0..=pieces - white_men {
                for black_men in 0..=pieces - white_men - white_kings {
                    let black_kings = pieces - white_men - white_kings - black_men;
                    if white_men + white_kings > 0 && black_men + black_kings > 0 {
                        list.push(Balance { white_men, white_kings, black_men, black_kings });
                    }
                }
            }
        }
        list.sort_by_key(|b| b.white_men + b.black_men);
        list
    }
}

/// Balance and number of a board with `S` to move, who is "white" in both.
#[inline(always)]
pub fn locate<S: Side>(b: &Board) -> (Balance, usize) {
    let (white, black) = (b.own::<S>(), b.enemy::<S>());
    let (wm, wk) = (white & !b.kings, white & b.kings);
    let (bm, bk) = (black & !b.kings, black & b.kings);
    let balance = Balance {
        white_men: wm.count_ones() as usize,
        white_kings: wk.count_ones() as usize,
        black_men: bm.count_ones() as usize,
        black_kings: bk.count_ones() as usize,
    };
    debug_assert!(balance.pieces() <= MAX_PIECES);
    let men = men_number::<S>(wm, bm, &balance);
    (balance, men * balance.king_placements() + kings_number::<S>(!(wm | bm), wk, bk, &balance))
}

/// Number of a placement of the men, the first being those of `S`.
#[inline(always)]
pub fn men_number<S: Side>(white: u32, black: u32, balance: &Balance) -> usize {
    rank::<S>(white, !S::PROMOTION) as usize * CHOOSE[balance.black_men][28] as usize
        + rank::<S>(black, !S::Opp::PROMOTION) as usize
}

/// Number of a placement of the kings on the `free` squares.
#[inline(always)]
pub fn kings_number<S: Side>(free: u32, white: u32, black: u32, balance: &Balance) -> usize {
    let left = 32 - balance.white_men - balance.black_men - balance.white_kings;
    rank::<S>(white, free) as usize * CHOOSE[balance.black_kings][left] as usize + rank::<S>(black, free & !white) as usize
}

/// All `k`-subsets of some squares in rank order.
pub fn subsets(k: usize, squares: u32) -> impl Iterator<Item = u32> {
    // `lowest[i]`: the first `i` squares.
    let mut lowest = [0u32; MAX_PIECES + 1];
    for i in 1..=k {
        lowest[i] = lowest[i - 1] | (squares & !lowest[i - 1]).isolate_lowest_one();
    }
    let mut next = (squares.count_ones() as usize >= k).then_some(lowest[k]);
    core::iter::from_fn(move || {
        let set = next?;
        // The next larger number with as many bits, none of them outside: a
        // carry turns the lowest run of members into the square after it, and
        // what is missing then starts again from below.
        let carried = (set | !squares).checked_add(set.isolate_lowest_one()).filter(|_| set != 0);
        next = carried.map(|c| {
            let rest = c & squares;
            rest | lowest[k - rest.count_ones() as usize]
        });
        Some(set)
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::bitboard::{RANK_1, RANK_8};
    use crate::board::{Black, White};

    #[test]
    fn subsets_are_enumerated_in_rank_order() {
        for (k, choose) in CHOOSE.iter().enumerate().take(MAX_PIECES + 1) {
            let mut count = 0;
            let squares = 0x8421_FF21;
            for (i, set) in subsets(k, squares).enumerate() {
                assert_eq!((set.count_ones() as usize, set & !squares), (k, 0));
                assert_eq!(rank::<White>(set, squares) as usize, i);
                assert_eq!(rank::<Black>(set.reverse_bits(), squares.reverse_bits()) as usize, i);
                count += 1;
            }
            assert_eq!(count, choose[14]);
        }
    }

    /// Every position gets its own number below the size of its balance.
    #[test]
    fn numbering_is_one_to_one() {
        for balance in (2..=3).flat_map(Balance::all) {
            let mut seen = vec![false; balance.size()];
            for wm in subsets(balance.white_men, !RANK_8) {
                for bm in subsets(balance.black_men, !RANK_1) {
                    if wm & bm != 0 {
                        continue;
                    }
                    let free = !(wm | bm);
                    for wk in subsets(balance.white_kings, free) {
                        for bk in subsets(balance.black_kings, free & !wk) {
                            let b = Board { white: wm | wk, black: bm | bk, kings: wk | bk };
                            let (found, number) = locate::<White>(&b);
                            assert_eq!(found, balance);
                            assert!(!core::mem::replace(&mut seen[number], true));
                            assert_eq!(locate::<Black>(&b.flipped()), (found, number));
                        }
                    }
                }
            }
        }
    }
}
