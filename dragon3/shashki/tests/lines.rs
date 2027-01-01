//! The best moves of a position with their lines: `Engine::analyse`.

use shashki::engine::Wanted;
use shashki::score::{WIN, is_decisive};
use shashki::{Engine, Limits, Move, Options, Position};
use std::collections::HashSet;
use std::sync::atomic::{AtomicU64, Ordering::Relaxed};

fn engine(threads: usize) -> Engine {
    Engine::new(&Options { hash_kb: 4 << 10, threads, endgame: true, ..Default::default() }).unwrap()
}

const POSITIONS: [&str; 7] = [
    "W:Wa1,c1,e1,g1,b2,d2,f2,h2,a3,c3,e3,g3:Bb6,d6,f6,h6,a7,c7,e7,g7,b8,d8,f8,h8",
    "W:Wa1,a3,a5,c1,e3,f4,g3,h2,f2:Ba7,b8,c7,e7,g7,h8,h6,Ke1",
    "B:Wa3,c3,d2,e3,f2,g3,h4,e1,g1:Ba5,b6,c5,d6,f6,h6,e7,g7,f8",
    "W:WKa1,c3,e1,h2:BKb8,d6,h6,g7",
    "B:WKa1,Kh2,c3,g3:BKg7,Kf8,a7",
    "W:WKa1,Kc3:BKh8,Kh6",
    "W:Wb6:Bc7,e7,f4,g3,b4",
];

/// The boards along a line, the first position among them; every move has to be legal.
fn walk(p: Position, line: &[Move]) -> Vec<Position> {
    let mut all = vec![p];
    for &m in line {
        let p = *all.last().unwrap();
        assert!(p.legal_moves().contains(&m), "{} is no move in {p}", p.move_text(m));
        all.push(p.make(m));
    }
    all
}

/// Every line begins with another move, the best comes first, and all can be played. None comes back to a position before its last move.
#[test]
fn lines_are_good_ones() {
    for fen in POSITIONS {
        let start: Position = fen.parse().unwrap();
        for lines in [1, 3, 99] {
            let mut engine = engine(1);
            engine.set_position(start, &[]);
            let found = engine.analyse(lines, &Limits::depth(9), |_| {});
            let first: HashSet<Move> = found.lines.iter().map(|line| line.pv[0]).collect();
            assert_eq!(first.len(), lines.min(start.legal_moves().len()), "{fen}");
            assert_eq!(found.lines.len(), first.len());
            assert!(found.lines.is_sorted_by(|a, b| a.score >= b.score), "{fen}");
            assert!(found.lines.iter().all(|line| line.depth == 9 || line.settled()), "{fen}");
            for line in &found.lines {
                let boards = walk(start, &line.pv);
                let seen: HashSet<_> = boards[..boards.len() - 1].iter().map(|p| (p.board, p.side)).collect();
                assert_eq!(seen.len(), boards.len() - 1, "{fen}: {:?}", line.pv);
            }
        }
    }
}

/// With a line for every move each has the score of a search for the move after it alone. Wins are the ones to compare: a table that
/// knows more or less changes every other score.
#[test]
fn wins_are_counted_and_whole() {
    for (fen, wins) in [
        ("W:Wc1,e1,c3:Bh8", vec![("c1-d2", 7), ("e1-d2", 7), ("e1-f2", 7), ("c3-d4", 7), ("c1-b2", 11), ("c3-b4", 11)]),
        ("W:Wa1,c1:Bh8", vec![("c1-d2", 7), ("a1-b2", 11)]),
        ("W:Wb2:Ba5,e5", vec![("b2-c3", -6), ("b2-a3", -4)]),
        ("W:Wa1:Bb8", vec![("a1-b2", 9)]),
    ] {
        let start: Position = fen.parse().unwrap();
        let mut engine = engine(1);
        engine.set_position(start, &[]);
        // No limit: it ends when every line leads to the end of the game.
        let found = engine.analyse(wins.len(), &Limits::default(), |_| {});
        assert!(found.solved && found.depth < 30, "{fen}: depth {}", found.depth);
        let mut said = vec![];
        for line in &found.lines {
            assert!(is_decisive(line.score));
            let plies = WIN - line.score.abs();
            assert_eq!(line.pv.len() as i32, plies, "{fen}");
            assert!(walk(start, &line.pv).last().unwrap().legal_moves().is_empty(), "{fen}");
            said.push((start.move_text(line.pv[0]), plies * line.score.signum()));
        }
        said.sort();
        let mut wins: Vec<_> = wins.into_iter().map(|(m, plies)| (m.to_string(), plies)).collect();
        wins.sort();
        assert_eq!(said, wins, "{fen}");
        // Nothing is left to be done.
        let again = engine.analyse(wins.len(), &Limits::default(), |_| {});
        assert_eq!((again.nodes, again.lines), (found.nodes, found.lines));
    }
}

