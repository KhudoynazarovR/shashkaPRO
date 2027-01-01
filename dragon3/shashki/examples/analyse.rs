//! Analyses a position for a second:
//!
//!     cargo run --release --example analyse -- "W:WKa1,c3:Bd6,f6" [NETWORK] [TABLES]

use shashki::{Engine, Limits, Network, Options, Position, Tables};
use std::sync::Arc;
use std::time::Duration;

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let mut args = std::env::args().skip(1);
    let position = args.next().map_or(Ok(Position::START), |text| text.parse())?;
    let network = args.next().map(Network::load).transpose()?;
    let tables = args.next().map(Tables::open).transpose()?;

    let options = Options { network: network.map(Arc::new), tables: tables.map(Arc::new), ..Default::default() };
    let mut engine = Engine::new(&options)?;
    engine.set_position(position, &[]);
    println!("{}", position.board.diagram());
    engine.go(&Limits::move_time(Duration::from_secs(1)), |info| {
        print!("{:2} {:6} {:10} ", info.depth, info.score, info.nodes);
        let mut p = position;
        for &m in &info.pv {
            print!(" {}", p.move_text(m));
            p = p.make(m);
        }
        println!();
    });
    Ok(())
}
