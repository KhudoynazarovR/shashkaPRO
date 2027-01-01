//! Behaviour of the whole engine.

mod common;

use common::Rng;
use shashki::board::{Color, DRAW_PLIES, Position};
use shashki::egdb::{Outcome, Tables, build::build};
use shashki::engine::{Engine, Limits, Options};
use shashki::moves::Move;
use shashki::params::Params;
use shashki::score::WIN;
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering::Relaxed};
use std::time::{Duration, Instant};

fn random_position(rng: &mut Rng, max: u32, kings: u32) -> Position {
    let side = if rng.below(2) == 0 { Color::White } else { Color::Black };
    Position { board: rng.board(max, kings), side, quiet_plies: 0 }
}

/// Whatever the limits, the answer is a legal move, or none if there is none.
#[test]
fn always_a_legal_move() {
    let mut rng = Rng(21);
    for threads in [1, 3] {
        let params = Params { second_look: 100 * (threads == 1) as i32, ..Default::default() };
        let mut engine = Engine::new(&Options { threads, hash_kb: 1 << 10, params, ..Default::default() }).unwrap();
        for i in 0..400 {
            let p = random_position(&mut rng, 12, i % 9);
            engine.set_position(p, &[]);
            let limits = match i % 4 {
                0 => Limits::nodes(1),
                1 => Limits::nodes(3000),
                2 => Limits::move_time(Duration::ZERO),
                _ => Limits::depth(6),
            };
            let info = engine.go(&limits, |_| {});
            let legal = p.legal_moves();
            assert_eq!(info.best().is_none(), legal.is_empty(), "{p}");
            let mut line = p;
            for &m in &info.pv {
                assert!(line.legal_moves().contains(&m), "{p} {:?}", info.pv);
                line = line.make(m);
            }
        }
    }
}

/// Nothing a tuner may try breaks the search.
#[test]
fn every_parameter_may_take_its_extreme_values() {
    let mut rng = Rng(22);
    for &(name, _, min, max, _) in Params::LIST {
        for value in [min, max] {
            let mut params = Params::default();
            assert!(params.set(name, value));
            let mut engine = Engine::new(&Options { hash_kb: 1 << 10, params, ..Default::default() }).unwrap();
            for i in 0..20 {
                let p = random_position(&mut rng, 12, i % 3);
                engine.set_position(p, &[]);
                let best = engine.go(&Limits::nodes(5000), |_| {}).best();
                assert!(best.map_or(p.legal_moves().is_empty(), |m| p.legal_moves().contains(&m)), "{name} {value} {p}");
            }
        }
    }
}

#[test]
fn fixed_limits_are_deterministic_and_exact() {
    let run = |limits: &Limits| {
        let mut engine = Engine::new(&Options { hash_kb: 4 << 10, ..Default::default() }).unwrap();
        let info = engine.go(limits, |_| {});
        (info.nodes, info.score, info.pv)
    };
    for limits in [Limits::depth(12), Limits::nodes(54_321)] {
        assert_eq!(run(&limits), run(&limits));
    }
    assert_eq!(run(&Limits::nodes(54_321)).0, 54_321);
}

