//! Transposition table shared by all search threads.
//!
//! An entry is one `AtomicU64`, so it can be read and written without locks
//! and can never be seen half-written:
//!
//! ```text
//! bits  0..7   index of the best move in the generated list, 127 = none
//! bits  7..21  score + 8192
//! bits 21..28  depth
//! bits 28..30  bound (0 = empty entry)
//! bits 30..34  age
//! bits 34..64  low 30 bits of the hash
//! ```
//!
//! Storing the move as an index works because the generator's order depends on
//! the position alone. The bucket is chosen by the high bits of the hash, the
//! key is taken from the low ones.

use crate::score::{EVAL_LIMIT, MAX_PLY, is_decisive, per_ply};
use core::hint::select_unpredictable;
use std::collections::TryReserveError;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering::Relaxed};

cfg_select! {
    all(target_os = "linux", target_pointer_width = "64") => { pub use huge_pages::HugePages; }
    _ => { pub use std::alloc::Global as HugePages; }
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
#[repr(u8)]
pub enum Bound {
    /// The score is at most this.
    Upper = 1,
    /// The score is at least this.
    Lower = 2,
    Exact = 3,
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub struct Entry {
    pub score: i32,
    pub depth: i32,
    pub bound: Bound,
    /// Index into the generated move list; may be out of range.
    pub best: usize,
}

pub const NO_MOVE: usize = 127;
const MAX_DEPTH: i32 = 127;
const KEY_SHIFT: u32 = 34;
const AGE_SHIFT: u32 = 30;
const DEPTH_SHIFT: u32 = 21;
const AGES: u64 = 16;

const WAYS: usize = 4;

#[derive(Default)]
#[repr(C, align(32))]
struct Bucket([AtomicU64; WAYS]);

cfg_select! {
    all(target_arch = "x86_64", target_feature = "avx2") => { use avx2::{find, victim}; }
    _ => { use portable::{find, victim}; }
}

/// The plain way, and the measure for `avx2`.
#[cfg_attr(all(target_arch = "x86_64", target_feature = "avx2"), allow(dead_code))]
mod portable {
    use super::*;

    /// The entry with the key of `hash`.
    #[inline(always)]
    pub fn find(bucket: &[AtomicU64; WAYS], hash: u64) -> Option<u64> {
        bucket.iter().map(|slot| slot.load(Relaxed)).find(|&e| has_key(e, hash))
    }

    /// The place for a new entry: that of the same key, or else the one worth
    /// least, by its depth and by how many searches ago it was written.
    #[inline(always)]
    pub fn victim(bucket: &[AtomicU64; WAYS], hash: u64, age: u64) -> &AtomicU64 {
        let mut victim = &bucket[0];
        let mut lowest = i32::MAX;
        for slot in bucket {
            let e = slot.load(Relaxed);
            if has_key(e, hash) {
                return slot;
            }
            let staleness = (age + AGES - (e >> AGE_SHIFT) % AGES) % AGES;
            let worth = (e >> DEPTH_SHIFT & 127) as i32 - 4 * staleness as i32;
            if worth < lowest {
                lowest = worth;
                victim = slot;
            }
        }
        victim
    }
}

/// A bucket at once. Which of the four entries it is, no processor can guess:
/// with a branch for each of them a tenth of all wrong guesses were here.
#[cfg(all(target_arch = "x86_64", target_feature = "avx2"))]
mod avx2 {
    use super::*;
    use core::arch::asm;
    use core::arch::x86_64::*;

    /// Names what it needs, as the tests in the documentation are built without
    /// AVX2 and could not take the assembly in.
    #[inline]
    #[target_feature(enable = "avx2")]
    fn load(bucket: &[AtomicU64; WAYS]) -> __m256i {
        let entries;
        // SAFETY: reads the 32 bytes of the bucket and nothing else. Other
        // threads may write them meanwhile. It does not matter whether each
        // entry is then read whole: `find` loads its entry again and checks it,
        // and for `victim` any place in the bucket will do.
        unsafe {
            asm!("vmovdqu {}, ymmword ptr [{}]", out(ymm_reg) entries, in(reg) bucket, options(pure, readonly, nostack, preserves_flags));
        }
        entries
    }

    /// All ones where an entry has the key of `hash`.
    #[inline(always)]
    fn same_key(entries: __m256i, hash: u64) -> __m256i {
        // SAFETY: AVX2 is on in this module.
        unsafe {
            _mm256_cmpeq_epi64(
                _mm256_srli_epi64::<{ KEY_SHIFT as i32 }>(entries),
                _mm256_set1_epi64x((hash << KEY_SHIFT >> KEY_SHIFT) as i64),
            )
        }
    }

    #[inline(always)]
    pub fn find(bucket: &[AtomicU64; WAYS], hash: u64) -> Option<u64> {
        // SAFETY: AVX2 is on in this module.
        let same = unsafe { _mm256_movemask_pd(_mm256_castsi256_pd(same_key(load(bucket), hash))) };
        if same == 0 {
            return None;
        }
        let e = bucket[same.trailing_zeros() as usize % WAYS].load(Relaxed);
        // Another thread may have written another entry since.
        has_key(e, hash).then_some(e)
    }

    #[inline(always)]
    pub fn victim(bucket: &[AtomicU64; WAYS], hash: u64, age: u64) -> &AtomicU64 {
        // SAFETY: AVX2 is on in this module.
        let place = unsafe {
            let entries = load(bucket);
            let all = |x: u64| _mm256_set1_epi64x(x as i64);
            let staleness =
                _mm256_and_si256(_mm256_sub_epi64(all(age), _mm256_srli_epi64::<{ AGE_SHIFT as i32 }>(entries)), all(AGES - 1));
            let depth = _mm256_and_si256(_mm256_srli_epi64::<{ DEPTH_SHIFT as i32 }>(entries), all(127));
            let worth = _mm256_sub_epi64(depth, _mm256_slli_epi64::<2>(staleness));
            // An entry of the same key is worth less than any other. The lowest
            // two bits are the place, so that of equals the first is taken.
            let same = same_key(entries, hash);
            let worth = _mm256_andnot_si256(same, _mm256_slli_epi64::<2>(worth));
            let worth = _mm256_add_epi64(worth, _mm256_slli_epi64::<12>(same));
            let worth = _mm256_add_epi64(worth, _mm256_setr_epi64x(0, 1, 2, 3));
            // All that counts is in the lower half of each.
            let least = _mm_min_epi32(_mm256_castsi256_si128(worth), _mm256_extracti128_si256::<1>(worth));
            _mm_cvtsi128_si32(_mm_min_epi32(least, _mm_unpackhi_epi64(least, least)))
        };
        &bucket[place as usize % WAYS]
    }
}

/// Whether an entry has the key of `hash`.
#[inline(always)]
fn has_key(e: u64, hash: u64) -> bool {
    (e ^ hash << KEY_SHIFT) >> KEY_SHIFT == 0
}

pub struct Table {
    /// Never empty.
    buckets: Vec<Bucket, HugePages>,
    age: AtomicU64,
    /// Goes into every hash, see `keep_apart`.
    kind: u64,
    /// Whether anything may have been stored since the table was empty.
    used: AtomicBool,
}

/// Random access to a table on 4 KiB pages misses the address translation
/// caches nearly every time, which costs more than the cache miss itself. The
/// request for huge pages has to come before the first touch, so the memory
/// comes straight from the system.
#[cfg(all(target_os = "linux", target_pointer_width = "64"))]
mod huge_pages {
    use core::ffi::c_void;
    use core::ptr::NonNull;
    use std::alloc::{AllocError, Allocator, Layout};

    const HUGE_PAGE: usize = 2 << 20;

    unsafe extern "C" {
        fn mmap(addr: *mut c_void, len: usize, prot: i32, flags: i32, fd: i32, offset: i64) -> *mut c_void;
        fn munmap(addr: *mut c_void, len: usize) -> i32;
        fn madvise(addr: *mut c_void, len: usize, advice: i32) -> i32;
    }

    /// Gives every allocation its own mapping, on huge pages if there are any.
    pub struct HugePages;

    // SAFETY: a block is a mapping of at least the size asked for, aligned to
    // a huge page, and nothing but `deallocate` unmaps it.
    unsafe impl Allocator for HugePages {
        fn allocate(&self, layout: Layout) -> Result<NonNull<[u8]>, AllocError> {
            const READ_WRITE: i32 = 1 | 2;
            const PRIVATE_ANONYMOUS: i32 = 0x02 | 0x20;
            const HUGEPAGE: i32 = 14;
            if layout.align() > HUGE_PAGE {
                return Err(AllocError);
            }
            let bytes = layout.size().next_multiple_of(4096);
            // SAFETY: asks for fresh memory, gives back the ends that were
            // only needed for the alignment, and advises on what is left. If
            // the advice is not taken, ordinary pages do. The sum cannot
            // overflow because a layout has at most isize::MAX bytes.
            unsafe {
                let start = mmap(core::ptr::null_mut(), bytes + HUGE_PAGE, READ_WRITE, PRIVATE_ANONYMOUS, -1, 0);
                if start.addr() == usize::MAX {
                    return Err(AllocError);
                }
                let before = start.addr().next_multiple_of(HUGE_PAGE) - start.addr();
                let aligned = start.byte_add(before);
                if before > 0 {
                    munmap(start, before);
                }
                if HUGE_PAGE > before {
                    munmap(aligned.byte_add(bytes), HUGE_PAGE - before);
                }
                madvise(aligned, bytes, HUGEPAGE);
                let start = NonNull::new(aligned.cast()).ok_or(AllocError)?;
                Ok(NonNull::slice_from_raw_parts(start, bytes))
            }
        }

        unsafe fn deallocate(&self, start: NonNull<u8>, layout: Layout) {
            // SAFETY: the caller vouches for the block; the system rounds its
            // size up to whole pages as `allocate` did.
            unsafe { munmap(start.as_ptr().cast(), layout.size()) };
        }
    }
}

/// Asks for the cache line in which `place` begins.
#[inline(always)]
pub fn prefetch<T>(place: &T) {
    cfg_select! {
        target_arch = "x86_64" => {
            use core::arch::x86_64::{_MM_HINT_T0, _mm_prefetch};
            // SAFETY: SSE is part of the x86-64 baseline.
            unsafe { _mm_prefetch::<_MM_HINT_T0>(core::ptr::from_ref(place).cast()) };
        }
        _ => { let _ = place; }
    }
}

impl Table {
    /// Allocates a table of `kb` KiB, at least one.
    pub fn new(kb: usize) -> Result<Table, TryReserveError> {
        let len = kb.max(1).saturating_mul(1 << 10) / size_of::<Bucket>();
        let mut buckets = Vec::new_in(HugePages);
        buckets.try_reserve_exact(len)?;
        // The system hands out memory when it is first touched, and may have to
        // tidy up for a huge page first. Filling the table here keeps that off
        // the clock of the first search.
        buckets.resize_with(len, Bucket::default);
        Ok(Table { buckets, age: AtomicU64::new(0), kind: 0, used: AtomicBool::new(false) })
    }

    /// Empties the table, on several threads when it is large.
    pub fn clear(&mut self) {
        /// Below this a thread costs more than it saves.
        const PART: usize = (64 << 20) / size_of::<Bucket>();
        if !core::mem::take(self.used.get_mut()) {
            return;
        }
        // Otherwise a new game depends on how many searches came before it: an
        // empty slot has age 0, so the age decides whether it is filled before
        // an old entry is replaced.
        *self.age.get_mut() = 0;
        let wipe = |part: &mut [Bucket]| part.fill_with(Bucket::default);
        if self.buckets.len() <= PART {
            return wipe(&mut self.buckets);
        }
        let part = self.buckets.len().div_ceil(8).max(PART);
        std::thread::scope(|scope| {
            for part in self.buckets.chunks_mut(part) {
                scope.spawn(move || wipe(part));
            }
        });
    }

    /// Marks everything stored so far as older than what comes next. To be
    /// called before every search, after any `clear`: from here on the table
    /// counts as used, and the next `clear` empties it.
    pub fn next_age(&self) {
        self.used.store(true, Relaxed);
        self.age.store((self.age.load(Relaxed) + 1) % AGES, Relaxed);
    }

    /// Before a search whose scores do not compare with those of another kind: it finds only what
    /// searches of its own `kind` have stored. The rest stays for them.
    pub fn keep_apart(&mut self, kind: u64) {
        self.kind = kind.wrapping_mul(0x9E37_79B9_7F4A_7C15);
    }

    #[inline(always)]
    fn bucket(&self, hash: u64) -> &[AtomicU64; WAYS] {
        let index = crate::hash::scale(hash, self.buckets.len());
        // SAFETY: `index < len` because `hash / 2^64 < 1` and `len > 0`.
        unsafe { &self.buckets.get_unchecked(index).0 }
    }

    #[inline(always)]
    pub fn prefetch(&self, hash: u64) {
        prefetch(self.bucket(hash ^ self.kind));
    }

    #[inline(always)]
    pub fn probe(&self, hash: u64, ply: usize) -> Option<Entry> {
        let hash = hash ^ self.kind;
        let e = find(self.bucket(hash), hash)?;
        let bound = (e >> 28) as u8 & 3;
        if bound == 0 {
            return None;
        }
        Some(Entry {
            score: from_table((e >> 7 & 0x3FFF) as i32 - 8192, ply),
            depth: (e >> DEPTH_SHIFT & 127) as i32,
            // SAFETY: 1, 2 and 3 are the bounds. A `match` became a jump
            // through a table, which is often guessed wrong.
            bound: unsafe { core::mem::transmute::<u8, Bound>(bound) },
            best: (e & 127) as usize,
        })
    }

    #[inline(always)]
    pub fn store(&self, hash: u64, ply: usize, entry: Entry) {
        const NONE: u64 = NO_MOVE as u64;
        let hash = hash ^ self.kind;
        let age = self.age.load(Relaxed);
        let victim = victim(self.bucket(hash), hash, age);
        // Without a best move the one from before is kept.
        let old = victim.load(Relaxed);
        let before = select_unpredictable(has_key(old, hash), old & 127, NONE);
        let best = entry.best.min(NO_MOVE) as u64;
        let best = select_unpredictable(best == NONE, before, best);
        let score = (to_table(entry.score, ply) + 8192) as u64 & 0x3FFF;
        let depth = entry.depth.clamp(0, MAX_DEPTH) as u64;
        victim.store(
            hash << KEY_SHIFT | age << AGE_SHIFT | (entry.bound as u64) << 28 | depth << DEPTH_SHIFT | score << 7 | best,
            Relaxed,
        );
    }

    /// Share of the first thousand entries written since the last
    /// `next_age`, in thousandths.
    pub fn permille_used(&self) -> usize {
        let age = self.age.load(Relaxed);
        let sample = &self.buckets[..self.buckets.len().min(1000 / WAYS)];
        let used = sample
            .iter()
            .flat_map(|b| &b.0)
            .map(|e| e.load(Relaxed))
            .filter(|e| e >> 28 & 3 != 0 && (e >> AGE_SHIFT) % AGES == age)
            .count();
        used * 1000 / (sample.len() * WAYS)
    }
}

/// Decisive scores and wins by method count plies from the root; in the table
/// they count from the node, so that they stay true at any other ply.
#[inline(always)]
fn to_table(score: i32, ply: usize) -> i32 {
    debug_assert!(ply <= MAX_PLY);
    let there = score + per_ply(score) * ply as i32;
    // A bound can come from another ply; no estimate may look like a proof.
    if is_decisive(score) { there } else { there.clamp(-EVAL_LIMIT, EVAL_LIMIT) }
}

#[inline(always)]
fn from_table(score: i32, ply: usize) -> i32 {
    score - per_ply(score) * ply as i32
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::score::WIN;

    #[test]
    fn entries_round_trip() {
        let t = Table::new(64).unwrap();
        let mut hash = 0x1234_5678_9ABC_DEF1u64;
        for i in 0..2000i32 {
            hash = hash.wrapping_mul(0x9E37_79B9_7F4A_7C15) ^ hash >> 29;
            let bound = [Bound::Upper, Bound::Lower, Bound::Exact][i as usize % 3];
            let entry = Entry { score: i * 13 % 12801 - 6400, depth: i % 128, bound, best: i as usize % 127 };
            t.store(hash, 5, entry);
            assert_eq!(t.probe(hash, 5), Some(entry));
            assert_eq!(t.probe(hash ^ 1, 5), None);
        }
    }

    #[test]
    fn decisive_scores_are_relative_to_the_node() {
        let t = Table::new(64).unwrap();
        for sign in [1, -1] {
            let entry = Entry { score: sign * (WIN - 20), depth: 3, bound: Bound::Exact, best: 0 };
            t.store(42, 10, entry);
            assert_eq!(t.probe(42, 4).unwrap().score, sign * (WIN - 14));
            // A win by method loses more than a point a ply, an estimate none.
            t.store(43, 10, Entry { score: sign * 4000, ..entry });
            assert_eq!(t.probe(43, 4).unwrap().score, sign * (4000 + 6 * per_ply(4000)));
            t.store(44, 10, Entry { score: sign * 300, ..entry });
            assert_eq!(t.probe(44, 4).unwrap().score, sign * 300);
        }
    }

    #[cfg(all(target_arch = "x86_64", target_feature = "avx2"))]
    #[test]
    fn vectors_find_what_the_portable_code_finds() {
        let mut state = 1u64;
        let mut random = |below: u64| {
            state = state.wrapping_mul(0x5851_F42D_4C95_7F2D).wrapping_add(0x1405_7B7E_F767_814F);
            (state >> 33) % below
        };
        for _ in 0..1_000_000 {
            // Few keys, depths and ages, so that there are equals; some slots
            // are empty. No two entries of a bucket have the same key.
            let bucket: [AtomicU64; WAYS] = core::array::from_fn(|i| {
                let key = (random(2) << 29 | random(2) << 2 | i as u64) << KEY_SHIFT;
                let depth = [0, 1, 2, 3, 64, 127][random(6) as usize] << DEPTH_SHIFT;
                AtomicU64::new(if random(4) == 0 {
                    0
                } else {
                    key | random(AGES) << AGE_SHIFT | 3 << 28 | depth | random(1 << DEPTH_SHIFT)
                })
            });
            let hash = random(4) << 40 | random(2) << 29 | random(8);
            assert_eq!(avx2::find(&bucket, hash), portable::find(&bucket, hash));
            let age = random(AGES);
            assert!(core::ptr::eq(avx2::victim(&bucket, hash, age), portable::victim(&bucket, hash, age)));
        }
    }

    /// A table that was cleared fills its empty slots first, as a new one
    /// does, however many searches came before.
    #[test]
    fn clear_resets_the_age() {
        let mut t = Table::new(1).unwrap();
        for _ in 1..AGES {
            t.next_age();
        }
        t.clear();
        t.next_age();
        let entry = Entry { score: 0, depth: 0, bound: Bound::Exact, best: 0 };
        // Two hashes of one bucket.
        t.store(1, 0, entry);
        t.store(2, 0, entry);
        assert_eq!(t.probe(1, 0), Some(entry));
    }

    /// Every kind of search has its own entry for a position, and keeps it while others search.
    #[test]
    fn kinds_of_search_find_only_their_own() {
        let mut t = Table::new(64).unwrap();
        let entry = |kind| Entry { score: kind as i32, depth: 3, bound: Bound::Exact, best: 9 };
        for kind in 0..4 {
            t.keep_apart(kind);
            assert_eq!(t.probe(7, 0), None);
            t.store(7, 0, entry(kind));
        }
        for kind in 0..4 {
            t.keep_apart(kind);
            assert_eq!(t.probe(7, 0), Some(entry(kind)));
        }
    }

    #[test]
    fn a_missing_move_keeps_the_old_one() {
        let mut t = Table::new(64).unwrap();
        t.next_age();
        let entry = Entry { score: 1, depth: 3, bound: Bound::Exact, best: 9 };
        t.store(7, 0, entry);
        t.store(7, 0, Entry { best: NO_MOVE, bound: Bound::Upper, ..entry });
        assert_eq!(t.probe(7, 0).unwrap().best, 9);
        t.clear();
        assert_eq!(t.probe(7, 0), None);
    }
}
