//! Text forms of positions and moves.
//!
//! `W:Wa1,c3,Kd4:Bb8,Kh8` - side to move, then the pieces of each side, kings
//! marked with `K`. An optional fourth field is the draw counter in plies.

use crate::bitboard::{Bits, parse_square, square, square_name};
use crate::board::{Board, Color, Position};
use crate::movegen::legal_moves;
use crate::moves::{Move, MoveList};
use crate::paths::{find_path, path};

/// Why a text is not a position, or not a move in one.
#[derive(Clone, PartialEq, Eq, Debug)]
#[non_exhaustive]
pub enum ParseError {
    /// Not a position, for this reason.
    Position(String),
    /// Not the notation of a move.
    NotAMove(String),
    IllegalMove(String),
    /// Several legal moves fit. Naming more of the landing squares in between
    /// tells them apart.
    AmbiguousMove(String),
}

impl core::fmt::Display for ParseError {
    fn fmt(&self, f: &mut core::fmt::Formatter<'_>) -> core::fmt::Result {
        match self {
            ParseError::Position(reason) => f.write_str(reason),
            ParseError::NotAMove(text) => write!(f, "not a move: {text}"),
            ParseError::IllegalMove(text) => write!(f, "illegal move: {text}"),
            ParseError::AmbiguousMove(text) => write!(f, "ambiguous move: {text}"),
        }
    }
}

impl core::error::Error for ParseError {}

impl core::str::FromStr for Position {
    type Err = ParseError;

    fn from_str(text: &str) -> Result<Position, ParseError> {
        let bad = |reason: String| ParseError::Position(reason);
        let text = text.trim().trim_end_matches('.');
        let mut fields = text.split(':');
        let side = match fields.next().map(str::trim) {
            Some("W" | "w") => Color::White,
            Some("B" | "b") => Color::Black,
            other => return Err(bad(format!("bad side to move: {other:?}"))),
        };
        let mut board = Board { white: 0, black: 0, kings: 0 };
        let mut quiet_plies = 0;
        for field in fields {
            let field = field.trim();
            let (white, list) = match field.as_bytes().first() {
                Some(b'W' | b'w') => (true, &field[1..]),
                Some(b'B' | b'b') => (false, &field[1..]),
                Some(c) if c.is_ascii_digit() => {
                    quiet_plies = field.parse().map_err(|_| bad(format!("bad draw counter: {field}")))?;
                    continue;
                }
                None => continue,
                _ => return Err(bad(format!("bad field: {field}"))),
            };
            for item in list.split(',').map(str::trim).filter(|s| !s.is_empty()) {
                let (king, name) = match item.strip_prefix(['K', 'k']) {
                    Some(rest) => (true, rest),
                    None => (false, item),
                };
                let sq = parse_square(name).ok_or_else(|| bad(format!("bad square: {item}")))?;
                let bit = 1 << sq;
                if (board.white | board.black) & bit != 0 {
                    return Err(bad(format!("square used twice: {item}")));
                }
                if white {
                    board.white |= bit
                } else {
                    board.black |= bit
                }
                if king {
                    board.kings |= bit;
                }
            }
        }
        if !board.is_valid() {
            return Err(bad("a man on its promotion rank, or more than 12 pieces a side".into()));
        }
        Ok(Position { board, side, quiet_plies })
    }
}

impl core::fmt::Display for Position {
    fn fmt(&self, f: &mut core::fmt::Formatter<'_>) -> core::fmt::Result {
        let list = |pieces: u32| {
            let mut names: Vec<String> = Bits(pieces)
                .map(|s| {
                    let king = if self.board.kings >> s & 1 != 0 { "K" } else { "" };
                    format!("{king}{}", square_name(s))
                })
                .collect();
            names.sort_by_key(|n| {
                let b = n.as_bytes();
                (b[b.len() - 1], b[b.len() - 2])
            });
            names.join(",")
        };
        let side = if self.side == Color::White { 'W' } else { 'B' };
        write!(f, "{side}:W{}:B{}", list(self.board.white), list(self.board.black))?;
        if self.quiet_plies != 0 {
            write!(f, ":{}", self.quiet_plies)?;
        }
        Ok(())
    }
}

impl Board {
    /// The board as text, White at the bottom: `o`/`O` white man/king, `x`/`X`
    /// black.
    pub fn diagram(&self) -> String {
        let mut out = String::from("  a b c d e f g h\n");
        for rank in (0..8).rev() {
            out.push_str(&format!("{}", rank + 1));
            for file in 0..8 {
                out.push(' ');
                if (file + rank) % 2 != 0 {
                    out.push(' ');
                    continue;
                }
                let bit = 1u32 << square(file, rank);
                let king = self.kings & bit != 0;
                out.push(match (self.white & bit != 0, self.black & bit != 0) {
                    (true, _) if king => 'O',
                    (true, _) => 'o',
                    (_, true) if king => 'X',
                    (_, true) => 'x',
                    _ => '.',
                });
            }
            out.push_str(&format!(" {}\n", rank + 1));
        }
        out.push_str("  a b c d e f g h\n");
        out
    }
}

impl Position {
    /// Legal moves as a list.
    pub fn legal_moves(&self) -> Vec<Move> {
        let mut list = MoveList::new();
        legal_moves(self, &mut list);
        list.to_vec()
    }

    /// The text of a legal move: `c3-d4`, or `c3:e5:g7` with every landing
    /// square of a capture.
    pub fn move_text(&self, m: Move) -> String {
        let separator = if m.is_capture() { ':' } else { '-' };
        let mut text = square_name(m.from());
        for sq in path(&self.board, self.side, m) {
            text.push(separator);
            text.push_str(&square_name(sq));
        }
        text
    }

    /// Finds the legal move a text describes. Landing squares in between may
    /// be left out as long as the move stays unambiguous.
    pub fn parse_move(&self, text: &str) -> Result<Move, ParseError> {
        let compact: String = text.chars().filter(|c| c.is_ascii_alphanumeric() && *c != 'x').collect();
        let squares: Option<Vec<u32>> =
            compact.as_bytes().chunks(2).map(|pair| core::str::from_utf8(pair).ok().and_then(parse_square)).collect();
        let Some([from, steps @ ..]) = squares.as_deref().filter(|s| s.len() >= 2) else {
            return Err(ParseError::NotAMove(text.into()));
        };
        let find = |accept: &dyn Fn(&[u32]) -> bool| -> Vec<Move> {
            let mut moves = self.legal_moves();
            moves.retain(|m| m.from() == *from && find_path(&self.board, self.side, *m, &|p: &[u32]| accept(p)).is_some());
            moves
        };
        // A complete path names one move; only then may squares be missing.
        let mut matching = find(&|path| path == steps);
        if matching.is_empty() {
            matching = find(&|path| {
                let mut rest = path.iter();
                path.last() == steps.last() && steps.iter().all(|sq| rest.any(|s| s == sq))
            });
        }
        match matching[..] {
            [m] => Ok(m),
            [] => Err(ParseError::IllegalMove(text.into())),
            _ => Err(ParseError::AmbiguousMove(text.into())),
        }
    }
}
