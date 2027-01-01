# shashki

An engine for Russian draughts, written for speed. No dependencies; needs Rust 1.100 or newer.

```
cargo build --release
target/release/shashki                                   # play, with commands like those of UCI
target/release/shashki tables build --pieces 6 --out db  # exact endgames; 2.7 GB, takes minutes
target/release/shashki tables pack --pieces 6 --tables db  # the same in 0.75 GB; db/6.tbl can go then
target/release/shashki help
```

Tables of seven pieces, in the same directory:

```
target/release/shashki tables build --pieces 7 --threads 16 --out db
target/release/shashki tables pack --pieces 7 --tables db && rm db/7.tbl
target/release/shashki tables probe W:WKa1,c3,e3,g3:Bb8,d8,f8 --tables db
```

The first line builds the smaller sizes too, if they are missing. It needs 38 GB of memory and 4 minutes. The second packs
this size only, in 5 minutes, and deletes the raw file of 37 GB only if that worked; until then 50 GB of disk are in use, and
`db/7.pak` has 10 GB. If packing fails, `db/7.tmp` stays and can be deleted. The last line answers "Win(1)"; without seven
pieces it says "the tables do not cover this position".

Tables are a tool for tests and training. A released engine does not need them: its network plays the endings.

Times are from a laptop with 18 cores. Raw and packed files can stand side by side. Programs built before this change
read only the `.tbl` files: build `puzzles`, `lab/selfplay` and `lab/exam` again before you delete them, and keep them
for matches against older engines. The engine reads every size it finds in the directory of its option `Tables`, from
2 pieces up to the first that is missing, so a new file needs no other setting. `play/play.py` sets that option to
`shashki/db` when the directory is there. On Windows every process reads the files into its own memory: 11 GB for seven
packed pieces, and 47 GB while seven are packed.

As a library: see the documentation of the crate (`cargo doc --open`) and [examples/analyse.rs](examples/analyse.rs). `Engine::analyse`
finds several moves with their lines, and called again it goes on where it stopped.
It also runs as WebAssembly, where networks come from memory and time limits do nothing.

Useful options (`setoption name NAME value VALUE`): `Hash` (MB), `Threads`, `MultiPV` (how many moves to look for), `Tables`
(directory), `EvalFile` (a network made by the [lab](../lab)). Without a network it uses a hand-written evaluation.

Champion 6 is two networks and some settings, and one option loads it all: `setoption name Champion value nets/champion.bin`.
Champion 6.1 has another first network, `champion6.1.bin`, with the same second one and the same settings.
It takes `champion-endings.bin` from beside that file. By hand it is `EvalFile`, `EndFile`, `EndCap` 110, `EndWeaker` true,
`EndStronger` true, `EndTriangle` false, `Endgame` true, `pace` 1 and `soft_pieces` 24. As a library: `Options::champion6`.

To look at a position and not to play a game, add `setoption name analysis value 1`: sacrifices that win are found sooner, but
games are played worse, about as with a third fewer nodes.

For games there is `setoption name second_look value 25`. After a search limited by nodes alone, an analysis with a quarter of the
nodes looks for a sacrifice that the search has missed, and the move is changed only if a search of the position after it confirms
that. In positions from games it takes about a third more nodes. It is off unless it is asked for. `EndWeaker` false, set after
`Champion`, goes well with it: the network for endings is then asked from every root.

A side that wins an ending of up to five pieces learns from move to move, so keep the engine for the whole game: with a new one
for every move it let 29 of 1,040 wins go instead of 11, and won 2.2 half-moves later (25,000 nodes).

**Built for speed?** With a network the engine needs vector instructions, and Cargo uses them only if it is told so. In this
repository `.cargo/config.toml` does that. A program that uses the engine as a library needs the same lines in its own
`.cargo/config.toml`, or it finds the same moves many times slower:

```toml
[build]
rustflags = ["-C", "target-cpu=native"]
```

`uci` answers how it was built: `info string built with AVX2`, or that there are no vector instructions.

## Protocol

For another program. One command a line on the standard input, answers on the standard output:

```
> setoption name Champion value nets/champion.bin
> position startpos moves c3-d4 b6-a5
> go nodes 100000
info depth 1 ...
bestmove d4-c5
```

- **Start:** `uci` lists the options and ends with `uciok`. `isready` is answered by `readyok`, also during a search.
- **Position:** `position startpos` or `position fen W:Wa1,Kd4:Bb8`: who moves, White's pieces, Black's pieces, `K` before a king.
  Then, if there are any, `moves` and all moves since. Draws by repetition need them.
- **Moves:** `c3-d4`, and with a colon for a capture: `b6:d4:f6`.
- **Search:** `go` with `depth`, `nodes`, `movetime`, `wtime` `btime` `winc` `binc` (milliseconds) or `infinite`, which `stop` ends.
  With `nodes` or a time and no `depth` it also ends once it has looked four half-moves beyond the end of a win that it has found.
  `bestmove none` means that there is no legal move.
