//! Table generator.
//!
//! Balances are solved in an order in which captures, promotions and man
//! moves always lead to positions that are finished already: fewer pieces
//! first, then fewer men, then men further advanced. What is left is a
//! *group*: all placements of the kings around fixed men, with either side to
//! move. Inside a group there are only quiet king moves, every one of which
//! uses up one ply of the draw counter. So a retrograde search by distance
//! gives exactly the thresholds the table stores, and it stops at 30.
//!
//! Groups with equally advanced men do not depend on each other and are solved
//! in parallel.

use super::index::{Balance, MAX_PIECES, SLOTS, kings_number, locate, men_number, rank, subsets};
use super::map::Map;
use super::packed::{self, Packed};
use super::{HEADER, Outcome, Tables, decode, file_name, header, packed_name};
use crate::bitboard::{Bits, RANK_1, RANK_8, RANK_OF};
use crate::board::{Black, Board, Color, DRAW_PLIES, Position, Side, White};
use crate::movegen::{captures, generate, king_reach, man_quiets};
use crate::moves::MoveList;
use std::error::Error;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU8, AtomicUsize, Ordering::Relaxed};
use std::sync::mpsc::channel;
use std::time::Instant;

const USAGE: &str = "\
usage: shashki tables build [--pieces N] [--threads T] [--out DIR]
       shashki tables pack [--pieces N] [--tables DIR]
       shashki tables verify [--tables DIR] [--samples N]
       shashki tables probe <FEN> [--tables DIR]";

pub fn run(args: &[String]) -> Result<(), Box<dyn Error>> {
    let (mut pieces, mut threads, mut dir, mut samples) = (5, 1, PathBuf::from("db"), 20_000_000);
    let mut words = args.iter();
    let command = words.next().ok_or(USAGE)?;
    let mut fen = None;
    while let Some(word) = words.next() {
        if !word.starts_with("--") {
            fen = Some(word);
            continue;
        }
        let value = words.next().ok_or(USAGE)?;
        let number = || value.parse::<usize>().map_err(|_| format!("bad value for {word}: {value}"));
        match word.as_str() {
            "--pieces" => pieces = number()?,
            "--threads" => threads = number()?,
            "--samples" => samples = number()?,
            "--out" | "--tables" => dir = value.into(),
            _ => return Err(format!("unknown option: {word}\n{USAGE}").into()),
        }
    }
    match (command.as_str(), fen) {
        ("build", None) if (2..=MAX_PIECES).contains(&pieces) => {
            build(&dir, pieces, threads).map_err(|e| format!("{}: {e}", dir.display()).into())
        }
        ("pack", None) if (2..=MAX_PIECES).contains(&pieces) => {
            pack(&dir, pieces).map_err(|e| format!("{}: {e}", dir.display()).into())
        }
        ("build" | "pack", None) => Err(format!("--pieces must be 2 to {MAX_PIECES}").into()),
        ("verify", None) => Ok(verify(&Tables::open(&dir)?, samples)?),
        ("probe", Some(fen)) => {
            let p: Position = fen.parse()?;
            let outcome = Tables::open(&dir)?.outcome(&p).ok_or("the tables do not cover this position")?;
            println!("{outcome:?}");
            Ok(())
        }
        _ => Err(USAGE.into()),
    }
}

