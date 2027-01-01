//! Position hashing.
//!
//! A position is 96 bits, so it is cheaper to mix the whole of it than to
//! maintain a Zobrist key through multi-piece captures.

use crate::board::{Board, Side};

const K0: u64 = 0x9E37_79B9_7F4A_7C15;
const K1: u64 = 0xD6E8_FEB8_6659_FD93;
const K2: u64 = 0xA076_1D64_78BD_642F;

/// The two halves of the product, low and high.
#[inline(always)]
const fn product(a: u64, b: u64) -> (u64, u64) {
    cfg_select! {
        target_arch = "wasm32" => { by_halves(a, b) }
        _ => {
            let p = a as u128 * b as u128;
            (p as u64, (p >> 64) as u64)
        }
    }
}

/// WebAssembly cannot multiply to 128 bits. The function that the compiler
/// would call for it takes 128 bits of each number and returns the product
/// through memory; without it the website's engine needs 1% fewer cycles.
#[cfg(any(target_arch = "wasm32", test))]
#[inline(always)]
const fn by_halves(a: u64, b: u64) -> (u64, u64) {
    const LOW: u64 = u32::MAX as u64;
    let low = (a & LOW) * (b & LOW);
    let cross = (a >> 32) * (b & LOW) + (low >> 32);
    let other = (a & LOW) * (b >> 32) + (cross & LOW);
    (a.wrapping_mul(b), (a >> 32) * (b >> 32) + (cross >> 32) + (other >> 32))
}

/// `hash * len / 2^64`: spreads the hashes over `0..len`.
#[inline(always)]
pub const fn scale(hash: u64, len: usize) -> usize {
    product(hash, len as u64).1 as usize
}

#[inline(always)]
const fn fold(a: u64, b: u64) -> u64 {
    let (low, high) = product(a, b);
    low ^ high
}

#[inline(always)]
const fn mix(b: &Board, side: u64) -> u64 {
    let men = (b.white as u64) | (b.black as u64) << 32;
    let rest = (b.kings as u64) | side << 32;
    fold(fold(men ^ K0, rest ^ K1) ^ men, K2)
}

#[inline(always)]
pub fn hash<S: Side>(b: &Board) -> u64 {
    mix(b, S::COLOR as u64)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_product_by_halves_is_the_product() {
        let edges = [0, 1, u32::MAX as u64, 1 << 32, 1 << 63, u64::MAX - 1, u64::MAX, K0, K1, K2];
        let mut state = 1u64;
        let random = core::iter::repeat_with(|| {
            state = fold(state ^ K0, K1);
            (state, state.rotate_left(29) ^ K2)
        });
        for (a, b) in edges.iter().flat_map(|&a| edges.map(|b| (a, b))).chain(random.take(1_000_000)) {
            assert_eq!(by_halves(a, b), product(a, b), "{a} {b}");
        }
    }
}
