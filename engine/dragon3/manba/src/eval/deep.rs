//! The small layers some networks have behind the accumulators.
//!
//! ```text
//! accumulators x 2 -> clipped square -> UNITS sums
//! LAYERS times: sums -> square and line of each -> output, and into the next sums
//! ```
//!
//! What enters a layer are numbers from 0 to 127 that stand for 0 to 1, and
//! weights have 8 bits. The sums of a layer are the mean of the sums before it
//! and of what its weights make of them. The first weights are chosen by the
//! number of pieces and, where the file says so, by which central squares the
//! opponent holds; all others by the number of pieces only.
//!
//! `lab/designs.py` trains these networks, and its `forward` with `rounded` is
//! the same arithmetic.

use super::nnue::{BUCKETS, MAX_WIDTH};
use crate::tt::HugePages;
use std::borrow::Cow;
use std::ptr::null_mut;
use std::sync::Mutex;
use std::sync::atomic::{AtomicPtr, Ordering};

pub const UNITS: usize = 32;
pub const LAYERS: usize = 4;

/// Scale of what enters a layer.
const Q_IN: i32 = 127;
/// Scale of the weights of a layer.
const Q_WEIGHT: i32 = 64;
/// Scale of the output weights.
const Q_LAST: i32 = 128;
/// Scale of the sums.
const ONE: i32 = Q_IN * Q_WEIGHT;
/// Scale of `Deep::value`.
pub const Q_OUT: i32 = Q_IN * Q_LAST;

/// Weights of four neighbouring inputs for all units: those for a unit stand
/// together, as `vpdpbusd` wants them.
#[repr(C, align(64))]
#[derive(Clone, Copy)]
struct Group([[i8; 4]; UNITS]);

#[repr(C, align(64))]
pub(super) struct Aligned<T>(pub(super) T);

/// Room for what enters the first layer.
pub(super) type Inputs = Aligned<[u8; 2 * MAX_WIDTH]>;

impl Inputs {
    pub fn new() -> Box<Inputs> {
        Box::new(Aligned([0; 2 * MAX_WIDTH]))
    }
}

type Sums = Aligned<[i32; UNITS]>;

/// The layers of one bucket but the first, as the file has them.
struct Small {
    after: [i16; UNITS],
    /// Of the layers but the first.
    weights: [[Group; UNITS / 2]; LAYERS - 1],
    /// Times `Q_WEIGHT`.
    biases: [[i32; 2 * UNITS]; LAYERS],
    ends: [[i16; 2 * UNITS]; LAYERS],
}

pub struct Deep {
    /// Groups of one set of weights.
    groups: usize,
    /// For each of the `BUCKETS`, and in each case of the central squares, where
    /// in `made` the sum of the weights for both is. Null until it is needed.
    first: Box<[AtomicPtr<Group>]>,
    /// The sets in the order of their first use, with room for all: they never
    /// move. What is not used takes no memory. Those that a search needs lie
    /// side by side, and on huge pages.
    made: Mutex<Vec<Group, HugePages>>,
    /// The network file, and where in it the first weights begin.
    file: Cow<'static, [u8]>,
    start: usize,
    /// For the place of every accumulator its number in the file.
    order: Vec<u16>,
    /// For each of the `BUCKETS`, as the next.
    bias: Box<[Sums]>,
    tails: Box<[Tail]>,
}

/// Sums beyond this would not be safe from overflow.
const BIAS_LIMIT: i32 = 1 << 29;
/// The same for the other biases. The vector code clips a sum to 16 bits and
/// then adds the bias, and what was clipped has to stay beyond an activation
/// of 1.
const SMALL_BIAS_LIMIT: i32 = i16::MAX as i32 - Q_IN;

impl Deep {
    /// Bytes in a file, see `read`.
    pub const fn size(width: usize, cases: usize) -> usize {
        let more = if cases > 1 { cases } else { 0 };
        (BUCKETS + more) * 2 * width * UNITS
            + BUCKETS * UNITS * (4 + 1)
            + BUCKETS * 2 * UNITS * ((LAYERS - 1) * UNITS + LAYERS * (2 + 1))
    }

    /// Reads the `size` bytes of `file` from `start` on, and keeps the file for
    /// the first weights. All parts go by bucket first: the first weights
    /// (`i8`, by accumulator and unit), then those by case, if there are more
    /// than one; the first biases (`i32`) and the output weights of the first
    /// units (`i8`); by layer the weights (`i8`, by input and unit), the
    /// biases (`i16`) and the output weights (`i8`). The few sums of two
    /// weights that leave 8 bits are clipped. `None` if a bias is too large.
    /// `order` has the number in the file for the place of every accumulator.
    pub fn read(file: Cow<'static, [u8]>, start: usize, order: Vec<u16>, cases: usize) -> Option<Deep> {
        let width = order.len();
        let mut rest = &file[start..];
        assert_eq!(rest.len(), Deep::size(width, cases));
        let mut take = |count: usize| {
            let (part, after) = rest.split_at(count);
            rest = after;
            part
        };
        take((BUCKETS + if cases > 1 { cases } else { 0 }) * 2 * width * UNITS);
        let bias = take(BUCKETS * UNITS * 4);
        let after = take(BUCKETS * UNITS);
        let weights = take((LAYERS - 1) * BUCKETS * 2 * UNITS * UNITS);
        let biases = take(LAYERS * BUCKETS * 2 * UNITS * 2);
        let ends = take(LAYERS * BUCKETS * 2 * UNITS);
        let bias: Box<[Sums]> =
            (bias.as_chunks::<4>().0.as_chunks::<UNITS>().0.iter()).map(|b| Aligned(b.map(i32::from_le_bytes))).collect();
        let small: Vec<Small> = (0..BUCKETS)
            .map(|b| Small {
                after: core::array::from_fn(|u| after[b * UNITS + u] as i8 as i16),
                weights: core::array::from_fn(|layer| {
                    core::array::from_fn(|group| {
                        Group(core::array::from_fn(|unit| {
                            core::array::from_fn(|i| {
                                weights[((layer * BUCKETS + b) * 2 * UNITS + 4 * group + i) * UNITS + unit] as i8
                            })
                        }))
                    })
                }),
                biases: core::array::from_fn(|layer| {
                    core::array::from_fn(|i| {
                        let at = 2 * ((layer * BUCKETS + b) * 2 * UNITS + i);
                        i16::from_le_bytes([biases[at], biases[at + 1]]) as i32 * Q_WEIGHT
                    })
                }),
                ends: core::array::from_fn(|layer| {
                    core::array::from_fn(|i| ends[(layer * BUCKETS + b) * 2 * UNITS + i] as i8 as i16)
                }),
            })
            .collect();
        let within = |x: i32, limit: i32| (-limit..=limit).contains(&x);
        let fits = bias.iter().flat_map(|b| b.0).all(|b| within(b, BIAS_LIMIT))
            && small.iter().flat_map(|s| s.biases).flatten().all(|b| within(b, SMALL_BIAS_LIMIT * Q_WEIGHT));
        let tails = small.into_iter().map(Tail::from).collect();
        fits.then(|| Deep {
            groups: width / 2,
            first: (0..cases * BUCKETS).map(|_| AtomicPtr::new(null_mut())).collect(),
            made: Mutex::new(Vec::with_capacity_in(cases * BUCKETS * width / 2, HugePages)),
            file,
            start,
            order,
            bias,
            tails,
        })
    }

