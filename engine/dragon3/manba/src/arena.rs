//! `shashki arena`: matches between two programs that speak the protocol of
//! [`crate::protocol`].
//!
//! Every opening is played twice with colours swapped, and the pair of games
//! is the unit of the statistics: the two results are not independent, pairs
//! are, as long as no opening comes twice. The arena owns the rules; an illegal
//! move, a crash or an exhausted clock loses the game and is reported. Engine
//! scores never adjudicate a game.

use shashki::board::{Board, Color, Position};
use shashki::engine::{Engine, Limits, Options};
use shashki::moves::Move;
use std::collections::HashSet;
use std::error::Error;
use std::fs::File;
use std::io::{BufRead, BufReader, Write};
use std::process::{Child, ChildStdin, ChildStdout, Command, Stdio};
use std::sync::Mutex;
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering::Relaxed};
use std::time::{Duration, Instant};

const USAGE: &str = "\
usage: shashki arena --engine <command> --engine <command> [options]
  --option1 K=V, --option2 K=V   engine options, repeatable
  --games N                      number of games, default 200
  --concurrency N                games at a time, default 1
  --cpus LIST                    pin game i to the i-th CPU, e.g. 8,9,10,11
  --nodes N | --movetime MS | --depth N | --tc SEC+INC
  --nodes2 N                     as many nodes for the second engine instead
  --random-plies N               random moves that open each pair, default 10
  --opening-bias N               largest advantage an opening may give, in points
                                 of the hand-written evaluation, default 80
  --table FILE                   also open with every position in this file, such as
                                 ../play/openings.json; repeatable
  --flying N                     and with N random ones in which one man of each side
                                 stands on another square before the first move
  --random N                     and with N of random moves. With these three the match
                                 has only the openings they name, well mixed, and the
                                 report has a line for each kind
  --sprt ELO0,ELO1               stop when one hypothesis is accepted (5% errors)
  --seed N                       opening seed, default 1. It alone decides the openings
                                 and their order, and none comes twice in a match
  --skip N                       leave out the first N openings of the seed, which
                                 an earlier match of N pairs has had, default 0
  --out FILE                     write every game into this new file, a line of JSON for
                                 each: its pair in the list of the seed, which engine has
                                 White, the result, the start and the moves
  --verbose                      print every game";

const STARTS: &str = "\
usage: shashki starts [options]
  Prints different positions that a search calls level, a line of JSON for each, and stops
  at --count. `arena --table` reads them.
  --champion FILE                judge with this network and the one beside it for endings, as
                                 the option Champion does; without it by the written rules
  --count N                      how many, default 100
  --seed N                       default 1. It alone decides the list, and a longer list
                                 begins with the shorter
  --random-plies N               random moves before each, default 10
  --nodes N                      positions for each search, default 1000000
  --within N                     largest advantage of either side, in points, default 30
  --threads N                    default 1";

#[derive(Clone)]
enum Pace {
    Fixed(String),
    Clock(Duration, Duration),
}

struct Config {
    commands: Vec<String>,
    options: [Vec<(String, String)>; 2],
    games: usize,
    concurrency: usize,
    cpus: Vec<String>,
    /// Of the first engine and of the second.
    paces: [Pace; 2],
    random_plies: usize,
    opening_bias: i32,
    tables: Vec<String>,
    flying: usize,
    random: Option<usize>,
    sprt: Option<(f64, f64)>,
    seed: u64,
    skip: usize,
    out: Option<String>,
    verbose: bool,
}

