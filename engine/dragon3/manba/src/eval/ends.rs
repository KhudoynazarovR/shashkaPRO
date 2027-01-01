//! A second network, for endings alone (`EndFile`): with few pieces it takes
//! the place of the first and says how long a win takes.
//!
//! The first network says how likely a win is. In endings that are won for sure
//! that is the same number however long they last, so the engine won slowly and
//! lost quickly. The output of the second one says, for the side to move:
//!
//! ```text
//! drawn  0
//! won    base + step * (cap - plies), the plies to the end with best play, at most cap
//! lost   the negative
//! ```
//!
//! ([`Scale`]). For the search a won ending then has the score of a win by
//! method that is as long. Such a score loses `HURRY` for every ply from the
//! root, in the evaluation and in the transposition table, so that the plies
//! played and the plies to go add up: a leaf at ply 10 with 20 plies to go is
//! worth the same as one at ply 14 with 16. All of them are above `METHOD`, so
//! no estimate of the first network is mistaken for one, and a search with more
//! pieces goes for a won ending and keeps out of a lost one.
//!
//! No principle is asked about these endings, and their scores do not fade.
//! Both were tried with exact lengths in place of the network. The principles
//! say that a win is near, not how near, and led winner and loser astray by
//! some plies a game: a side with three kings against a king and a man let the
//! clock run out before it took the man, as the triangle was worth less. The
//! fading made the winner give a king to start the clock again. What a principle
//! can still do here is to say where the search has to look further, at a lone
//! king that is nearly caught (`endgame`, `hemmed`).
//!
//! One principle can stay, by the root: a side that starts a search with three
//! kings against a lone king then plays by Petrov's triangle, without this
//! network (`Options::end_triangle`). A network that takes one shot in ten for a
//! longer win failed in one game of ten. That of champion 6 has not failed in
//! 480, and needs 0.7 half-moves more than the least where the triangle needs 1.0.
//!
//! The winner goes where the win looks nearest, and so after the largest error of
//! the network that he can reach. At every move it was "31 to go", until the
//! fifteen moves were over. The cure is memory: what a search has found out
//! stays in the table whatever the clock says, serves at the horizon too, and
//! corrects what the network says about positions like it (`search::Lessons`).

use crate::board::{Board, Side};
use crate::eval::Evaluator;
use crate::eval::cached::Cached;
use crate::eval::nnue::{Network, Nnue};
use crate::score::{EVAL_LIMIT, HURRY, MAX_PLY, METHOD};
use std::sync::Arc;

/// How the output of a network for endings is to be read.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Scale {
    /// The output for a win that takes `cap` plies, or more.
    pub base: i32,
    /// What it grows with every ply less.
    pub step: i32,
    pub cap: i32,
    /// From this output on a position counts as won and has a length. Below, it
    /// may be drawn as well.
    pub sure: i32,
}

impl Default for Scale {
    fn default() -> Scale {
        Scale { base: 1000, step: 10, cap: 60, sure: 900 }
    }
}

/// The score of a win that is there. A lone king that is to move and lost has
/// two plies left: `endgame::CAUGHT`.
pub(crate) const END: i32 = 6432;
/// The longest win, in plies: from any ply of a search it is above `METHOD`.
const LONGEST: i32 = (END - METHOD) / HURRY - MAX_PLY as i32;
const _: () = assert!(END < EVAL_LIMIT && LONGEST > 109);

impl Scale {
    /// The score that the search works with, for an output of the network.
    #[inline(always)]
    pub fn read(&self, output: i32) -> i32 {
        let size = output.abs();
        let score = if size >= self.sure.min(self.base) {
            // Parts of a ply count too.
            let left = (self.base + self.step * self.cap - size) * HURRY / self.step;
            END - left.clamp(HURRY, LONGEST * HURRY)
        } else {
            // Won with the chance p = size / base, else drawn: about what the
            // first network says then, 100 * ln((1 + p) / (1 - p)), and less
            // than that for a sure win with more pieces.
            DOUBT * size / (3 * self.base - 2 * size)
        };
        if output < 0 { -score } else { score }
    }
}

