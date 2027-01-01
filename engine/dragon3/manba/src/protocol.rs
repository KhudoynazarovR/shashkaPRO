//! The interactive loop: a UCI dialect on stdin and stdout.
//!
//! ```text
//! uci | isready | ucinewgame | quit
//! setoption name Champion value <nets/champion.bin>    champion 6: both networks and their settings
//! setoption name <Hash|Threads|Tables|EvalFile|Endgame|MultiPV> value <v>
//! setoption name <EndFile|EndPieces|EndBase|EndStep|EndCap|EndSure|EndTriangle|EndWeaker|EndStronger> value <v>
//! position <startpos | fen <FEN>> [moves c3-d4 b6:d4 ...]
//! go [depth n] [nodes n] [movetime ms] [wtime ms btime ms winc ms binc ms] [infinite]
//! stop
//! result             `*`, or how the game after `position` has ended
//! d                  show the position and its legal moves
//! perft <depth>
//! ```
//!
//! A file that cannot be used is reported at once, and the option keeps its old
//! value. The search runs on its own thread, so `stop`, `isready` and `quit` are
//! answered while it thinks.

use shashki::board::{Color, Position};
use shashki::egdb::Tables;
use shashki::engine::{Analysis, Engine, Info, Limits, Options};
use shashki::eval::ends::Scale;
use shashki::eval::nnue::Network;
use shashki::moves::Move;
use shashki::perft::perft;
use shashki::score::{EVAL_LIMIT, TABLE_WIN, WIN, is_decisive};
use std::error::Error;
use std::fmt::Write as _;
use std::io::{BufRead, Write as _};
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering::Relaxed};
use std::sync::mpsc::{Receiver, Sender, channel};
use std::time::Duration;

/// A search for the thread that runs them.
struct Job {
    engine: Box<Engine>,
    start: Position,
    moves: Vec<Move>,
    limits: Limits,
    lines: usize,
}

/// The thread that searches. It lives as long as the session, because a new
/// thread for every move means a dozen system calls for every move.
struct Thinker {
    jobs: Sender<Job>,
    /// Engines coming back from finished searches.
    engines: Receiver<Box<Engine>>,
}

impl Thinker {
    fn start() -> Thinker {
        let (jobs, inbox) = channel::<Job>();
        let (outbox, engines) = channel();
        std::thread::spawn(move || {
            for job in inbox {
                if outbox.send(job.run()).is_err() {
                    break;
                }
            }
        });
        Thinker { jobs, engines }
    }
}

impl Job {
    fn run(self) -> Box<Engine> {
        /// Reports of the first moments are held back and written together.
        const QUIET: Duration = Duration::from_millis(25);
        let Job { mut engine, start, moves, limits, lines } = self;
        engine.set_position(start, &moves);
        let position = *engine.position();
        let mut text = String::new();
        if lines > 1 {
            let mut depth = 0;
            let found = engine.analyse(lines, &limits, |found| {
                // In the middle of a depth some lines are from the one before.
                if found.depth > depth {
                    depth = found.depth;
                    describe_lines(&mut text, found, &position);
                    say(&text);
                    text.clear();
                }
            });
            let best = found.lines.first().map_or("none".into(), |line| position.move_text(line.pv[0]));
            say(&format!("bestmove {best}"));
            return engine;
        }
        let info = engine.go(&limits, |info| {
            describe(&mut text, info, &position);
            if info.time >= QUIET {
                say(&text);
                text.clear();
            } else {
                text.push('\n');
            }
        });
        let best = info.best().map_or("none".into(), |m| position.move_text(m));
        text.push_str("bestmove ");
        text.push_str(&best);
        say(&text);
        engine
    }
}

enum State {
    Idle(Box<Engine>),
    Thinking(Arc<AtomicBool>),
}

struct Session {
    options: Options,
    /// How many of the best moves a search reports.
    lines: usize,
    /// `None` until the first command that needs an engine, and after an
    /// option changed.
    state: Option<State>,
    /// Started by the first search.
    thinker: Option<Thinker>,
    start: Position,
    moves: Vec<Move>,
}