/// Builds the missing files up to `pieces` pieces, at most `MAX_PIECES`.
pub fn build(dir: &Path, pieces: usize, threads: usize) -> std::io::Result<()> {
    assert!(pieces <= MAX_PIECES, "tables have at most {MAX_PIECES} pieces");
    std::fs::create_dir_all(dir)?;
    for n in 2..=pieces {
        let path = file_name(dir, n);
        let smaller = if n == 2 { None } else { Some(Tables::open(dir)?) };
        if let Some(path) = [path.clone(), packed_name(dir, n)].iter().find(|p| p.exists()) {
            println!("{n} pieces: {} exists", path.display());
            continue;
        }
        let start = Instant::now();
        let mut bytes = Vec::new();
        let level = Level::new(n, smaller.as_ref(), &mut bytes);
        let unfinished = path.with_extension("tmp");
        let mut file = std::fs::File::create(&unfinished)?;
        file.write_all(&header(n))?;
        std::thread::scope(|scope| {
            // The disk needs most of a minute for the largest file, so it gets
            // every part as soon as that is solved.
            let (parts, solved) = channel::<&[AtomicU8]>();
            let writer = scope.spawn(move || -> std::io::Result<()> {
                for part in solved {
                    for piece in part.chunks(1 << 20) {
                        file.write_all(&piece.iter().map(|b| b.load(Relaxed)).collect::<Vec<u8>>())?;
                    }
                    file.sync_all()?;
                }
                Ok(())
            });
            for men in 0..=n {
                // If the writer has given up, its result says why.
                let _ = parts.send(level.solve(men, threads));
            }
            drop(parts);
            writer.join().expect("the writer does not panic")
        })?;
        std::fs::rename(&unfinished, &path)?;
        println!("{n} pieces: {} positions in {:.1} s", level.bytes.len(), start.elapsed().as_secs_f64());
    }
    Ok(())
}

/// Packs the raw file of `pieces` pieces into a file beside it, and reads
/// every position back before that file gets its name.
fn pack(dir: &Path, pieces: usize) -> std::io::Result<()> {
    let start = Instant::now();
    let source = file_name(dir, pieces);
    let raw = Map::open(&source).map_err(|e| crate::about(&source, e))?;
    let positions: usize = Balance::all(pieces).iter().map(Balance::size).sum();
    if raw.bytes().len() != HEADER + positions || raw.bytes()[..HEADER] != header(pieces) {
        return Err(crate::about(&source, std::io::Error::new(std::io::ErrorKind::InvalidData, "not a valid table file")));
    }
    let values = &raw.bytes()[HEADER..];
    let path = packed_name(dir, pieces);
    let unfinished = path.with_extension("tmp");
    packed::write(values, pieces, &unfinished)?;
    let written = Packed::open(&unfinished, pieces, values.len())?;
    if let Some(at) = (0..values.len()).find(|&i| written.get(i) != values[i]) {
        return Err(std::io::Error::other(format!("position {at} reads back differently")));
    }
    std::fs::rename(&unfinished, &path)?;
    let bytes = std::fs::metadata(&path)?.len();
    println!("{pieces} pieces: {} positions in {bytes} bytes, {:.1} s", values.len(), start.elapsed().as_secs_f64());
    Ok(())
}

const fn win(plies: u8) -> u8 {
    plies
}
const fn loss(plies: u8) -> u8 {
    32 + plies
}
const fn is_win(byte: u8) -> bool {
    byte != 0 && byte < 32
}
const fn is_loss(byte: u8) -> bool {
    byte >= 32
}

/// All balances with one total number of pieces, while they are being solved.
struct Level<'a> {
    pieces: usize,
    smaller: Option<&'a Tables>,
    /// Laid out as in the file, without the header.
    bytes: &'a [AtomicU8],
    starts: Box<[usize; SLOTS]>,
}

/// Fixed men: white and black.
type Men = (u32, u32);

/// Men can be at most this many ranks away from their own first ranks.
const MAX_ADVANCE: usize = 6 * MAX_PIECES;

/// All placements of the kings on the `free` squares, in the order of their
/// numbers.
fn king_sets(balance: &Balance, free: u32) -> impl Iterator<Item = (u32, u32)> {
    let black_kings = balance.black_kings;
    subsets(balance.white_kings, free).flat_map(move |white| subsets(black_kings, free & !white).map(move |black| (white, black)))
}

/// A balance, for both sides to move: the mirrored balance is solved with it.
struct Pair {
    balance: Balance,
    /// The number of every king placement for Black.
    turned: Vec<u32>,
}

