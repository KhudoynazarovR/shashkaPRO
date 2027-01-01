//! Hand-written evaluation: material, advancement and king placement. The
//! default when no network file is given.

use crate::bitboard::{MAIN_ROAD, rank_mask};
use crate::board::{Board, Side};
use crate::eval::Evaluator;

#[derive(Clone, Copy, Debug)]
pub struct Handcrafted;

const ADVANCE: [i32; 8] = [6, 0, 2, 5, 9, 14, 22, 0];

impl Handcrafted {
    /// White's view of one side whose men move up.
    #[inline(always)]
    fn side(men: u32, kings: u32) -> i32 {
        let mut s = 100 * men.count_ones() as i32 + 300 * kings.count_ones() as i32;
        for (rank, v) in ADVANCE.iter().enumerate() {
            s += v * (men & const { ranks() }[rank]).count_ones() as i32;
        }
        s + 12 * (kings & MAIN_ROAD).count_ones() as i32
    }
}

const fn ranks() -> [u32; 8] {
    let mut r = [0; 8];
    let mut i = 0;
    while i < 8 {
        r[i] = rank_mask(i as u8);
        i += 1;
    }
    r
}

impl Evaluator for Handcrafted {
    #[inline(always)]
    fn evaluate<S: Side>(&mut self, b: &Board, _ply: usize) -> i32 {
        let white = Self::side(b.white & !b.kings, b.white & b.kings);
        let black = Self::side((b.black & !b.kings).reverse_bits(), (b.black & b.kings).reverse_bits());
        let score = white - black;
        (if S::WHITE { score } else { -score }) + 5
    }
}
