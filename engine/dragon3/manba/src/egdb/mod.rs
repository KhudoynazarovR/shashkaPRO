//! Endgame tables.
//!
//! One byte per position, exact under the 30-ply draw rule for *any* value of
//! the draw counter:
//!
//! ```text
//! 0        draw whatever the counter says
//! 1..=30   win if at least this many quiet king plies are still allowed
//! 32..=62  loss, if at least `value - 32` quiet king plies are still allowed
//! ```
//!
//! The threshold is also the distance to the next capture or man move under
//! best play, so following it always makes progress. 32 itself means that the
//! side to move has no move.
//!
//! A file holds all balances of one total number of pieces, uncompressed, and
//! is memory-mapped: a probe is an index computation and one load, without
//! locks, and all processes share the pages. The module `index` numbers the
//! positions, [`build`] makes the files.
//!
//! A file can also be packed, which makes it about a third of the size, and
//! the search 1 to 2% slower; see the module `packed`. The raw file is
//! used if both exist.

pub mod build;
mod index;
mod map;
mod packed;

use crate::board::{Black, Board, Color, DRAW_PLIES, Position, Side, White};
pub use index::MAX_PIECES;
use index::{Balance, SLOTS, locate};
use map::Map;
use packed::Packed;
use std::io;
use std::path::{Path, PathBuf};

/// What a table says about the side to move.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Outcome {
    Draw,
    /// Win; the number of plies until the counter resets or the game ends.
    Win(u32),
    /// Loss; 0 when the side to move has no move.
    Loss(u32),
}

/// Decodes a table byte for a position whose draw counter is `quiet_plies`.
#[inline(always)]
pub(crate) fn decode(byte: u8, quiet_plies: u32) -> Outcome {
    let budget = DRAW_PLIES.saturating_sub(quiet_plies);
    match byte as u32 {
        t @ 1..=30 if t <= budget => Outcome::Win(t),
        v @ 32..=62 if v - 32 <= budget => Outcome::Loss(v - 32),
        _ => Outcome::Draw,
    }
}

/// File header: magic with version, then the number of pieces.
const MAGIC: [u8; 8] = *b"SHTB0001";
/// Padded so that the positions start on a cache line.
const HEADER: usize = 64;

fn file_name(dir: &Path, pieces: usize) -> PathBuf {
    dir.join(format!("{pieces}.tbl"))
}

fn packed_name(dir: &Path, pieces: usize) -> PathBuf {
    dir.join(format!("{pieces}.pak"))
}

fn header(pieces: usize) -> [u8; HEADER] {
    let mut h = [0; HEADER];
    h[..8].copy_from_slice(&MAGIC);
    h[8] = pieces as u8;
    h
}

enum File {
    Raw(Map),
    Packed(Packed),
}

/// All tables up to some number of pieces, ready for probing from any number
/// of threads.
pub struct Tables {
    /// The files for 2, 3, ... pieces.
    maps: Vec<File>,
    /// Where each balance starts in its file, by `Balance::slot`.
    starts: Box<[usize; SLOTS]>,
}

impl core::fmt::Debug for Tables {
    fn fmt(&self, f: &mut core::fmt::Formatter<'_>) -> core::fmt::Result {
        f.debug_struct("Tables").field("max_pieces", &self.max_pieces()).finish_non_exhaustive()
    }
}

impl Tables {
    /// Largest total number of pieces the tables cover.
    #[inline(always)]
    pub fn max_pieces(&self) -> u32 {
        self.maps.len() as u32 + 1
    }

    /// Opens the tables in a directory: 2, 3, ... pieces, as far as there are
    /// files. The files are mapped into memory, so nobody may change them while
    /// they are open; `build` replaces them by renaming.
    pub fn open(dir: impl AsRef<Path>) -> io::Result<Tables> {
        Tables::open_to(dir, MAX_PIECES)
    }

    /// The same, and no files of more than `most` pieces.
    pub fn open_to(dir: impl AsRef<Path>, most: usize) -> io::Result<Tables> {
        let dir = dir.as_ref();
        let mut tables = Tables { maps: Vec::new(), starts: Box::new([0; SLOTS]) };
        for pieces in 2..=most.min(MAX_PIECES) {
            let path = file_name(dir, pieces);
            let packed = packed_name(dir, pieces);
            if !path.exists() && !packed.exists() {
                break;
            }
            let mut size = HEADER;
            for balance in Balance::all(pieces) {
                tables.starts[balance.slot()] = size;
                size += balance.size();
            }
            if !path.exists() {
                let file = Packed::open(&packed, pieces, size - HEADER).map_err(|e| crate::about(&packed, e))?;
                tables.maps.push(File::Packed(file));
                continue;
            }
            let map = Map::open(&path).map_err(|e| crate::about(&path, e))?;
            if map.bytes().len() != size || map.bytes()[..HEADER] != header(pieces) {
                let error = io::Error::new(io::ErrorKind::InvalidData, "not a valid table file");
                return Err(crate::about(&path, error));
            }
            tables.maps.push(File::Raw(map));
        }
        if tables.maps.is_empty() {
            return Err(crate::about(dir, io::Error::new(io::ErrorKind::NotFound, "no endgame tables here")));
        }
        Ok(tables)
    }

    /// Whether a board can be looked up.
    #[inline(always)]
    pub fn covers(&self, b: &Board) -> bool {
        b.piece_count() <= self.max_pieces() && b.white != 0 && b.black != 0
    }

    /// What the tables say about a position with a valid board; `None` if they
    /// do not cover it.
    pub fn outcome(&self, p: &Position) -> Option<Outcome> {
        let byte = match p.side {
            _ if !self.covers(&p.board) => return None,
            Color::White => self.probe::<White>(&p.board),
            Color::Black => self.probe::<Black>(&p.board),
        };
        Some(decode(byte, p.quiet_plies))
    }

    /// Raw table byte for the side to move `S`.
    ///
    /// The board must be valid. Panics when the tables do not cover it.
    #[inline(always)]
    pub(crate) fn probe<S: Side>(&self, b: &Board) -> u8 {
        debug_assert!(b.is_valid());
        assert!(self.covers(b));
        let (balance, number) = locate::<S>(b);
        let at = self.starts[balance.slot()] + number;
        match &self.maps[balance.pieces() - 2] {
            File::Raw(map) => map.bytes()[at],
            File::Packed(file) => file.get(at - HEADER),
        }
    }
}