    /// The first weights of an output, see `Nnue::value`.
    #[inline(always)]
    fn set(&self, output: usize) -> &[Group] {
        let mut set = self.first[output].load(Ordering::Acquire);
        if set.is_null() {
            set = self.make(output);
        }
        // SAFETY: `make` has written so many groups there, before it stored the
        // pointer. They stay as they are and where they are as long as `self`.
        unsafe { core::slice::from_raw_parts(set, self.groups) }
    }

    /// Adds up a set of the first weights. With a width of 512 all of them are
    /// 24 MB, and a search of 25,000 nodes needs a quarter: a request to the
    /// website took twice as long when it began with adding up everything.
    #[cold]
    #[inline(never)]
    fn make(&self, output: usize) -> *mut Group {
        let mut made = self.made.lock().expect("nothing panics below");
        let set = self.first[output].load(Ordering::Relaxed);
        if !set.is_null() {
            // Another thread was faster.
            return set;
        }
        let size = self.groups * 4 * UNITS;
        let part = |i: usize| &self.file[self.start + i * size..][..size];
        // With a single case there is nothing to add.
        let nothing = if self.first.len() == BUCKETS { vec![0; size] } else { Vec::new() };
        let by_case = if nothing.is_empty() { part(BUCKETS + output / BUCKETS) } else { &nothing };
        let by_bucket = part(output % BUCKETS);
        let end = made.len();
        assert!(end + self.groups <= made.capacity());
        made.resize(end + self.groups, Group([[0; 4]; UNITS]));
        // SAFETY: the new groups begin at the old end.
        let set = unsafe { made.as_mut_ptr().add(end) };
        // SAFETY: nobody else knows of them yet.
        let groups = unsafe { core::slice::from_raw_parts_mut(set, self.groups) };
        // An input has a weight for each unit.
        let (by_bucket, by_case) = (by_bucket.as_chunks::<UNITS>().0, by_case.as_chunks::<UNITS>().0);
        let (own, other) = groups.split_at_mut(self.groups / 2);
        for (groups, first) in [(own, 0), (other, self.order.len())] {
            for (group, four) in groups.iter_mut().zip(self.order.as_chunks::<4>().0) {
                let rows = four.map(|i| -> [i8; UNITS] {
                    let (a, b) = (&by_bucket[first + i as usize], &by_case[first + i as usize]);
                    core::array::from_fn(|unit| (a[unit] as i8).saturating_add(b[unit] as i8))
                });
                // Four at a time and in place: in WebAssembly a group that is made
                // elsewhere and then copied takes twice as long.
                for (unit, four) in group.0.iter_mut().enumerate() {
                    *four = [rows[0][unit], rows[1][unit], rows[2][unit], rows[3][unit]];
                }
            }
        }
        self.first[output].store(set, Ordering::Release);
        set
    }

    /// What the layers add to the output, times `Q_OUT`. `inputs` has a
    /// `byte` for each accumulator, those of the side to move first.
    #[inline(always)]
    pub fn value(&self, output: usize, bucket: usize, inputs: &Inputs) -> i32 {
        let mut sums = Aligned(self.bias[bucket].0);
        layer(&inputs.0[..4 * self.groups], self.set(output), &mut sums);
        finish(&self.tails[bucket], &sums)
    }
}

/// What enters the first layer for `x`, the clipped square of an accumulator:
/// that in units of `1 / Q_IN`, rounded down, where for very few values it is
/// one too many or too few.
#[inline(always)]
pub(super) const fn byte(x: i16) -> u8 {
    (((x as u32 + 7) * 254) >> 16) as u8
}

cfg_select! {
    all(target_arch = "x86_64", target_feature = "avx2") => {
        use avx2::{Tail, finish, layer};
    }
    all(target_arch = "wasm32", target_feature = "simd128") => {
        use wasm::{Tail, finish, layer};
        pub(super) use wasm::{high, sum};
    }
    all(target_arch = "aarch64", target_feature = "neon") => {
        use neon::layer;
        use portable::{Tail, finish};
    }
    _ => {
        use portable::{Tail, finish, layer};
    }
}