/// See `Scale::read`: 480 at p = 1.
const DOUBT: i32 = 480;

/// In how many plies, about, a game with this score at the root ends. `None`
/// if it is not the score of a win or a loss. Only with a network for endings
/// and few enough pieces for it: a principle does not count plies.
pub fn plies(score: i32) -> Option<u32> {
    let size = score.abs();
    if size > EVAL_LIMIT {
        return None;
    }
    (size > METHOD).then(|| ((END - size + HURRY / 2) / HURRY).max(1) as u32)
}

/// The network and how to read it, for one thread.
pub struct Ends {
    network: Cached<Nnue>,
    scale: Scale,
}

impl core::fmt::Debug for Ends {
    fn fmt(&self, f: &mut core::fmt::Formatter<'_>) -> core::fmt::Result {
        f.debug_struct("Ends").field("scale", &self.scale).finish_non_exhaustive()
    }
}

impl Ends {
    pub fn new(network: Arc<Network>, scale: Scale) -> Ends {
        Ends { network: Cached::new(Nnue::new(network)), scale }
    }

    #[inline(always)]
    pub fn evaluate<S: Side>(&mut self, b: &Board, ply: usize) -> i32 {
        self.scale.read(self.network.evaluate::<S>(b, ply))
    }

    #[inline(always)]
    pub fn prepare<S: Side>(&self, b: &Board) {
        self.network.prepare::<S>(b);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The score of a won ending with so many plies to go.
    fn won(scale: &Scale, plies: i32) -> i32 {
        scale.read(scale.base + scale.step * (scale.cap - plies))
    }

    #[test]
    fn plies_played_and_plies_to_go_add_up() {
        for scale in [
            Scale::default(),
            Scale { base: 1200, step: 5, cap: 100, sure: 1100 },
            Scale { base: 700, step: 32, cap: 40, sure: 600 },
        ] {
            for total in 2..=scale.cap {
                for ply in 0..total {
                    let score = won(&scale, total - ply) - HURRY * ply;
                    assert_eq!(score, won(&scale, total), "{total} plies, {ply} of them played");
                    assert_eq!(plies(score), Some(total as u32));
                    assert_eq!(plies(-score), Some(total as u32));
                }
            }
        }
    }

    /// Any output has a score of its sign, more for more, that the search
    /// accepts; a win that counts plies does so at every ply.
    #[test]
    fn a_larger_output_is_never_worth_less() {
        for scale in [
            Scale::default(),
            Scale { base: 1, step: 1, cap: 1, sure: 6500 },
            Scale { base: 6500, step: 6500, cap: 6500, sure: 1 },
            Scale { cap: 110, ..Scale::default() },
        ] {
            assert_eq!(scale.read(0), 0);
            let mut last = 0;
            for output in 1..=EVAL_LIMIT {
                let score = scale.read(output);
                assert!((last..EVAL_LIMIT).contains(&score), "{scale:?} {output}: {score}, before {last}");
                assert_eq!(scale.read(-output), -score);
                assert!(score < METHOD || score - HURRY * MAX_PLY as i32 > METHOD, "{scale:?} {output}: {score}");
                last = score;
            }
        }
    }

    /// Any sure win of the endings is worth more than what a first network
    /// says about sure wins with more pieces, a doubtful one less.
    #[test]
    fn a_doubt_is_worth_less_than_a_win() {
        let scale = Scale::default();
        assert!((90..200).contains(&scale.read(500)));
        assert!(scale.read(scale.sure - 1) < 400);
        assert!(scale.read(scale.sure) > METHOD);
        assert_eq!(plies(scale.read(scale.sure - 1)), None);
    }
}
