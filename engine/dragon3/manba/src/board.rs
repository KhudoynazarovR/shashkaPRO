//! Position representation.

use crate::bitboard::{BLACK_START, RANK_1, RANK_8, WHITE_START};
use crate::moves::Move;

/// Quiet king plies after which the game is drawn (15 moves by each side).
pub const DRAW_PLIES: u32 = 30;

#[derive(Clone, Copy, PartialEq, Eq, Debug, Hash)]
#[repr(u8)]
pub enum Color {
    White = 0,
    Black = 1,
}

impl Color {
    #[inline(always)]
    pub const fn flip(self) -> Color {
        match self {
            Color::White => Color::Black,
            Color::Black => Color::White,
        }
    }
}

/// The side to move as a type, so the hot code is compiled once per colour
/// and never branches on it.
pub trait Side: Copy + 'static {
    type Opp: Side<Opp = Self>;
    const COLOR: Color;
    const WHITE: bool;
    /// The rank where this side's men become kings.
    const PROMOTION: u32;
}

#[derive(Clone, Copy, Debug)]
pub struct White;
#[derive(Clone, Copy, Debug)]
pub struct Black;

impl Side for White {
    type Opp = Black;
    const COLOR: Color = Color::White;
    const WHITE: bool = true;
    const PROMOTION: u32 = RANK_8;
}

impl Side for Black {
    type Opp = White;
    const COLOR: Color = Color::Black;
    const WHITE: bool = false;
    const PROMOTION: u32 = RANK_1;
}

/// The pieces, without the side to move: 12 bytes, `Copy`, the only thing the
/// search passes down the tree.
#[derive(Clone, Copy, PartialEq, Eq, Debug, Hash)]
#[repr(C)]
pub struct Board {
    pub white: u32,
    pub black: u32,
    /// Kings of both colours.
    pub kings: u32,
}

impl Board {
    pub const START: Board = Board { white: WHITE_START, black: BLACK_START, kings: 0 };

    #[inline(always)]
    pub fn own<S: Side>(&self) -> u32 {
        if S::WHITE { self.white } else { self.black }
    }

    #[inline(always)]
    pub fn enemy<S: Side>(&self) -> u32 {
        if S::WHITE { self.black } else { self.white }
    }

    #[inline(always)]
    pub fn occupied(&self) -> u32 {
        self.white | self.black
    }

    #[inline(always)]
    pub fn piece_count(&self) -> u32 {
        self.occupied().count_ones()
    }

    /// The board turned by 180 degrees with colours swapped: the same game
    /// seen by the other player.
    #[inline(always)]
    pub fn flipped(&self) -> Board {
        Board { white: self.black.reverse_bits(), black: self.white.reverse_bits(), kings: self.kings.reverse_bits() }
    }

    /// Plays a move generated for `S` on this board.
    #[inline(always)]
    #[must_use]
    pub fn make<S: Side>(&self, m: Move) -> Board {
        let from = m.from_bit();
        let to = m.to_bit();
        let keep = !m.captured();
        let own = self.own::<S>() ^ from ^ to;
        let enemy = self.enemy::<S>() & keep;
        let kings = (self.kings & keep & !from) | (m.king_after() << m.to());
        if S::WHITE { Board { white: own, black: enemy, kings } } else { Board { white: enemy, black: own, kings } }
    }

    /// Well-formed: no square holds two pieces, no man stands on its
    /// promotion rank, at most 12 pieces a side. The move generator's bounds
    /// rely on this.
    pub fn is_valid(&self) -> bool {
        self.white & self.black == 0
            && self.kings & !(self.white | self.black) == 0
            && self.white & !self.kings & RANK_8 == 0
            && self.black & !self.kings & RANK_1 == 0
            && self.white.count_ones() <= 12
            && self.black.count_ones() <= 12
    }
}

/// A complete game position: what FEN describes plus the draw counter.
#[derive(Clone, Copy, PartialEq, Eq, Debug, Hash)]
pub struct Position {
    pub board: Board,
    pub side: Color,
    /// Consecutive plies in which only kings moved and nothing was captured.
    pub quiet_plies: u32,
}

impl Position {
    pub const START: Position = Position { board: Board::START, side: Color::White, quiet_plies: 0 };

    #[must_use]
    pub fn make(&self, m: Move) -> Position {
        let board = match self.side {
            Color::White => self.board.make::<White>(m),
            Color::Black => self.board.make::<Black>(m),
        };
        let quiet_plies = if m.is_irreversible() { 0 } else { self.quiet_plies + 1 };
        Position { board, side: self.side.flip(), quiet_plies }
    }
}
