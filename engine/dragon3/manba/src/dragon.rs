//! ShashkaPRO: gapirish tartibi engine/dragon2.c bilan bir xil, shuning uchun dragonai.js o'zgarmaydi.
//!
//! Buyruqlar: `1|2 s` + doska — oq|qora yursin; `6 n` — oqimlar; `7 h` — maslahat (ishlatilmaydi); `8 d` — eng katta chuqurlik;
//! `9 0` — xotirani tozalash; `10|11 s` + doska — raqib vaqtida o'ylash (javobsiz, yangi buyruq to'xtatadi); `12 k` — keyingi javobga davomi.

use shashki::bitboard::square;
use shashki::egdb::Outcome;
use shashki::{Board, Color, Engine, Limits, Move, Options, Position, Tables};
use std::error::Error;
use std::io::{BufRead, Write};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering::SeqCst};
use std::sync::{Arc, mpsc};
use std::time::Duration;

/// O'qilgan buyruqlar soni va hozirgi uzib bo'ladigan hisobning o'z raqami: keyingisi kelgan bo'lsa to'xtaydi.
static SEEN: AtomicU64 = AtomicU64::new(0);
static MINE: AtomicU64 = AtomicU64::new(0);
static LOOSE: AtomicBool = AtomicBool::new(false);

fn newer(_: u64) -> bool {
    LOOSE.load(SeqCst) && SEEN.load(SeqCst) > MINE.load(SeqCst)
}

struct Command {
    number: u64,
    code: i32,
    value: f64,
    cells: [i32; 32],
}

/// Kirish alohida oqimda o'qiladi: o'ylab turganda ham yangi buyruq ko'rinadi.
fn reader(out: mpsc::Sender<Command>) {
    let (mut head, mut cells, mut at): (Vec<f64>, [i32; 32], usize) = (Vec::new(), [0; 32], 0);
    for line in std::io::stdin().lock().lines() {
        let Ok(line) = line else { break };
        for word in line.split_ascii_whitespace() {
            let Ok(x) = word.parse::<f64>() else { return };
            if head.len() < 2 {
                head.push(x);
                if head.len() == 2 {
                    SEEN.fetch_add(1, SeqCst);
                }
            } else {
                cells[at] = x as i32;
                at += 1;
            }
            let board = head.len() == 2 && matches!(head[0] as i32, 1 | 2 | 10 | 11);
            if head.len() == 2 && (!board || at == 32) {
                let command = Command { number: SEEN.load(SeqCst), code: head[0] as i32, value: head[1], cells };
                (head, at) = (Vec::new(), 0);
                if out.send(command).is_err() {
                    return;
                }
            }
        }
    }
}

fn position(cells: &[i32; 32], white: bool) -> Position {
    let mut board = Board { white: 0, black: 0, kings: 0 };
    for (k, &v) in cells.iter().enumerate() {
        let (y, i) = (k as u32 / 4, k as u32 % 4);
        let x = if y % 2 == 0 { 7 - 2 * i } else { 6 - 2 * i };
        let bit = 1u32 << square(x, 7 - y);
        match v {
            5 | 9 => board.white |= bit,
            6 | 10 => board.black |= bit,
            _ => {}
        }
        if v >= 9 {
            board.kings |= bit;
        }
    }
    Position { board, side: if white { Color::White } else { Color::Black }, quiet_plies: 0 }
}

/// (ustun, qator) 0..7 da.
fn place(sq: u32) -> (u32, u32) {
    let name = shashki::bitboard::square_name(sq);
    let b = name.as_bytes();
    ((b[0] - b'a') as u32, (b[1] - b'1') as u32)
}
fn index(sq: u32) -> u32 {
    let (x, y) = place(sq);
    y * 4 + (x >> 1)
}
fn taken(m: Move) -> u32 {
    (0..32).filter(|&i| m.captured() >> i & 1 != 0).fold(0, |bits, i| bits | 1 << index(i))
}

/// Ehtimol o'lchovidagi baho → Dragon o'lchovi (200 = bir dona).
fn scale(score: i32, by: f64) -> i32 {
    match score.abs() {
        s if s > 7000 => (1_000_000 - (8000 - s)) * score.signum(),
        s if s > 6500 => (1_000_000 - 200 - (7000 - s)) * score.signum(),
        _ => (score as f64 * by) as i32,
    }
}