pub fn run(_args: &[String]) -> Result<(), Box<dyn Error>> {
    let mut session =
        Session { options: Options::default(), lines: 1, state: None, thinker: None, start: Position::START, moves: Vec::new() };
    for line in std::io::stdin().lock().lines() {
        let line = line?;
        let words: Vec<&str> = line.split_whitespace().collect();
        let Some((&command, rest)) = words.split_first() else { continue };
        if command == "quit" {
            break;
        }
        if let Err(message) = session.execute(command, rest) {
            say(&format!("info string error: {message}"));
        }
    }
    session.stop();
    Ok(())
}

/// Prints text and a line end at once, whatever stdout is connected to.
fn say(text: &str) {
    // A closed pipe means nobody is listening; the input will end as well.
    let _ = std::io::stdout().write_all(format!("{text}\n").as_bytes());
}

impl Session {
    fn execute(&mut self, command: &str, args: &[&str]) -> Result<(), Box<dyn Error>> {
        match command {
            "uci" => {
                say(concat!("id name shashki ", env!("CARGO_PKG_VERSION")));
                say("option name Hash type spin default 64 min 1 max 1048576");
                say("option name Threads type spin default 1 min 1 max 256");
                say("option name MultiPV type spin default 1 min 1 max 256");
                say("option name Tables type string default <empty>");
                say("option name EvalFile type string default <empty>");
                say("option name Champion type string default <empty>");
                say("option name Endgame type check default false");
                say("option name EndFile type string default <empty>");
                say("option name EndPieces type spin default 5 min 1 max 24");
                let Scale { base, step, cap, sure } = Scale::default();
                for (name, default) in [("EndBase", base), ("EndStep", step), ("EndCap", cap), ("EndSure", sure)] {
                    say(&format!("option name {name} type spin default {default} min 1 max {EVAL_LIMIT}"));
                }
                say("option name EndTriangle type check default true");
                say("option name EndWeaker type check default false");
                say("option name EndStronger type check default false");
                say(&format!("info string built with {}", shashki::BUILT_WITH));
                say("uciok");
            }
            "isready" => {
                // While thinking the engine exists, so it is ready.
                if !matches!(self.state, Some(State::Thinking(..))) {
                    self.engine()?;
                }
                say("readyok");
            }
            "setoption" => self.set_option(args)?,
            "ucinewgame" => self.engine()?.new_game(),
            "position" => self.set_position(args)?,
            "go" => self.go(args)?,
            "stop" => self.stop(),
            "result" => {
                let mut history = vec![self.start];
                for &m in &self.moves {
                    history.push(history.last().unwrap().make(m));
                }
                say(&format!("result {}", shashki::game::result(&history).unwrap_or("*")));
            }
            "d" => {
                let p = self.position();
                let moves: Vec<String> = p.legal_moves().into_iter().map(|m| p.move_text(m)).collect();
                say(&format!("{}{p}\nmoves: {}", p.board.diagram(), moves.join(" ")));
            }
            "perft" => {
                let depth = args.first().and_then(|a| a.parse().ok()).ok_or("perft needs a depth")?;
                say(&format!("{}", perft(&self.position(), depth)));
            }
            _ => return Err(format!("unknown command: {command}").into()),
        }
        Ok(())
    }

    fn position(&self) -> Position {
        self.moves.iter().fold(self.start, |p, &m| p.make(m))
    }

    /// The idle engine; waits for a running search to end.
    fn engine(&mut self) -> Result<&mut Engine, Box<dyn Error>> {
        self.stop();
        if self.state.is_none() {
            self.state = Some(State::Idle(Box::new(Engine::new(&self.options)?)));
        }
        match &mut self.state {
            Some(State::Idle(engine)) => Ok(engine),
            _ => Err("the engine is busy".into()),
        }
    }