/// `layer` adds to every sum the products of the inputs with its weights, and
/// `finish` is all that comes after the first layer.
#[cfg_attr(any(target_arch = "x86_64", target_arch = "aarch64"), allow(dead_code))]
#[cfg_attr(all(target_arch = "wasm32", target_feature = "simd128"), allow(dead_code))]
mod portable {
    use super::{Aligned, Group, LAYERS, ONE, Q_WEIGHT, Small, Sums, UNITS};

    pub type Tail = Small;

    #[inline(always)]
    pub fn finish(small: &Tail, sums: &Sums) -> i32 {
        let mut sums = Aligned(sums.0);
        let mut total = 0;
        for (s, w) in sums.0.iter().zip(small.after) {
            total += ((*s).clamp(0, ONE) >> 6) as i16 as i32 * w as i32;
        }
        let mut active = Aligned([0u8; 2 * UNITS]);
        for i in 0..LAYERS {
            if i > 0 {
                super::layer(&active.0, &small.weights[i - 1], &mut sums);
                for s in &mut sums.0 {
                    *s = (*s >> 7) * Q_WEIGHT;
                }
            }
            total += activate(&sums, &small.biases[i], &small.ends[i], &mut active);
        }
        total
    }

    /// Both activations of every sum, and their share of the output. Both
    /// are in units of `1 / Q_IN`, rounded down.
    #[inline(always)]
    pub fn activate(sums: &Sums, bias: &[i32; 2 * UNITS], ends: &[i16; 2 * UNITS], active: &mut Aligned<[u8; 2 * UNITS]>) -> i32 {
        let mut x = [0i16; 2 * UNITS];
        let (square, line) = x.split_at_mut(UNITS);
        for u in 0..UNITS {
            let t = (sums.0[u] + bias[u]).clamp(-ONE, ONE) as i16 * 4;
            // t * t / (Q_IN * Q_WEIGHT^2).
            let t = ((t as i32 * t as i32) >> 16) as i16;
            square[u] = (((t + 1) as i32 * (129 * 4)) >> 16) as i16;
        }
        for u in 0..UNITS {
            line[u] = ((sums.0[u] + bias[UNITS + u]).clamp(0, ONE) >> 6) as i16;
        }
        for (a, x) in active.0.iter_mut().zip(x) {
            *a = x as u8;
        }
        x.iter().zip(ends).map(|(&x, &w)| x as i32 * w as i32).sum()
    }

    #[inline(always)]
    pub fn layer(inputs: &[u8], weights: &[Group], sums: &mut Sums) {
        for (four, group) in inputs.as_chunks::<4>().0.iter().zip(weights) {
            for (sum, w) in sums.0.iter_mut().zip(&group.0) {
                *sum += four.iter().zip(w).map(|(&x, &w)| x as i32 * w as i32).sum::<i32>();
            }
        }
    }
}

/// The compiler makes 80 to 90 instructions of the portable code for a group.
/// These are 16 with the dot products that most ARM processors since 2018 have
/// and `target-cpu` has to allow, and 48 without.
#[cfg(all(target_arch = "aarch64", target_feature = "neon"))]
mod neon {
    use super::{Group, Sums, UNITS};
    use core::arch::aarch64::*;

    /// Vectors of sums.
    const VECTORS: usize = UNITS / 4;

    /// `sum + x * w`, four products for each of four sums. Inputs are at most
    /// 127, so a sign makes no difference to them, and two products fit 16 bits.
    #[inline(always)]
    fn dot(sum: int32x4_t, x: int8x16_t, w: int8x16_t) -> int32x4_t {
        // SAFETY: the features are statically enabled.
        unsafe {
            cfg_select! {
                target_feature = "dotprod" => { vdotq_s32(sum, x, w) }
                _ => {
                    let (a, b) = (vmull_s8(vget_low_s8(x), vget_low_s8(w)), vmull_high_s8(x, w));
                    vpadalq_s16(sum, vpaddq_s16(a, b))
                }
            }
        }
    }

    #[inline(always)]
    pub fn layer(inputs: &[u8], weights: &[Group], sums: &mut Sums) {
        let fours = inputs.as_chunks::<4>().0;
        assert!(fours.len() == weights.len());
        // SAFETY: NEON is statically enabled, the vectors are inside `sums` and
        // the groups, and any bytes are one.
        unsafe {
            let to = sums.0.as_mut_ptr();
            let mut all: [int32x4_t; VECTORS] = core::array::from_fn(|v| vld1q_s32(to.add(4 * v)));
            for (four, group) in fours.iter().zip(weights) {
                let x = vreinterpretq_s8_s32(vdupq_n_s32(i32::from_le_bytes(*four)));
                let w = group.0.as_ptr().cast::<i8>();
                for (v, sum) in all.iter_mut().enumerate() {
                    *sum = dot(*sum, x, vld1q_s8(w.add(16 * v)));
                }
            }
            for (v, sum) in all.into_iter().enumerate() {
                vst1q_s32(to.add(4 * v), sum);
            }
        }
    }
}

/// The website's engine runs in WebAssembly, whose compiler makes no dot
/// products of the portable code.
#[cfg(all(target_arch = "wasm32", target_feature = "simd128"))]
mod wasm {
    use super::{Group, LAYERS, MAX_WIDTH, ONE, Q_IN, Q_WEIGHT, Small, Sums, UNITS};
    use core::arch::wasm32::*;
    use core::mem::MaybeUninit;

    /// Vectors of sums.
    const VECTORS: usize = UNITS / 4;

