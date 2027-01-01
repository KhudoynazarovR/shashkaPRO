//! Positions that a search has evaluated, for training.
//!
//! Games show what good moves lead to. A search mostly evaluates what bad moves
//! lead to, and a network has to know both. Only with the feature `visited`,
//! so that the engine that plays does not pay for it.

use crate::board::{Board, Side};
use crate::eval::Evaluator;

/// An evaluator that remembers every `interval`th board whose value is used.
#[derive(Debug)]
pub struct Visited<E> {
    eval: E,
    interval: u32,
    left: u32,
    boards: Vec<Board>,
}

impl<E> Visited<E> {
    pub fn new(eval: E) -> Visited<E> {
        Visited { eval, interval: u32::MAX, left: u32::MAX, boards: Vec::new() }
    }

    pub fn inner(&mut self) -> &mut E {
        &mut self.eval
    }

    /// Returns what was remembered and goes on with a new interval.
    pub fn take(&mut self, interval: u32) -> Vec<Board> {
        self.interval = interval.max(1);
        self.left = self.left.min(self.interval);
        std::mem::take(&mut self.boards)
    }
}

impl<E: Evaluator> Evaluator for Visited<E> {
    #[inline(always)]
    fn evaluate<S: Side>(&mut self, b: &Board, ply: usize) -> i32 {
        self.eval.evaluate::<S>(b, ply)
    }

    #[inline(always)]
    fn note<S: Side>(&mut self, b: &Board) {
        self.left -= 1;
        if self.left == 0 {
            self.left = self.interval;
            self.boards.push(if S::WHITE { *b } else { b.flipped() });
        }
    }

    #[inline(always)]
    fn prepare<S: Side>(&self, b: &Board) {
        self.eval.prepare::<S>(b);
    }

    #[inline(always)]
    fn careful<S: Side>(&self, b: &Board) -> bool {
        self.eval.careful::<S>(b)
    }

    #[inline(always)]
    fn hemmed<S: Side>(&self, b: &Board) -> bool {
        self.eval.hemmed::<S>(b)
    }

    #[inline(always)]
    fn stubborn<S: Side>(&self, root: &Board) -> bool {
        self.eval.stubborn::<S>(root)
    }

    #[inline(always)]
    fn proved<S: Side>(&self, b: &Board) -> Option<i32> {
        self.eval.proved::<S>(b)
    }

    #[inline(always)]
    fn goal<S: Side>(&self, b: &Board) -> bool {
        self.eval.goal::<S>(b)
    }

    #[inline(always)]
    fn begin<S: Side>(&mut self, root: &Board) {
        self.eval.begin::<S>(root);
    }

    #[inline(always)]
    fn everywhere(&mut self) {
        self.eval.everywhere();
    }

    #[inline(always)]
    fn measured(&self, b: &Board) -> bool {
        self.eval.measured(b)
    }

    #[inline(always)]
    fn fades(&self) -> bool {
        self.eval.fades()
    }
}