    /// Ends a running search; its `bestmove` is printed before this returns.
    fn stop(&mut self) {
        match self.state.take() {
            Some(State::Thinking(flag)) => {
                flag.store(true, Relaxed);
                let engines = &self.thinker.as_ref().expect("the search runs there").engines;
                self.state = engines.recv().ok().map(State::Idle);
            }
            other => self.state = other,
        }
    }

    fn set_option(&mut self, args: &[&str]) -> Result<(), Box<dyn Error>> {
        let value_at = args.iter().position(|&a| a == "value").ok_or("setoption needs a value")?;
        let name = args[..value_at].iter().filter(|&&a| a != "name").copied().collect::<Vec<_>>().join(" ");
        let value = args[value_at + 1..].join(" ");
        let number = || value.parse::<usize>().map_err(|_| format!("bad value for {name}: {value}"));
        let scale = || number().map(|n| n.clamp(1, EVAL_LIMIT as usize) as i32);
        let check = || match value.to_ascii_lowercase().as_str() {
            "true" | "1" | "on" => Ok(true),
            "false" | "0" | "off" => Ok(false),
            _ => Err(format!("bad value for {name}: {value}")),
        };
        let path = || (!value.is_empty() && value != "<empty>").then_some(&value);
        match name.to_ascii_lowercase().as_str() {
            "hash" => self.options.hash_kb = number()?.clamp(1, 1 << 20) << 10,
            "threads" => self.options.threads = number()?.clamp(1, 256),
            "multipv" => {
                // The engine stays, and what it has learned.
                self.lines = number()?.clamp(1, 256);
                return Ok(());
            }
            "tables" => self.options.tables = path().map(Tables::open).transpose()?.map(Arc::new),
            "evalfile" => self.options.network = path().map(Network::load).transpose()?.map(Arc::new),
            "champion" => self.options = champion(self.options.clone(), &value)?,
            "endfile" => self.options.end_network = path().map(Network::load).transpose()?.map(Arc::new),
            "endpieces" => self.options.end_pieces = number()?.clamp(1, 24) as u32,
            "endbase" => self.options.end_scale.base = scale()?,
            "endstep" => self.options.end_scale.step = scale()?,
            "endcap" => self.options.end_scale.cap = scale()?,
            "endsure" => self.options.end_scale.sure = scale()?,
            "endgame" => self.options.endgame = check()?,
            "endweaker" => self.options.end_weaker = check()?,
            "endstronger" => self.options.end_stronger = check()?,
            "endtriangle" => self.options.end_triangle = check()?,
            other => {
                // Not listed by `uci`, see `shashki::params`.
                if !value.parse().is_ok_and(|number| self.options.params.set(other, number)) {
                    return Err(format!("unknown option or bad value: {name} {value}").into());
                }
            }
        }
        self.stop();
        self.state = None;
        Ok(())
    }

    fn set_position(&mut self, args: &[&str]) -> Result<(), Box<dyn Error>> {
        let moves_at = args.iter().position(|&a| a == "moves").unwrap_or(args.len());
        let start = match args[..moves_at] {
            ["startpos"] => Position::START,
            ["fen", ref fen @ ..] => fen.join(" ").parse()?,
            _ => return Err("expected startpos or fen".into()),
        };
        let mut position = start;
        let mut moves = Vec::new();
        for text in args.iter().skip(moves_at + 1) {
            let m = position.parse_move(text)?;
            position = position.make(m);
            moves.push(m);
        }
        (self.start, self.moves) = (start, moves);
        Ok(())
    }

    fn go(&mut self, args: &[&str]) -> Result<(), Box<dyn Error>> {
        let mut limits = parse_limits(args, self.position().side)?;
        self.engine()?;
        let Some(State::Idle(engine)) = self.state.take() else { return Err("the engine is busy".into()) };
        self.state = Some(State::Thinking(limits.stop.get_or_insert_default().clone()));
        let job = Job { engine, start: self.start, moves: self.moves.clone(), limits, lines: self.lines };
        let thinker = self.thinker.get_or_insert_with(Thinker::start);
        thinker.jobs.send(job).map_err(|_| "the search thread is gone".into())
    }
}