fn parse(args: &[String]) -> Result<Config, String> {
    let mut c = Config {
        commands: Vec::new(),
        options: [Vec::new(), Vec::new()],
        games: 200,
        concurrency: 1,
        cpus: Vec::new(),
        paces: [Pace::Fixed("nodes 10000".into()), Pace::Fixed("nodes 10000".into())],
        random_plies: 10,
        opening_bias: 80,
        tables: Vec::new(),
        flying: 0,
        random: None,
        sprt: None,
        seed: 1,
        skip: 0,
        out: None,
        verbose: false,
    };
    let mut second = None;
    let mut words = args.iter();
    while let Some(flag) = words.next() {
        if flag == "--verbose" {
            c.verbose = true;
            continue;
        }
        if flag == "--help" {
            return Err(USAGE.into());
        }
        let value = words.next().ok_or_else(|| format!("{flag} needs a value\n{USAGE}"))?;
        let bad = || format!("bad value for {flag}: {value}");
        let number = || value.parse::<usize>().map_err(|_| bad());
        match flag.as_str() {
            "--engine" => c.commands.push(value.clone()),
            "--option1" | "--option2" => {
                let (k, v) = value.split_once('=').ok_or_else(bad)?;
                c.options[(flag == "--option2") as usize].push((k.into(), v.into()));
            }
            "--games" => c.games = number()?,
            "--concurrency" => c.concurrency = number()?.max(1),
            "--cpus" => c.cpus = value.split(',').map(String::from).collect(),
            "--nodes" | "--movetime" | "--depth" => {
                let pace = Pace::Fixed(format!("{} {}", &flag[2..], number()?));
                c.paces = [pace.clone(), pace];
            }
            "--nodes2" => second = Some(Pace::Fixed(format!("nodes {}", number()?))),
            "--tc" => {
                let (base, inc) = value.split_once('+').unwrap_or((value, "0"));
                let seconds = |s: &str| s.parse().ok().and_then(|s| Duration::try_from_secs_f64(s).ok()).ok_or_else(bad);
                let pace = Pace::Clock(seconds(base)?, seconds(inc)?);
                c.paces = [pace.clone(), pace];
            }
            "--random-plies" => c.random_plies = number()?,
            "--opening-bias" => c.opening_bias = number()? as i32,
            "--sprt" => {
                let (a, b) = value.split_once(',').ok_or_else(bad)?;
                c.sprt = Some((a.parse().map_err(|_| bad())?, b.parse().map_err(|_| bad())?));
            }
            "--table" => c.tables.push(value.clone()),
            "--flying" => c.flying = number()?,
            "--random" => c.random = Some(number()?),
            "--seed" => c.seed = number()? as u64,
            "--skip" => c.skip = number()?,
            "--out" => c.out = Some(value.clone()),
            _ => return Err(format!("unknown option: {flag}\n{USAGE}")),
        }
    }
    if c.commands.len() != 2 {
        return Err(USAGE.into());
    }
    if let Some(pace) = second {
        c.paces[1] = pace;
    }
    Ok(c)
}

/// One engine process.
struct Player {
    child: Child,
    input: ChildStdin,
    output: BufReader<ChildStdout>,
    line: String,
}

/// What an engine said about the move it plays.
#[derive(Default)]
struct Answer {
    text: String,
    depth: u64,
    nodes: u64,
    /// 1 when it has proved a win, -1 for a loss.
    proof: i64,
}

impl Player {
    fn start(command: &str, options: &[(String, String)], cpu: Option<&str>) -> Result<Player, String> {
        let mut words: Vec<&str> = Vec::new();
        if let Some(cpu) = cpu {
            words.extend(["taskset", "-c", cpu]);
        }
        words.extend(command.split_whitespace());
        let (program, args) = words.split_first().ok_or("empty engine command")?;
        let mut child = Command::new(program)
            .args(args)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .spawn()
            .map_err(|e| format!("{command}: {e}"))?;
        let input = child.stdin.take().expect("stdin is piped");
        let output = BufReader::new(child.stdout.take().expect("stdout is piped"));
        let mut player = Player { child, input, output, line: String::new() };
        player.send("uci")?;
        player.wait_for("uciok")?;
        for (k, v) in options {
            player.send(&format!("setoption name {k} value {v}"))?;
        }
        player.sync()?;
        Ok(player)
    }

    fn send(&mut self, line: &str) -> Result<(), String> {
        writeln!(self.input, "{line}").map_err(|e| format!("engine is gone: {e}"))
    }

    fn read(&mut self) -> Result<&str, String> {
        self.line.clear();
        match self.output.read_line(&mut self.line) {
            Ok(0) => Err("engine closed its output".into()),
            Ok(_) => Ok(self.line.trim_end()),
            Err(e) => Err(e.to_string()),
        }
    }

    fn wait_for(&mut self, word: &str) -> Result<(), String> {
        loop {
            let line = self.read()?;
            if line.starts_with("info string error") {
                return Err(line.into());
            }
            if line == word {
                return Ok(());
            }
        }
    }