    /// `sum + x * w`, four products for each of four sums. Inputs are at most
    /// 127, so two products fit 16 bits, and the relaxed instruction gives the
    /// same on every machine.
    #[inline(always)]
    fn dot(sum: v128, x: v128, w: v128) -> v128 {
        cfg_select! {
            target_feature = "relaxed-simd" => { i32x4_relaxed_dot_i8x16_i7x16_add(w, x, sum) }
            _ => {
                let (a, b) = (i16x8_extmul_low_i8x16(x, w), i16x8_extmul_high_i8x16(x, w));
                let pairs = i16x8_add(
                    i16x8_shuffle::<0, 2, 4, 6, 8, 10, 12, 14>(a, b),
                    i16x8_shuffle::<1, 3, 5, 7, 9, 11, 13, 15>(a, b),
                );
                i32x4_add(sum, i32x4_extadd_pairwise_i16x8(pairs))
            }
        }
    }

    /// `(a * b + (1 << 14)) >> 15`. The relaxed instruction gives something else
    /// on some machines only where both are the least number of 16 bits.
    #[inline(always)]
    pub fn high(a: v128, b: v128) -> v128 {
        cfg_select! {
            target_feature = "relaxed-simd" => { i16x8_relaxed_q15mulr(a, b) }
            _ => { i16x8_q15mulr_sat(a, b) }
        }
    }

    /// The sum of the four numbers.
    #[inline(always)]
    pub fn sum(x: v128) -> i32 {
        let x = i32x4_add(x, i32x4_shuffle::<2, 3, 2, 3>(x, x));
        i32x4_extract_lane::<0>(i32x4_add(x, i32x4_shuffle::<1, 1, 1, 1>(x, x)))
    }

    /// The vector `i` of some constants.
    #[inline(always)]
    fn vector<T, const N: usize>(all: &[T; N], i: usize) -> v128 {
        assert!((i + 1) * size_of::<v128>() <= size_of_val(all));
        // SAFETY: the vector is inside `all`, and any bytes are one.
        unsafe { v128_load(all.as_ptr().cast::<v128>().add(i)) }
    }

    /// The same numbers as in `Small`, as narrow as `finish` wants them.
    #[repr(C, align(64))]
    pub struct Tail {
        after: [i8; UNITS],
        /// For the squares of the first sums, times `Q_WEIGHT`.
        fine: [i32; UNITS],
        biases: [[i16; 2 * UNITS]; LAYERS],
        ends: [[i8; 2 * UNITS]; LAYERS],
        weights: [[Group; UNITS / 2]; LAYERS - 1],
    }

    impl From<Small> for Tail {
        fn from(small: Small) -> Tail {
            Tail {
                after: small.after.map(|w| w as i8),
                fine: core::array::from_fn(|u| small.biases[0][u]),
                biases: small.biases.map(|b| b.map(|b| (b / Q_WEIGHT) as i16)),
                ends: small.ends.map(|e| e.map(|w| w as i8)),
                weights: small.weights,
            }
        }
    }

    /// As the portable one, in the steps of the one for AVX2, which says why
    /// 16 bits are enough.
    #[inline(always)]
    pub fn finish(tail: &Tail, sums: &Sums) -> i32 {
        let top = u8x16_splat(Q_IN as u8);
        let mut sums: [v128; VECTORS] = core::array::from_fn(|i| vector(&sums.0, i));
        // `t / Q_IN`, rounded down, for `t` that is at most `Q_IN^2`.
        let divide = |t| high(i16x8_sub(i16x8_add(t, t), i16x8_splat(125)), i16x8_splat(129));
        let bytes = |words: [v128; 4]| [u8x16_narrow_i16x8(words[0], words[1]), u8x16_narrow_i16x8(words[2], words[3])];
        let line = |words: [v128; 4], layer: usize| {
            let words = core::array::from_fn(|i| i16x8_add_sat(words[i], vector(&tail.biases[layer], 4 + i)));
            bytes(words).map(|x| u8x16_min(x, top))
        };

        let words = pack(sums.map(|s| i32x4_shr(s, 6)));
        let mut total = i32x4_splat(0);
        for (i, x) in bytes(words).into_iter().enumerate() {
            total = dot(total, u8x16_min(x, top), vector(&tail.after, i));
        }
        let fine = pack(core::array::from_fn(|i| i32x4_add(sums[i], vector(&tail.fine, i))));
        let square = fine.map(|t| {
            let t = u16x8_min(i16x8_abs(t), i16x8_splat(ONE as i16));
            let [low, high] = [i32x4_extmul_low_i16x8(t, t), i32x4_extmul_high_i16x8(t, t)];
            divide(i16x8_narrow_i32x4(i32x4_shr(low, 12), i32x4_shr(high, 12)))
        });
        let mut active = [bytes(square), line(words, 0)];
        for (i, weights) in tail.weights.iter().enumerate() {
            total = ends(total, active, &tail.ends[i]);
            let means = mix(sums, active, weights);
            sums = means.map(|s| i32x4_shl(s, 6));
            let words = pack(means);
            let square = core::array::from_fn(|v| {
                let t = i16x8_add_sat(words[v], vector(&tail.biases[i + 1], v));
                let t = u16x8_min(i16x8_abs(t), i16x8_splat(Q_IN as i16));
                divide(i16x8_mul(t, t))
            });
            active = [bytes(square), line(words, i + 1)];
        }
        sum(ends(total, active, &tail.ends[LAYERS - 1]))
    }

    /// Adds the share of some activations in the output to `total`.
    #[inline(always)]
    fn ends(mut total: v128, active: [[v128; 2]; 2], ends: &[i8; 2 * UNITS]) -> v128 {
        for (i, x) in active.as_flattened().iter().enumerate() {
            total = dot(total, *x, vector(ends, i));
        }
        total
    }

    #[inline(always)]
    fn pack(x: [v128; VECTORS]) -> [v128; VECTORS / 2] {
        core::array::from_fn(|i| i16x8_narrow_i32x4(x[2 * i], x[2 * i + 1]))
    }