/// What `shashki bench 12` says, with the hand-written evaluation: the nodes,
/// score and move of every position. The numbers are a signature of the
/// search. They change when it is meant to, and then must be written down
/// anew; work on its speed must leave them as they are.
#[test]
fn the_benchmark_is_the_same() {
    let expected = [
        ("W:Wa1,c1,e1,g1,b2,d2,f2,h2,a3,c3,e3,g3:Bb6,d6,f6,h6,a7,c7,e7,g7,b8,d8,f8,h8", 154221, 1, "c3-b4"),
        ("B:Wa1,c1,e1,g1,b2,d2,f2,h2,a3,d4,e3,g3:Bb6,d6,f6,h6,a7,c7,e7,g7,b8,d8,f8,h8", 96195, 2, "d6-c5"),
        ("W:Wa1,c1,e1,b2,f2,a3,c3,e3,g3,d4,h4:Bb6,d6,f6,h6,a7,c7,e7,b8,f8,h8,e5", 63469, -2, "a3-b4"),
        ("B:Wc3,e3,g3,d4,f4,b2,h2,c1,e1:Bd6,f6,c5,g5,b6,b8,h8,e7,c7", 37085, -222, "g5-h4"),
        ("W:Wc3,e3,g3,b4,f4,d2,h2,e1:Ba5,d6,f6,h6,c7,e7,b8,g7", 27966, -7, "e3-d4"),
        ("B:Wa3,c3,d2,e3,f2,g3,h4,e1,g1:Ba5,b6,c5,d6,f6,h6,e7,g7,f8", 69618, -171, "f6-e5"),
        ("W:Wb2,d2,f2,a3,c3,g3,h4:Bc5,e5,b6,d6,h6,e7,g7", 19812, -109, "f2-e3"),
        ("B:Wc1,e1,c3,e3,h2,b4,f4:Bd6,f6,h6,a7,e7,d8,h8", 52496, -2, "f6-g5"),
        ("W:Wa3,c3,e3,g3,f2:Bc5,e7,f6,h6,b8", 20923, 0, "g3-h4"),
        ("B:Wb2,d2,g3,h4:Ba5,d6,f6,h8", 23518, 12, "d6-c5"),
        ("W:WKd4,g1,a3:BKh8,b6,a7", 12211, -305, "d4-a1"),
        ("W:WKa1,c3,e1,h2:BKb8,d6,h6,g7", 48674, 108, "c3-b4"),
        ("B:WKc1,d2,f2,h4:BKe7,a5,g7,h6", 79797, 7, "g7-f6"),
        ("W:WKa1,Kc1,Kh2,b4:BKb8,Kd8,h6", 64714, 440, "b4-c5"),
        ("B:WKa1,Kh2,c3,g3:BKg7,Kf8,a7", 117173, -329, "g7:b2"),
        ("W:WKe1,Kc3,Kg3:BKh8,a7,c7,d6", 237437, 369, "c3-d2"),
    ];
    let mut engine = Engine::new(&Options { hash_kb: 16 << 10, ..Default::default() }).unwrap();
    for (fen, nodes, score, best) in expected {
        engine.new_game();
        engine.set_position(fen.parse().unwrap(), &[]);
        let info = engine.go(&Limits::depth(12), |_| {});
        assert_eq!((info.nodes, info.score, info.best().unwrap().to_string()), (nodes, score, best.to_string()), "{fen}");
    }
}

#[test]
fn time_limits_are_kept() {
    let mut engine = Engine::new(&Options::default()).unwrap();
    for ms in [5, 50] {
        let start = Instant::now();
        engine.go(&Limits::move_time(Duration::from_millis(ms)), |_| {});
        let spent = start.elapsed();
        assert!(spent >= Duration::from_millis(ms) && spent < Duration::from_millis(ms + 25), "{spent:?}");
    }
}

/// With `until_won` a search ends some plies after the length of the win that it has found, and says what a search to that
/// depth says. Who loses goes on, as there may be a longer defence.
#[test]
fn a_win_in_sight_ends_the_search() {
    let mut engine = Engine::new(&Options { hash_kb: 4 << 10, ..Default::default() }).unwrap();
    let mut run = |fen: &str, limits: &Limits| {
        engine.new_game();
        engine.set_position(fen.parse().unwrap(), &[]);
        let info = engine.go(limits, |_| {});
        (info.depth, info.score, info.nodes, info.pv)
    };
    let all = Limits::nodes(200_000);
    let short = Limits { until_won: true, ..all.clone() };
    for (fen, plies) in [("W:Wh2,f4,h4,Kd8:BKa1,h6", 9), ("W:WKa1,Kc1,c3:BKh8,h6", 5)] {
        let (long, quick) = (run(fen, &all), run(fen, &short));
        assert!(quick.0 >= plies + 4 && quick.2 < long.2, "{fen}: depth {}, {} nodes of {}", quick.0, quick.2, long.2);
        assert_eq!((quick.1, &quick.3), (long.1, &long.3), "{fen}");
        assert_eq!(quick.1, WIN - plies as i32, "{fen}");
        assert_eq!(quick, run(fen, &Limits::depth(quick.0)), "{fen}");
    }
    let lost = "B:Wh2,f4,g5,Kd8:BKa1,h6";
    let told = run(lost, &short);
    assert_eq!(told.1, 8 - WIN);
    assert_eq!(told, run(lost, &all));
}

#[test]
fn the_stop_flag_ends_the_search() {
    let mut engine = Engine::new(&Options { threads: 2, ..Default::default() }).unwrap();
    let stop = Arc::new(AtomicBool::new(false));
    let limits = Limits { stop: Some(stop.clone()), ..Default::default() };
    std::thread::scope(|scope| {
        scope.spawn(|| {
            std::thread::sleep(Duration::from_millis(50));
            stop.store(true, Relaxed);
        });
        assert!(engine.go(&limits, |_| {}).best().is_some());
    });
    // A flag that was set before the search is not forgotten.
    assert!(engine.go(&limits, |_| {}).best().is_some());

    stop.store(false, Relaxed);
    let last = engine.go(&limits, |info| stop.store(info.depth >= 5, Relaxed));
    assert!(last.depth >= 5);
}