    fn sync(&mut self) -> Result<(), String> {
        self.send("isready")?;
        self.wait_for("readyok")
    }

    fn think(&mut self, position: &str, go: &str) -> Result<Answer, String> {
        self.send(&format!("{position}\n{go}"))?;
        let mut answer = Answer::default();
        loop {
            let line = self.read()?;
            let mut words = line.split_whitespace();
            match words.next() {
                Some("bestmove") => {
                    answer.text = words.next().unwrap_or("").into();
                    return Ok(answer);
                }
                Some("info") => {
                    if line.starts_with("info string error") {
                        return Err(line.into());
                    }
                    while let Some(word) = words.next() {
                        let mut number = || words.next().and_then(|v| v.parse::<i64>().ok()).unwrap_or(0);
                        match word {
                            "depth" => answer.depth = number() as u64,
                            "nodes" => answer.nodes = number() as u64,
                            "cp" => answer.proof = 0,
                            "win" => answer.proof = number().signum(),
                            "pv" => break,
                            _ => {}
                        }
                    }
                }
                _ => {}
            }
        }
    }
}

impl Drop for Player {
    fn drop(&mut self) {
        let _ = self.send("quit");
        // Give it a moment to leave by itself.
        for _ in 0..50 {
            if !matches!(self.child.try_wait(), Ok(None)) {
                return;
            }
            std::thread::sleep(Duration::from_millis(2));
        }
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}

#[derive(Default, Clone, Copy)]
struct Usage {
    moves: u64,
    nodes: u64,
    depth: u64,
    time: Duration,
}

struct Outcome {
    /// 1 when White won, 0.5 for a draw.
    white: f64,
    reason: String,
    /// The game as the protocol gives it to an engine: `position ... moves ...`.
    game: String,
    plies: usize,
    /// Set when an engine misbehaved.
    fault: bool,
}

/// The first of `players` and of `paces` has White.
fn play(players: [&mut Player; 2], opening: &Opening, paces: [&Pace; 2], usage: &mut [Usage; 2]) -> Result<Outcome, String> {
    let [white, black] = players;
    let mut history = vec![opening.start];
    let mut command = match opening.start {
        Position::START => String::from("position startpos moves"),
        start => format!("position fen {start} moves"),
    };
    for &m in &opening.moves {
        let p = history[history.len() - 1];
        command.push_str(&format!(" {}", p.move_text(m)));
        history.push(p.make(m));
    }
    let mut clocks = paces.map(|pace| match pace {
        Pace::Clock(base, _) => *base,
        Pace::Fixed(_) => Duration::ZERO,
    });
    for player in [&mut *white, &mut *black] {
        player.send("ucinewgame")?;
        player.sync()?;
    }
    loop {
        let p = history[history.len() - 1];
        let turn = p.side as usize;
        let plies = history.len() - 1;
        let end = |white: f64, reason: &str, fault: bool| {
            Ok(Outcome { white, reason: reason.into(), game: command.clone(), plies, fault })
        };
        let lost = if p.side == Color::White { 0.0 } else { 1.0 };
        if p.legal_moves().is_empty() {
            return end(lost, "no moves", false);
        }
        if let Some(reason) = shashki::game::draw(&history) {
            return end(0.5, reason, false);
        }
        let go = match paces[turn] {
            Pace::Fixed(limit) => format!("go {limit}"),
            Pace::Clock(_, inc) => {
                let [white, black] = clocks.map(|c| c.as_millis());
                let inc = inc.as_millis();
                format!("go wtime {white} btime {black} winc {inc} binc {inc}")
            }
        };
        let player = if turn == 0 { &mut *white } else { &mut *black };
        let start = Instant::now();
        let answer = match player.think(&command, &go) {
            Ok(answer) => answer,
            Err(message) => return end(lost, &format!("{message} at {p}"), true),
        };
        let spent = start.elapsed();
        let u = &mut usage[turn];
        u.moves += 1;
        u.nodes += answer.nodes;
        u.depth += answer.depth;
        u.time += spent;
        if let Pace::Clock(_, inc) = paces[turn] {
            match clocks[turn].checked_sub(spent) {
                Some(left) => clocks[turn] = left + *inc,
                None => return end(lost, &format!("time forfeit at {p}"), true),
            }
        }
        match p.parse_move(&answer.text) {
            Ok(m) => {
                command.push_str(&format!(" {}", p.move_text(m)));
                history.push(p.make(m));
            }
            Err(message) => return end(lost, &format!("{message} at {p}"), true),
        }
    }
}

fn random(state: &mut u64) -> u64 {
    *state = state.wrapping_add(0x9E37_79B9_7F4A_7C15);
    let z = (*state ^ *state >> 30).wrapping_mul(0xBF58_476D_1CE4_E5B9);
    let z = (z ^ z >> 27).wrapping_mul(0x94D0_49BB_1331_11EB);
    z ^ z >> 31
}

/// Where the openings of a match come from, as the report names them.
const KINDS: [&str; 3] = ["table", "flying", "random"];

#[derive(Clone, PartialEq, Debug)]
struct Opening {
    /// Index into [`KINDS`].
    kind: usize,
    start: Position,
    moves: Vec<Move>,
}

impl Opening {
    fn end(&self) -> Position {
        self.moves.iter().fold(self.start, |p, &m| p.make(m))
    }

