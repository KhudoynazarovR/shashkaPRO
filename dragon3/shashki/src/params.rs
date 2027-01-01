//! The numbers of the search that only matches can settle.
//!
//! Each is an option of the protocol, `setoption name NAME value N`, and
//! `shashki params` lists them for an automatic tuner. They are not meant for
//! players.

macro_rules! params {
    ($($(#[$doc:meta])* $name:ident: $default:literal, $min:literal..=$max:literal, $step:literal;)*) => {
        #[derive(Clone, Debug)]
        pub struct Params { $($(#[$doc])* pub $name: i32,)* }

        impl Default for Params {
            fn default() -> Params {
                Params { $($name: $default,)* }
            }
        }

        impl Params {
            /// Name, default, smallest and largest value, first step of a
            /// tuner.
            pub const LIST: &[(&str, i32, i32, i32, i32)] =
                &[$((stringify!($name), $default, $min, $max, $step),)*];

            /// False when there is no such parameter or the value is out of
            /// its range.
            pub fn set(&mut self, name: &str, value: i32) -> bool {
                match name {
                    $(stringify!($name) if ($min..=$max).contains(&value) => self.$name = value,)*
                    _ => return false,
                }
                true
            }
        }
    };
}

params! {
    /// Half the width of the first window around the last score.
    aspiration: 10, 1..=100, 3;
    /// From this depth on, a node without a table move is searched a ply less
    /// deep.
    iir_depth: 4, 2..=64, 1;
    /// A node is cut off when the estimate exceeds beta by this much for every
    /// ply of depth.
    rfp_margin: 35, 0..=200, 5;
    /// The last moves are skipped when the estimate is this far below alpha:
    /// a constant and a part for every ply of depth.
    futility_base: 40, 0..=300, 10;
    futility_slope: 60, 0..=300, 10;
    /// ProbCut is tried from this depth on, with this margin: a constant and a
    /// part for every ply of depth.
    probcut_depth: 8, 4..=64, 1;
    probcut_base: 12, 0..=200, 5;
    probcut_slope: 4, 0..=40, 1;
    /// Singular moves are looked for from this depth on. They have to be this
    /// much better for every 16 plies of depth.
    singular_depth: 6, 4..=64, 1;
    singular_margin: 16, 0..=200, 4;
    /// Late moves are reduced by base + slope * ln(depth) * ln(number), all in
    /// 1024ths of a ply.
    lmr_base: 614, -2048..=4096, 100;
    lmr_slope: 465, 0..=2000, 40;
    /// Less in nodes of the principal variation.
    lmr_pv: 1024, 0..=4096, 128;
    /// Less for 1024 points of history.
    lmr_history: 256, 0..=2048, 32;
    /// What a cut-off adds to the history of its move: this times the square of
    /// the depth, up to the maximum.
    history_slope: 8, 1..=64, 2;
    history_max: 1200, 100..=8000, 150;
    /// 1: where the network for endings says how long a win takes
    /// (`Options::end_network`), the table keeps every number of quiet plies
    /// apart, in searches of the weaker side. It saves plies in long searches and
    /// none in short ones. For the stronger side see `search::LATE`.
    /// 2: everywhere, for a prover: a win found with more plies left is then
    /// never taken with fewer.
    end_clock: 1, 0..=2, 1;
    /// 1: a search limited by nodes, with more than 7 pieces, gives its nodes to
    /// the moves that need them (`search::Pace`).
    pace: 0, 0..=1, 1;
    /// With at most so many pieces on the board the estimate prunes less.
    /// 24 is always.
    soft_pieces: 0, 0..=24, 4;
    /// There a node is cut off when the estimate exceeds beta by this much for
    /// every ply of depth.
    soft_rfp: 80, 0..=300, 10;
    /// 1: the search of an analysis, which finds sacrifices sooner and plays games
    /// worse (see `search`). It asks the network for endings from every root,
    /// whatever `Options::end_weaker` says.
    analysis: 0, 0..=1, 1;
    /// After a search limited by nodes alone, so many percent of them more for an
    /// analysis that may know a better move, and up to two and a half times that to
    /// check it, see `engine::Second`. 0: none. Where it changes no move, the engine
    /// plays as without it.
    second_look: 0, 0..=100, 5;
    /// Dragon 3: without kings on the board, where the hand-written evaluation is so far outside
    /// the window, the network is not asked. 0: always asked.
    lazy: 0, 0..=1000, 10;
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_parameter_can_be_set_within_its_range() {
        let mut params = Params::default();
        for &(name, default, min, max, step) in Params::LIST {
            assert!((min..=max).contains(&default) && step > 0, "{name}");
            assert!(params.set(name, min) && params.set(name, max), "{name}");
            assert!(!params.set(name, min - 1) && !params.set(name, max + 1), "{name}");
        }
        assert!(!params.set("unknown", 1));
    }
}
