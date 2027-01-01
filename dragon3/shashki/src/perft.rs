//! Move generator node counts. Draw rules are ignored; a side without moves
//! is a leaf with no children.

use crate::board::{Black, Board, Color, Position, Side, White};
use crate::movegen::{count_moves, generate};
use crate::moves::MoveList;

pub fn perft(p: &Position, depth: u32) -> u64 {
    match p.side {
        Color::White => run::<White>(&p.board, depth),
        Color::Black => run::<Black>(&p.board, depth),
    }
}

fn run<S: Side>(b: &Board, depth: u32) -> u64 {
    let mut list = MoveList::new();
    match depth {
        0 => 1,
        1 => count_moves::<S>(b, &mut list),
        _ => {
            generate::<S>(b, &mut list);
            list.iter().map(|&m| run::<S::Opp>(&b.make::<S>(m), depth - 1)).sum()
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn initial_position() {
        let expected = [1, 7, 49, 302, 1469, 7482, 37986, 190146, 929899];
        for (depth, &n) in expected.iter().enumerate() {
            assert_eq!(perft(&Position::START, depth as u32), n, "depth {depth}");
        }
    }
}