impl Pair {
    fn new(balance: Balance) -> Pair {
        // The number of a king placement counts free squares, so it does not
        // depend on where the men are.
        let free = u32::MAX >> (balance.white_men + balance.black_men);
        let mirrored = balance.mirrored();
        let turned =
            king_sets(&balance, free).map(|(white, black)| kings_number::<Black>(free, black, white, &mirrored) as u32).collect();
        Pair { balance, turned }
    }

    /// Calls `add` with every placement of the men and how far they have
    /// advanced.
    fn groups(&self, mut add: impl FnMut(usize, Men)) {
        let balance = &self.balance;
        let symmetric = *balance == balance.mirrored();
        for white in subsets(balance.white_men, !RANK_8) {
            for black in subsets(balance.black_men, !RANK_1) {
                if white & black != 0 {
                    continue;
                }
                // A balance that is its own mirror image contains every group
                // twice.
                if symmetric && men_number::<Black>(black, white, balance) < men_number::<White>(white, black, balance) {
                    continue;
                }
                let advance = Bits(white).map(|s| RANK_OF[s as usize] as usize).sum::<usize>()
                    + Bits(black).map(|s| 7 - RANK_OF[s as usize] as usize).sum::<usize>();
                add(advance, (white, black));
            }
        }
    }
}

impl<'a> Level<'a> {
    /// `bytes` becomes the memory of the table.
    fn new(pieces: usize, smaller: Option<&'a Tables>, bytes: &'a mut Vec<u8>) -> Level<'a> {
        let mut starts = Box::new([usize::MAX; SLOTS]);
        let mut size = 0;
        for b in Balance::all(pieces) {
            starts[b.slot()] = size;
            size += b.size();
        }
        *bytes = vec![0; size];
        Level { pieces, smaller, bytes: AtomicU8::from_mut_slice(bytes), starts }
    }

    /// Solves all positions with `men` men, which are neighbours in the table,
    /// and returns them. Those with fewer men must be solved.
    fn solve(&self, men: usize, threads: usize) -> &'a [AtomicU8] {
        let mut balances = Balance::all(self.pieces);
        balances.retain(|b| b.white_men + b.black_men == men);
        let start = self.starts[balances[0].slot()];
        let size = balances.iter().map(Balance::size).sum::<usize>();

        balances.retain(|b| b.slot() <= b.mirrored().slot());
        let mut pairs: Vec<Pair> = balances.into_iter().map(Pair::new).collect();
        // The largest groups first, so that nobody waits for them in the end.
        pairs.sort_by_key(|p| core::cmp::Reverse(p.turned.len()));
        let mut by_advance = [const { Vec::new() }; MAX_ADVANCE + 1];
        for (i, pair) in pairs.iter().enumerate() {
            pair.groups(|advance, men| by_advance[advance].push((i as u32, men)));
        }
        for groups in by_advance.iter().rev() {
            let next = AtomicUsize::new(0);
            let chunk = (groups.len() / (threads * 16)).max(1);
            std::thread::scope(|scope| {
                for _ in 0..threads.min(groups.len()) {
                    scope.spawn(|| {
                        let mut group = Group::default();
                        loop {
                            let at = next.fetch_add(chunk, Relaxed);
                            let Some(rest) = groups.get(at..) else { break };
                            for &(i, men) in &rest[..chunk.min(rest.len())] {
                                let pair = &pairs[i as usize];
                                group.solve(self, &pair.balance, men);
                                group.store(self, pair);
                            }
                        }
                    });
                }
            });
        }
        &self.bytes[start..start + size]
    }

    /// The positions with fixed men and `S` to move, whose men come first.
    fn group<S: Side>(&self, balance: &Balance, white: u32, black: u32) -> &[AtomicU8] {
        let size = balance.king_placements();
        let start = self.starts[balance.slot()] + men_number::<S>(white, black, balance) * size;
        &self.bytes[start..start + size]
    }

    /// Value of a finished position with `S` to move.
    fn value<S: Side>(&self, b: &Board) -> u8 {
        if b.own::<S>() == 0 {
            return loss(0);
        }
        if b.piece_count() as usize == self.pieces {
            return self.slot::<S>(b).load(Relaxed);
        }
        self.smaller.expect("fewer than two pieces are handled above").probe::<S>(b)
    }

    fn slot<S: Side>(&self, b: &Board) -> &AtomicU8 {
        let (balance, number) = locate::<S>(b);
        &self.bytes[self.starts[balance.slot()] + number]
    }
}