    /// Adds the products of the activations with the weights of a layer to the
    /// sums and returns half of that in units of `1 / Q_IN`.
    #[inline(always)]
    fn mix(mut sums: [v128; VECTORS], active: [[v128; 2]; 2], weights: &[Group; UNITS / 2]) -> [v128; VECTORS] {
        dense(&active, weights, &mut sums);
        sums.map(|s| i32x4_shr(s, 7))
    }

    /// Adds the products of the inputs of a group with its weights to the sums.
    ///
    /// # Safety
    /// `at` must be a group of both.
    #[inline(always)]
    unsafe fn add(sums: &mut [v128; VECTORS], inputs: *const u32, weights: *const v128, at: usize) {
        // SAFETY: the caller vouches for it; a group is `VECTORS` vectors.
        unsafe {
            let x = v128_load32_splat(inputs.add(at));
            let weights = weights.add(at * VECTORS);
            for (v, sum) in sums.iter_mut().enumerate() {
                *sum = dot(*sum, x, v128_load(weights.add(v)));
            }
        }
    }

    /// Which bits are set in a number of 8 bits, the lowest first.
    static BITS: [[u16; 8]; 256] = {
        let mut all = [[0; 8]; 256];
        let mut at = 0;
        while at < 256 * 8 {
            let (set, i) = (at / 8, at % 8);
            if set >> i & 1 == 1 {
                all[set][(set & ((1 << i) - 1)).count_ones() as usize] = i as u16;
            }
            at += 1;
        }
        all
    };

    /// Two groups in five are zero with the networks of width 512. To list the
    /// others takes less time than those do.
    #[inline(always)]
    pub fn layer(inputs: &[u8], weights: &[Group], sums: &mut Sums) {
        assert!(inputs.len() == 4 * weights.len() && inputs.len() <= 2 * MAX_WIDTH && inputs.len().is_multiple_of(32));
        let mut all: [v128; VECTORS] = core::array::from_fn(|v| vector(&sums.0, v));
        let mut list = MaybeUninit::<[v128; MAX_WIDTH / 16]>::uninit();
        let list = list.as_mut_ptr().cast::<u16>();
        let mut count = 0;
        let mut start = i16x8_splat(0);
        for eight in inputs.as_chunks::<32>().0 {
            let zero = |i| i32x4_eq(vector(eight, i), i32x4_splat(0));
            let set = i16x8_bitmask(i16x8_narrow_i32x4(zero(0), zero(1))) ^ 0xFF;
            let numbers = i16x8_add(vector(&BITS[set as usize], 0), start);
            // SAFETY: the list has room for all groups. At most those before these
            // eight are in it, so there is room for eight more.
            unsafe { v128_store(list.add(count).cast(), numbers) };
            count += set.count_ones() as usize;
            start = i16x8_add(start, i16x8_splat(8));
        }
        let (inputs, weights) = (inputs.as_ptr().cast(), weights.as_ptr().cast());
        for i in 0..count {
            // SAFETY: the first `count` numbers are written, and they are those of
            // groups.
            unsafe { add(&mut all, inputs, weights, *list.add(i) as usize) };
        }
        for (v, sum) in all.into_iter().enumerate() {
            // SAFETY: the vectors are inside `sums`.
            unsafe { v128_store(sums.0.as_mut_ptr().cast::<v128>().add(v), sum) };
        }
    }

    /// A function of its own: inside `finish` V8 does not find registers for all
    /// sums and goes through memory in every step.
    #[inline(never)]
    fn dense(active: &[[v128; 2]; 2], weights: &[Group; UNITS / 2], sums: &mut [v128; VECTORS]) {
        let mut all = *sums;
        for at in 0..weights.len() {
            // SAFETY: `at` is a group of both.
            unsafe { add(&mut all, active.as_ptr().cast(), weights.as_ptr().cast(), at) };
        }
        *sums = all;
    }
}

#[cfg(all(target_arch = "x86_64", target_feature = "avx2"))]
mod avx2 {
    use super::{Group, LAYERS, MAX_WIDTH, ONE, Q_IN, Q_WEIGHT, Small, Sums, UNITS};
    use core::arch::x86_64::*;
    use core::mem::MaybeUninit;

    /// `sum + x * w`, four products for each of eight sums. Inputs are at most
    /// 127, so two products fit 16 bits.
    #[inline(always)]
    fn dot(sum: __m256i, x: __m256i, w: __m256i) -> __m256i {
        // SAFETY: the features are statically enabled.
        unsafe {
            cfg_select! {
                target_feature = "avxvnni" => { _mm256_dpbusd_avx_epi32(sum, x, w) }
                // The same with the prefix of AVX-512, all that servers before
                // Sapphire Rapids and Zen 5 have.
                all(target_feature = "avx512vnni", target_feature = "avx512vl") => { _mm256_dpbusd_epi32(sum, x, w) }
                _ => {
                    let pairs = _mm256_maddubs_epi16(x, w);
                    _mm256_add_epi32(sum, _mm256_madd_epi16(pairs, _mm256_set1_epi16(1)))
                }
            }
        }
    }

    /// The vector `i` of some constants.
    #[inline(always)]
    fn vector<T, const N: usize>(all: &[T; N], i: usize) -> __m256i {
        assert!((i + 1) * size_of::<__m256i>() <= size_of_val(all));
        // SAFETY: the vector is inside `all`, and any bytes are one.
        unsafe { _mm256_loadu_si256(all.as_ptr().cast::<__m256i>().add(i)) }
    }

    /// The same numbers as in `Small`, in the order that `finish` wants.
    ///
    /// Packing numbers into fewer bits works inside the halves of vectors, so
    /// the activations do not come out in the order of the units. To put them
    /// in order would take three cycles in every layer, and all that follows
    /// waits for them. The constants are in the order of the activations
    /// instead. The sums stay in the order of the units.
    #[repr(C, align(64))]
    pub struct Tail {
        after: [i8; UNITS],
        /// For the squares of the first sums, times `Q_WEIGHT`.
        fine: [i32; UNITS],
        /// Lines first, then squares, as in all that follows: lines are ready
        /// sooner.
        biases: [[i16; 2 * UNITS]; LAYERS],
        ends: [[i8; 2 * UNITS]; LAYERS],
        weights: [[Group; UNITS / 2]; LAYERS - 1],
    }

