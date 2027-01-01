//! Flying-king lookup tables.
//!
//! A square lies on two diagonals. For each of them one table entry, indexed
//! by the occupancy of the *rest* of that diagonal, answers two questions at
//! once:
//!
//! * `reach`: the empty squares a king slides to;
//! * `targets`: the first piece in each direction, if the square right behind
//!   it exists and is empty. AND it with the enemy pieces and it is the set
//!   of pieces the king can jump.
//!
//! The whole table is 2562 entries, 20 KB, so it lives in L1.
//!
//! The index is made by `pext`, or without it by a multiplication that sends
//! the occupancies of a line to distinct numbers. AMD processors before Zen 3
//! have `pext` but need dozens of cycles for it: build with
//! `--cfg slow_pext` for those.

use crate::bitboard::{RAY, neighbour};

#[derive(Clone, Copy)]
#[repr(C, align(8))]
pub struct LineEntry {
    pub reach: u32,
    pub targets: u32,
}

#[derive(Clone, Copy)]
struct Line {
    mask: u32,
    offset: u32,
    magic: u32,
    /// 32 minus the number of squares in `mask`.
    shift: u32,
}

const USE_PEXT: bool = cfg!(all(target_arch = "x86_64", target_feature = "bmi2", not(slow_pext)));

/// Multipliers by `[square * 2 + line]`, found by random search.
#[rustfmt::skip]
const MAGICS: [u32; 64] = [
    0x01820504, 0x0300400D, 0x08812888, 0x08801015, 0x27310090, 0x14400023, 0x00000000, 0x02010805,
    0x00001114, 0x12401005, 0x00089241, 0x08202090, 0x00430411, 0x01401401, 0x80B18208, 0x02400000,
    0x08C29008, 0x01040800, 0x94400411, 0x46803000, 0x03058209, 0x00110200, 0x50406020, 0x22300320,
    0x11008221, 0x03848002, 0x40840405, 0x05088000, 0x800A0610, 0x40144000, 0x40201884, 0x40020820,
    0x01010082, 0x00003100, 0x62844241, 0x00148886, 0x81090190, 0x40404400, 0x18228020, 0x22042000,
    0x20210841, 0x41000402, 0xA0B20120, 0x10A00E40, 0x8988000A, 0x000000B0, 0x22021002, 0x80100230,
    0x02410403, 0x22081050, 0x60501084, 0x48040082, 0x08209010, 0x00911110, 0x19404460, 0x00002020,
    0x00000000, 0x31000101, 0x08C40140, 0x21004101, 0x04042860, 0x41004009, 0x03010880, 0x0200C282,
];

impl Line {
    /// Number of an occupancy among those of this line.
    #[inline(always)]
    fn index(&self, occ: u32) -> usize {
        if USE_PEXT { extract(occ, self.mask) as usize } else { self.magic_index(occ) }
    }

    #[inline(always)]
    const fn magic_index(&self, occ: u32) -> usize {
        // A line without other squares has shift 32, which wraps to 0, and
        // the product 0.
        (occ & self.mask).wrapping_mul(self.magic).wrapping_shr(self.shift) as usize
    }
}

const ENTRIES: usize = 2562;

struct Tables {
    /// Indexed by `[square * 2 + line]`.
    lines: [Line; 64],
    entries: [LineEntry; ENTRIES],
}

/// Deposits the low bits of `v` into the positions of `mask` (software pdep).
pub const fn deposit(v: u32, mask: u32) -> u32 {
    let mut rest = mask;
    let mut out = 0;
    let mut i = 0;
    while rest != 0 {
        let low = rest.isolate_lowest_one();
        if (v >> i) & 1 != 0 {
            out |= low;
        }
        rest ^= low;
        i += 1;
    }
    out
}

const fn entry(sq: u32, line: usize, occ: u32) -> LineEntry {
    let mut reach = 0;
    let mut targets = 0;
    let mut k = 0;
    while k < 2 {
        let dir = line + 2 * k;
        let mut t = neighbour(sq, dir);
        while t < 32 && occ & (1 << t) == 0 {
            reach |= 1 << t;
            t = neighbour(t, dir);
        }
        if t < 32 {
            let behind = neighbour(t, dir);
            if behind < 32 && occ & (1 << behind) == 0 {
                targets |= 1 << t;
            }
        }
        k += 1;
    }
    LineEntry { reach, targets }
}

const fn build() -> Tables {
    let mut t = Tables {
        lines: [Line { mask: 0, offset: 0, magic: 0, shift: 0 }; 64],
        entries: [LineEntry { reach: 0, targets: 0 }; ENTRIES],
    };
    let mut next = 0usize;
    let mut sq = 0;
    while sq < 32 {
        let mut line = 0;
        while line < 2 {
            let mask = RAY[line][sq] | RAY[line + 2][sq];
            let bits = mask.count_ones();
            let l = Line { mask, offset: next as u32, magic: MAGICS[sq * 2 + line], shift: 32 - bits };
            t.lines[sq * 2 + line] = l;
            let size = 1u32 << bits;
            let mut v = 0;
            while v < size {
                let occ = deposit(v, mask);
                let index = if USE_PEXT { v as usize } else { l.magic_index(occ) };
                t.entries[next + index] = entry(sq as u32, line, occ);
                v += 1;
            }
            next += size as usize;
            line += 1;
        }
        sq += 1;
    }
    assert!(next == ENTRIES);
    t
}

static TABLES: Tables = build();

/// Gathers the bits of `occ` selected by `mask` into the low bits (pext).
#[inline(always)]
pub fn extract(occ: u32, mask: u32) -> u32 {
    cfg_select! {
        all(target_arch = "x86_64", target_feature = "bmi2") => {
            // SAFETY: BMI2 is statically enabled for this build.
            unsafe { core::arch::x86_64::_pext_u32(occ, mask) }
        }
        _ => {
            let mut rest = mask;
            let mut out = 0;
            let mut i = 0;
            while rest != 0 {
                let low = rest.isolate_lowest_one();
                out |= ((occ & low != 0) as u32) << i;
                rest ^= low;
                i += 1;
            }
            out
        }
    }
}

/// The entry of `sq` along `line` (0: up-left/down-right, 1: up-right/
/// down-left) for an occupancy. The occupancy of `sq` itself is ignored.
#[inline(always)]
pub fn line_entry(sq: u32, line: usize, occ: u32) -> LineEntry {
    let l = &TABLES.lines[(sq as usize & 31) * 2 + (line & 1)];
    // SAFETY: whatever `occ` is, its index is below the number of entries that
    // `build` laid out for this line from `offset` on. Checking or masking it
    // costs 2% where the index is a product.
    unsafe { *TABLES.entries.get_unchecked(l.offset as usize + l.index(occ)) }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Both ways of indexing number the occupancies of a line one-to-one.
    #[test]
    fn indices_are_distinct() {
        for line in &TABLES.lines {
            let size = 1 << line.mask.count_ones();
            let mut seen = vec![false; size];
            for v in 0..size as u32 {
                let occ = deposit(v, line.mask);
                assert_eq!(extract(occ, line.mask), v);
                assert!(!std::mem::replace(&mut seen[line.magic_index(occ)], true));
            }
        }
    }
}
