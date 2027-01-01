//! O'zi bilan o'zi o'ynab, oʻquvchi tarmoqqa namuna yozadi: `shashki ustoz URUG' SONIYA TUGUN IDF.txt > fayl`.
//! Yozuv 16 bayt, tools/dragon-train/barg.c dagidek: oq, qora, damkalar (u32), navbat (i8), dona (u8), oqning kutilgan natijasi x60000 (u16).
use shashki::bitboard::{square, square_name};
use shashki::{Board, Color, Engine, Limits, Move, Options, Position, Tables};
use std::error::Error;
use std::io::{BufWriter, Write};
use std::time::{Duration, Instant};

pub fn run(a: &[String]) -> Result<(), Box<dyn Error>> {
    let (seed, secs, nodes): (u64, u64, u64) = (a[0].parse()?, a[1].parse()?, a[2].parse()?);
    let mut options = crate::protocol::champion(Options::default(), &std::env::var("DRAGON3_NET").unwrap_or("engine/dragon3/champion.bin".into()))?;
    options.hash_kb = 8 << 10;
    options.tables = Tables::open(std::env::var("DRAGON3_DB").unwrap_or("engine/dragon3/db".into())).ok().map(Into::into);
    eprintln!("jadval: {}", options.tables.is_some());
    let mut engine = Engine::new(&options)?;
    let map: Vec<u32> = (0..32).map(|sq| { let n = square_name(sq); let b = n.as_bytes(); (b[1] - b'1') as u32 * 4 + ((b[0] - b'a') as u32 >> 1) }).collect();
    let back = |i: u32| square((i % 4) * 2 + (i / 4) % 2, i / 4);
    let turn = |bits: u32| (0..32).filter(|&i| bits >> i & 1 != 0).fold(0u32, |t, i| t | 1 << map[i as usize]);
    let mut starts = Vec::new();
    for line in std::fs::read_to_string(&a[3])?.lines() {
        let mut w = line.split_ascii_whitespace();
        let (Some(s), Some(b)) = (w.next(), w.next()) else { continue };
        let mut board = Board { white: 0, black: 0, kings: 0 };
        for (i, c) in b.bytes().enumerate() {
            let bit = 1 << back(i as u32);
            match c { b'1' | b'2' => board.white |= bit, b'3' | b'4' => board.black |= bit, _ => {} }
            if c == b'2' || c == b'4' { board.kings |= bit }
        }
        starts.push(Position { board, side: if s == "1" { Color::White } else { Color::Black }, quiet_plies: 0 });
    }
    let mut state = seed.wrapping_mul(0x9E37_79B9_7F4A_7C15) | 1;
    let mut rnd = move |n: usize| { state ^= state << 13; state ^= state >> 7; state ^= state << 17; (state >> 20) as usize % n };
    // Dragon o'lchovida: bir dona ustozda keskinroq baholanadi, 300 — tarmoqning naqshli bahosi bilan bir xil bo'lsin
    let chance = |score: i32, side: Color| { let p = 1.0 / (1.0 + (-(score as f64) / 300.0).exp()); if side == Color::White { p } else { 1.0 - p } };
    let limit = Limits { nodes: Some(nodes), until_won: true, ..Limits::default() };
    let (start, mut out, mut count, mut games) = (Instant::now(), BufWriter::new(std::io::stdout().lock()), 0u64, [0u64; 3]);
    let mut put = |p: &Position, t: f64| -> std::io::Result<()> {
        for x in [p.board.white, p.board.black, p.board.kings] { out.write_all(&turn(x).to_le_bytes())?; }
        out.write_all(&[if p.side == Color::White { 1 } else { 255 }, p.board.piece_count() as u8])?;
        out.write_all(&((t * 60000.0 + 0.5) as u16).to_le_bytes())
    };
    while start.elapsed() < Duration::from_secs(secs) {
        let mut p = starts[rnd(starts.len())];
        let (mut path, mut moves, first, mut result): (Vec<(Position, f64)>, Vec<Move>, Position, f64) = (Vec::new(), Vec::new(), p, 0.5);
        engine.new_game();
        for ply in 0..160 {
            let legal = p.legal_moves();
            if legal.is_empty() { result = if p.side == Color::White { 0.0 } else { 1.0 }; break; }
            if p.board.piece_count() <= 5 || p.quiet_plies > 16 {
                engine.set_position(p, &[]);
                let v = chance(engine.go(&limit, |_| {}).score, p.side);
                result = if v > 0.9 { 1.0 } else if v < 0.1 { 0.0 } else { 0.5 };
                break;
            }
            let quiet = !legal[0].is_capture();
            let m = if legal.len() == 1 { legal[0] } else {
                engine.set_position(first, &moves);
                let info = engine.go(&limit, |_| {});
                if quiet { path.push((p, chance(info.score, p.side))); }
                if info.score.abs() > 1500 { result = if (info.score > 0) == (p.side == Color::White) { 1.0 } else { 0.0 }; break; }
                if rnd(if ply < 12 { 9 } else { 25 }) == 0 { legal[rnd(legal.len())] } else { info.best().expect("yurish") }
            };
            // yo'ldan chetdagi holatlar: qidiruv ham shunaqalarini ko'radi
            for _ in 0..2 {
                let mut q = p;
                for _ in 0..1 + rnd(4) { let l = q.legal_moves(); if l.is_empty() { break; } q = q.make(l[rnd(l.len())]); }
                let l = q.legal_moves();
                if l.is_empty() || l[0].is_capture() || q.board.piece_count() <= 5 { continue; }
                q.quiet_plies = 0;
                engine.set_position(q, &[]);
                put(&q, chance(engine.go(&limit, |_| {}).score, q.side))?;
                count += 1;
            }
            p = p.make(m);
            moves.push(m);
        }
        for (q, v) in &path { put(q, 0.9 * v + 0.1 * result)?; }
        count += path.len() as u64;
        games[(result * 2.0) as usize] += 1;
    }
    eprintln!("{count} namuna, o'yin: oq {} durang {} qora {}", games[2], games[1], games[0]);
    Ok(())
}
