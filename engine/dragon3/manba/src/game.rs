//! Untimed Russian draughts. Histories include the initial and current position.
//! Count moves *after* a material relation has been established.
use crate::{Color, Position, bitboard::MAIN_ROAD, board::DRAW_PLIES, movegen::legal_moves, moves::MoveList};

/// Why a game is drawn.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Draw {
    Repetition,
    Quiet,
    Unchanged,
    FiveMoves,
    ThreeKings,
}

impl Draw {
    pub fn text(self) -> &'static str {
        match self {
            Draw::Repetition => "threefold repetition",
            Draw::Quiet => "15 king moves each without capture",
            Draw::Unchanged => "unchanged material with kings",
            Draw::FiveMoves => "five-move ending",
            Draw::ThreeKings => "three kings against one",
        }
    }
}

/// White and black pieces, then white and black kings.
fn material(p: &Position) -> (u32, u32, u32, u32) {
    let b = p.board;
    (b.white.count_ones(), b.black.count_ones(), (b.white & b.kings).count_ones(), (b.black & b.kings).count_ones())
}

/// The moves `side` has against a lone king, or 0.
fn limit(p: &Position, side: Color) -> u32 {
    let (w, b, wk, bk) = material(p);
    if side == Color::White {
        lone_limit(w, b, wk, bk, p.board.black & MAIN_ROAD != 0)
    } else {
        lone_limit(b, w, bk, wk, p.board.white & MAIN_ROAD != 0)
    }
}

fn lone_limit(own: u32, other: u32, k: u32, enemy_k: u32, road: bool) -> u32 {
    if other != 1 || enemy_k != 1 || k == 0 {
        0
    } else if own <= 2 || (own == 3 && road) {
        5
    } else if k >= 3 {
        15
    } else {
        0
    }
}

/// Three kings or more against a lone king, wherever it stands.
fn three_kings(p: &Position, side: Color) -> bool {
    let (w, b, wk, bk) = material(p);
    if side == Color::White { wk >= 3 && b == 1 && bk == 1 } else { bk >= 3 && w == 1 && wk == 1 }
}

fn unchanged_limit(total: u32, plies: usize) -> bool {
    ((total == 4 || total == 5) && plies >= 60) || ((total == 6 || total == 7) && plies >= 120)
}

fn same(p: &Position, q: &Position) -> bool {
    p.side == q.side && p.board.white == q.board.white && p.board.black == q.board.black && p.board.kings == q.board.kings
}

// The lone king must take, and every landing allows immediate recapture.
// Both captures reset the clocks. No search score is needed.
fn forced_recapture(p: &Position) -> bool {
    let mut replies = MoveList::new();
    if !legal_moves(p, &mut replies) {
        return false;
    }
    let mut answers = MoveList::new();
    let mut i = 0;
    while i < replies.len() {
        let q = p.make(replies[i]);
        if !legal_moves(&q, &mut answers) {
            return false;
        }
        i += 1;
    }
    true
}

fn total(p: &Position) -> u32 {
    let (w, b, _, _) = material(p);
    w + b
}

/// The moves `side` made in the ending the last position is in: the five-move ending if `five`, else three kings
/// against one. A capture begins another ending, with moves of its own.
fn moves_in(history: &[Position], side: Color, five: bool) -> usize {
    let n = history.len();
    let pieces = total(&history[n - 1]);
    let mut k = 1;
    let mut moves = 0;
    while k < n
        && total(&history[n - 1 - k]) == pieces
        && if five { limit(&history[n - 1 - k], side) == 5 } else { three_kings(&history[n - 1 - k], side) }
    {
        if history[n - 1 - k].side == side {
            moves += 1;
        }
        k += 1;
    }
    moves
}

/// Why the game is drawn after a legal turn. The caller first awards a win for no legal reply.
/// The five-move rule recognizes a forced recapture as a winning position.
/// More distant winning positions still require adjudication.
pub fn verdict(history: &[Position]) -> Option<Draw> {
    let n = history.len();
    if n == 0 {
        return None;
    }
    let p = history[n - 1];
    let mut seen: usize = 0;
    let mut i = 0;
    while i < n {
        if same(&history[i], &p) {
            seen += 1;
        }
        i += 1;
    }
    if seen >= 3 {
        return Some(Draw::Repetition);
    }
    if p.quiet_plies >= DRAW_PLIES {
        return Some(Draw::Quiet);
    }
    let (w, b, wk, bk) = material(&p);
    if wk == 0 || bk == 0 {
        return None;
    }
    let mut unchanged = 0;
    while unchanged + 1 < n && material(&history[n - 2 - unchanged]) == (w, b, wk, bk) {
        unchanged += 1;
    }
    if unchanged_limit(w + b, unchanged) {
        return Some(Draw::Unchanged);
    }
    let mover = p.side.flip();
    if limit(&p, mover) == 5 && moves_in(history, mover, true) >= 5 && !forced_recapture(&p) {
        return Some(Draw::FiveMoves);
    }
    // Leaving the long diagonal ends the five-move ending, not the three kings against one.
    if three_kings(&p, mover) && moves_in(history, mover, false) >= 15 {
        return Some(Draw::ThreeKings);
    }
    None
}

/// The reason in words.
pub fn draw(history: &[Position]) -> Option<&'static str> {
    verdict(history).map(Draw::text)
}

pub fn result(history: &[Position]) -> Option<&'static str> {
    let p = history.last()?;
    if p.legal_moves().is_empty() {
        return Some(if p.side == Color::White { "Black wins" } else { "White wins" });
    }
    draw(history)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn regulation_boundaries() {
        for (total, limit) in [(4, 60), (5, 60), (6, 120), (7, 120)] {
            assert!(!unchanged_limit(total, limit - 1));
            assert!(unchanged_limit(total, limit));
        }
        assert!(!unchanged_limit(8, 120));
        assert_eq!(lone_limit(3, 1, 3, 1, true), 5);
        assert_eq!(lone_limit(3, 1, 3, 1, false), 15);
        assert_eq!(lone_limit(3, 1, 1, 1, false), 0);
        assert_eq!(lone_limit(4, 1, 3, 1, true), 15);
        assert_eq!(lone_limit(2, 1, 1, 1, false), 5);
        assert_eq!(lone_limit(2, 1, 0, 1, false), 0);
    }

    /// Three kings against one: fourteen moves with the lone king off the long diagonal and the fifteenth with it on.
    #[test]
    fn fifteen_moves_count_on_the_long_diagonal_too() {
        let lone = ["b8", "d8", "f8", "a7", "c7", "e7", "h6", "a5", "a3", "b4"];
        let mut history: Vec<Position> = (0..29)
            .map(|j| {
                let side = if j % 2 == 0 { "W" } else { "B" };
                let king = ["g1", "h2", "g3"][j / 10];
                format!("{side}:WKc1,Ke1,K{king}:BK{}", lone[j % 10]).parse().unwrap()
            })
            .collect();
        for side in ["W", "B"] {
            assert_eq!(verdict(&history), None);
            history.push(format!("{side}:WKc1,Ke1,Kg3:BKd4").parse().unwrap());
        }
        assert_eq!(verdict(&history[..30]), None);
        assert_eq!(verdict(&history), Some(Draw::ThreeKings));
    }
}
