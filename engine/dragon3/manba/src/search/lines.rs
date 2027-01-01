//! The best moves of a position, each with its exact score and its line, for a person who looks at it: deeper and deeper, for as
//! long as he wants.
//!
//! A search for one move only has to show that the others are no better. Here the first moves, as many as lines are wanted, are
//! searched one by one, each with a window around its own last score. The others have to beat the last of these lines and nothing
//! else, so with one line this would be the usual search, and with a line for every move there is nothing to beat. The usual way, a
//! whole search of the root for each line without the moves of the lines before it, asks of every move whether it beats the first
//! line, then the second and so on.
//!
//! `Study` holds what has been found between two calls, also in the middle of a depth, so that somebody who can only be told to
//! stop between two calls may ask for a tenth of a second at a time. What is lost then is the way down to where the search was,
//! and the table knows it.
//!
//! A move without a line is only known to be no better than the last one that has a line. Whoever wants to know how bad it is gets
//! its exact value from a search that is [`BEHIND`] plies shallower, see [`Wanted::every`].

use super::*;
use std::cmp::Reverse;

/// A move, its score and what follows.
#[derive(Clone, Debug, PartialEq, Eq)]
#[non_exhaustive]
pub struct Line {
    /// The depth of the search that gave the score.
    pub depth: u32,
    /// For the side to move, exact, on the scale of [`crate::score`].
    pub score: i32,
    /// Never empty; the first move is the one that the line is about.
    pub pv: Vec<Move>,
}

impl Line {
    /// Whether the end of the game is counted and more depth would hardly find a shorter way to it.
    pub fn settled(&self) -> bool {
        settled((self.depth, self.score))
    }
}

/// What an analysis is asked for. A number is the number of lines.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Wanted {
    /// So many of the best moves get a line, at least one.
    pub lines: usize,
    /// This move gets a line as well, however bad it is: with one line there are then the move that was played and the best other one.
    pub also: Option<Move>,
    /// Every move gets a [`Worth`].
    pub every: bool,
}

impl From<usize> for Wanted {
    fn from(lines: usize) -> Wanted {
        Wanted { lines, ..Wanted::default() }
    }
}

/// The value of a move without its line.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[non_exhaustive]
pub struct Worth {
    pub mv: Move,
    /// The depth that says so. A move without a line has an exact value from a shallower search than the lines.
    pub depth: u32,
    pub score: i32,
    /// The move is worth `score` or less: a search of this depth has shown that much, and its last exact value was higher.
    pub most: bool,
}

/// By so many plies a finished depth has to exceed the length of a win before no shorter one is looked for: late moves are
/// searched less deep. In 1,749 won positions with 4 to 17 pieces this saves 64% of the nodes, and the win was longer than after
/// all of them in one. With 0 plies it would be 75%, and a longer win in 37.
pub const SPARE: i32 = 4;

/// Up to this depth every move gets its exact value at once, where that is wanted.
const EVERY: u32 = 8;
/// Deeper than that the moves without a line get it so many plies later. In 60 positions of games at depth 15 three lines then take
/// 1.3 times the nodes, and a line for every move 2.5 times. The expected result by such a value was off by more than 0.15 for 7
/// moves of 310; with nothing but the bound it would be a third of them.
const BEHIND: u32 = 4;

fn settled((depth, score): (u32, i32)) -> bool {
    is_decisive(score) && depth as i32 >= length(score) + SPARE
}

/// The plies of a decisive score: to the end of the game, or to the next step of a win that the endgame tables know.
fn length(score: i32) -> i32 {
    (if score.abs() > TABLE_WIN { WIN } else { TABLE_WIN }) - score.abs()
}

/// A move that has no line: at this depth its score is at most `most`.
#[derive(Clone, Debug)]
struct Other {
    mv: Move,
    depth: u32,
    most: i32,
    /// Its last exact score and the depth of that.
    exact: Option<(u32, i32)>,
}

impl Other {
    fn worth(&self) -> Option<Worth> {
        let &Other { mv, depth, most, exact } = self;
        match exact {
            Some((seen, score)) if depth < seen || score <= most => Some(Worth { mv, depth: seen, score, most: false }),
            _ => (depth > 0).then_some(Worth { mv, depth, score: most, most: true }),
        }
    }
}