    /// The same for two openings that lead to the same pair of games: every pair is played with both colours, so a
    /// position and its mirror image with the other side to move are one.
    fn key(&self) -> Board {
        let end = self.end();
        if end.side == Color::White { end.board } else { end.board.flipped() }
    }
}

/// Every position in the text of a file: one a line, or the strings of JSON.
fn table(text: &str) -> Result<Vec<Opening>, String> {
    let fields = text.split(['"', '\n']).map(str::trim).filter(|s| s.starts_with("W:") || s.starts_with("B:"));
    fields.map(|s| Ok(Opening { kind: 0, start: s.parse().map_err(|e| format!("{s}: {e}"))?, moves: Vec::new() })).collect()
}

/// The first position with one man of each side on another square.
fn flying(seed: &mut u64) -> Option<Opening> {
    let mut one_of = |set: u32| {
        let nth = random(seed) as usize % set.count_ones() as usize;
        1 << (0..32).filter(|sq| set >> sq & 1 != 0).nth(nth).expect("fewer than there are")
    };
    let mut board = Board::START;
    // Both leave before one of them lands, so each can also take the place of the other.
    let from: [u32; 2] = [one_of(board.white), one_of(board.black)];
    board.white ^= from[0];
    board.black ^= from[1];
    let white: u32 = one_of(!board.occupied());
    board.white |= white;
    let black: u32 = one_of(!board.occupied());
    board.black |= black;
    let moved = white != from[0] && black != from[1] && board.is_valid();
    moved.then_some(Opening { kind: 1, start: Position { board, ..Position::START }, moves: Vec::new() })
}

fn random_moves(plies: usize, seed: &mut u64) -> Option<Opening> {
    let mut p = Position::START;
    let mut moves = Vec::new();
    while moves.len() < plies {
        let legal = p.legal_moves();
        if legal.is_empty() {
            return None;
        }
        let m = legal[random(seed) as usize % legal.len()];
        moves.push(m);
        p = p.make(m);
    }
    Some(Opening { kind: 2, start: Position::START, moves })
}

/// Who says that an opening is level: an engine, how long it searches, and how
/// many points it may give one side.
struct Judge {
    options: Options,
    limits: Limits,
    bias: i32,
}

impl Judge {
    /// A short look with the hand-written evaluation.
    fn quick(bias: i32) -> Judge {
        Judge { options: Options { hash_kb: 2 << 10, ..Default::default() }, limits: Limits::depth(9), bias }
    }
}

/// `count` new openings from `draw` that the judge considers playable for both
/// sides, each with the score that the side to move has. None ends in a position that is in `seen`, because with a fixed
/// number of nodes the games from it are copies: they say nothing new, and the
/// margin counts them. The seed alone decides the list, and a longer one begins
/// with the shorter. It is made before the first game, so that too few are
/// noticed in time.
fn openings(
    count: usize,
    by: &Judge,
    mut seed: u64,
    workers: usize,
    seen: &mut HashSet<Board>,
    draw: impl Fn(&mut u64) -> Option<Opening>,
) -> Result<Vec<(Opening, i32)>, String> {
    /// So many draws in a row to nothing new mean that there is no more.
    const TRIES: usize = 10_000;
    let judge = |_| Engine::new(&by.options);
    let mut judges = (0..workers).map(judge).collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())?;
    let (mut lines, mut tries) = (Vec::new(), 0);
    while lines.len() < count && tries < TRIES {
        let mut new = Vec::new();
        while new.len() < 16 * workers && tries < TRIES {
            tries += 1;
            if let Some(line) = draw(&mut seed)
                && seen.insert(line.key())
            {
                tries = 0;
                new.push((line, 0));
            }
        }
        std::thread::scope(|scope| {
            for (judge, part) in judges.iter_mut().zip(new.chunks_mut(16)) {
                scope.spawn(move || {
                    for (line, score) in part {
                        judge.new_game();
                        judge.set_position(line.end(), &[]);
                        *score = judge.go(&by.limits, |_| {}).score;
                    }
                });
            }
        });
        lines.extend(new.into_iter().filter(|(_, score)| score.abs() <= by.bias));
    }
    if lines.len() < count {
        return Err(format!(
            "too few openings: {count} are needed, and there are only {} within {} points",
            lines.len(),
            by.bias
        ));
    }
    lines.truncate(count);
    Ok(lines)
}

