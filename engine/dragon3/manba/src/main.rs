mod arena;
mod bench;
mod dragon;
mod protocol;
mod ustoz;

use shashki::{board::Position, egdb, params::Params, perft::perft};
use std::error::Error;

const USAGE: &str = "\
usage: shashki [COMMAND]
  (none)                 play: reads commands like those of UCI from standard input
  perft [DEPTH] [FEN]    count positions, a test of the move generator
  bench [DEPTH] ...      a fixed workload, to measure speed
  tables build ...       make endgame tables
  arena ...              matches between engines
  starts ...             level positions to begin them with";

fn perft_command(args: &[String]) -> Result<(), Box<dyn Error>> {
    let depth: u32 = args.first().and_then(|a| a.parse().ok()).unwrap_or(11);
    let position: Position = args.get(1).map_or(Ok(Position::START), |fen| fen.parse())?;
    for d in 1..=depth {
        let t = std::time::Instant::now();
        let n = perft(&position, d);
        let s = t.elapsed().as_secs_f64();
        println!("{d:2} {n:14} {s:8.3}s {:8.1} Mn/s", n as f64 / s / 1e6);
    }
    Ok(())
}

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let rest = args.get(1..).unwrap_or_default();
    let result = match args.first().map(String::as_str) {
        // `dragon3` nomi bilan yurgizilsa — ShashkaPRO buyruqlari (src/dragon.rs).
        None if std::env::current_exe().is_ok_and(|e| e.file_name().is_some_and(|n| n.to_string_lossy().starts_with("dragon3"))) => dragon::run(),
        None => protocol::run(&[]),
        Some("dragon") => dragon::run(),
        Some("perft") => perft_command(rest),
        Some("bench") => bench::run(rest),
        Some("tables") => egdb::build::run(rest),
        Some("arena") => arena::run(rest),
        Some("starts") => arena::starts(rest),
        // For the tuner, so not in the help.
        Some("params") => {
            for (name, default, min, max, step) in Params::LIST {
                println!("{name} {default} {min} {max} {step}");
            }
            Ok(())
        }
        Some("ustoz") => ustoz::run(rest),
        Some("help" | "--help" | "-h") => {
            println!("{USAGE}");
            Ok(())
        }
        Some(other) => Err(format!("unknown command: {other}\n{USAGE}").into()),
    };
    if let Err(message) = result {
        eprintln!("{message}");
        std::process::exit(1);
    }
}