- **Several moves:** after `setoption name MultiPV value 3` each finished depth has a line for each of the three best moves, best first:
  `info depth 9 multipv 2 score cp -14 ... pv ...`. Each score is exact. A line goes on as far as the search knows good moves. All three
  together take about two and a half times the positions of one.
- **Score:** `cp` is not a count of men but a chance: +100 is 73% of the points. `win 9` is a win in at most 9 half-moves,
  `win -9` a loss. With endgame tables it can also be the way to the next step of a win that the tables know. In a position
  that they know the score is theirs. If it is lost or drawn they also say which moves hold, and a search without them picks one.
- **Result:** `result` answers `*` while the game goes on, and else how it ended.
- **Errors:** a line that begins with `info string error`. The option or position before it stays.
- **End:** `quit`, or the end of the input, which also ends a search.

## Design

- **Board**: three 32-bit sets, numbered so that a diagonal step is the same rotation on every square.
- **Moves**: first jumps of all men at once; kings from a 20 KB table in the fastest cache.
- **Search**: principal variation search with a shared table of 8-byte entries, one cache line per lookup, requested
  while there is other work. Several threads share the table and nothing else.
- **Evaluation**: a small network updated from the nearest earlier position, or the hand-written one. What a network with
  more layers said is remembered, 2 MB for each thread.
- **Endgames**: exact tables up to seven pieces. A packed file is under a third of the raw one and the search is 1 to 2% slower
  with it; seven pieces are 37 GB raw and 10 GB packed.

That the generator lists exactly the legal moves of every position is proved in [proofs](../proofs), from the text of the
Rust functions.

## Measured

On Kaggle's processor (Xeon, 2.2 GHz, 2 cores with 4 threads) with a width-128 network, before and after the pass of
December 2026. The same positions were searched in both, so only the cost differs.

| | before | after |
|---|---|---|
| positions per second, one thread, 16 MB table | 6.06 million | 7.3 million |
| self-play at 5,000 positions a move, 4 threads | 2,553 samples/s | 3,225 samples/s |
| building the six-piece tables | 275 s | 181 s |

Searching fewer plies without a table move and extending singular moves then gained 18.6 ± 2.5 Elo at 5,000 positions a
move (20,000 games) and 18.2 ± 3.1 at 50,000 (6,000 games).

A second pass, measured on an Intel Core Ultra 7 155H in games with a 16 MB table, the endgame tables and 30,000
positions a move, takes about 8% less time per position with a width-256 network and, at 50,000 a move, about 30% less
with a network with more layers. The same positions are searched.

A third pass, on the same laptop: champion 6 with the options of the website takes about 27% fewer processor cycles for
the same searches of 60,000 positions, loading included, champion 5 about 13%, and self-play as the data collection runs
it about 13%. On Kaggle's processor, in time: champion 6 with these options 22 to 25% less, champion 5 12 to 15%, self-play
9 to 12%.

Heap: a search makes a few dozen small allocations in total, none per position; in self-play the allocator takes 0.1%
of the time. Resident memory without endgame tables is 4 MB plus the hash table; champion 5 adds about 14 MB and champion 6
with its second network about 33 MB.

To measure: `shashki bench`, whose position count changes only if the search does.

The [numbers of the main page](../README.md#the-engine-in-numbers) are from this version, one thread each:

- Positions a second: `shashki bench` to depth 15 without a network, 14 with champion 4, 13 with champion 5 and 12 with
  champion 6, with a 16 MB hash table, 4 MB for champion 6 on Kaggle. There the median of 30 runs, by the time of the
  processor and with the start of the program in it. On the laptop the best of 19 runs but one, by the engine's own
  clock, as other programs were running.
- Looking ahead, start and memory: champion 6 with its second network and the options above, a 16 MB hash table, no
  endgame tables. The median of 15 runs for looking ahead, the best of 12 for the start, and the memory after a search
  of 2 million positions. In a middle game with 16 pieces 20 half-moves took 0.5 s. The search looks at most lines less
  deeply than that, and at forced ones more.
- Self-play for the next champion, as `collect/` runs it with champion 5, stores about 2,900 positions a second on the
  four threads of a Kaggle machine.
- The website runs the same engine as WebAssembly. In four positions on the laptop an answer took 0.02 to 0.07 s at
  25,000 positions and 0.2 to 1 s at 500,000, without the way through the internet.
- The puzzles were composed with the help of this engine, so solving them says how quick it is, not how strong.

## Play against it

`python3 ../play/play.py` opens a board in the browser, with the lab's champion as the opponent. It needs the engine
built and `python lab.py pull` once, and again whenever there is a new champion.