/// `nets/champion.bin` stands for itself, `nets/champion-endings.bin` and the settings of champion 6.
pub fn champion(options: Options, file: &str) -> std::io::Result<Options> {
    let main = std::path::Path::new(file);
    let stem = main.file_stem().unwrap_or_default().to_string_lossy();
    let endings = main.with_file_name(format!("{stem}-endings.bin"));
    Ok(options.champion6(Network::load(main)?.into(), Network::load(endings)?.into()))
}

fn parse_limits(args: &[&str], side: Color) -> Result<Limits, String> {
    let mut limits = Limits::default();
    let (mut time, mut increment) = (None, Duration::ZERO);
    let mut words = args.iter();
    while let Some(&word) = words.next() {
        if word == "infinite" {
            continue;
        }
        let value: u64 = words
            .next()
            .and_then(|v| v.parse::<i64>().ok())
            .map(|v| v.max(0) as u64)
            .ok_or_else(|| format!("go {word} needs a number"))?;
        match word {
            "depth" => limits.depth = Some(value.min(1000) as u32),
            "nodes" => limits.nodes = Some(value),
            "movetime" => limits.move_time = Some(Duration::from_millis(value)),
            "wtime" | "btime" if (word == "wtime") == (side == Color::White) => {
                time = Some(Duration::from_millis(value));
            }
            "winc" | "binc" if (word == "winc") == (side == Color::White) => {
                increment = Duration::from_millis(value);
            }
            "wtime" | "btime" | "winc" | "binc" => {}
            _ => return Err(format!("unknown limit: {word}")),
        }
    }
    limits.clock = time.map(|t| (t, increment));
    // `go depth` and `go infinite` go on for as long as they were told to.
    let effort = limits.nodes.is_some() || limits.move_time.is_some() || limits.clock.is_some();
    limits.until_won = effort && limits.depth.is_none();
    Ok(limits)
}

/// `score win n`: the game is won within n plies, or an endgame table win
/// comes nearer within n plies; `score cp n`: a chance, see `score.rs`.
fn describe_score(score: i32) -> String {
    if !is_decisive(score) {
        return format!("cp {score}");
    }
    let goal = if score.abs() > TABLE_WIN { WIN } else { TABLE_WIN };
    format!("win {}", (goal - score.abs()) * score.signum())
}

/// Appends one report without a line end.
fn describe(line: &mut String, info: &Info, root: &Position) {
    let _ = write!(line, "info depth {}", info.depth);
    describe_line(line, (info.score, &info.pv), (info.nodes, info.time), root);
}

/// The same for the lines of an analysis, the best first.
fn describe_lines(text: &mut String, found: &Analysis, root: &Position) {
    for (i, line) in found.lines.iter().enumerate() {
        let _ = write!(text, "{}info depth {} multipv {}", if i > 0 { "\n" } else { "" }, line.depth, i + 1);
        describe_line(text, (line.score, &line.pv), (found.nodes, found.time), root);
    }
}

fn describe_line(line: &mut String, (score, pv): (i32, &[Move]), (nodes, time): (u64, Duration), root: &Position) {
    let ms = time.as_millis();
    let rate = (nodes as f64 / time.as_secs_f64().max(1e-9)) as u64;
    let _ = write!(line, " score {} nodes {nodes} nps {rate} time {ms} pv", describe_score(score));
    let mut p = *root;
    for &m in pv {
        line.push(' ');
        line.push_str(&p.move_text(m));
        p = p.make(m);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A search to a depth or without an end goes on when it has found a win: that is what it was told.
    #[test]
    fn a_win_ends_only_searches_that_are_limited_by_effort() {
        let ends = |text: &str| parse_limits(&text.split(' ').collect::<Vec<_>>(), Color::White).unwrap().until_won;
        assert!(["nodes 9", "movetime 9", "wtime 9 btime 9"].into_iter().all(ends));
        assert!(!["depth 9", "infinite", "depth 9 nodes 9"].into_iter().any(ends));
    }
}