/// Bazadagi natija oq nuqtai nazaridan: 1, 0, -1; bilinmasa 2.
fn known(tables: Option<&Tables>, p: &Position) -> i32 {
    let white = if p.side == Color::White { 1 } else { -1 };
    match tables.and_then(|t| t.outcome(p)) {
        Some(Outcome::Win(_)) => white,
        Some(Outcome::Loss(_)) => -white,
        Some(Outcome::Draw) => 0,
        None => 2,
    }
}

pub fn run() -> Result<(), Box<dyn Error>> {
    let var = |name: &str, or: &str| std::env::var(name).unwrap_or_else(|_| or.into());
    let by: f64 = var("DRAGON3_BAHO", "0.8").parse()?;
    let mut options = crate::protocol::champion(Options::default(), &var("DRAGON3_NET", "dragon3/champion.bin"))?;
    let bits: u32 = var("DRAGON_HASH", "20").parse::<u32>().unwrap_or(20).clamp(14, 22);
    options.hash_kb = (1usize << bits) * 64 >> 10;
    let tables = Tables::open(var("DRAGON3_DB", "dragon3/db")).ok().map(Arc::new);
    options.tables = tables.clone();
    let mut engine = Engine::new(&options)?;
    let (send, commands) = mpsc::channel();
    std::thread::spawn(move || reader(send));
    let (mut threads, mut depth, mut line) = (1usize, 60u32, 0usize);
    let out = std::io::stdout();
    for c in commands {
        match c.code {
            6 => threads = (c.value as usize).clamp(1, 8),
            8 => depth = (c.value as u32).clamp(1, 60),
            9 => engine.new_game(),
            12 => line = (c.value as usize).min(60),
            1 | 2 | 10 | 11 => {
                let p = position(&c.cells, c.code % 9 == 1);
                let ponder = c.code > 9;
                if threads > options.threads {
                    options.threads = threads;
                    engine = Engine::new(&options)?;
                }
                engine.use_threads(threads);
                if !p.board.is_valid() || p.legal_moves().is_empty() {
                    if !ponder {
                        writeln!(out.lock(), "0 0 0 0 0 0 0 0")?;
                    }
                    line = 0;
                    continue;
                }
                MINE.store(c.number, SeqCst);
                LOOSE.store(ponder || line > 0, SeqCst);
                engine.set_position(p, &[]);
                let time = Duration::from_secs_f64(c.value.clamp(0.0001, 3600.0));
                let limits = Limits { depth: Some(if ponder { 60 } else { depth }), move_time: Some(time), until_won: !ponder, ask: Some(newer), ..Limits::default() };
                let info = engine.go(&limits, |_| {});
                LOOSE.store(false, SeqCst);
                if ponder {
                    continue;
                }
                let m = info.best().expect("a legal move");
                let ((fc, fr), (tc, tr)) = (place(m.from()), place(m.to()));
                let value = scale(info.score, by) * if p.side == Color::White { 1 } else { -1 };
                let mut text = format!("{} {} {} {} {} {value} {} {}", 7 - fc, 7 - fr, 7 - tc, 7 - tr, m.captured().count_ones(), info.depth, taken(m));
                if line > 0 {
                    let (mut end, mut q) = (2, p);
                    let pv = &info.pv[..info.pv.len().min(line)];
                    for &m in pv {
                        q = q.make(m);
                        if end == 2 {
                            end = known(tables.as_deref(), &q);
                        }
                    }
                    if q.legal_moves().is_empty() {
                        end = if q.side == Color::White { -1 } else { 1 };
                    }
                    text += &format!(" {} {} {end} {}", info.nodes, known(tables.as_deref(), &p), pv.len());
                    for &m in pv {
                        text += &format!(" {} {} {}", index(m.from()), index(m.to()), taken(m));
                    }
                    line = 0;
                }
                writeln!(out.lock(), "{text}")?;
            }
            _ => {}
        }
    }
    Ok(())
}
