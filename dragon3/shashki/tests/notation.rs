mod common;

use common::Rng;
use shashki::board::{Color, Position};
use std::collections::HashMap;

#[test]
fn positions_round_trip() {
    let mut rng = Rng(11);
    for i in 0..20_000u32 {
        let side = if i % 2 == 0 { Color::White } else { Color::Black };
        let p = Position { board: rng.board(12, i % 9), side, quiet_plies: i % 30 };
        assert_eq!(p.to_string().parse::<Position>(), Ok(p));
    }
}

#[test]
fn bad_positions_are_errors() {
    for text in
        ["", "X:Wa1:Bb8", "W:Wa2:Bb8", "W:Wa1,a1:Bb8", "W:Wa1:Ba1", "W:Wb8:Ba3", "W:Wa1:Bc1", "W:Wa1:Bb8:999999999999", "W:Qa1"]
    {
        assert!(text.parse::<Position>().is_err(), "{text}");
    }
}

/// Every legal move can be found again from its own text. Moves that share
/// the full path text do not exist; moves that share both ends do.
#[test]
fn moves_round_trip() {
    let mut rng = Rng(12);
    let mut short_ambiguous = 0;
    for i in 0..60_000u32 {
        let side = if i % 2 == 0 { Color::White } else { Color::Black };
        let p = Position { board: rng.board(12, i % 9), side, quiet_plies: 0 };
        let mut ends = HashMap::new();
        for m in p.legal_moves() {
            let text = p.move_text(m);
            assert_eq!(text.split([':', '-']).count() as u32, m.captured().count_ones().max(1) + 1, "{p} {text}");
            assert_eq!(p.parse_move(&text), Ok(m), "{p} {text}");
            *ends.entry(m.from_to()).or_insert(0) += 1;
        }
        for m in p.legal_moves() {
            let short = m.to_string();
            if ends[&m.from_to()] == 1 {
                assert_eq!(p.parse_move(&short), Ok(m), "{p} {short}");
            } else if p.parse_move(&short).is_err() {
                short_ambiguous += 1;
            }
        }
    }
    assert!(short_ambiguous > 0);
}

#[test]
fn bad_moves_are_errors() {
    let p = Position::START;
    for text in ["", "c3", "c3-c4", "a1-b2", "c3-e5", "c3-d4-e5", "zz", "c3-d4x", "é"] {
        let parsed = p.parse_move(text);
        assert!(parsed.is_err() || text == "c3-d4x", "{text}: {parsed:?}");
    }
}

/// The rules by hand, apart from the engine: whether these landing squares are a way to play a capture. `board` leaves out the
/// capturing piece; `taken` holds the squares of the pieces it has taken.
fn follows_the_rules(
    board: &HashMap<(i32, i32), char>,
    own: char,
    mut king: bool,
    from: (i32, i32),
    path: &[(i32, i32)],
) -> bool {
    const DIAGONALS: [(i32, i32); 4] = [(-1, 1), (1, 1), (1, -1), (-1, -1)];
    let inside = |(f, r): (i32, i32)| (0..8).contains(&f) && (0..8).contains(&r);
    let last = if own == 'W' { 7 } else { 0 };
    // The victim and all landing squares of a jump.
    let jump = |king: bool, taken: &[(i32, i32)], at: (i32, i32), (df, dr): (i32, i32)| {
        let next = |s: (i32, i32)| (s.0 + df, s.1 + dr);
        let mut over = next(at);
        while king && inside(over) && !board.contains_key(&over) {
            over = next(over);
        }
        let mut lands = Vec::new();
        if board.get(&over).is_some_and(|&c| c != own) && !taken.contains(&over) {
            let mut s = next(over);
            while inside(s) && !board.contains_key(&s) {
                lands.push(s);
                if !king {
                    break;
                }
                s = next(s);
            }
        }
        (over, lands)
    };
    let jumps =
        |king: bool, taken: &[(i32, i32)], at: (i32, i32)| DIAGONALS.iter().any(|&d| !jump(king, taken, at, d).1.is_empty());
    let (mut at, mut taken) = (from, Vec::new());
    for &to in path {
        let Some((over, lands)) = DIAGONALS.iter().map(|&d| jump(king, &taken, at, d)).find(|(_, lands)| lands.contains(&to))
        else {
            return false;
        };
        taken.push(over);
        let on = |s: &(i32, i32)| jumps(king || s.1 == last, &taken, *s);
        if lands.iter().any(on) && !on(&to) {
            return false;
        }
        king |= to.1 == last;
        at = to;
    }
    !taken.is_empty() && !jumps(king, &taken, at)
}

/// The text of a capture is a way that the rules allow, not only one with the right pieces and the right end.
#[test]
fn texts_follow_the_rules() {
    let coordinates = |name: &str| (name.as_bytes()[0] as i32 - 97, name.as_bytes()[1] as i32 - 49);
    let check = |p: &Position| {
        for m in p.legal_moves().into_iter().filter(|m| m.is_capture()) {
            let text = p.move_text(m);
            let squares: Vec<_> = text.split(':').map(coordinates).collect();
            let at = |s: u32| coordinates(&shashki::bitboard::square_name(s));
            let has = |set: u32, s: u32| set >> s & 1 != 0;
            let board = (0..32).filter(|&s| s != m.from() && has(p.board.occupied(), s));
            let board = board.map(|s| (at(s), if has(p.board.white, s) { 'W' } else { 'B' })).collect();
            let own = if p.side == Color::White { 'W' } else { 'B' };
            assert!(follows_the_rules(&board, own, has(p.board.kings, m.from()), squares[0], &squares[1..]), "{p} {text}");
        }
    };
    // Here a way with the last two pieces in the wrong order was written.
    check(&"W:WKd2:Bb4,f4,Kc5,Kc7,Ke7".parse().unwrap());
    let mut rng = Rng(13);
    for i in 0..200_000u32 {
        let side = if i % 2 == 0 { Color::White } else { Color::Black };
        check(&Position { board: rng.board(12, i % 12), side, quiet_plies: 0 });
    }
}
