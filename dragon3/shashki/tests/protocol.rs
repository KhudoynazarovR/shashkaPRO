//! The program itself: what others send to `shashki`, what has to come back, and who gets the points in its arena. Nothing
//! here depends on speed, so a busy machine changes nothing.

use shashki::{Engine, Limits, Network, Options};
use std::io::{BufRead, BufReader, Write};
use std::process::{Child, Command, Stdio};
use std::sync::Arc;
use std::sync::mpsc::{Receiver, channel};
use std::time::{Duration, Instant};

const SHASHKI: &str = env!("CARGO_BIN_EXE_shashki");
/// What hangs ends here. No machine needs so long for an answer.
const PATIENCE: Duration = Duration::from_secs(60);

struct Program(Child, Receiver<String>);

impl Program {
    fn start() -> Program {
        let mut child = Command::new(SHASHKI).stdin(Stdio::piped()).stdout(Stdio::piped()).spawn().unwrap();
        let output = BufReader::new(child.stdout.take().unwrap());
        let (lines, inbox) = channel();
        std::thread::spawn(move || output.lines().map_while(Result::ok).try_for_each(|line| lines.send(line)));
        Program(child, inbox)
    }

    fn say(&mut self, text: &str) {
        writeln!(self.0.stdin.as_mut().unwrap(), "{text}").unwrap();
    }

    /// The next line that begins so. A move before it comes too early, and an error is always wrong.
    fn until(&self, start: &str) -> String {
        let end = Instant::now() + PATIENCE;
        loop {
            let left = end.saturating_duration_since(Instant::now());
            let line = self.1.recv_timeout(left).unwrap_or_else(|_| panic!("no `{start}`"));
            if line.starts_with(start) {
                return line;
            }
            assert!(!line.starts_with("bestmove") && !line.starts_with("info string error"), "`{line}`, and no `{start}`");
        }
    }
}

impl Drop for Program {
    fn drop(&mut self) {
        let _ = self.0.kill();
        let _ = self.0.wait();
    }
}

#[test]
fn it_answers_while_it_thinks_and_stops() {
    let mut p = Program::start();
    p.say("position startpos\ngo infinite");
    p.until("info depth 5 ");
    p.say("isready");
    p.until("readyok");
    p.say("stop");
    p.until("bestmove ");
}

/// With a clock for eleven days it goes on, whatever the other clock says, and with an empty one the move comes at once.
#[test]
fn the_clock_is_that_of_the_side_to_move() {
    let mut p = Program::start();
    for (moves, own, other) in [("", "wtime", "btime"), (" moves c3-d4", "btime", "wtime")] {
        p.say(&format!("position startpos{moves}\ngo {own} 999999999 {other} 0"));
        p.until("info depth 12 ");
        p.say("stop");
        p.until("bestmove ");
        p.say(&format!("go {own} 0 {other} 999999999"));
        p.until("bestmove ");
    }
}

/// The system counts the threads while the program thinks. The helpers have to be there until the end.
#[cfg(target_os = "linux")]
#[test]
fn it_thinks_with_as_many_threads_as_it_is_told() {
    let mut p = Program::start();
    let [one, three] = [1, 3].map(|threads| {
        p.say(&format!("setoption name Threads value {threads}\nposition startpos\ngo infinite"));
        p.until("info depth 12 ");
        let count = std::fs::read_dir(format!("/proc/{}/task", p.0.id())).unwrap().count();
        p.say("stop");
        p.until("bestmove ");
        count
    });
    assert_eq!(three, one + 2);
}

/// An option does what the same option of the library does: the search looks at as many positions and finds the same line.
/// Each is set after a search and stays for the next ones.
/// Several lines come after each finished depth, the best first, and one line is said as if there were no such option.
#[test]
fn it_says_several_lines() {
    let mut p = Program::start();
    p.say("setoption name MultiPV value 3\nposition startpos\ngo depth 6");
    for depth in 1..=6 {
        let lines: Vec<String> = (1..=3).map(|k| p.until(&format!("info depth {depth} multipv {k} score cp "))).collect();
        let firsts: Vec<&str> = lines.iter().map(|line| line.split(" pv ").nth(1).unwrap().split(' ').next().unwrap()).collect();
        assert!(firsts[0] != firsts[1] && firsts[1] != firsts[2] && firsts[0] != firsts[2], "{lines:?}");
        if depth == 6 {
            assert_eq!(p.until("bestmove "), format!("bestmove {}", firsts[0]));
        }
    }
    p.say("setoption name MultiPV value 1\nposition startpos\ngo depth 2");
    p.until("info depth 2 score cp ");
    p.until("bestmove ");
}

