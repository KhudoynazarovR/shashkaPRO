//! The bitboard generator against a naive one written from the rules.
//!
//! `SHASHKI_FUZZ=100 cargo test --release --test movegen` runs 100 times as
//! many positions as the default.

mod common;

use common::{Rng, reference_make, reference_moves};
use shashki::board::{Black, Board, Color, Position, White};
use shashki::movegen::{generate, has_capture, has_move};
use shashki::moves::{Move, MoveList};
use shashki::perft::perft;
use std::collections::BTreeSet;

fn scale() -> u64 {
    std::env::var("SHASHKI_FUZZ").ok().and_then(|v| v.parse().ok()).unwrap_or(1)
}

fn check(b: &Board, side: Color) -> Vec<Move> {
    let expected = reference_moves(b, side);
    let position = Position { board: *b, side, quiet_plies: 0 };
    let mut list = MoveList::new();
    let (captures, capture_exists, move_exists) = match side {
        Color::White => (generate::<White>(b, &mut list), has_capture::<White>(b), has_move::<White>(b)),
        Color::Black => (generate::<Black>(b, &mut list), has_capture::<Black>(b), has_move::<Black>(b)),
    };
    let actual: BTreeSet<u64> = list.iter().map(|m| m.0).collect();
    assert_eq!(actual, expected, "{position}");
    assert_eq!(list.len(), expected.len(), "duplicates in {position}");
    assert_eq!(move_exists, !expected.is_empty(), "{position}");
    assert_eq!(captures, list.iter().any(|m| m.is_capture()), "{position}");
    assert_eq!(captures, capture_exists, "{position}");
    assert_eq!(perft(&position, 1), expected.len() as u64, "{position}");
    for &m in list.iter() {
        let next = position.make(m).board;
        assert_eq!(next, reference_make(b, m), "{position} {m:?}");
        assert!(next.is_valid(), "{position} {m:?}");
    }
    list.to_vec()
}

#[test]
fn random_games() {
    let mut rng = Rng(2026);
    for _ in 0..1500 * scale() {
        let mut p = Position::START;
        for _ in 0..150 {
            let moves = check(&p.board, p.side);
            if moves.is_empty() {
                break;
            }
            p = p.make(moves[rng.below(moves.len() as u32) as usize]);
        }
    }
}

#[test]
fn random_placements() {
    let mut rng = Rng(7);
    let mut longest = 0;
    for i in 0..250_000 * scale() {
        let b = rng.board(1 + (i % 12) as u32, (i / 12 % 9) as u32);
        for side in [Color::White, Color::Black] {
            let moves = check(&b, side);
            longest = longest.max(moves.iter().map(|m| m.captured().count_ones()).max().unwrap_or(0));
        }
    }
    assert!(longest >= 8, "long capture sequences were not exercised: {longest}");
}

/// One or two kings against many enemy pieces: long chains, closed loops and
/// several paths to one outcome.
#[test]
fn capture_rich_placements() {
    let mut rng = Rng(99);
    for _ in 0..250_000 * scale() {
        let many = rng.board(12, 2);
        let few = rng.board(2, 7);
        let white = few.white & !many.black;
        let b = Board { white, black: many.black, kings: (few.kings & white) | (many.kings & many.black) };
        if white != 0 {
            check(&b, Color::White);
            check(&b.flipped(), Color::Black);
        }
    }
}

#[test]
fn half_turn_symmetry() {
    let mut rng = Rng(5);
    for i in 0..100_000 {
        let b = rng.board(8, i % 9);
        let turned = |m: &u64| {
            let m = Move(*m);
            Move::new(31 - m.from(), 31 - m.to(), m.captured().reverse_bits(), m.king_after() != 0, m.is_irreversible()).0
        };
        let a: BTreeSet<u64> = check(&b, Color::White).iter().map(|m| m.0).collect();
        let c: BTreeSet<u64> = check(&b.flipped(), Color::Black).iter().map(|m| turned(&m.0)).collect();
        assert_eq!(a, c);
    }
}