/// All openings of the match, those to be skipped among them.
fn all_openings(c: &Config, count: usize, workers: usize) -> Result<Vec<Opening>, String> {
    let (mut seen, seed, by) = (HashSet::new(), c.seed << 32, Judge::quick(c.opening_bias));
    let by_moves = |count, seen: &mut _| {
        openings(count, &by, seed, workers, seen, |s| random_moves(c.random_plies, s))
            .map(|all| all.into_iter().map(|(line, _)| line).collect::<Vec<_>>())
            .map_err(|e| format!("{e} after {} random moves. Raise --random-plies", c.random_plies))
    };
    if c.tables.is_empty() && c.flying == 0 && c.random.is_none() {
        return by_moves(count, &mut seen);
    }
    let mut named = Vec::new();
    for file in &c.tables {
        let found = std::fs::read_to_string(file).map_err(|e| e.to_string()).and_then(|text| table(&text));
        let found = found.map_err(|e| format!("{file}: {e}"))?;
        if found.is_empty() {
            return Err(format!("{file}: no position"));
        }
        named.extend(found.into_iter().filter(|line| seen.insert(line.key())));
    }
    // In another order for every seed, because tables have their entries sorted.
    let mut s = !seed;
    for i in (1..named.len()).rev() {
        named.swap(i, random(&mut s) as usize % (i + 1));
    }
    let flying = openings(c.flying, &by, seed ^ 1 << 31, workers, &mut seen, flying).map_err(|e| format!("{e} for --flying"))?;
    let flying = flying.into_iter().map(|(line, _)| line).collect();
    let kinds = [named, flying, by_moves(c.random.unwrap_or(0), &mut seen)?];
    // Every part of the match gets its share of each kind, also when it is stopped early or played in turns.
    let mut all = Vec::new();
    for kind in kinds {
        let of = kind.len() as f64;
        all.extend(kind.into_iter().enumerate().map(|(i, line)| ((i as f64 + 0.5) / of, line)));
    }
    all.sort_by(|a, b| a.0.total_cmp(&b.0));
    if all.len() < count {
        return Err(format!("too few openings: {count} are needed, and --table, --flying and --random name only {}", all.len()));
    }
    Ok(all.into_iter().map(|(_, line)| line).collect())
}

/// Results of game pairs from the first engine's point of view.
#[derive(Default, Clone)]
struct Score {
    wins: u64,
    draws: u64,
    losses: u64,
    /// Pairs by points: 0, 0.5, 1, 1.5, 2.
    pairs: [u64; 5],
}

impl Score {
    fn add_pair(&mut self, results: [f64; 2]) {
        for r in results {
            match r {
                1.0 => self.wins += 1,
                0.5 => self.draws += 1,
                _ => self.losses += 1,
            }
        }
        self.pairs[((results[0] + results[1]) * 2.0) as usize] += 1;
    }