#[test]
fn options_reach_the_search() {
    let folder = std::env::temp_dir().join(format!("shashki-protocol-{}", std::process::id()));
    std::fs::create_dir(&folder).unwrap();
    // Networks that say the same of every board: the header, weights of zero, and what is added to them at the end.
    let [(main, network), (ends, end_network)] = [("main.bin", 6_000), ("ends.bin", 150_000)].map(|(name, says)| {
        let mut bytes = b"SHNN0001".to_vec();
        bytes.extend([128u32, 128, 6].iter().flat_map(|n| n.to_le_bytes()));
        bytes.resize(64 + 2 * 128 * (128 + 1 + 2 * 6), 0);
        bytes.extend([says; 16].iter().flat_map(|n: &i32| n.to_le_bytes()));
        let path = folder.join(name).into_os_string().into_string().unwrap();
        std::fs::write(&path, bytes).unwrap();
        let network = Arc::new(Network::load(&path).unwrap());
        (path, network)
    });
    let full = ("W:Wa3,c3,b2,d2,f2,e3,g3,Kh2:Ba7,b8,c7,d6,e7,f6,h6", 15);
    // The stronger side is to move.
    let ending = ("W:WKa1,Kc1,c3:BKh8,h6", 8);
    type Change<'a> = &'a dyn Fn(&mut Options);
    let steps: [(&str, &str, (&str, u32), Change); 9] = [
        ("Hash", "1", full, &|o| o.hash_kb = 1 << 10),
        ("soft_pieces", "24", full, &|o| assert!(o.params.set("soft_pieces", 24))),
        ("Analysis", "1", full, &|o| assert!(o.params.set("analysis", 1))),
        ("Analysis", "0", full, &|o| assert!(o.params.set("analysis", 0))),
        ("EvalFile", &main, ending, &|o| o.network = Some(network.clone())),
        ("EndFile", &ends, ending, &|o| o.end_network = Some(end_network.clone())),
        ("EndWeaker", "true", ending, &|o| o.end_weaker = true),
        ("EndStronger", "true", ending, &|o| o.end_stronger = true),
        ("Endgame", "true", ending, &|o| o.endgame = true),
    ];
    let (mut p, mut options) = (Program::start(), Options::default());
    for (name, value, (fen, depth), change) in steps {
        let search = |options: &Options| {
            let mut engine = Engine::new(options).unwrap();
            engine.set_position(fen.parse().unwrap(), &[]);
            let info = engine.go(&Limits::depth(depth), |_| {});
            let (mut at, mut line) = (*engine.position(), String::new());
            for m in info.pv {
                line += &format!(" {}", at.move_text(m));
                at = at.make(m);
            }
            (info.nodes.to_string(), line)
        };
        let before = search(&options);
        change(&mut options);
        let expected = search(&options);
        assert_ne!(expected, before, "{name} changes nothing here, so this needs another position");
        p.say(&format!("setoption name {name} value {value}\nposition fen {fen}\ngo depth {depth}"));
        let last = p.until(&format!("info depth {depth} "));
        p.until("bestmove ");
        let (numbers, line) = last.split_once(" pv").unwrap();
        let nodes = numbers.split(' ').skip_while(|word| *word != "nodes").nth(1).unwrap();
        assert_eq!((nodes.into(), line.into()), expected, "{name}");
    }
    std::fs::remove_dir_all(folder).unwrap();
}

/// What a match says, and the wins, draws and losses of the first engine.
fn arena(first: &str, second: &str, games: &str, pace: [&str; 2]) -> (String, [u32; 3]) {
    let engines = ["arena", "--verbose", "--engine", first, "--engine", second, "--games", games];
    let output = Command::new(SHASHKI).args(engines).args(pace).output().unwrap();
    let text = String::from_utf8(output.stdout).unwrap();
    let last = text.lines().find(|line| line.starts_with("final:")).unwrap_or_else(|| panic!("no result: {text}"));
    let count = |sign| last.split(' ').find_map(|word| word.strip_prefix(sign)).unwrap().parse().unwrap();
    let score = ['+', '=', '-'].map(count);
    (text, score)
}

/// With no time at all White loses with the first move of the game, and that is one engine and then the other.
#[test]
fn a_loss_on_time_is_a_loss() {
    let (text, score) = arena(SHASHKI, SHASHKI, "2", ["--tc", "0+0"]);
    for game in ["pair 0 game 0: 0 after", "pair 0 game 1: 1 after"] {
        assert!(text.lines().any(|line| line.starts_with(game) && line.contains("time forfeit")), "{text}");
    }
    assert!(score == [1, 0, 1] && text.contains("FAULTS 2"), "{text}");
}

/// An engine that looks one half-move ahead loses, and the other one gets the points with both colours.
#[cfg(unix)]
#[test]
fn the_points_go_to_the_engine_that_wins() {
    let weak = std::env::temp_dir().join(format!("shashki-weak-{}.sh", std::process::id()));
    let shorter = r#"while read -r line; do case $line in go*) echo go depth 1;; *) echo "$line";; esac; done"#;
    std::fs::write(&weak, format!("{shorter} | '{SHASHKI}'\n")).unwrap();
    let (text, [wins, _, losses]) = arena(SHASHKI, &format!("sh {}", weak.display()), "10", ["--nodes", "4000"]);
    std::fs::remove_file(weak).unwrap();
    assert!(wins > losses + 5 && !text.contains("FAULTS"), "{text}");
}