/// Set by the report of a depth, it ends the search there: nothing of the next one is begun.
#[test]
fn a_report_ends_the_search_at_once() {
    let mut engine = Engine::new(&Options::default()).unwrap();
    let stop = Arc::new(AtomicBool::new(false));
    let limits = Limits { stop: Some(stop.clone()), ..Default::default() };
    for depth in 1..=8 {
        engine.new_game();
        let told = engine.go(&limits, |info| stop.store(info.depth >= depth, Relaxed));
        engine.new_game();
        let same = engine.go(&Limits::depth(depth), |_| {});
        assert_eq!((told.depth, told.nodes, told.score, told.pv), (depth, same.nodes, same.score, same.pv));
    }
}

/// Material in hundredths of a man for the side to move, searched full width
/// without any pruning rule: captures are always resolved.
fn plain(p: &Position, depth: u32, mut alpha: i32, beta: i32) -> i32 {
    let moves = p.legal_moves();
    if moves.is_empty() {
        return -5000;
    }
    if depth == 0 && !moves[0].is_capture() {
        let worth = |pieces: u32| (100 * pieces.count_ones() + 200 * (pieces & p.board.kings).count_ones()) as i32;
        let white = worth(p.board.white) - worth(p.board.black);
        return if p.side == Color::White { white } else { -white };
    }
    for m in moves {
        alpha = alpha.max(-plain(&p.make(m), depth.saturating_sub(1), -beta, -alpha));
        if alpha >= beta {
            break;
        }
    }
    alpha
}

/// Reductions and pruning may delay a combination but must not hide it: what
/// wins two men by force within nine plies, the engine sees at depth 12.
#[test]
fn finds_combinations() {
    let mut rng = Rng(41);
    let mut engine = Engine::new(&Options { hash_kb: 8 << 10, ..Default::default() }).unwrap();
    let (mut found, mut missed) = (0, Vec::new());
    while found < 150 {
        let mut p = Position::START;
        for _ in 0..8 + rng.below(24) {
            let moves = p.legal_moves();
            if moves.is_empty() {
                break;
            }
            p = p.make(moves[rng.below(moves.len() as u32) as usize]);
        }
        if plain(&p, 0, -9000, 9000).abs() > 100 || plain(&p, 5, 199, 200) < 200 {
            continue;
        }
        found += 1;
        engine.new_game();
        engine.set_position(p, &[]);
        let score = engine.go(&Limits::depth(12), |_| {}).score;
        // The first search is shallow. What the engine rejects may be refuted
        // further down, so a deeper unpruned search has the last word.
        if score < 120 && plain(&p, 9, 199, 200) >= 200 {
            missed.push(format!("{p} {score}"));
        }
    }
    assert!(missed.is_empty(), "{} of {found} missed: {missed:#?}", missed.len());
}

/// Plays won table positions to the end against the longest defence, with the
/// draw counter running.
#[test]
fn won_endings_are_won() {
    let dir = std::env::temp_dir().join(format!("shashki-search-{}", std::process::id()));
    build(&dir, 4, 2).unwrap();
    let tables = Arc::new(Tables::open(&dir).unwrap());
    let options = Options { hash_kb: 1 << 10, tables: Some(tables.clone()), ..Default::default() };
    let mut engine = Engine::new(&options).unwrap();
    let mut rng = Rng(77);
    let mut won = 0;
    while won < 150 {
        let start = random_position(&mut rng, 3, 4);
        if !tables.covers(&start.board) {
            continue;
        }
        engine.set_position(start, &[]);
        if engine.go(&Limits::nodes(2000), |_| {}).score < 6500 {
            continue;
        }
        won += 1;
        let mut moves = Vec::new();
        loop {
            engine.set_position(start, &moves);
            let p = *engine.position();
            assert!(p.quiet_plies < DRAW_PLIES, "{start} was drawn by the counter");
            let Some(m) = engine.go(&Limits::nodes(2000), |_| {}).best() else {
                assert_ne!(p.side, start.side, "{start} was lost");
                break;
            };
            moves.push(m);
            assert!(moves.len() < 400);
        }
    }
    drop(engine);
    std::fs::remove_dir_all(&dir).unwrap();
}