    /// Number of pairs, mean points per game, variance of a pair's mean.
    fn moments(&self) -> (f64, f64, f64) {
        let n = self.pairs.iter().sum::<u64>() as f64;
        let points = |i: usize| i as f64 / 4.0;
        let mean = self.pairs.iter().enumerate().map(|(i, &c)| points(i) * c as f64).sum::<f64>() / n;
        let var = self.pairs.iter().enumerate().map(|(i, &c)| (points(i) - mean).powi(2) * c as f64).sum::<f64>() / n;
        (n, mean, var)
    }

    /// Elo difference and the half-width of its 95% interval.
    fn elo(&self) -> (f64, f64) {
        let (n, mean, var) = self.moments();
        let margin = 1.96 * (var / n).sqrt();
        let low = elo_of(mean - margin);
        let high = elo_of(mean + margin);
        (elo_of(mean), (high - low) / 2.0)
    }

    /// Log-likelihood ratio of `elo1` against `elo0` (normal approximation).
    fn llr(&self, elo0: f64, elo1: f64) -> f64 {
        let (n, mean, var) = self.moments();
        if var == 0.0 {
            return 0.0;
        }
        let (s0, s1) = (points_of(elo0), points_of(elo1));
        n * (s1 - s0) * (2.0 * mean - s0 - s1) / (2.0 * var)
    }
}

fn points_of(elo: f64) -> f64 {
    1.0 / (1.0 + 10f64.powf(-elo / 400.0))
}

fn elo_of(points: f64) -> f64 {
    let p = points.clamp(1e-4, 1.0 - 1e-4);
    -400.0 * (1.0 / p - 1.0).log10()
}

impl std::fmt::Display for Score {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        let (elo, margin) = self.elo();
        let Score { wins, draws, losses, pairs } = self;
        let games = wins + draws + losses;
        write!(f, "{games} games  +{wins} ={draws} -{losses}  pairs {pairs:?}  Elo {elo:+.1} ± {margin:.1}")
    }
}

#[derive(Default)]
struct Tally {
    score: Score,
    /// The same for each of [`KINDS`].
    kinds: [Score; 3],
    usage: [Usage; 2],
    faults: u64,
    /// The keys of the openings.
    openings: HashSet<Board>,
}

/// A game as a line of `--out`.
fn record(pair: usize, game: usize, o: &Outcome) -> String {
    let result = match o.white {
        1.0 => "1-0",
        0.0 => "0-1",
        _ => "1/2-1/2",
    };
    let (start, moves) = o.game.split_once(" moves").expect("the command has moves");
    let start = start.strip_prefix("position fen ").map_or(Position::START.to_string(), String::from);
    let quoted = |s: &str| s.replace(['\\', '"'], "'").replace(char::is_control, " ");
    format!(
        "{{\"pair\": {pair}, \"white\": {}, \"result\": \"{result}\", \"reason\": \"{}\", \"fault\": {}, \"start\": \"{start}\", \"moves\": \"{}\"}}\n",
        game + 1,
        quoted(&o.reason),
        o.fault,
        moves.trim_start()
    )
}

fn summary(c: &Config, t: &Tally) -> String {
    let mut text = t.score.to_string();
    if let Some((a, b)) = c.sprt {
        text.push_str(&format!("  LLR {:.2}", t.score.llr(a, b)));
    }
    if t.faults > 0 {
        text.push_str(&format!("  FAULTS {}", t.faults));
    }
    text
}