/// What is known about the moves of a position. Every move is either in `lines` or in `others`.
#[derive(Clone, Debug)]
pub struct Study {
    /// See `want`.
    wanted: Wanted,
    /// Best first. In the middle of a depth some of them are from the one before.
    pub lines: Vec<Line>,
    others: Vec<Other>,
    /// The last finished depth.
    pub depth: u32,
    pub nodes: u64,
}

impl Study {
    /// `moves` are the legal ones, at least one.
    pub fn new(moves: Vec<Move>) -> Study {
        let others = moves.into_iter().map(|mv| Other { mv, depth: 0, most: INFINITE, exact: None }).collect();
        Study { wanted: 1.into(), lines: Vec::new(), others, depth: 0, nodes: 0 }
    }

    /// Whether there is nothing more to be learned: every line that is wanted leads to the end.
    pub fn solved(&self) -> bool {
        self.complete() && self.lines.iter().all(Line::settled)
    }

    /// What is known about every move, the best first.
    pub fn worths(&self) -> Vec<Worth> {
        let lines = self.lines.iter().map(|line| Worth { mv: line.pv[0], depth: line.depth, score: line.score, most: false });
        let mut all: Vec<Worth> = lines.chain(self.others.iter().filter_map(Other::worth)).collect();
        all.sort_by_key(|worth| Reverse(worth.score));
        all
    }

    /// How many moves have the depth behind them that comes after the last finished one.
    pub fn searched(&self) -> usize {
        let lines = self.lines.iter().filter(|line| line.depth > self.depth || line.settled()).count();
        lines + self.others.iter().filter(|other| other.depth > self.depth).count()
    }

    pub fn has(&self, m: Move) -> bool {
        self.lines.iter().any(|line| line.pv[0] == m) || self.others.iter().any(|other| other.mv == m)
    }

    pub fn moves(&self) -> usize {
        self.lines.len() + self.others.len()
    }

    /// The places of the lines that are there because they are the best.
    fn best(&self) -> impl DoubleEndedIterator<Item = usize> {
        (0..self.lines.len()).filter(|&i| Some(self.lines[i].pv[0]) != self.wanted.also)
    }

    /// Whether every line that is wanted is there.
    fn complete(&self) -> bool {
        self.others.is_empty() || self.best().count() >= self.wanted.lines && self.missing().is_none()
    }

    /// The place among the others of the move that is to have a line as well.
    fn missing(&self) -> Option<usize> {
        self.wanted.also.and_then(|m| self.others.iter().position(|other| other.mv == m))
    }

    /// Says what is wanted from now on.
    pub fn want(&mut self, wanted: Wanted) {
        let also = wanted.also.filter(|&m| self.has(m));
        self.wanted = Wanted { lines: wanted.lines.max(1), also, ..wanted };
        self.cut();
    }

    /// Takes the lines away that are more than wanted.
    fn cut(&mut self) {
        while self.best().count() > self.wanted.lines {
            let i = self.best().next_back().expect("more than are wanted");
            let last = self.lines.remove(i);
            let other = Other { mv: last.pv[0], depth: last.depth, most: last.score, exact: Some((last.depth, last.score)) };
            self.others.insert(0, other);
        }
    }

    fn put(&mut self, line: Line) {
        self.lines.push(line);
        self.lines.sort_by_key(|line| Reverse(line.score));
        self.cut();
    }
}