    /// The unit at place `i` after `_mm256_packs_epi32`.
    const fn word(i: usize) -> usize {
        i / 16 * 16 + [0, 2, 1, 3][i / 4 % 4] * 4 + i % 4
    }

    /// The unit at place `i` after `_mm256_packus_epi16` of such words.
    const fn byte(i: usize) -> usize {
        i / 4 % 4 * 8 + i / 16 * 4 + i % 4
    }

    impl From<Small> for Tail {
        fn from(small: Small) -> Tail {
            // `Small` has the squares first.
            let other = |i: usize| (1 - i / UNITS) * UNITS;
            let input = |i: usize| other(i) + byte(i % UNITS);
            Tail {
                after: core::array::from_fn(|i| small.after[byte(i)] as i8),
                fine: core::array::from_fn(|u| small.biases[0][u]),
                biases: small.biases.map(|b| core::array::from_fn(|i| (b[other(i) + word(i % UNITS)] / Q_WEIGHT) as i16)),
                ends: small.ends.map(|e| core::array::from_fn(|i| e[input(i)] as i8)),
                // See `mix`: which four bytes group `g` meets in the half of a
                // vector where the unit is.
                weights: small.weights.map(|w| {
                    core::array::from_fn(|g| {
                        Group(core::array::from_fn(|u| {
                            let half = (u / 4 + g / 4) % 2;
                            core::array::from_fn(|i| {
                                let input = input(g / 8 * UNITS + half * 16 + g % 4 * 4 + i);
                                w[input / 4].0[u][input % 4]
                            })
                        }))
                    })
                }),
            }
        }
    }

    /// As the portable one. Nothing goes through memory, and the sums of the
    /// layers but the first are multiples of `Q_WEIGHT`, so 16 bits are enough
    /// to activate them.
    #[inline(always)]
    pub fn finish(tail: &Tail, sums: &Sums) -> i32 {
        const { assert!(UNITS == 32) };
        // SAFETY: AVX2 is statically enabled.
        unsafe {
            let top = _mm256_set1_epi8(Q_IN as i8);
            let mut sums: [__m256i; 4] = core::array::from_fn(|i| vector(&sums.0, i));
            // `t * t / Q_IN` for `t * t` that is at most `Q_IN^2`.
            let divide = |t| _mm256_mulhi_epi16(_mm256_sub_epi16(t, _mm256_set1_epi16(-1)), _mm256_set1_epi16(129 * 4));
            let line = |words: [__m256i; 2], layer: usize| {
                let one = |i: usize| _mm256_adds_epi16(words[i], vector(&tail.biases[layer], i));
                _mm256_min_epu8(_mm256_packus_epi16(one(0), one(1)), top)
            };

            let words = pack(sums.map(|s| _mm256_srai_epi32::<6>(s)));
            let after = _mm256_min_epu8(_mm256_packus_epi16(words[0], words[1]), top);
            let mut total = dot(_mm256_setzero_si256(), after, vector(&tail.after, 0));
            let fine = pack(core::array::from_fn(|i| _mm256_add_epi32(sums[i], vector(&tail.fine, i))));
            let square = fine.map(|t| {
                let t = _mm256_slli_epi16::<2>(_mm256_min_epu16(_mm256_abs_epi16(t), _mm256_set1_epi16(ONE as i16)));
                divide(_mm256_mulhi_epi16(t, t))
            });
            let mut active = [line(words, 0), _mm256_packus_epi16(square[0], square[1])];
            for (i, weights) in tail.weights.iter().enumerate() {
                for (x, half) in active.into_iter().zip(0..) {
                    total = dot(total, x, vector(&tail.ends[i], half));
                }
                let means = mix(sums, active, weights);
                sums = means.map(|s| _mm256_slli_epi32::<6>(s));
                let words = pack(means);
                let square = |v: usize| {
                    let t = _mm256_adds_epi16(words[v], vector(&tail.biases[i + 1], 2 + v));
                    let t = _mm256_min_epu16(_mm256_abs_epi16(t), _mm256_set1_epi16(Q_IN as i16));
                    divide(_mm256_mullo_epi16(t, t))
                };
                active = [line(words, i + 1), _mm256_packus_epi16(square(0), square(1))];
            }
            for (x, half) in active.into_iter().zip(0..) {
                total = dot(total, x, vector(&tail.ends[LAYERS - 1], half));
            }
            let t = _mm_add_epi32(_mm256_castsi256_si128(total), _mm256_extracti128_si256::<1>(total));
            let t = _mm_add_epi32(t, _mm_shuffle_epi32::<0b01_00_11_10>(t));
            _mm_cvtsi128_si32(_mm_add_epi32(t, _mm_shuffle_epi32::<0b10_11_00_01>(t)))
        }
    }

    #[inline(always)]
    fn pack(x: [__m256i; 4]) -> [__m256i; 2] {
        // SAFETY: AVX2 is statically enabled.
        unsafe { [_mm256_packs_epi32(x[0], x[1]), _mm256_packs_epi32(x[2], x[3])] }
    }

