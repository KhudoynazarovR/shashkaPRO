//! `shashki arena`, with the program itself on both sides.

use std::process::{Command, Output};

fn arena(random_plies: &str, workers: &str) -> Output {
    let shashki = env!("CARGO_BIN_EXE_shashki");
    Command::new(shashki)
        .args(["arena", "--engine", shashki, "--engine", shashki, "--option1", "Hash=1", "--option2", "Hash=1"])
        .args(["--games", "400", "--nodes", "1", "--random-plies", random_plies, "--concurrency", workers])
        .output()
        .unwrap()
}

/// With a fixed number of nodes the same opening is the same pair of games, and the margin would count it again.
#[test]
fn no_opening_comes_twice() {
    let match_of = |workers| {
        let text = String::from_utf8(arena("6", workers).stdout).unwrap();
        text[text.find("final:").expect(&text)..].lines().take(2).collect::<Vec<_>>().join("\n")
    };
    let one = match_of("1");
    assert!(one.ends_with("openings: 200 different in 200 pairs"), "{one}");
    // The seed alone decides which openings these are, so the games are the same, too.
    assert_eq!(one, match_of("3"));
}

#[test]
fn too_few_openings_are_noticed_before_the_first_game() {
    let output = arena("2", "2");
    assert!(!output.status.success() && output.stdout.is_empty(), "{output:?}");
    assert!(String::from_utf8_lossy(&output.stderr).contains("too few openings: 200 are needed"), "{output:?}");
}

/// Official openings, flying men and random moves in one match: each part of it has its share of all, and none twice.
#[test]
fn kinds_of_openings_are_mixed() {
    let shashki = env!("CARGO_BIN_EXE_shashki");
    let play = |skip: &str, workers: &str| {
        let output = Command::new(shashki)
            .args(["arena", "--engine", shashki, "--engine", shashki, "--option1", "Hash=1", "--option2", "Hash=1"])
            .args(["--nodes", "1", "--table", "../play/women.json"])
            .args(["--flying", "149", "--random", "298", "--games", "80", "--skip", skip, "--concurrency", workers])
            .output()
            .unwrap();
        (String::from_utf8(output.stdout).unwrap(), String::from_utf8(output.stderr).unwrap())
    };
    let (text, errors) = play("200", "3");
    assert!(errors.is_empty() && !text.contains("FAULTS"), "{errors}{text}");
    let report: Vec<_> = text[text.find("final:").expect(&text)..].lines().take(5).collect();
    assert_eq!(report[1], "openings: 40 different in 40 pairs");
    for (line, share) in report[2..].iter().zip(["  table: 20 games", "  flying: 20 games", "  random: 40 games"]) {
        assert!(line.starts_with(share), "{line}");
    }
    assert!(play("200", "1").0.contains(&report.join("\n")));
    let (text, errors) = play("580", "2");
    assert!(text.is_empty() && errors.contains("too few openings: 620 are needed"), "{errors}{text}");
}

/// Level openings from the seed alone, then a match from them in which the second engine has more positions and every game is
/// written down.
#[test]
fn starts_are_played_and_games_are_kept() {
    let shashki = env!("CARGO_BIN_EXE_shashki");
    let folder = std::env::temp_dir().join(format!("starts-{}", std::process::id()));
    std::fs::create_dir_all(&folder).unwrap();
    let (file, games) = (folder.join("starts.jsonl"), folder.join("games.jsonl"));
    let starts = |count: &str, threads: &str| {
        let words = ["starts", "--count", count, "--nodes", "500", "--within", "30", "--random-plies", "6", "--threads", threads];
        let output = Command::new(shashki).args(words).output().unwrap();
        assert!(output.status.success(), "{output:?}");
        String::from_utf8(output.stdout).unwrap()
    };
    let list = starts("30", "2");
    assert!(list.lines().count() == 30 && list.starts_with(&starts("10", "1")), "{list}");
    let field = |line: &str, name: &str| -> String {
        let rest = &line[line.find(&format!("\"{name}\": ")).expect(line) + name.len() + 4..];
        rest.trim_start_matches('"').split(['"', ',', '}']).next().unwrap().into()
    };
    assert!(list.lines().all(|line| field(line, "score").parse::<i32>().unwrap().abs() <= 30), "{list}");
    std::fs::write(&file, format!("{{\"about\": \"a line without a position\"}}\n{list}")).unwrap();

    let play = || {
        let output = Command::new(shashki)
            .args([
                "arena", "--engine", shashki, "--engine", shashki, "--option1", "Hash=1", "--option2", "Hash=1", "--games", "40",
            ])
            .args(["--nodes2", "2000", "--nodes", "20", "--skip", "5", "--concurrency", "2", "--table"])
            .args([&file, std::path::Path::new("--out"), &games])
            .output()
            .unwrap();
        (output.status.success(), String::from_utf8(output.stdout).unwrap(), String::from_utf8(output.stderr).unwrap())
    };
    let (good, text, errors) = play();
    assert!(good && errors.is_empty(), "{errors}");
    let nodes = |n: &str| {
        let line = text.lines().find(|line| line.starts_with(&format!("engine {n}:"))).expect(&text);
        line.split(", ").nth(1).unwrap().split(' ').next().unwrap().parse::<u64>().unwrap()
    };
    assert!(nodes("1") <= 20 && nodes("2") > 200, "{text}");
    let kept = std::fs::read_to_string(&games).unwrap();
    let mut points = [0.0; 2];
    let mut pairs = std::collections::BTreeMap::<usize, Vec<String>>::new();
    for line in kept.lines() {
        // The moves lead to the end that the line tells.
        let mut game: Vec<shashki::Position> =
            vec![line[line.find("\"start\": \"").unwrap() + 10..].split('"').next().unwrap().parse().unwrap()];
        for text in field(line, "moves").split(' ') {
            let p = game[game.len() - 1];
            game.push(p.make(p.parse_move(text).unwrap()));
        }
        let (result, white) = (field(line, "result"), field(line, "white").parse::<usize>().unwrap());
        let told = shashki::game::result(&game).expect("the game is over");
        assert_eq!(
            result,
            if told == "White wins" {
                "1-0"
            } else if told == "Black wins" {
                "0-1"
            } else {
                "1/2-1/2"
            },
            "{line}"
        );
        points[white - 1] += if result == "1-0" {
            1.0
        } else if result == "0-1" {
            0.0
        } else {
            0.5
        };
        points[2 - white] += if result == "0-1" {
            1.0
        } else if result == "1-0" {
            0.0
        } else {
            0.5
        };
        pairs.entry(field(line, "pair").parse().unwrap()).or_default().push(format!("{}{white}", game[0]));
    }
    assert_eq!(pairs.keys().copied().collect::<Vec<_>>(), (5..25).collect::<Vec<_>>());
    assert!(
        pairs.values().all(|two| two.len() == 2 && two[0][..two[0].len() - 1] == two[1][..two[1].len() - 1] && two[0] != two[1])
    );
    assert!(points[0] + points[1] == 40.0 && points[1] > points[0], "{points:?}");
    // Games that are there are never written over.
    let (good, text, errors) = play();
    assert!(!good && text.is_empty() && errors.contains("games.jsonl"), "{errors}");
    assert_eq!(std::fs::read_to_string(&games).unwrap(), kept);
    std::fs::remove_dir_all(&folder).unwrap();
}