const UNKNOWN: u8 = 255;
/// Counter of positions that have a man move that does not lose.
const NEVER_LOST: u8 = 255;

/// A node of a group: the index of the king placement and the side to move.
type Node = (u32, Color);

/// Working memory for one group, reused by the next.
#[derive(Default)]
struct Group {
    men: Men,
    /// Kings of both colours by index.
    kings: Vec<(u32, u32)>,
    /// Values by side to move and index.
    values: [Vec<u8>; 2],
    /// Quiet king moves that are not known to lose yet.
    open: [Vec<u8>; 2],
    /// Nodes decided at the current distance, and at the next one.
    current: Vec<Node>,
    next: Vec<Node>,
}

impl Group {
    fn solve(&mut self, level: &Level, balance: &Balance, men: Men) {
        self.men = men;
        self.kings.clear();
        self.kings.reserve(balance.king_placements());
        // `extend` asks for one after the other, a call that is not inlined and
        // whose answer the processor cannot forward; these are plain loops.
        // Building the tables of 4 pieces takes 7% fewer cycles so.
        king_sets(balance, !(men.0 | men.1)).for_each(|kings| self.kings.push(kings));
        for side in 0..2 {
            self.values[side].clear();
            self.values[side].resize(self.kings.len(), UNKNOWN);
            self.open[side].clear();
            self.open[side].resize(self.kings.len(), 0);
        }
        self.current.clear();
        self.next.clear();
        for index in 0..self.kings.len() as u32 {
            self.start::<White>(level, index);
            self.start::<Black>(level, index);
        }
        for distance in 0..DRAW_PLIES as u8 {
            let mut current = core::mem::take(&mut self.current);
            for (index, side) in current.drain(..) {
                match side {
                    Color::White => self.retreat::<White>(balance, index, distance),
                    Color::Black => self.retreat::<Black>(balance, index, distance),
                }
            }
            self.current = core::mem::replace(&mut self.next, current);
        }
    }

    /// Writes the solved values into the table.
    fn store(&self, level: &Level, pair: &Pair) {
        let known = |v: u8| if v == UNKNOWN { 0 } else { v };
        let slots = level.group::<White>(&pair.balance, self.men.0, self.men.1);
        for (slot, &value) in slots.iter().zip(&self.values[0]) {
            slot.store(known(value), Relaxed);
        }
        let slots = level.group::<Black>(&pair.balance.mirrored(), self.men.1, self.men.0);
        for (&index, &value) in pair.turned.iter().zip(&self.values[1]) {
            slots[index as usize].store(known(value), Relaxed);
        }
    }

    fn board(&self, index: u32) -> Board {
        let (white, black) = self.kings[index as usize];
        Board { white: self.men.0 | white, black: self.men.1 | black, kings: white | black }
    }

    /// Settles what captures and man moves decide, and counts the king moves.
    fn start<S: Side>(&mut self, level: &Level, index: u32) {
        let b = self.board(index);
        let side = S::COLOR as usize;
        let mut list = MoveList::new();
        let capturing = captures::<S>(&b, &mut list);
        if !capturing {
            man_quiets::<S>(&b, &mut list);
        }
        let (mut wins, mut all_lose) = (false, true);
        for &m in list.iter() {
            let reply = level.value::<S::Opp>(&b.make::<S>(m));
            if is_loss(reply) {
                wins = true;
                break;
            }
            all_lose &= is_win(reply);
        }
        let value = if wins {
            win(1)
        } else {
            let occ = b.occupied();
            let king_moves =
                if capturing { 0 } else { Bits(b.own::<S>() & b.kings).map(|sq| king_reach(sq, occ).count_ones()).sum::<u32>() };
            if king_moves > 0 {
                self.open[side][index as usize] = if all_lose { king_moves as u8 } else { NEVER_LOST };
                return;
            }
            if list.is_empty() {
                loss(0)
            } else if all_lose {
                loss(1)
            } else {
                0
            }
        };
        self.values[side][index as usize] = value;
        if value == loss(0) {
            self.current.push((index, S::COLOR));
        } else if value != 0 {
            self.next.push((index, S::COLOR));
        }
    }