    /// Adds the products of the activations with the weights of a layer to the
    /// sums and returns half of that in units of `1 / Q_IN`.
    #[inline(always)]
    fn mix(sums: [__m256i; 4], active: [__m256i; 2], weights: &[Group; UNITS / 2]) -> [__m256i; 4] {
        // SAFETY: AVX2 is statically enabled.
        unsafe {
            // Two sets of sums: the products are ready when the next bytes are.
            let mut sets = [sums, [_mm256_setzero_si256(); 4]];
            for (i, x) in active.into_iter().enumerate() {
                // Each half of a vector repeats one of its four groups of
                // bytes, which takes one cycle instead of the three for a
                // group from anywhere. Then the halves change places.
                for (j, x) in [x, _mm256_permute4x64_epi64::<0b01_00_11_10>(x)].into_iter().enumerate() {
                    let groups = [
                        _mm256_shuffle_epi32::<0b00_00_00_00>(x),
                        _mm256_shuffle_epi32::<0b01_01_01_01>(x),
                        _mm256_shuffle_epi32::<0b10_10_10_10>(x),
                        _mm256_shuffle_epi32::<0b11_11_11_11>(x),
                    ];
                    for (k, x) in groups.into_iter().enumerate() {
                        add(&mut sets[k % 2], x, &weights[8 * i + 4 * j + k]);
                    }
                }
            }
            core::array::from_fn(|v| _mm256_srai_epi32::<7>(_mm256_add_epi32(sets[0][v], sets[1][v])))
        }
    }

    #[inline(always)]
    fn add(sums: &mut [__m256i; 4], x: __m256i, weights: &Group) {
        for (v, sum) in sums.iter_mut().enumerate() {
            *sum = dot(*sum, x, vector(&weights.0, v));
        }
    }

    /// For every set of eight groups the numbers of those in it, then zeros.
    static PLACES: [[u16; 8]; 256] = {
        let mut all = [[0; 8]; 256];
        let mut set = 0;
        while set < all.len() {
            let (mut i, mut count) = (0, 0);
            while i < 8 {
                if set >> i & 1 == 1 {
                    all[set][count] = i;
                    count += 1;
                }
                i += 1;
            }
            set += 1;
        }
        all
    };

    /// Most groups that a layer has.
    const MOST: usize = 2 * MAX_WIDTH / 4;

    /// Goes through the groups that are not all zeros only: three in five with a
    /// width of 512, three in four with 256. What it spares is most of all the
    /// weights, two cache lines for each group, which come from the second
    /// level. A search with the width of 512 takes 4 to 8% less, with 256 as long
    /// as before.
    #[inline(always)]
    pub fn layer(inputs: &[u8], weights: &[Group], sums: &mut Sums) {
        let fours = inputs.as_chunks::<4>().0;
        assert!(fours.len() == weights.len() && fours.len() <= MOST && fours.len().is_multiple_of(8));
        let mut list = [MaybeUninit::<u16>::uninit(); MOST];
        let to = list.as_mut_ptr().cast::<u16>();
        let mut count = 0;
        // SAFETY: AVX2 is statically enabled. Each `eight` is as long as a
        // vector. Before it is looked at there are at most as many groups in the
        // list as came before it, so there is room for eight more.
        let list = unsafe {
            let mut first = _mm_setzero_si128();
            for eight in fours.as_chunks::<8>().0 {
                let zeros = _mm256_cmpeq_epi32(_mm256_loadu_si256(eight.as_ptr().cast()), _mm256_setzero_si256());
                let set = _mm256_movemask_ps(_mm256_castsi256_ps(zeros)) as usize ^ 0xFF;
                let places = _mm_loadu_si128(PLACES[set].as_ptr().cast());
                _mm_storeu_si128(to.add(count).cast(), _mm_add_epi16(first, places));
                first = _mm_add_epi16(first, _mm_set1_epi16(8));
                count += set.count_ones() as usize;
            }
            // So many were written.
            core::slice::from_raw_parts(to, count)
        };
        let add_group = |set: &mut [__m256i; 4], at: u16| {
            // SAFETY: AVX2 is statically enabled, and what is in the list is
            // below the number of groups.
            let (x, w) = unsafe {
                let four = fours.get_unchecked(at as usize);
                (_mm256_set1_epi32(i32::from_le_bytes(*four)), weights.get_unchecked(at as usize))
            };
            add(set, x, w);
        };
        // Three sets of sums, as a product takes five cycles and two can start
        // in each.
        // SAFETY: AVX2 is statically enabled.
        let mut sets = [[unsafe { _mm256_setzero_si256() }; 4]; 3];
        sets[0] = core::array::from_fn(|v| vector(&sums.0, v));
        let (threes, rest) = list.as_chunks::<3>();
        for three in threes {
            for (set, &at) in sets.iter_mut().zip(three) {
                add_group(set, at);
            }
        }
        for (set, &at) in sets.iter_mut().zip(rest) {
            add_group(set, at);
        }
        store(sets, sums);
    }