pub fn run(args: &[String]) -> Result<(), Box<dyn Error>> {
    let config = parse(args)?;
    let pairs = config.games.div_ceil(2);
    let workers = config.concurrency.min(pairs).max(1);
    let lines = &all_openings(&config, config.skip + pairs, workers)?[config.skip..];
    let out = config.out.as_ref().map(|path| File::create_new(path).map_err(|e| format!("{path}: {e}")));
    let out = out.transpose()?.map(Mutex::new);
    let tally = Mutex::new(Tally::default());
    let next = AtomicUsize::new(0);
    let done = AtomicBool::new(false);
    // log((1 - 0.05) / 0.05)
    let bound = 19f64.ln();

    let worker = |slot: usize| -> Result<(), String> {
        let cpu = (!config.cpus.is_empty()).then(|| config.cpus[slot % config.cpus.len()].as_str());
        let start = |i: usize| Player::start(&config.commands[i], &config.options[i], cpu);
        let mut engines = [start(0)?, start(1)?];
        loop {
            let pair = next.fetch_add(1, Relaxed);
            if pair >= pairs || done.load(Relaxed) {
                return Ok(());
            }
            let line = &lines[pair];
            let mut results = [0.0; 2];
            let mut usage = [Usage::default(); 2];
            let (mut faults, mut games) = (0, String::new());
            for (game, result) in results.iter_mut().enumerate() {
                let [first, second] = &mut engines;
                // `by_color[0]` belongs to White.
                let mut by_color = [Usage::default(); 2];
                let order = if game == 0 { [first, second] } else { [second, first] };
                let paces = [&config.paces[game], &config.paces[1 - game]];
                let outcome = play(order, line, paces, &mut by_color)?;
                *result = if game == 0 { outcome.white } else { 1.0 - outcome.white };
                for (color, u) in by_color.iter().enumerate() {
                    let total = &mut usage[color ^ game];
                    total.moves += u.moves;
                    total.nodes += u.nodes;
                    total.depth += u.depth;
                    total.time += u.time;
                }
                games.push_str(&record(config.skip + pair, game, &outcome));
                if outcome.fault {
                    faults += 1;
                    eprintln!("FAULT in pair {pair} game {game}: {}", outcome.reason);
                    for (i, engine) in engines.iter_mut().enumerate() {
                        *engine = start(i)?;
                    }
                }
                if config.verbose {
                    println!("pair {pair} game {game}: {} after {} plies, {}", *result, outcome.plies, outcome.reason);
                }
            }
            // Both games at once, so the file has whole pairs also when the match is stopped.
            if let Some(out) = &out {
                let written = out.lock().expect("no panics while writing").write_all(games.as_bytes());
                written.map_err(|e| format!("--out: {e}"))?;
            }
            let mut t = tally.lock().expect("no panics while tallying");
            t.score.add_pair(results);
            t.kinds[line.kind].add_pair(results);
            t.faults += faults;
            t.openings.insert(line.key());
            for (total, u) in t.usage.iter_mut().zip(usage) {
                total.moves += u.moves;
                total.nodes += u.nodes;
                total.depth += u.depth;
                total.time += u.time;
            }
            let finished = t.score.pairs.iter().sum::<u64>();
            if finished.is_multiple_of(50) {
                println!("{}", summary(&config, &t));
            }
            if let Some((a, b)) = config.sprt
                && finished >= 20
                && t.score.llr(a, b).abs() >= bound
            {
                done.store(true, Relaxed);
            }
        }
    };
    std::thread::scope(|scope| {
        let handles: Vec<_> = (0..workers).map(|i| scope.spawn(move || worker(i))).collect();
        handles.into_iter().try_for_each(|h| h.join().map_err(|_| "a game thread panicked".to_string())?)
    })?;

    let t = tally.into_inner().expect("no panics while tallying");
    println!("final: {}", summary(&config, &t));
    println!("openings: {} different in {} pairs", t.openings.len(), t.score.pairs.iter().sum::<u64>());
    if !config.tables.is_empty() || config.flying > 0 {
        for (kind, score) in KINDS.iter().zip(&t.kinds).filter(|(_, score)| score.pairs != [0; 5]) {
            println!("  {kind}: {score}");
        }
    }
    for (i, u) in t.usage.iter().enumerate() {
        let moves = u.moves.max(1);
        println!(
            "engine {}: depth {:.1}, {} nodes and {:.2} ms per move, {:.2} Mn/s  ({})",
            i + 1,
            u.depth as f64 / moves as f64,
            u.nodes / moves,
            u.time.as_secs_f64() * 1000.0 / moves as f64,
            u.nodes as f64 / u.time.as_secs_f64().max(1e-9) / 1e6,
            config.commands[i]
        );
    }
    Ok(())
}