    /// `S` to move at `index` is decided at `distance`: passes that on to the
    /// positions from which the other side gets here by a quiet king move.
    fn retreat<S: Side>(&mut self, balance: &Balance, index: u32, distance: u8) {
        let lost = is_loss(self.values[S::COLOR as usize][index as usize]);
        let b = self.board(index);
        let (occ, free) = (b.occupied(), !(self.men.0 | self.men.1));
        let (white, black) = self.kings[index as usize];
        let white_part = index as usize - rank::<White>(black, free & !white) as usize;
        let mover = S::Opp::COLOR as usize;
        for to in Bits(b.enemy::<S>() & b.kings) {
            for from in Bits(king_reach(to, occ)) {
                let change = 1 << to | 1 << from;
                let before = if S::WHITE {
                    white_part + rank::<White>(black ^ change, free & !white) as usize
                } else {
                    kings_number::<White>(free, white ^ change, black, balance)
                };
                let value = &mut self.values[mover][before];
                if *value != UNKNOWN {
                    continue;
                }
                if lost {
                    *value = win(distance + 1);
                } else {
                    let open = &mut self.open[mover][before];
                    if *open == NEVER_LOST {
                        continue;
                    }
                    *open -= 1;
                    if *open > 0 {
                        continue;
                    }
                    *value = loss(distance + 1);
                }
                self.next.push((before as u32, S::Opp::COLOR));
            }
        }
    }
}

/// The table value that follows from the values of all successors.
fn expected<S: Side>(tables: &Tables, b: &Board) -> u8 {
    let mut list = MoveList::new();
    generate::<S>(b, &mut list);
    let mut shortest_win = u32::MAX;
    let mut longest_loss = Some(0);
    for &m in list.iter() {
        let child = b.make::<S>(m);
        let reply = if child.enemy::<S>() == 0 { loss(0) } else { tables.probe::<S::Opp>(&child) };
        // An irreversible move starts a new count, a king move continues it.
        let distance = |t: u32| if m.is_irreversible() { 1 } else { t + 1 };
        match decode(reply, 0) {
            Outcome::Loss(t) => shortest_win = shortest_win.min(distance(t)),
            Outcome::Win(t) => longest_loss = longest_loss.map(|l: u32| l.max(distance(t))),
            Outcome::Draw => longest_loss = None,
        }
    }
    match longest_loss {
        _ if shortest_win <= DRAW_PLIES => win(shortest_win as u8),
        Some(t) if shortest_win == u32::MAX && t <= DRAW_PLIES => loss(t as u8),
        _ => 0,
    }
}

