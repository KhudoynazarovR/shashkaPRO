//! Evaluations that are not made twice.
//!
//! A search comes back to its boards: an iteration repeats most of the one
//! before, windows are opened and searched again, moves are played in another
//! order. Of all boards that it asks about, 45% are still here.
//!
//! It is for networks with the layers of [`super::deep`] only: the benchmark
//! needs 21% fewer cycles with it, games with 50,000 nodes a move need 15%
//! fewer, and two benchmarks that share a core 28% less time. Other networks
//! are so fast that looking here costs as much as it saves.

use crate::board::{Board, Side};
use crate::eval::Evaluator;
#[cfg(feature = "visited")]
use crate::eval::nnue::Nnue;
use crate::score::EVAL_LIMIT;
use crate::tt::{HugePages, prefetch};

/// Two mebibytes for every thread, the best size in games. Long searches gain
/// 4% from twice as much when two of them share a core, and lose 8% with half.
const LINES: usize = 1 << 15;

/// The answer to one question, with all of the question, so that it is never
/// taken for the answer to another.
#[derive(Clone, Copy)]
struct Entry {
    /// White's pieces, and Black's in the upper half.
    pieces: u64,
    /// The kings, the side to move in the 16 bits above them, and above these
    /// the value.
    rest: u64,
}

impl Entry {
    /// No side to move has this number.
    const EMPTY: Entry = Entry { pieces: 0, rest: 0xFFFF << 32 };

    /// Without a value yet.
    #[inline(always)]
    fn question<S: Side>(b: &Board) -> Entry {
        Entry { pieces: b.white as u64 | (b.black as u64) << 32, rest: b.kings as u64 | (S::COLOR as u64) << 32 }
    }

    #[inline(always)]
    fn with(self, value: i32) -> Entry {
        const { assert!(EVAL_LIMIT <= i16::MAX as i32) };
        Entry { rest: self.rest | (value as u64) << 48, ..self }
    }

    /// Where a question belongs. This spreads the boards as evenly as `hash`
    /// does, in 6 cycles instead of 15.
    #[inline(always)]
    fn place(&self) -> usize {
        let sum = self.pieces.wrapping_mul(0x9E37_79B9_7F4A_7C15).wrapping_add(self.rest.wrapping_mul(0xD6E8_FEB8_6659_FD93));
        (sum >> (64 - LINES.ilog2())) as usize
    }

    #[inline(always)]
    fn same_question(&self, other: &Entry) -> bool {
        (self.pieces ^ other.pieces) | (self.rest ^ other.rest) << 16 == 0
    }

    #[inline(always)]
    fn value(&self) -> i32 {
        (self.rest as i64 >> 48) as i32
    }
}

/// A cache line, the entry used last first.
#[derive(Clone, Copy)]
#[repr(align(64))]
struct Line([Entry; 4]);

/// An evaluator that remembers what it said.
///
/// The values depend on nothing but the board, the side to move and the
/// evaluator, which is never exchanged: they stay true in the next search and
/// in the next game.
///
/// `Nnue` learns nothing of a board that is found here, so it has to start from
/// another than the parent more often. That costs little of what is saved.
pub struct Cached<E> {
    eval: E,
    /// `LINES` of them. Huge pages spare 1.5% of the time.
    lines: Vec<Line, HugePages>,
}

impl<E> Cached<E> {
    pub fn new(eval: E) -> Cached<E> {
        let mut lines = Vec::with_capacity_in(LINES, HugePages);
        lines.resize(LINES, Line([Entry::EMPTY; 4]));
        Cached { eval, lines }
    }
}

#[cfg(feature = "visited")]
impl Cached<Nnue> {
    /// Exchanges what both remember. That is true for both only if they have
    /// the same network, and if what stands around them judges alike.
    pub fn swap(&mut self, other: &mut Cached<Nnue>) {
        assert!(self.eval.shares_network(&other.eval), "values of another network");
        core::mem::swap(&mut self.lines, &mut other.lines);
    }
}

impl<E: Evaluator> Evaluator for Cached<E> {
    #[inline(always)]
    fn evaluate<S: Side>(&mut self, b: &Board, ply: usize) -> i32 {
        self.judged::<S>(b, ply, || None, |value| value)
    }

    #[inline(always)]
    fn judged<S: Side>(
        &mut self,
        b: &Board,
        ply: usize,
        first: impl FnOnce() -> Option<i32>,
        then: impl FnOnce(i32) -> i32,
    ) -> i32 {
        let question = Entry::question::<S>(b);
        let Line(line) = &mut self.lines[question.place()];
        let [one, two, three, four] = *line;
        if one.same_question(&question) {
            return one.value();
        }
        if two.same_question(&question) {
            *line = [two, one, three, four];
            return two.value();
        }
        if three.same_question(&question) {
            *line = [three, one, two, four];
            return three.value();
        }
        if four.same_question(&question) {
            *line = [four, one, two, three];
            return four.value();
        }
        let value = self.eval.judged::<S>(b, ply, first, then);
        line.copy_within(..3, 1);
        line[0] = question.with(value);
        value
    }

    #[inline(always)]
    fn prepare<S: Side>(&self, b: &Board) {
        prefetch(&self.lines[Entry::question::<S>(b).place()]);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::board::{Black, White};
    use crate::hash::hash;

    /// Says something else about every board and side, and counts.
    struct Counting(u32);

    impl Evaluator for Counting {
        fn evaluate<S: Side>(&mut self, b: &Board, _ply: usize) -> i32 {
            self.0 += 1;
            (hash::<S>(b) % (2 * EVAL_LIMIT as u64 + 1)) as i32 - EVAL_LIMIT
        }
    }

    #[test]
    fn answers_are_those_of_the_evaluator() {
        let mut cached = Cached::new(Counting(0));
        let mut state = 1u64;
        let mut random = |below: u32| {
            state = state.wrapping_mul(0x5851_F42D_4C95_7F2D).wrapping_add(0x1405_7B7E_F767_814F);
            (state >> 33) as u32 % below
        };
        // Some hundred boards, many of which differ in one square or in the
        // kings only, then more than there is room for.
        for (count, squares) in [(200_000, 4), (1_000_000, 8)] {
            for _ in 0..count {
                let (white, black) = (random(1 << squares), random(1 << squares) << 24);
                let b = Board { white, black, kings: (white | black) & random(4) };
                assert_eq!(cached.evaluate::<White>(&b, 0), Counting(0).evaluate::<White>(&b, 0));
                assert_eq!(cached.evaluate::<Black>(&b, 0), Counting(0).evaluate::<Black>(&b, 0));
            }
            let asked = 2 * count;
            assert!(cached.eval.0 < asked / if squares == 4 { 100 } else { 1 }, "{} of {asked}", cached.eval.0);
        }
    }

    /// Also for a board without pieces, which looks most like no entry.
    #[test]
    fn the_second_answer_costs_nothing() {
        let mut cached = Cached::new(Counting(0));
        for (i, b) in [Board { white: 0, black: 0, kings: 0 }, Board::START].iter().enumerate() {
            for _ in 0..3 {
                assert_eq!(cached.evaluate::<White>(b, 0), Counting(0).evaluate::<White>(b, 0));
                assert_eq!(cached.evaluate::<Black>(b, 0), Counting(0).evaluate::<Black>(b, 0));
                assert_eq!(cached.eval.0, 2 * (i as u32 + 1));
            }
        }
    }
}
