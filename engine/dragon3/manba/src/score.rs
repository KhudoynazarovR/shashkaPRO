//! Score scale shared by the evaluation, the tables and the search.
//!
//! Evaluations measure winning chances: the expected result of a position with
//! score `s` is `1 / (1 + exp(-s / 100))`, so 100 points mean 73%. A clean
//! extra man is usually worth more than that.
//!
//! Everything fits in 14 bits signed so that a transposition entry stays 8
//! bytes:
//!
//! ```text
//! 8000 - ply             the opponent has no move at `ply`
//! 7000 - ply - t         endgame table win, `t` plies (1..=30) to conversion
//! -6500 ..= 6500         evaluation
//! ```
//!
//! An evaluation above 2500 is a win by method (`eval::endgame`) or one whose
//! length a network has measured (`eval::ends`); from there on it loses
//! [`HURRY`] for every ply from the root, as the wins above lose 1.

pub const MAX_PLY: usize = 128;
pub const INFINITE: i32 = 8100;
pub const WIN: i32 = 8000;
pub const TABLE_WIN: i32 = 7000;
pub const EVAL_LIMIT: i32 = 6500;
pub const DRAW: i32 = 0;
/// Where the wins by method begin: the lowest, less `HURRY` for 60 plies.
pub const METHOD: i32 = 2500;
/// Without it a step of the plan is worth the same at every ply the search
/// sees, so the engine put it off, for longer the deeper it looked.
pub const HURRY: i32 = 16;

/// Whether a score is a proven result rather than an estimate.
#[inline(always)]
pub const fn is_decisive(score: i32) -> bool {
    score > EVAL_LIMIT || score < -EVAL_LIMIT
}

/// What a score loses with every ply from the root.
#[inline(always)]
pub const fn per_ply(score: i32) -> i32 {
    // Nearly every score ends here, and the test is one comparison. By way of
    // the size there would be a branch on the sign first, and the sign of a
    // score cannot be guessed: that was 4% of all wrong guesses.
    if -METHOD <= score && score <= METHOD {
        return 0;
    }
    let loss = if is_decisive(score) { 1 } else { HURRY };
    if score < 0 { -loss } else { loss }
}