impl<E: Evaluator> Searcher<'_, E> {
    fn deepen<S: Side>(&mut self, root: &Position, study: &mut Study, mut report: impl FnMut(&Study, u64)) {
        // More is wanted than before: the depth that is finished gets it first.
        if study.depth > 0 && !study.complete() && self.depth::<S>(root, study, study.depth, &mut report).is_none() {
            self.flush();
            return;
        }
        while study.depth < self.budget.depth.min(MAX_PLY as u32 - 1) && !study.solved() {
            if self.depth::<S>(root, study, study.depth + 1, &mut report).is_none() {
                break;
            }
            study.depth += 1;
            let nodes = self.so_far();
            report(study, nodes);
            if self.shared.cancel.is_some_and(|cancel| cancel.is_set(nodes))
                || self.budget.soft.is_some_and(|t| Instant::now() >= t)
                || self.shared.stop.load(Relaxed)
            {
                break;
            }
        }
        self.flush();
    }

    /// The nodes of this call, over all threads.
    fn so_far(&self) -> u64 {
        self.shared.nodes.0.load(Relaxed) + self.nodes - self.flushed
    }

    /// Goes on with a depth to its end, or says `None` if it is stopped before. Every line that is new is reported at once.
    fn depth<S: Side>(
        &mut self,
        root: &Position,
        study: &mut Study,
        depth: u32,
        report: &mut impl FnMut(&Study, u64),
    ) -> Option<()> {
        let alone = study.moves() == 1;
        while let Some(i) = study.lines.iter().position(|line| line.depth < depth && !line.settled()) {
            let (mv, guess) = (study.lines[i].pv[0], study.lines[i].score);
            let line = self.line::<S>(root, mv, alone, depth, guess, -INFINITE)?;
            study.lines.remove(i);
            study.put(line);
            report(study, self.so_far());
        }
        // At the beginning, or when more lines are wanted than before: they catch up from their last exact score, as a guess is worth much.
        while !study.complete() {
            let promising = |i: &usize| (study.others[*i].worth().map_or(-INFINITE, |worth| worth.score), Reverse(*i));
            let i = study.missing().or_else(|| (0..study.others.len()).max_by_key(promising)).expect("not complete");
            let Other { mv, exact, .. } = study.others[i];
            let guess = self.guess::<S>(root, mv, alone, depth, exact)?;
            let line = self.line::<S>(root, mv, alone, depth, guess, -INFINITE)?;
            study.others.remove(i);
            study.put(line);
            report(study, self.so_far());
        }
        let mut i = 0;
        while i < study.others.len() {
            let last = study.lines[study.best().next_back().expect("at least one line")].score;
            let Other { mv, depth: seen, most, exact } = study.others[i];
            i += 1;
            if seen >= depth && most <= last {
                continue;
            }
            if let Some(known) = exact
                && settled(known)
                && known.1 <= last
            {
                study.others[i - 1] = Other { mv, depth, most: known.1, exact };
                continue;
            }
            let (child, key, clock) = self.after::<S>(root, mv);
            let least = -self.search::<S::Opp, false>(&child, key, clock, depth as i32 - 1, 1, -last - 1, -last, NO_MOVE);
            if self.stopped {
                return None;
            }
            let mut most = least;
            if least > last {
                let line = self.line::<S>(root, mv, alone, depth, least, last)?;
                most = line.score;
                if line.score > last {
                    study.others.remove(i - 1);
                    // The line that has to go comes first, so the next move is where it was.
                    study.put(line);
                    report(study, self.so_far());
                    continue;
                }
            }
            study.others[i - 1] = Other { mv, depth, most, exact };
            if study.wanted.every {
                report(study, self.so_far());
            }
        }
        // Last, because the lines matter more, and because what the deeper searches have left in the table makes these cheap.
        let goal = depth.min(EVERY.max(depth.saturating_sub(BEHIND)));
        let late = |other: &Other| other.exact.is_none_or(|known| known.0 < goal && !settled(known));
        while study.wanted.every
            && let Some(i) = study.others.iter().position(late)
        {
            let Other { mv, exact, .. } = study.others[i];
            let guess = self.guess::<S>(root, mv, alone, goal, exact)?;
            let score = self.exact::<S>(root, mv, alone, goal, guess, -INFINITE)?;
            study.others[i].exact = Some((goal, score));
            report(study, self.so_far());
        }
        Some(())
    }

    /// The position after a move at the root.
    fn after<S: Side>(&self, root: &Position, m: Move) -> (Board, u64, Clock) {
        let child = root.board.make::<S>(m);
        let clock = self.clock(root).after(m);
        (child, self.key::<S::Opp>(hash::<S::Opp>(&child), &child, clock), clock)
    }

    /// What to expect of a move at `depth`. If nothing is known about it that is found by all the depths before.
    fn guess<S: Side>(&mut self, root: &Position, m: Move, alone: bool, depth: u32, exact: Option<(u32, i32)>) -> Option<i32> {
        if let Some((_, score)) = exact {
            return Some(score);
        }
        (1..depth).try_fold(0, |guess, before| self.exact::<S>(root, m, alone, before, guess, -INFINITE))
    }

    /// The exact score of a move, or one that is at most `floor`. `None` if the search is stopped.
    fn exact<S: Side>(&mut self, root: &Position, m: Move, alone: bool, depth: u32, guess: i32, floor: i32) -> Option<i32> {
        let (child, key, clock) = self.after::<S>(root, m);
        let inner = depth as i32 - !alone as i32;
        let mut width = if depth >= 5 && !is_decisive(guess) { self.memory.params.aspiration } else { INFINITE };
        let mut alpha = (guess - width).max(floor);
        let mut beta = (guess + width).min(INFINITE);
        loop {
            let score = -self.search::<S::Opp, true>(&child, key, clock, inner, 1, -beta, -alpha, NO_MOVE);
            if self.stopped {
                return None;
            }
            if score <= floor || alpha < score && score < beta {
                return Some(score);
            }
            width *= 4;
            if width > 400 {
                width = INFINITE;
            }
            if score <= alpha {
                alpha = (score - width).max(floor);
            } else {
                beta = (score + width).min(INFINITE);
            }
        }
    }

    /// The same with the line.
    fn line<S: Side>(&mut self, root: &Position, m: Move, alone: bool, depth: u32, guess: i32, floor: i32) -> Option<Line> {
        let score = self.exact::<S>(root, m, alone, depth, guess, floor)?;
        let line = &self.memory.pv[1];
        let mut pv = Vec::with_capacity(line.len + 1);
        pv.push(m);
        pv.extend_from_slice(&line.moves[..line.len]);
        if score > floor {
            let end = if is_decisive(score) { length(score) as usize } else { MAX_PLY };
            self.prolong::<S>(&root.board, self.clock(root), 0, &mut pv, end.min(MAX_PLY - 1));
        }
        Some(Line { depth, score, pv })
    }

    /// Goes along a line from ply `ply` on, and where it ends takes the moves that the table knows, up to ply `end` or to a position
    /// that was there before. A search ends its line at depth 0, though pieces may be left to take there: these moves are looked for.
    fn prolong<S: Side>(&mut self, b: &Board, clock: Clock, ply: usize, pv: &mut Vec<Move>, end: usize) {
        if ply >= end {
            return;
        }
        let new = ply == pv.len();
        if new {
            let Some(m) = self.next::<S>(b, clock, ply) else { return };
            pv.push(m);
        }
        self.memory.path[GAME_TAIL + ply] = *b;
        let (child, clock) = (b.make::<S>(pv[ply]), clock.after(pv[ply]));
        if new && self.seen(&child, clock, ply + 1) > 0 {
            pv.pop();
            return;
        }
        self.prolong::<S::Opp>(&child, clock, ply + 1, pv, end);
    }

    /// The move of a position behind the end of a line, if one is known.
    fn next<S: Side>(&mut self, b: &Board, clock: Clock, ply: usize) -> Option<Move> {
        let seen = self.seen(b, clock, ply);
        if self.known::<S>(b, clock, ply, seen).is_some() {
            return None;
        }
        let mut list = MoveList::new();
        let capturing = captures::<S>(b, &mut list);
        if !capturing {
            quiets::<S>(b, &mut list);
        }
        if let [only] = *list {
            return Some(only);
        }
        let key = self.key::<S>(hash::<S>(b), b, clock);
        let best = self.table.probe(key, ply).map_or(NO_MOVE, |entry| entry.best);
        let best = if self.mirrored(b) && best != NO_MOVE { mirror::index(b, &list, best) } else { best };
        if best < list.len() || !capturing {
            return list.get(best).copied();
        }
        self.search::<S, true>(b, key, clock, 1, ply, -INFINITE, INFINITE, NO_MOVE);
        let line = &self.memory.pv[ply];
        line.moves[..line.len].first().copied()
    }
}

/// Goes on with a study. `report` is called with every new line and after every finished depth, with the nodes of this call.
pub fn study<E: Evaluator>(
    shared: &Shared,
    memory: &mut Memory<E>,
    (root, game): (&Position, &[Board]),
    study: &mut Study,
    budget: Budget,
    report: impl FnMut(&Study, u64),
) {
    // What was good at a ply before the last stop is so after it.
    let killers = memory.killers;
    let mut searcher = Searcher::new(shared, memory, budget, true);
    if study.depth > 0 {
        searcher.memory.killers = killers;
    }
    searcher.open(root, game);
    match root.side {
        Color::White => searcher.deepen::<White>(root, study, report),
        Color::Black => searcher.deepen::<Black>(root, study, report),
    }
}