/// Many short calls get as far as a long one, with some more nodes, and every call goes on where the last one stopped.
#[test]
fn an_analysis_goes_on() {
    let start: Position = POSITIONS[1].parse().unwrap();
    let mut long = engine(1);
    long.set_position(start, &[]);
    let whole = long.analyse(3, &Limits::depth(12), |_| {});
    let mut short = engine(1);
    short.set_position(start, &[]);
    let (mut calls, mut last) = (0, 0);
    let cut = loop {
        let found = short.analyse(3, &Limits { nodes: Some(20_000), ..Limits::depth(12) }, |_| {});
        assert!(found.nodes > last && found.nodes <= last + 21_100, "{last} {}", found.nodes);
        (calls, last) = (calls + 1, found.nodes);
        if found.depth == 12 {
            break found;
        }
        assert_eq!(found.lines.len(), 3);
        assert!(found.lines.iter().all(|line| [found.depth, found.depth + 1].contains(&line.depth)));
    };
    assert!(calls > 3);
    assert!(cut.nodes < 2 * whole.nodes, "{} {}", cut.nodes, whole.nodes);
    assert!((cut.lines[0].score - whole.lines[0].score).abs() < 50, "{:?} {:?}", cut.lines[0], whole.lines[0]);
}

/// More lines than before catch up with those that are there, and fewer are the best of them.
#[test]
fn the_number_of_lines_may_change() {
    let start: Position = POSITIONS[0].parse().unwrap();
    let mut engine = engine(1);
    engine.set_position(start, &[]);
    let one = engine.analyse(1, &Limits::depth(8), |_| {});
    assert_eq!((one.depth, one.lines.len()), (8, 1));
    let five = engine.analyse(5, &Limits::depth(9), |found| assert!(found.depth >= 8));
    assert_eq!((five.depth, five.lines.len()), (9, 5));
    assert!(five.nodes > one.nodes);
    let two = engine.analyse(2, &Limits::depth(10), |_| {});
    assert_eq!((two.depth, two.lines.len()), (10, 2));
    // Another position begins anew.
    engine.set_position(start, &[start.legal_moves()[0]]);
    assert_eq!(engine.analyse(2, &Limits::depth(1), |_| {}).depth, 1);
}

/// What a report sees is what the call returns at last, and each new line is told, the best of a depth first.
#[test]
fn reports_come_with_every_line() {
    let mut engine = engine(1);
    engine.set_position(POSITIONS[3].parse().unwrap(), &[]);
    let mut told = vec![];
    let found = engine.analyse(3, &Limits::depth(7), |found| told.push((found.depth, found.nodes, found.lines.clone())));
    assert!(told.is_sorted_by_key(|(depth, nodes, _)| (*depth, *nodes)));
    assert_eq!(told.iter().map(|(depth, ..)| *depth).collect::<HashSet<_>>().len(), 8); // 0 before the first is finished
    assert!(told.len() >= 4 * 7, "{}", told.len());
    assert_eq!(told.last().unwrap(), &(found.depth, found.nodes, found.lines));
}

/// Somebody who is asked during the search can end it, and hears how far it is.
#[test]
fn a_search_asks_whether_to_go_on() {
    static LAST: AtomicU64 = AtomicU64::new(0);
    fn ask(nodes: u64) -> bool {
        assert!(nodes >= LAST.swap(nodes, Relaxed));
        nodes >= 50_000
    }
    let limits = Limits { ask: Some(ask), ..Default::default() };
    for lines in [0, 3] {
        LAST.store(0, Relaxed);
        let mut engine = engine(1);
        engine.set_position(POSITIONS[0].parse().unwrap(), &[]);
        let nodes = if lines == 0 { engine.go(&limits, |_| {}).nodes } else { engine.analyse(lines, &limits, |_| {}).nodes };
        assert!((50_000..52_000).contains(&nodes), "{lines} {nodes}");
    }
}

/// Threads that share the table find the same wins, and no legal move is no line.
#[test]
fn threads_and_the_end_of_a_game() {
    let mut engine = engine(3);
    engine.set_position("W:Wa1,c1:Bh8".parse().unwrap(), &[]);
    let found = engine.analyse(2, &Limits::default(), |_| {});
    assert_eq!(found.lines.iter().map(|line| WIN - line.score).collect::<Vec<_>>(), [7, 11]);
    engine.set_position("W:Wa1:Bb2,c3".parse().unwrap(), &[]);
    let found = engine.analyse(3, &Limits::default(), |_| {});
    assert!(found.solved && found.lines.is_empty());
}

