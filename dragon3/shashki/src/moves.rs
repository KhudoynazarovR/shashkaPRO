//! Packed moves and the fixed-size list the generator fills.

use crate::bitboard::square_name;
use core::mem::MaybeUninit;

/// A move in 64 bits:
///
/// ```text
/// bits  0..32  captured pieces (bitboard)
/// bits 32..37  origin square
/// bits 37..42  destination square
/// bit  42      the piece is a king after the move
/// bit  43      irreversible: a capture or a move by a man
/// ```
///
/// The outcome of a move is fully determined by it: two capture paths that
/// take the same pieces and end on the same square are the same move.
#[derive(Clone, Copy, PartialEq, Eq, Hash)]
#[repr(transparent)]
pub struct Move(pub u64);

const KING_AFTER: u32 = 42;
const IRREVERSIBLE: u32 = 43;

impl Move {
    pub const NONE: Move = Move(0);

    #[inline(always)]
    pub const fn new(from: u32, to: u32, captured: u32, king_after: bool, irreversible: bool) -> Move {
        Move(
            captured as u64
                | (from as u64) << 32
                | (to as u64) << 37
                | (king_after as u64) << KING_AFTER
                | (irreversible as u64) << IRREVERSIBLE,
        )
    }

    #[inline(always)]
    pub const fn from(self) -> u32 {
        (self.0 >> 32) as u32 & 31
    }
    #[inline(always)]
    pub const fn to(self) -> u32 {
        (self.0 >> 37) as u32 & 31
    }
    #[inline(always)]
    pub const fn from_bit(self) -> u32 {
        1u32.wrapping_shl((self.0 >> 32) as u32)
    }
    #[inline(always)]
    pub const fn to_bit(self) -> u32 {
        1u32.wrapping_shl((self.0 >> 37) as u32)
    }
    #[inline(always)]
    pub const fn captured(self) -> u32 {
        self.0 as u32
    }
    /// 1 when the piece is a king after the move.
    #[inline(always)]
    pub const fn king_after(self) -> u32 {
        (self.0 >> KING_AFTER) as u32 & 1
    }
    #[inline(always)]
    pub const fn is_irreversible(self) -> bool {
        (self.0 >> IRREVERSIBLE) & 1 != 0
    }
    #[inline(always)]
    pub const fn is_capture(self) -> bool {
        self.captured() != 0
    }
    #[inline(always)]
    pub const fn is_none(self) -> bool {
        self.0 == 0
    }
    /// Origin and destination as one index below 1024, for history tables.
    #[inline(always)]
    pub const fn from_to(self) -> usize {
        (self.0 >> 32) as usize & 1023
    }
}

/// `c3-d4` or `c3:e5`; capture moves show only both ends.
impl core::fmt::Display for Move {
    fn fmt(&self, f: &mut core::fmt::Formatter<'_>) -> core::fmt::Result {
        let sep = if self.is_capture() { ':' } else { '-' };
        write!(f, "{}{sep}{}", square_name(self.from()), square_name(self.to()))
    }
}

impl core::fmt::Debug for Move {
    fn fmt(&self, f: &mut core::fmt::Formatter<'_>) -> core::fmt::Result {
        write!(f, "{self}(x{:08x} k{})", self.captured(), self.king_after())
    }
}

/// Capacity of a move list. Quiet moves cannot exceed it (see
/// `movegen::quiets`). The largest counts a hill climb over valid boards found
/// are 68 of either kind.
pub const MAX_MOVES: usize = 256;

pub struct MoveList {
    len: usize,
    moves: [MaybeUninit<Move>; MAX_MOVES],
}

impl Default for MoveList {
    fn default() -> Self {
        Self::new()
    }
}

impl MoveList {
    #[inline(always)]
    pub const fn new() -> MoveList {
        MoveList { len: 0, moves: [MaybeUninit::uninit(); MAX_MOVES] }
    }

    #[inline(always)]
    pub fn clear(&mut self) {
        self.len = 0;
    }

    #[inline(always)]
    pub fn push(&mut self, m: Move) {
        self.moves[self.len].write(m);
        self.len += 1;
    }
}

impl core::fmt::Debug for MoveList {
    fn fmt(&self, f: &mut core::fmt::Formatter<'_>) -> core::fmt::Result {
        f.debug_list().entries(self.iter()).finish()
    }
}

impl core::ops::Deref for MoveList {
    type Target = [Move];
    #[inline(always)]
    fn deref(&self) -> &[Move] {
        // SAFETY: `push` initialised the first `len` slots.
        unsafe { self.moves.get_unchecked(..self.len).assume_init_ref() }
    }
}
