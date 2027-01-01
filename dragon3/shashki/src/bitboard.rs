//! Board geometry on 32-bit bitboards.
//!
//! Only the 32 dark squares exist. They are numbered so that every diagonal
//! step is the *same rotation* for every square:
//!
//! ```text
//!      a  b  c  d  e  f  g  h
//!   8     21    15     9     3      up-left    = rotate left  7
//!   7  20    14     8     2         up-right   = rotate left  1
//!   6     13     7     1    27      down-right = rotate right 7
//!   5  12     6     0    26         down-left  = rotate right 1
//!   4      5    31    25    19
//!   3   4    30    24    18         turning the board by 180 degrees
//!   2     29    23    17    11      = reversing the 32 bits
//!   1  28    22    16    10
//! ```
//!
//! A rotation that leaves the board always lands on an edge square, and a
//! piece on an edge square can never be captured. Captures therefore need a
//! single mask (`INNER`) for all four directions, and quiet moves one file
//! mask per direction; there is no even-row/odd-row case distinction.

/// File a is 0, rank 1 is 0. Only meaningful for dark squares.
pub const fn square(file: u32, rank: u32) -> u32 {
    let x = (file + rank) / 2;
    // (rank - file) / 2 up-left steps, kept non-negative modulo 32.
    let y = (rank + 8 - file) / 2; // = real + 4
    (28 + x + 7 * y + 32 - 28) & 31
}

const fn build_files_ranks() -> ([u8; 32], [u8; 32]) {
    let mut files = [0u8; 32];
    let mut ranks = [0u8; 32];
    let mut rank = 0;
    while rank < 8 {
        let mut file = rank & 1;
        while file < 8 {
            let s = square(file, rank) as usize;
            files[s] = file as u8;
            ranks[s] = rank as u8;
            file += 2;
        }
        rank += 1;
    }
    (files, ranks)
}

const FILES_RANKS: ([u8; 32], [u8; 32]) = build_files_ranks();
/// File (0 = a) of every square index.
pub const FILE_OF: [u8; 32] = FILES_RANKS.0;
/// Rank (0 = rank 1) of every square index.
pub const RANK_OF: [u8; 32] = FILES_RANKS.1;

const fn file_mask(file: u8) -> u32 {
    let mut m = 0;
    let mut s = 0;
    while s < 32 {
        if FILE_OF[s] == file {
            m |= 1 << s;
        }
        s += 1;
    }
    m
}

pub const fn rank_mask(rank: u8) -> u32 {
    let mut m = 0;
    let mut s = 0;
    while s < 32 {
        if RANK_OF[s] == rank {
            m |= 1 << s;
        }
        s += 1;
    }
    m
}

pub const FILE_A: u32 = file_mask(0);
pub const FILE_H: u32 = file_mask(7);
pub const RANK_1: u32 = rank_mask(0);
pub const RANK_8: u32 = rank_mask(7);
/// Squares with all four diagonal neighbours: the only ones where a piece can
/// be captured.
pub const INNER: u32 = !(FILE_A | FILE_H | RANK_1 | RANK_8);
/// The long diagonal a1-h8.
pub const MAIN_ROAD: u32 = 0xF000_000F;

/// Twelve white men on ranks 1-3.
pub const WHITE_START: u32 = rank_mask(0) | rank_mask(1) | rank_mask(2);
/// Twelve black men on ranks 6-8.
pub const BLACK_START: u32 = rank_mask(5) | rank_mask(6) | rank_mask(7);

/// Directions. `d & 1` is the line the direction runs along.
pub const UP_LEFT: usize = 0;
pub const UP_RIGHT: usize = 1;
pub const DOWN_RIGHT: usize = 2;
pub const DOWN_LEFT: usize = 3;

/// One step in a direction, without edge masking (see the module comment).
#[inline(always)]
pub const fn step(b: u32, dir: usize) -> u32 {
    match dir {
        UP_LEFT => b.rotate_left(7),
        UP_RIGHT => b.rotate_left(1),
        DOWN_RIGHT => b.rotate_right(7),
        _ => b.rotate_right(1),
    }
}

