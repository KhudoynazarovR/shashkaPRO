//! Search for a safety invariant. Unexpanded nodes are never accepted.
//! Arguments: FEN, protected colour, expansion budget, frontier file.
use shashki::{Color, Position};
use std::collections::{HashMap, VecDeque};
use std::fs;
use std::io::{self, BufRead, Write};

fn key(p: Position) -> String {
    format!("{} {} {} {}", p.board.white, p.board.black, p.board.kings, p.side as u8)
}
fn children(p: Position) -> Vec<Position> {
    p.legal_moves().into_iter().map(|m| Position { quiet_plies: 0, ..p.make(m) }).collect()
}
fn wins(p: Position, side: Color, d: usize) -> bool {
    let mut next = children(p).into_iter();
    if d == 0 {
        return p.side != side && next.len() == 0;
    }
    if p.side == side { next.any(|q| wins(q, side, d - 1)) } else { next.all(|q| wins(q, side, d - 1)) }
}
fn main() -> Result<(), Box<dyn std::error::Error>> {
    let args: Vec<_> = std::env::args().collect();
    let root: Position = args[1].parse()?;
    assert_eq!(root.quiet_plies, 0);
    let us = match args[2].as_str() {
        "W" => Color::White,
        "B" => Color::Black,
        _ => return Err("side".into()),
    };
    let budget: usize = args[3].parse()?;
    let mut out = io::BufWriter::new(io::stdout());
    writeln!(out, "{}", key(root))?;
    for side in [us, us.flip()] {
        if wins(root, side, 4) {
            writeln!(out, "{}", if us == side { "win" } else { "loss" })?;
            return Ok(());
        }
    }
    let mut nodes = vec![root];
    let mut ids = HashMap::from([(root, 0)]);
    let mut edges = Vec::new();
    let mut parents = vec![vec![]];
    // Persist both the BFS queue and edges. Lean independently verifies
    // every claimed success, including those reached from a checkpoint.
    let file = args.get(4);
    if let Some(path) = file
        && std::path::Path::new(path).exists()
    {
        let mut lines = io::BufReader::new(fs::File::open(path)?).lines();
        let header = lines.next().ok_or("empty checkpoint")??;
        if header != format!("v1 {root}") {
            return Err("wrong checkpoint".into());
        }
        for line in lines.by_ref() {
            let line = line?;
            if line == "edges" {
                break;
            }
            let p: Position = line.parse()?;
            if ids.insert(p, nodes.len()).is_some() {
                return Err("duplicate state".into());
            }
            nodes.push(p);
            parents.push(vec![]);
        }
        for line in lines {
            if edges.len() >= nodes.len() {
                return Err("too many rows".into());
            }
            let row = line?.split_whitespace().map(str::parse::<usize>).collect::<Result<Vec<_>, _>>()?;
            for &child in &row {
                parents.get_mut(child).ok_or("invalid child")?.push(edges.len());
            }
            edges.push(row);
        }
    }
    let reused = edges.len();
    while edges.len() < nodes.len() && edges.len() < budget + reused {
        let i = edges.len();
        let mut successors = vec![];
        for child in children(nodes[i]) {
            let j = *ids.entry(child).or_insert_with(|| {
                parents.push(vec![]);
                nodes.push(child);
                nodes.len() - 1
            });
            parents[j].push(i);
            successors.push(j);
        }
        edges.push(successors);
    }
    if let Some(path) = file {
        let tmp = format!("{path}.part");
        let mut f = io::BufWriter::new(fs::File::create(&tmp)?);
        writeln!(f, "v1 {root}")?;
        for p in &nodes[1..] {
            writeln!(f, "{p}")?;
        }
        writeln!(f, "edges")?;
        for row in &edges {
            for j in row {
                write!(f, "{j} ")?;
            }
            writeln!(f)?;
        }
        f.flush()?;
        fs::rename(tmp, path)?;
    }
    let mut degree: Vec<_> = edges.iter().map(Vec::len).collect();
    let mut safe = vec![true; nodes.len()];
    let mut bad = VecDeque::new();
    for i in 0..nodes.len() {
        if i >= edges.len() || (nodes[i].side == us && edges[i].is_empty()) {
            safe[i] = false;
            bad.push_back(i);
        }
    }
    while let Some(i) = bad.pop_front() {
        for &j in &parents[i] {
            degree[j] -= 1;
            if safe[j] && (nodes[j].side != us || degree[j] == 0) {
                safe[j] = false;
                bad.push_back(j);
            }
        }
    }
    if !safe[0] {
        writeln!(out, "unknown")?;
        return Ok(());
    }
    writeln!(out, "safe")?;
    // A positional strategy needs only one safe move at our nodes. Prefer
    // captures and already visited states, retaining every opposing move.
    let mut queue = VecDeque::from([0]);
    let mut seen = vec![false; nodes.len()];
    seen[0] = true;
    while let Some(i) = queue.pop_front() {
        writeln!(out, "{}", key(nodes[i]))?;
        let replies = &edges[i];
        let chosen;
        let children = if nodes[i].side == us {
            let next =
                *replies.iter().filter(|&&j| safe[j]).min_by_key(|&&j| (nodes[j].board.piece_count(), !seen[j], j)).unwrap();
            chosen = [next];
            &chosen[..]
        } else {
            &replies[..]
        };
        for &j in children {
            if !seen[j] {
                seen[j] = true;
                queue.push_back(j);
            }
        }
    }
    Ok(())
}
