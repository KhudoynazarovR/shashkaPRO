//! An order of the accumulators that leaves the first of the small layers less
//! to do.
//!
//! [`super::deep`] takes the numbers that the accumulators make by fours and
//! skips a four of zeros. One number in five is not zero, but as the file has
//! them three in five of the fours have one. With accumulators side by side that
//! are zero in the same positions it is one in two. Which these are is seen in
//! some positions when the network is read. All that goes by accumulator is
//! brought into the same order, so no value changes.

use super::deep::byte;
use super::nnue::{BLOCK, Block, MAX_WIDTH, TURN, inputs, next};
use crate::board::Position;
use crate::movegen::legal_moves;
use crate::moves::MoveList;

/// Positions to look at. Eight times as many leave only one four in fifty less.
const SAMPLES: usize = 128;
/// Plies from one to the next, in games of random moves.
const PLIES: usize = 4;
/// Both sides look at each.
const WORDS: usize = 2 * SAMPLES / 64;

/// The largest accumulator that makes a zero.
const QUIET: i16 = {
    let mut a = 0;
    while byte((a + 1) * (a + 1)) == 0 {
        a += 1;
    }
    a
};

/// For every place in the order the number of the accumulator in the file.
/// `columns` are the weights of the inputs, `bias` is one column.
pub(super) fn order(columns: &[Block], bias: &[Block]) -> Vec<u16> {
    let blocks = bias.len();
    // For every accumulator the views in which it does not make a zero.
    let mut seen = vec![[0u64; WORDS]; blocks * BLOCK];
    let mut position = Position::START;
    let mut list = MoveList::new();
    let mut state = 1u64;
    for sample in 0..SAMPLES {
        for _ in 0..PLIES {
            legal_moves(&position, &mut list);
            if list.is_empty() {
                position = Position::START;
                legal_moves(&position, &mut list);
            }
            state = state.wrapping_mul(0x5851_F42D_4C95_7F2D).wrapping_add(0x1405_7B7E_F767_814F);
            position = position.make(list[(state >> 33) as usize % list.len()]);
        }
        for turn in [0, TURN] {
            for (at, (bias, seen)) in bias.iter().zip(seen.as_chunks_mut::<BLOCK>().0).enumerate() {
                let mut sums = bias.0;
                let mut set = inputs(&position.board);
                while set != 0 {
                    let column = &columns[(next(&mut set) ^ turn) * blocks + at];
                    for (sum, w) in sums.iter_mut().zip(&column.0) {
                        *sum = sum.wrapping_add(*w);
                    }
                }
                for (seen, sum) in seen.iter_mut().zip(sums) {
                    let word = &mut seen[sample * WORDS / SAMPLES];
                    *word = *word << 1 | (sum > QUIET) as u64;
                }
            }
        }
    }
    gather(seen)
}

/// Makes one four after the other: the accumulator that is seen the least of all
/// that are left, then three times the one that adds the fewest views.
fn gather(mut seen: Vec<[u64; WORDS]>) -> Vec<u16> {
    let mut left: Vec<u16> = (0..seen.len() as u16).collect();
    let mut order = Vec::with_capacity(left.len());
    let mut four = [0; WORDS];
    while !left.is_empty() {
        if order.len() % 4 == 0 {
            four = [0; WORDS];
        }
        let (mut least, mut best) = (u32::MAX, 0);
        for (at, seen) in seen.iter().enumerate() {
            let more = (0..WORDS).map(|i| (seen[i] & !four[i]).count_ones()).sum();
            if more < least {
                (least, best) = (more, at);
            }
        }
        order.push(left.swap_remove(best));
        let seen = seen.swap_remove(best);
        four = core::array::from_fn(|i| four[i] | seen[i]);
    }
    order
}

/// Brings `columns` into the order.
pub(super) fn arrange(columns: &mut [Block], order: &[u16]) {
    let order = order.as_chunks::<BLOCK>().0;
    let mut old = [0; MAX_WIDTH];
    for column in columns.chunks_exact_mut(order.len()) {
        for (old, block) in old.as_chunks_mut().0.iter_mut().zip(&*column) {
            *old = block.0;
        }
        for (block, order) in column.iter_mut().zip(order) {
            // The remainder spares a check.
            block.0 = order.map(|from| old[from as usize % MAX_WIDTH]);
        }
    }
}