/// Step from a square as coordinates, `None`-like 32 off the board. Slow; used
/// to build tables.
pub const fn neighbour(sq: u32, dir: usize) -> u32 {
    let f = FILE_OF[sq as usize] as i32;
    let r = RANK_OF[sq as usize] as i32;
    let (df, dr) = match dir {
        UP_LEFT => (-1, 1),
        UP_RIGHT => (1, 1),
        DOWN_RIGHT => (1, -1),
        _ => (-1, -1),
    };
    let (f, r) = (f + df, r + dr);
    if f < 0 || f > 7 || r < 0 || r > 7 { 32 } else { square(f as u32, r as u32) }
}

const fn build_rays() -> [[u32; 32]; 4] {
    let mut rays = [[0u32; 32]; 4];
    let mut dir = 0;
    while dir < 4 {
        let mut s = 0;
        while s < 32 {
            let mut t = neighbour(s, dir);
            while t < 32 {
                rays[dir][s as usize] |= 1 << t;
                t = neighbour(t, dir);
            }
            s += 1;
        }
        dir += 1;
    }
    rays
}

/// All squares strictly beyond a square in a direction.
pub static RAY: [[u32; 32]; 4] = build_rays();

/// Iterates over the set bits of a bitboard, lowest index first.
#[derive(Clone, Copy, Debug)]
pub struct Bits(pub u32);

impl Iterator for Bits {
    type Item = u32;
    #[inline(always)]
    fn next(&mut self) -> Option<u32> {
        if self.0 == 0 {
            return None;
        }
        let s = self.0.trailing_zeros();
        self.0 &= self.0 - 1;
        Some(s)
    }
}

/// "a1" .. "h8".
pub fn square_name(sq: u32) -> String {
    let f = (b'a' + FILE_OF[sq as usize]) as char;
    let r = (b'1' + RANK_OF[sq as usize]) as char;
    format!("{f}{r}")
}

/// Parses "c3"; `None` for anything that is not a dark square.
pub fn parse_square(name: &str) -> Option<u32> {
    let b = name.as_bytes();
    if b.len() != 2 {
        return None;
    }
    let f = b[0].to_ascii_lowercase().wrapping_sub(b'a') as u32;
    let r = b[1].wrapping_sub(b'1') as u32;
    if f > 7 || r > 7 || (f + r) & 1 != 0 {
        return None;
    }
    Some(square(f, r))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn layout_matches_the_diagram() {
        for (name, idx) in [("a1", 28), ("c1", 22), ("b2", 29), ("d4", 31), ("e5", 0), ("h8", 3), ("b8", 21), ("g1", 10)] {
            assert_eq!(parse_square(name), Some(idx), "{name}");
            assert_eq!(square_name(idx), name);
        }
        let mut seen = 0u32;
        for s in 0..32 {
            seen |= 1 << parse_square(&square_name(s)).unwrap();
        }
        assert_eq!(seen, u32::MAX);
        assert_eq!(parse_square("a2"), None);
    }

    #[test]
    fn steps_are_rotations_and_wraps_hit_edges() {
        for dir in 0..4 {
            for s in 0..32 {
                let r = step(1 << s, dir);
                match neighbour(s, dir) {
                    32 => assert_eq!(r & INNER, 0),
                    t => assert_eq!(r, 1 << t),
                }
            }
        }
    }

    #[test]
    fn half_turn_is_bit_reversal() {
        for s in 0..32u32 {
            let turned = square(7 - FILE_OF[s as usize] as u32, 7 - RANK_OF[s as usize] as u32);
            assert_eq!((1u32 << s).reverse_bits(), 1 << turned);
        }
        assert_eq!(WHITE_START.reverse_bits(), BLACK_START);
        assert_eq!(MAIN_ROAD.reverse_bits(), MAIN_ROAD);
    }
}