    /// Adds up the sets of `layer` into `sums`.
    #[inline(always)]
    fn store([a, b, c]: [[__m256i; 4]; 3], sums: &mut Sums) {
        // SAFETY: AVX2 is statically enabled; `Sums` are four vectors, aligned.
        unsafe {
            for v in 0..4 {
                let sum = _mm256_add_epi32(_mm256_add_epi32(a[v], b[v]), c[v]);
                _mm256_store_si256(sums.0.as_mut_ptr().cast::<__m256i>().add(v), sum);
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::super::nnue::QA;
    use super::*;

    /// The shortcuts for divisions.
    #[test]
    fn activations() {
        let mut wrong = 0;
        for a in -400..=400i16 {
            let a = (a as i32).clamp(0, QA);
            let exact = a * a * Q_IN / (QA * QA);
            let byte = byte((a * a) as i16) as i32;
            assert!((byte - exact).abs() <= 1 && (a % QA != 0 || byte == exact), "{a}");
            wrong += (byte != exact) as i32;
        }
        assert!(wrong <= 6, "{wrong}");
        for s in -2 * ONE..=2 * ONE {
            let mut active = Aligned([0; 2 * UNITS]);
            let sums = Aligned(core::array::from_fn(|u| s + 5 * u as i32));
            let bias = core::array::from_fn(|u| 64 - 5 * (u % UNITS) as i32);
            let total = portable::activate(&sums, &bias, &[1; 2 * UNITS], &mut active);
            let t = (s + 64).clamp(-ONE, ONE) as i64;
            let (square, line) = (t * t * Q_IN as i64 / (ONE as i64).pow(2), t.max(0) / Q_WEIGHT as i64);
            assert_eq!((active.0[3] as i64, active.0[40] as i64), (square, line), "{s}");
            assert_eq!(total as i64, UNITS as i64 * (square + line));
        }
    }

    fn generator() -> impl FnMut() -> u32 {
        let mut state = 1u64;
        move || {
            state = state.wrapping_mul(0x5851_F42D_4C95_7F2D).wrapping_add(0x1405_7B7E_F767_814F);
            (state >> 33) as u32
        }
    }

    /// The vector code equals the portable one.
    #[test]
    fn layers() {
        let mut random = generator();
        for size in [64, 128, 512, 640, 2048] {
            for kind in 0..3 {
                let inputs: Vec<u8> = (0..size)
                    .map(|_| [127, if random().is_multiple_of(4) { random() % 128 } else { 0 }, 0][kind] as u8)
                    .collect();
                let mut weight = || if kind == 0 { -128 } else { random() as i8 };
                let weights: Vec<Group> =
                    (0..size / 4).map(|_| Group(core::array::from_fn(|_| core::array::from_fn(|_| weight())))).collect();
                let (mut a, mut b) = (Aligned([5; UNITS]), Aligned([5; UNITS]));
                layer(&inputs, &weights, &mut a);
                portable::layer(&inputs, &weights, &mut b);
                assert_eq!(a.0, b.0);
            }
        }
    }

    /// The same for all that comes after the first layer: for sums around
    /// every step of an activation, for sums and biases as large as can be,
    /// and for weights that make later sums large.
    #[test]
    fn tails() {
        let mut random = generator();
        for kind in 0..6 {
            let mut weight = || [random() as i8, random() as i8 / 8, 127, -128, 0, 1][kind];
            let after = core::array::from_fn(|_| weight() as i16);
            let weights = core::array::from_fn(|_| {
                core::array::from_fn(|_| Group(core::array::from_fn(|_| core::array::from_fn(|_| weight()))))
            });
            let ends = core::array::from_fn(|_| core::array::from_fn(|_| weight() as i16));
            let biases = core::array::from_fn(|_| {
                core::array::from_fn(|_| {
                    let large = if random().is_multiple_of(2) { SMALL_BIAS_LIMIT } else { -SMALL_BIAS_LIMIT };
                    let small = random() as i32 % 300 - 150;
                    Q_WEIGHT * if random().is_multiple_of(8) { large } else { small }
                })
            });
            let small = Small { after, weights, biases, ends };
            let mut sums = Vec::new();
            for s in -2 * ONE..=2 * ONE {
                sums.push(Aligned(core::array::from_fn(|u| s + 37 * u as i32)));
                let wide = |random: u32| (random as i32 - (1 << 30)) >> (random % 18);
                sums.push(Aligned(core::array::from_fn(|_| wide(random()))));
            }
            let expected: Vec<i32> = sums.iter().map(|s| portable::finish(&small, s)).collect();
            let tail = Tail::from(small);
            for (s, e) in sums.iter().zip(expected) {
                assert_eq!(finish(&tail, s), e, "{:?}", s.0);
            }
        }
    }

    /// The first weights are the sums of what the file has, whichever is asked
    /// for first and by whom.
    #[test]
    fn first_weights() {
        let mut random = generator();
        let (width, start) = (64, 3);
        for cases in [1, 128] {
            let sets = BUCKETS + if cases > 1 { cases } else { 0 };
            let mut file = vec![0; start + Deep::size(width, cases)];
            file[start..][..sets * 2 * width * UNITS].fill_with(|| random() as u8);
            let order: Vec<u16> = (0..width as u16).map(|i| i * 5 % width as u16).collect();
            let deep = Deep::read(file.clone().into(), start, order.clone(), cases).unwrap();
            let weight = |set, input, unit| {
                let input = input / width * width + order[input % width] as usize;
                file[start + (set * 2 * width + input) * UNITS + unit] as i8
            };
            let check = |step: usize| {
                for i in 0..cases * BUCKETS {
                    let output = i * step % (cases * BUCKETS);
                    let set = deep.set(output);
                    assert_eq!(set.len(), width / 2);
                    for (at, w) in set.iter().flat_map(|g| g.0).flatten().enumerate() {
                        let (input, unit) = (at / (4 * UNITS) * 4 + at % 4, at / 4 % UNITS);
                        let one = weight(output % BUCKETS, input, unit);
                        let more = if cases > 1 { weight(BUCKETS + output / BUCKETS, input, unit) } else { 0 };
                        assert_eq!(w, one.saturating_add(more));
                    }
                }
            };
            std::thread::scope(|scope| {
                for step in [1, 5, 7] {
                    scope.spawn(move || check(step));
                }
            });
        }
    }

    #[test]
    fn large_biases_are_rejected() {
        let width = 64;
        let good = vec![0; Deep::size(width, 1)];
        let order: Vec<u16> = (0..width as u16).collect();
        assert!(Deep::read(good.clone().into(), 0, order.clone(), 1).is_some());
        let first = BUCKETS * 2 * width * UNITS;
        let last = good.len() - BUCKETS * LAYERS * 2 * UNITS - 2;
        for (at, bias) in [(first, &(BIAS_LIMIT + 1).to_le_bytes()[..]), (last, &i16::MIN.to_le_bytes()[..])] {
            let mut bad = good.clone();
            bad[at..at + bias.len()].copy_from_slice(bias);
            assert!(Deep::read(bad.into(), 0, order.clone(), 1).is_none());
        }
    }
}
