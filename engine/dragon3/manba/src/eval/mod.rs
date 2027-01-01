//! Static evaluation.
//!
//! An evaluator is owned by one search thread. `evaluate` takes the board and
//! the ply it stands at; the ply is only a hint where to keep incremental
//! state. Because a cached state remembers the board it belongs to, the
//! search never has to announce moves, and skipped or abandoned nodes cannot
//! corrupt anything.

pub(crate) mod cached;
mod deep;
pub mod endgame;
pub mod ends;
pub mod hce;
pub mod nnue;
mod order;
#[cfg(feature = "visited")]
pub mod visited;

use crate::board::{Board, Side};

pub trait Evaluator {
    /// Score from the point of view of `S`, the side to move, strictly inside
    /// `±EVAL_LIMIT`. Only called when `S` has no capture.
    fn evaluate<S: Side>(&mut self, b: &Board, ply: usize) -> i32;

    /// `evaluate` with rules around it: what `first` knows needs no evaluation,
    /// any other is put through `then`. Both must always say the same of one
    /// board and side, so that `Cached` can keep the result.
    #[inline(always)]
    fn judged<S: Side>(
        &mut self,
        b: &Board,
        ply: usize,
        first: impl FnOnce() -> Option<i32>,
        then: impl FnOnce(i32) -> i32,
    ) -> i32 {
        first().unwrap_or_else(|| then(self.evaluate::<S>(b, ply)))
    }

    /// Says that the search uses what `evaluate` says about `b`. It must be
    /// called exactly once for every evaluation whose value is used, and for no
    /// other: `Visited` counts on it.
    #[inline(always)]
    fn note<S: Side>(&mut self, _b: &Board) {}

    /// Says that the evaluation of `b` follows a plan with steps that forward
    /// pruning cannot judge, so the search should look at every move.
    #[inline(always)]
    fn careful<S: Side>(&self, _b: &Board) -> bool {
        false
    }

    /// Whether `S`, to move, is nearly caught, so that its moves deserve a ply
    /// more.
    #[inline(always)]
    fn hemmed<S: Side>(&self, _b: &Board) -> bool {
        false
    }

    /// Whether `S`, to move at the root, is the weaker side of an ending. Then
    /// the search takes no shortcuts, as they hide the shots that end it early.
    #[inline(always)]
    fn stubborn<S: Side>(&self, _root: &Board) -> bool {
        false
    }

    /// The score of a quiet ending that is known to be won by `S`, to move, but
    /// takes long to show: the search then stops there, at any depth.
    #[inline(always)]
    fn proved<S: Side>(&self, _b: &Board) -> Option<i32> {
        None
    }

    /// Whether `S` stands in a set-up that wins, but too late for the search to
    /// see. It counts as won until the game has reached it; from then on the
    /// win itself is searched for.
    #[inline(always)]
    fn goal<S: Side>(&self, _b: &Board) -> bool {
        false
    }

    /// Says from which board, `S` to move, the next search starts.
    #[inline(always)]
    fn begin<S: Side>(&mut self, _root: &Board) {}

    /// Says after `begin` that this search asks a network for endings wherever it
    /// can, whatever the root is.
    #[inline(always)]
    fn everywhere(&mut self) {}

    /// Whether a network for endings says how long this ending lasts.
    #[inline(always)]
    fn measured(&self, _b: &Board) -> bool {
        false
    }

    /// Says that scores should fade as the clock of quiet king moves runs,
    /// so that the search prefers progress to a draw by that rule.
    #[inline(always)]
    fn fades(&self) -> bool {
        false
    }

    /// Says that `evaluate` may soon be asked about `b`. Only a hint.
    #[inline(always)]
    fn prepare<S: Side>(&self, _b: &Board) {}
}
