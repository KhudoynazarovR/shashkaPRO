//! What a program that uses the crate relies on.

use shashki::{Engine, Limits, Network, NetworkError, Options, ParseError, Position, Tables};
use std::io::ErrorKind;

/// An engine can be handed to another thread, tables and networks shared.
#[test]
fn types_cross_threads() {
    fn send<T: Send + 'static>() {}
    fn sync<T: Send + Sync + 'static>() {}
    send::<Engine>();
    sync::<Options>();
    sync::<Tables>();
    sync::<Network>();
    sync::<ParseError>();
}

#[test]
fn errors_tell_what_to_do() {
    let p: Position = "W:Wd2:Bc3,e3,c5,e5,g3".parse().unwrap();
    assert!(matches!(p.parse_move("d9-e3"), Err(ParseError::NotAMove(_))));
    assert!(matches!(p.parse_move("d2-c1"), Err(ParseError::IllegalMove(_))));
    assert!(matches!(p.parse_move("d2:h2"), Err(ParseError::AmbiguousMove(_))));
    assert!(matches!("W:Wa9".parse::<Position>(), Err(ParseError::Position(_))));

    assert_eq!(Network::from_bytes(b"SHNN0001").unwrap_err(), NetworkError::Format);
    let this_file = concat!(env!("CARGO_MANIFEST_DIR"), "/tests/api.rs");
    let error = Network::load(this_file).unwrap_err();
    assert_eq!(error.kind(), ErrorKind::InvalidData);
    assert!(error.to_string().starts_with(this_file));
    assert_eq!(Network::load("/no/such/file").unwrap_err().kind(), ErrorKind::NotFound);
    assert_eq!(Tables::open("/no/such/directory").unwrap_err().kind(), ErrorKind::NotFound);
}

/// Sizes beyond the address space once wrapped around to an empty table.
#[test]
fn an_impossible_table_size_is_an_error() {
    for hash_kb in [1 << 54, (1 << 54) - 1, usize::MAX] {
        assert!(Engine::new(&Options { hash_kb, ..Default::default() }).is_err());
    }
}

/// Boards the rules do not allow must not break the engine either.
#[test]
fn strange_positions_are_searched() {
    let mut engine = Engine::new(&Options { hash_kb: 1 << 10, ..Default::default() }).unwrap();
    for (white, black, kings) in [(0, 0, 0), (!0, !0, !0), (!0, 0, !0), (1, 1, 0), (0xF000_000F, 1 << 8, !0)] {
        let mut p = Position::START;
        (p.board.white, p.board.black, p.board.kings) = (white, black, kings);
        engine.set_position(p, &[]);
        engine.go(&Limits::nodes(2000), |_| {});
    }
}

/// The other threads of a search once went on for ever.
#[test]
fn a_panic_in_the_report_ends_the_search() {
    let mut engine = Engine::new(&Options { threads: 3, hash_kb: 1 << 10, ..Default::default() }).unwrap();
    let search = std::panic::AssertUnwindSafe(|| engine.go(&Limits::default(), |_| panic!("on purpose")));
    assert!(std::panic::catch_unwind(search).is_err());
    assert!(engine.go(&Limits::depth(3), |_| {}).best().is_some());
}
