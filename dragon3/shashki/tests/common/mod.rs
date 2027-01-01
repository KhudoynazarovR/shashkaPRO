//! A deliberately naive move generator on an 8x8 array, written from the rules
//! of the game. It shares no logic with the engine; only the final conversion
//! to the engine's `Move` and `Board` types does.

#![allow(dead_code)]

use shashki::bitboard::square;
use shashki::board::{Board, Color};
use shashki::moves::Move;
use std::collections::BTreeSet;

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
enum Cell {
    Empty,
    Man(Color),
    King(Color),
}

type Grid = [[Cell; 8]; 8];
const DIAGONALS: [(i32, i32); 4] = [(1, 1), (1, -1), (-1, 1), (-1, -1)];

fn grid_of(b: &Board) -> Grid {
    let mut g = [[Cell::Empty; 8]; 8];
    for rank in 0..8 {
        for file in (rank % 2..8).step_by(2) {
            let bit = 1u32 << square(file, rank);
            let color = match (b.white & bit != 0, b.black & bit != 0) {
                (true, _) => Color::White,
                (_, true) => Color::Black,
                _ => continue,
            };
            g[rank as usize][file as usize] = if b.kings & bit != 0 { Cell::King(color) } else { Cell::Man(color) };
        }
    }
    g
}

fn at(g: &Grid, r: i32, f: i32) -> Option<Cell> {
    ((0..8).contains(&r) && (0..8).contains(&f)).then(|| g[r as usize][f as usize])
}

fn color_of(c: Cell) -> Option<Color> {
    match c {
        Cell::Empty => None,
        Cell::Man(c) | Cell::King(c) => Some(c),
    }
}

/// One jump: the captured square and every landing square behind it.
type Jump = ((i32, i32), Vec<(i32, i32)>);

fn jumps(g: &Grid, r: i32, f: i32, side: Color, king: bool, taken: &[(i32, i32)]) -> Vec<Jump> {
    let mut out = Vec::new();
    for (dr, df) in DIAGONALS {
        let mut i = 1;
        while king && at(g, r + dr * i, f + df * i) == Some(Cell::Empty) {
            i += 1;
        }
        let victim = (r + dr * i, f + df * i);
        match at(g, victim.0, victim.1).and_then(color_of) {
            Some(c) if c != side && !taken.contains(&victim) => {}
            _ => continue,
        }
        let mut landings = Vec::new();
        let mut j = i + 1;
        while at(g, r + dr * j, f + df * j) == Some(Cell::Empty) {
            landings.push((r + dr * j, f + df * j));
            j += 1;
            if !king {
                break;
            }
        }
        if !landings.is_empty() {
            out.push((victim, landings));
        }
    }
    out
}

fn last_rank(side: Color) -> i32 {
    if side == Color::White { 7 } else { 0 }
}

/// `g` has the moving piece lifted off its origin.
fn extend(
    g: &Grid,
    from: (i32, i32),
    here: (i32, i32),
    side: Color,
    king: bool,
    taken: &mut Vec<(i32, i32)>,
    out: &mut BTreeSet<u64>,
) {
    let options = jumps(g, here.0, here.1, side, king, taken);
    if options.is_empty() {
        if !taken.is_empty() {
            let captured = taken.iter().fold(0, |m, &(r, f)| m | 1u32 << square(f as u32, r as u32));
            out.insert(pack(from, here, captured, king, true));
        }
        return;
    }
    for (victim, landings) in options {
        taken.push(victim);
        let becomes = |l: (i32, i32)| king || l.0 == last_rank(side);
        let going_on: Vec<_> =
            landings.iter().copied().filter(|&l| !jumps(g, l.0, l.1, side, becomes(l), taken).is_empty()).collect();
        let allowed = if going_on.is_empty() { landings } else { going_on };
        for l in allowed {
            extend(g, from, l, side, becomes(l), taken, out);
        }
        taken.pop();
    }
}

fn pack(from: (i32, i32), to: (i32, i32), captured: u32, king: bool, irreversible: bool) -> u64 {
    let sq = |p: (i32, i32)| square(p.1 as u32, p.0 as u32);
    Move::new(sq(from), sq(to), captured, king, irreversible).0
}

/// Every legal outcome, as packed engine moves.
pub fn reference_moves(b: &Board, side: Color) -> BTreeSet<u64> {
    let g = grid_of(b);
    let mut captures = BTreeSet::new();
    let mut quiets = BTreeSet::new();
    for r in 0..8 {
        for f in 0..8 {
            let cell = g[r as usize][f as usize];
            if color_of(cell) != Some(side) {
                continue;
            }
            let king = matches!(cell, Cell::King(_));
            let mut lifted = g;
            lifted[r as usize][f as usize] = Cell::Empty;
            extend(&lifted, (r, f), (r, f), side, king, &mut Vec::new(), &mut captures);

            let forward = if side == Color::White { 1 } else { -1 };
            for (dr, df) in DIAGONALS {
                if !king && dr != forward {
                    continue;
                }
                let (mut tr, mut tf) = (r + dr, f + df);
                while at(&g, tr, tf) == Some(Cell::Empty) {
                    let king_after = king || tr == last_rank(side);
                    quiets.insert(pack((r, f), (tr, tf), 0, king_after, !king));
                    if !king {
                        break;
                    }
                    (tr, tf) = (tr + dr, tf + df);
                }
            }
        }
    }
    if captures.is_empty() { quiets } else { captures }
}

/// Plays an outcome by editing the array, then reads the board back.
pub fn reference_make(b: &Board, m: Move) -> Board {
    let mut next = *b;
    let white = b.white & m.from_bit() != 0;
    for set in [&mut next.white, &mut next.black, &mut next.kings] {
        *set &= !(m.from_bit() | m.captured());
    }
    if white {
        next.white |= m.to_bit()
    } else {
        next.black |= m.to_bit()
    }
    if m.king_after() != 0 {
        next.kings |= m.to_bit();
    }
    next
}

/// xorshift64*: enough randomness for tests, reproducible everywhere.
pub struct Rng(pub u64);

impl Rng {
    pub fn next(&mut self) -> u64 {
        self.0 ^= self.0 >> 12;
        self.0 ^= self.0 << 25;
        self.0 ^= self.0 >> 27;
        self.0.wrapping_mul(0x2545_F491_4F6C_DD1D)
    }
    pub fn below(&mut self, n: u32) -> u32 {
        (((self.next() >> 32) * n as u64) >> 32) as u32
    }
    fn subset(&mut self, count: u32, allowed: u32) -> u32 {
        let mut set = 0u32;
        for _ in 0..count {
            let free = allowed & !set;
            if free == 0 {
                break;
            }
            let mut rest = free;
            for _ in 0..self.below(free.count_ones()) {
                rest &= rest - 1;
            }
            set |= rest.isolate_lowest_one();
        }
        set
    }
    /// A valid board with up to `max` pieces a side, `king_share`/8 kings.
    pub fn board(&mut self, max: u32, king_share: u32) -> Board {
        use shashki::bitboard::{RANK_1, RANK_8};
        let (mut white, mut black, mut kings) = (0u32, 0u32, 0u32);
        for is_white in [true, false] {
            let total = 1 + self.below(max);
            let k = (0..total).filter(|_| self.below(8) < king_share).count() as u32;
            let free = !(white | black);
            let own_kings = self.subset(k, free);
            let forbidden = if is_white { RANK_8 } else { RANK_1 };
            let men = self.subset(total - k, free & !own_kings & !forbidden);
            kings |= own_kings;
            if is_white { white = own_kings | men } else { black = own_kings | men }
        }
        Board { white, black, kings }
    }
}
