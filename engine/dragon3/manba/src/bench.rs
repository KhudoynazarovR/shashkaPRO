//! `shashki bench [depth] [options]`: a fixed workload. The node count is a
//! signature of the search, the rate is what profiling and optimisation work
//! against.

use shashki::board::Position;
use shashki::egdb::Tables;
use shashki::engine::{Engine, Limits, Options};
use shashki::eval::nnue::Network;
use std::error::Error;
use std::sync::Arc;

const POSITIONS: [&str; 16] = [
    "W:Wa1,c1,e1,g1,b2,d2,f2,h2,a3,c3,e3,g3:Bb6,d6,f6,h6,a7,c7,e7,g7,b8,d8,f8,h8",
    "B:Wa1,c1,e1,g1,b2,d2,f2,h2,a3,d4,e3,g3:Bb6,d6,f6,h6,a7,c7,e7,g7,b8,d8,f8,h8",
    "W:Wa1,c1,e1,b2,f2,a3,c3,e3,g3,d4,h4:Bb6,d6,f6,h6,a7,c7,e7,b8,f8,h8,e5",
    "B:Wc3,e3,g3,d4,f4,b2,h2,c1,e1:Bd6,f6,c5,g5,b6,b8,h8,e7,c7",
    "W:Wc3,e3,g3,b4,f4,d2,h2,e1:Ba5,d6,f6,h6,c7,e7,b8,g7",
    "B:Wa3,c3,d2,e3,f2,g3,h4,e1,g1:Ba5,b6,c5,d6,f6,h6,e7,g7,f8",
    "W:Wb2,d2,f2,a3,c3,g3,h4:Bc5,e5,b6,d6,h6,e7,g7",
    "B:Wc1,e1,c3,e3,h2,b4,f4:Bd6,f6,h6,a7,e7,d8,h8",
    "W:Wa3,c3,e3,g3,f2:Bc5,e7,f6,h6,b8",
    "B:Wb2,d2,g3,h4:Ba5,d6,f6,h8",
    "W:WKd4,g1,a3:BKh8,b6,a7",
    "W:WKa1,c3,e1,h2:BKb8,d6,h6,g7",
    "B:WKc1,d2,f2,h4:BKe7,a5,g7,h6",
    "W:WKa1,Kc1,Kh2,b4:BKb8,Kd8,h6",
    "B:WKa1,Kh2,c3,g3:BKg7,Kf8,a7",
    "W:WKe1,Kc3,Kg3:BKh8,a7,c7,d6",
];

const USAGE: &str = "usage: shashki bench [depth] [--network FILE] [--tables DIR] [--threads N] [--hash MB]";

pub fn run(args: &[String]) -> Result<(), Box<dyn Error>> {
    let mut depth = 15;
    let mut options = Options { hash_kb: 16 << 10, ..Default::default() };
    let mut words = args.iter();
    while let Some(word) = words.next() {
        let number = |text: &String| text.parse::<usize>().map_err(|_| format!("bad number: {text}\n{USAGE}"));
        if !word.starts_with("--") {
            depth = number(word)? as u32;
            continue;
        }
        let value = words.next().ok_or(USAGE)?;
        match word.as_str() {
            "--network" => options.network = Some(Arc::new(Network::load(value)?)),
            "--tables" => options.tables = Some(Arc::new(Tables::open(value)?)),
            "--lazy" => assert!(options.params.set("lazy", number(value)? as i32)),
            "--threads" => options.threads = number(value)?,
            "--hash" => options.hash_kb = number(value)? << 10,
            _ => return Err(USAGE.into()),
        }
    }
    let mut engine = Engine::new(&options)?;
    let (mut nodes, mut seconds) = (0, 0.0);
    for fen in POSITIONS {
        let position: Position = fen.parse()?;
        engine.new_game();
        engine.set_position(position, &[]);
        let info = engine.go(&Limits::depth(depth), |_| {});
        let best = info.best().map_or("-".into(), |m| m.to_string());
        println!("{:>10} nodes  score {:>5}  {best:<6} {fen}", info.nodes, info.score);
        nodes += info.nodes;
        seconds += info.time.as_secs_f64();
    }
    println!("{nodes} nodes {seconds:.3} s {:.0} nodes/s", nodes as f64 / seconds);
    Ok(())
}