/// Every move has a value: those with a line the one of the line, the others at depth 8 their own and deeper one that is at most four
/// plies older, or a bound where a later depth has shown less.
#[test]
fn every_move_has_a_value() {
    for fen in POSITIONS {
        let start: Position = fen.parse().unwrap();
        let moves = start.legal_moves();
        let mut one = engine(1);
        one.set_position(start, &[]);
        let wanted = Wanted { lines: 2, every: true, ..Wanted::default() };
        let mut depth = 0;
        let found = one.analyse(wanted, &Limits::depth(11), |found| {
            assert!(found.searched <= moves.len() && found.all.is_sorted_by(|a, b| a.score >= b.score), "{fen}");
            if found.depth == depth {
                return;
            }
            depth = found.depth;
            assert_eq!(found.all.iter().map(|worth| worth.mv).collect::<HashSet<_>>().len(), moves.len(), "{fen}");
            for worth in &found.all {
                let line = found.lines.iter().find(|line| line.pv[0] == worth.mv);
                if let Some(line) = line {
                    assert_eq!((worth.depth, worth.score, worth.most), (line.depth, line.score, false), "{fen}");
                    continue;
                }
                let settled = is_decisive(worth.score);
                assert!(settled || worth.depth >= depth.min(8).max(depth.saturating_sub(4)), "{fen}: {worth:?} at {depth}");
                assert!(!worth.most || worth.depth == depth, "{fen}: {worth:?} at {depth}");
                assert!(worth.score <= found.lines.last().unwrap().score, "{fen}: {worth:?} at {depth}");
            }
        });
        assert_eq!((found.depth.max(11), found.all.len()), (11, moves.len()), "{fen}");
    }
}

/// The move that was played gets a line, also when it is the worst, and so does the best of the others. It may be asked for later.
#[test]
fn a_move_gets_a_line_beside_the_best() {
    let start: Position = POSITIONS[1].parse().unwrap();
    for m in start.legal_moves() {
        let mut engine = engine(1);
        engine.set_position(start, &[]);
        let wanted = Wanted { lines: 1, also: Some(m), ..Wanted::default() };
        let found = engine.analyse(wanted, &Limits::depth(6), |_| {});
        assert_eq!((found.lines.len(), found.depth), (2, 6));
        let line = found.lines.iter().find(|line| line.pv[0] == m).unwrap();
        assert_eq!(line.depth, 6);
        // Another one at the depth that is there already, and none.
        let other = *start.legal_moves().iter().find(|&&other| found.lines.iter().all(|line| line.pv[0] != other)).unwrap();
        let next = engine.analyse(Wanted { also: Some(other), ..wanted }, &Limits::depth(6), |_| {});
        assert_eq!((next.lines.len(), next.depth), (2, 6));
        assert!(next.lines.iter().any(|line| line.pv[0] == other && line.depth == 6) && next.nodes > found.nodes);
        assert_eq!(engine.analyse(1, &Limits::depth(6), |_| {}).lines.len(), 1);
        // One that is no move of the position is left out.
        assert_eq!(engine.analyse(Wanted { also: Some(Move::NONE), ..wanted }, &Limits::depth(6), |_| {}).lines.len(), 1);
    }
}

/// An analysis that was put aside goes on where it was, whatever was looked at meanwhile, and a position with one move is searched
/// like any other.
#[test]
fn an_analysis_can_wait() {
    let [first, second] = [POSITIONS[0], "W:Wa1,a3:Bb4,h8"].map(|fen| fen.parse::<Position>().unwrap());
    assert_eq!(second.legal_moves().len(), 1);
    let mut engine = engine(1);
    engine.set_position(first, &[]);
    let before = engine.analyse(3, &Limits { nodes: Some(100_000), ..Limits::default() }, |_| {});
    let study = engine.leave().unwrap();
    engine.set_position(second, &[]);
    assert_eq!(engine.analyse(3, &Limits::depth(9), |_| {}).depth, 9);
    engine.set_position(first, &[]);
    engine.resume(study);
    let again = engine.analyse(3, &Limits { nodes: Some(1), ..Limits::default() }, |_| {});
    assert_eq!((again.depth, &again.lines), (before.depth, &before.lines));
    assert!(again.nodes >= before.nodes);
    assert!(engine.analyse(3, &Limits::depth(before.depth + 1), |_| {}).nodes > before.nodes);
}

/// The key set-up of an ending counts as won only before it is reached. An analysis that goes to and fro gives each position its score.
#[test]
fn a_goal_that_is_reached_does_not_count_again() {
    let start: Position = "W:WKe5,Kg1,c3:BKh6,a3".parse().unwrap();
    let step = start.parse_move("g1-f2").unwrap();
    let mut engine = engine(1);
    let mut score = |moves: &[Move]| {
        engine.set_position(start, moves);
        engine.analyse(1, &Limits::nodes(20_000), |_| {}).lines[0].score
    };
    for _ in 0..3 {
        assert!(score(&[]) >= 2400);
        let reached = score(&[step]);
        assert!(reached.abs() < 2000, "{reached}");
    }
}