/// In a lost or drawn position the tables only choose the moves that hold and say the score. Among those moves the engine
/// plays as it does without tables: it resists, and tries to win.
#[test]
fn tables_do_not_make_it_give_up() {
    let dir = std::env::temp_dir().join(format!("shashki-resists-{}", std::process::id()));
    build(&dir, 4, 2).unwrap();
    let tables = Arc::new(Tables::open(&dir).unwrap());
    let plain = Options { hash_kb: 1 << 10, endgame: true, ..Default::default() };
    let engine = |tables| Engine::new(&Options { tables, ..plain.clone() }).unwrap();
    let (mut with, mut without) = (engine(Some(tables.clone())), engine(None));
    let search = |engine: &mut Engine, p: Position| {
        engine.new_game();
        engine.set_position(p, &[]);
        engine.go(&Limits::nodes(1000), |_| {})
    };
    // It lasts 52 plies, but three of the moves lose the king at once. To the tables all are alike.
    let p: Position = "B:Wg1,b6,f6:BKg3".parse().unwrap();
    let info = search(&mut with, p);
    assert!(info.score < -6900 && info.pv.len() == 1, "{info:?}");
    assert!(!["g3-e5", "g3-c7", "g3-f2"].contains(&p.move_text(info.pv[0]).as_str()), "{info:?}");
    // The next move ends the game by the five-move rule, also one that gives the king away. The tables do not rely on that.
    let (start, mut moves): (Position, _) = ("W:WKd6:BKf6".parse().unwrap(), vec![]);
    let last = "d6-c7 f6-g7 c7-b8 g7-h8 b8-c7 h8-g7 c7-d6 g7-f6".split(' ').fold(start, |p, text| {
        moves.push(p.parse_move(text).unwrap());
        p.make(moves[moves.len() - 1])
    });
    with.set_position(start, &moves);
    let best = with.go(&Limits::nodes(1000), |_| {}).best().unwrap();
    assert_eq!(tables.outcome(&last.make(best)), Some(Outcome::Draw), "{}", last.move_text(best));

    let mut rng = Rng(79);
    let (mut lost, mut free, mut narrow) = (0, 0, 0);
    while lost < 100 || free < 100 || narrow < 100 {
        // Any clock, as with few plies left a win of the other side may come too late.
        let p = Position { quiet_plies: rng.below(DRAW_PLIES), ..random_position(&mut rng, 3, 4) };
        let moves = p.legal_moves();
        let result = match tables.outcome(&p) {
            Some(result @ (Outcome::Loss(_) | Outcome::Draw)) if moves.len() > 1 => result,
            _ => continue,
        };
        let holds = |m: Move| !matches!(tables.outcome(&p.make(m)), Some(Outcome::Win(_)));
        let (info, alone) = (search(&mut with, p), search(&mut without, p));
        let all = moves.iter().all(|&m| holds(m) == (result == Outcome::Draw));
        if all {
            assert_eq!((info.nodes, info.best()), (alone.nodes, alone.best()), "{p}");
        }
        if result == Outcome::Draw {
            assert!(info.score.abs() < 100 && holds(info.pv[0]), "{p} {info:?}");
            *(if all { &mut free } else { &mut narrow }) += 1;
        } else {
            assert!(info.score < -6900 && info.pv.len() == 1, "{p} {info:?}");
            lost += 1;
        }
    }
    drop((with, tables));
    std::fs::remove_dir_all(&dir).unwrap();
}

/// Every reported line can be played, also where a win cuts the search short.
#[test]
fn reported_lines_are_legal() {
    let mut engine = Engine::new(&Options { hash_kb: 4 << 10, ..Default::default() }).unwrap();
    let mut rng = Rng(77);
    let special: Position = "W:WKf4,Ka5,c5,Kd6,Kc7,Kd8:BKe1,h8".parse().unwrap();
    for i in 0..150 {
        let p = if i == 0 { special } else { random_position(&mut rng, 6, 6) };
        engine.new_game();
        engine.set_position(p, &[]);
        engine.go(&Limits::nodes(if i == 0 { 60_000 } else { 10_000 }), |info| {
            let mut line = p;
            for &m in &info.pv {
                assert!(line.legal_moves().contains(&m), "{p} {:?}", info.pv);
                line = line.make(m);
            }
        });
    }
}

/// A position given with a draw counter but without its moves is not compared
/// with the boards of the game searched before.
#[test]
fn earlier_games_are_forgotten() {
    let start: Position = "W:WKd6:BKc3:0".parse().unwrap();
    let options = Options { hash_kb: 1 << 10, ..Default::default() };
    let mut used = Engine::new(&options).unwrap();
    let mut rng = Rng(5);
    for _ in 0..100 {
        let (mut p, mut moves) = (start, Vec::new());
        for _ in 0..8 {
            let legal = p.legal_moves();
            if legal.is_empty() {
                break;
            }
            let m = legal[rng.below(legal.len() as u32) as usize];
            p = p.make(m);
            moves.push(m);
        }
        used.new_game();
        used.set_position(start, &moves);
        used.go(&Limits::nodes(500), |_| {});
        // A sibling of the last position, as a plain position.
        used.new_game();
        used.set_position(p, &[]);
        let after_game = used.go(&Limits::nodes(2000), |_| {});
        let mut fresh = Engine::new(&options).unwrap();
        fresh.set_position(p, &[]);
        let alone = fresh.go(&Limits::nodes(2000), |_| {});
        assert_eq!((after_game.score, after_game.pv), (alone.score, alone.pv), "{p}");
    }
}