/// `shashki starts`: positions for matches in which nobody is worse off from the beginning.
pub fn starts(args: &[String]) -> Result<(), Box<dyn Error>> {
    let (mut champion, mut numbers) = (None, [100, 1, 10, 1_000_000, 30, 1]);
    let names = ["--count", "--seed", "--random-plies", "--nodes", "--within", "--threads"];
    let mut words = args.iter();
    while let Some(flag) = words.next() {
        let value = words.next().ok_or(STARTS)?;
        if flag == "--champion" {
            champion = Some(value);
        } else {
            let at = names.iter().position(|name| name == flag).ok_or_else(|| format!("unknown option: {flag}\n{STARTS}"))?;
            numbers[at] = value.parse().map_err(|_| format!("bad value for {flag}: {value}"))?;
        }
    }
    let [count, seed, plies, nodes, within, threads] = numbers;
    let mut options = Options { hash_kb: 16 << 10, ..Default::default() };
    if let Some(file) = champion {
        options = crate::protocol::champion(options, file)?;
    }
    let by = Judge { options, limits: Limits::nodes(nodes), bias: within as i32 };
    let list = openings(count as usize, &by, seed << 32, threads.max(1) as usize, &mut HashSet::new(), |s| {
        random_moves(plies as usize, s)
    })?;
    for (line, score) in list {
        println!("{{\"fen\": \"{}\", \"score\": {score}}}", line.end());
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Plays simulated pairs between players `elo` apart.
    fn simulate(elo: f64, pairs: usize, seed: &mut u64) -> Score {
        let mut score = Score::default();
        let win = points_of(elo) - 0.25;
        for _ in 0..pairs {
            let mut game = || {
                let x = (random(seed) >> 11) as f64 / (1u64 << 53) as f64;
                if x < win {
                    1.0
                } else if x < win + 0.5 {
                    0.5
                } else {
                    0.0
                }
            };
            score.add_pair([game(), game()]);
        }
        score
    }

    /// The next part of a match skips what the parts before have played.
    #[test]
    fn a_longer_list_of_openings_begins_with_the_shorter() {
        let by = Judge::quick(80);
        let list = |count, workers| openings(count, &by, 1 << 32, workers, &mut HashSet::new(), |s| random_moves(10, s)).unwrap();
        assert!(list(90, 3).starts_with(&list(40, 1)));
    }

    #[test]
    fn a_table_is_read_and_a_mirror_image_is_no_new_opening() {
        let lines = table(include_str!("../../play/openings.json")).unwrap();
        assert_eq!(lines.len(), 780);
        let one = |fen: &str| table(fen).unwrap()[0].key();
        // The same board seen by the other side: a1 is h8 there.
        assert_eq!(one("W:Wa1,c3:Bh6"), one("B:Wa3:Bh8,f6"));
        assert_ne!(one("W:Wa1,c3:Bh6"), one("B:Wa1,c3:Bh6"));
        assert!(table("W:Wa1:Bz9").is_err());
    }

    #[test]
    fn one_man_of_each_side_flies() {
        let (mut seed, mut all) = (1, HashSet::new());
        for _ in 0..200_000 {
            let Some(line) = flying(&mut seed) else { continue };
            let (board, start) = (line.start.board, Board::START);
            assert!(board.is_valid() && board.kings == 0);
            for (now, before) in [(board.white, start.white), (board.black, start.black)] {
                assert_eq!((now.count_ones(), (now & !before).count_ones()), (12, 1));
            }
            all.insert(board);
        }
        assert_eq!(all.len(), 9664);
    }

    #[test]
    fn error_bars_cover_the_truth() {
        let mut seed = 3;
        for elo in [0.0, 30.0, -80.0] {
            let covered = (0..1000)
                .filter(|_| {
                    let (estimate, margin) = simulate(elo, 400, &mut seed).elo();
                    (estimate - elo).abs() <= margin
                })
                .count();
            assert!((925..=975).contains(&covered), "elo {elo}: {covered} of 1000");
        }
    }

    #[test]
    fn sprt_errors_stay_near_five_percent() {
        let mut seed = 4;
        for (elo, accept) in [(0.0, false), (10.0, true)] {
            let wrong = (0..300)
                .filter(|_| {
                    let mut score = Score::default();
                    loop {
                        let more = simulate(elo, 50, &mut seed);
                        score.pairs.iter_mut().zip(more.pairs).for_each(|(a, b)| *a += b);
                        let llr = score.llr(0.0, 10.0);
                        if llr.abs() >= 19f64.ln() {
                            return (llr > 0.0) != accept;
                        }
                    }
                })
                .count();
            assert!(wrong <= 27, "elo {elo}: {wrong} of 300 wrong");
        }
    }
}