/// Checks random positions of every size against their successors.
fn verify(tables: &Tables, samples: usize) -> Result<(), String> {
    let mut state = 1u64;
    let mut random = |n: u32| {
        state = state.wrapping_mul(0x5851_F42D_4C95_7F2D).wrapping_add(0x1405_7B7E_F767_814F);
        (((state >> 32) * n as u64) >> 32) as u32
    };
    let mut counts = [0usize; 3];
    for i in 0..samples {
        let pieces = 2 + i as u32 % (tables.max_pieces() - 1);
        let mut b = Board { white: 0, black: 0, kings: 0 };
        while b.piece_count() < pieces {
            let bit = 1u32 << random(32);
            if b.occupied() & bit != 0 {
                continue;
            }
            let white = random(2) == 0;
            let promotion = if white { RANK_8 } else { RANK_1 };
            if white {
                b.white |= bit
            } else {
                b.black |= bit
            }
            if random(2) == 0 || bit & promotion != 0 {
                b.kings |= bit;
            }
        }
        if !tables.covers(&b) {
            continue;
        }
        let (stored, wanted) = if i % 2 == 0 {
            (tables.probe::<White>(&b), expected::<White>(tables, &b))
        } else {
            (tables.probe::<Black>(&b), expected::<Black>(tables, &b))
        };
        if stored != wanted {
            let side = if i % 2 == 0 { Color::White } else { Color::Black };
            let p = Position { board: b, side, quiet_plies: 0 };
            return Err(format!("{p}: stored {stored}, successors give {wanted}"));
        }
        counts[if is_win(stored) {
            0
        } else if is_loss(stored) {
            1
        } else {
            2
        }] += 1;
    }
    let [wins, losses, draws] = counts;
    println!("{} positions agree with their successors: {wins} wins, {losses} losses, {draws} draws", wins + losses + draws);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn small_tables_are_consistent_and_damage_is_noticed() {
        let dir = std::env::temp_dir().join(format!("shashki-tables-{}", std::process::id()));
        build(&dir, 3, 2).unwrap();
        let tables = Tables::open(&dir).unwrap();
        assert_eq!(tables.max_pieces(), 3);
        verify(&tables, 200_000).unwrap();

        let probe = |fen: &str| tables.outcome(&fen.parse().unwrap()).unwrap();
        // Two kings cannot catch one on the main road.
        assert_eq!(probe("W:WKc1,Kg1:BKa1"), Outcome::Draw);
        // After b2-a1 the king on h8 can only step in front of the new one.
        assert_eq!(probe("B:WKh8:Bb2"), Outcome::Win(1));
        // Blocked: no move is a loss at once, even on the last quiet ply.
        assert_eq!(probe("W:Wa1:Bb2,c3:30"), Outcome::Loss(0));
        assert_eq!(probe("B:Wa1:Bb2,c3"), Outcome::Win(1));
        drop(tables);

        let path = file_name(&dir, 3);
        let bytes = std::fs::read(&path).unwrap();
        std::fs::write(&path, &bytes[..bytes.len() - 1]).unwrap();
        assert!(Tables::open(&dir).is_err());
        std::fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn packed_tables_answer_like_raw_ones() {
        let dir = std::env::temp_dir().join(format!("shashki-packed-tables-{}", std::process::id()));
        build(&dir, 4, 2).unwrap();
        let fens = ["W:WKc1,Kg1:BKa1", "B:WKh8:Bb2", "W:Wa1:Bb2,c3:30", "B:Wc1,e3:Bd6,Kh8", "W:WKa1,Kc1:Bf6,h6"];
        let answers = |tables: &Tables| fens.map(|fen| tables.outcome(&fen.parse().unwrap()).unwrap());
        let raw = answers(&Tables::open(&dir).unwrap());
        // A raw file that was cut short is not packed.
        let whole = std::fs::read(file_name(&dir, 4)).unwrap();
        std::fs::write(file_name(&dir, 4), &whole[..whole.len() - 1]).unwrap();
        assert!(pack(&dir, 4).is_err());
        std::fs::write(file_name(&dir, 4), &whole).unwrap();
        for pieces in 2..=4 {
            pack(&dir, pieces).unwrap();
            std::fs::remove_file(file_name(&dir, pieces)).unwrap();
        }
        let tables = Tables::open(&dir).unwrap();
        assert_eq!(tables.max_pieces(), 4);
        assert_eq!(Tables::open_to(&dir, 3).unwrap().max_pieces(), 3);
        assert_eq!(answers(&tables), raw);
        verify(&tables, 200_000).unwrap();
        // The builder goes on from packed files.
        build(&dir, 4, 2).unwrap();
        assert!(!file_name(&dir, 4).exists());
        std::fs::remove_dir_all(&dir).unwrap();
    }
}
