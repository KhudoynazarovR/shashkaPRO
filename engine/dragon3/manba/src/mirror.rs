//! Boards without men, and their mirrors.
//!
//! Kings go both ways, so without men the rules do not know up from down: the
//! mirror of the main road a1-h8 and that of the other long diagonal turn legal
//! moves into legal moves. With the board as it is and the turn by 180 degrees
//! they are a group of four, and all four images of a board last equally long.
//! Within five plies of three kings against one, a third of all boards are
//! mirrors of others. The search looks at one of them, the first, for all four.
//!
//! A network that was never told says four different things about the four, but
//! its errors are much the same: their mean is only a tenth nearer the truth.

use crate::bitboard::{Bits, square};
use crate::board::Board;
use crate::moves::{MAX_MOVES, Move, MoveList};

/// Where a mirror takes every square. Twice the same leads back.
type Mirror = [u8; 32];

const MIRRORS: [Mirror; 4] = {
    let mut mirrors = [[0; 32]; 4];
    let mut rank = 0;
    while rank < 8 {
        let mut file = rank & 1;
        while file < 8 {
            let s = square(file, rank) as usize;
            mirrors[0][s] = s as u8;
            mirrors[1][s] = square(rank, file) as u8;
            mirrors[2][s] = square(7 - rank, 7 - file) as u8;
            mirrors[3][s] = square(7 - file, 7 - rank) as u8;
            file += 2;
        }
        rank += 1;
    }
    mirrors
};

#[inline(always)]
fn image(pieces: u32, mirror: &Mirror) -> u32 {
    Bits(pieces).fold(0, |image, s| image | 1 << mirror[s as usize])
}

/// The first of the four images of a board without men, and the mirror that
/// leads there.
#[inline]
fn first(b: &Board) -> (Board, &'static Mirror) {
    debug_assert!(b.occupied() == b.kings);
    let images = MIRRORS.iter().map(|mirror| ((image(b.white, mirror), image(b.black, mirror)), mirror));
    let ((white, black), mirror) = images.min_by_key(|&(pieces, _)| pieces).expect("four images");
    (Board { white, black, kings: white | black }, mirror)
}

/// The first image alone.
#[inline]
pub fn first_image(b: &Board) -> Board {
    first(b).0
}

/// Every move of `b` as it looks in the first image.
fn seen<'a>(b: &Board, list: &'a MoveList) -> impl Iterator<Item = u16> + Clone + use<'a> {
    let mirror = first(b).1;
    let place = |s: u32| mirror[s as usize] as u16;
    list.iter().map(move |m: &Move| place(m.from()) << 5 | place(m.to()))
}

/// A number for a move of `b` that is the same in all four images: how many of
/// the others come before it in the first.
#[inline(never)]
pub fn number(b: &Board, list: &MoveList, index: usize) -> usize {
    let seen = seen(b, list);
    seen.clone().nth(index).map_or(usize::MAX, |this| seen.filter(|&other| other < this).count())
}

/// The move of `b` with this number: its index in the list, or one past the end.
#[inline(never)]
pub fn index(b: &Board, list: &MoveList, number: usize) -> usize {
    let seen = seen(b, list);
    if number >= list.len() {
        return list.len();
    }
    let mut sorted = [u16::MAX; MAX_MOVES];
    sorted.iter_mut().zip(seen.clone()).for_each(|(place, this)| *place = this);
    let this = *sorted[..list.len()].select_nth_unstable(number).1;
    seen.clone().position(|other| other == this).unwrap_or(list.len())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::board::White;
    use crate::movegen::{captures, quiets};

    fn boards() -> impl Iterator<Item = Board> {
        let mut state = 1u32;
        let mut next = move || {
            state = state.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
            1u32 << (state >> 27)
        };
        std::iter::repeat_with(move || (next() | next() | next(), next()))
            .take(5_000)
            .filter_map(|(white, black)| (white & black == 0).then_some(Board { white, black, kings: white | black }))
    }

    #[test]
    fn the_images_of_a_board_have_the_same_moves() {
        for b in boards() {
            let list = |b: &Board| {
                let mut list = MoveList::new();
                if !captures::<White>(b, &mut list) {
                    quiets::<White>(b, &mut list);
                }
                list
            };
            let own = list(&b);
            for mirror in &MIRRORS {
                let other = Board { white: image(b.white, mirror), black: image(b.black, mirror), kings: image(b.kings, mirror) };
                assert_eq!(first_image(&other), first_image(&b));
                let theirs = list(&other);
                assert_eq!(theirs.len(), own.len());
                for i in (0..own.len()).filter(|&i| !own[i].is_capture()) {
                    let j = index(&other, &theirs, number(&b, &own, i));
                    // A board that is its own mirror has two moves that are one.
                    let after = [b.make::<White>(own[i]), other.make::<White>(theirs[j])];
                    assert_eq!(first_image(&after[0]), first_image(&after[1]));
                }
                assert!(index(&other, &theirs, theirs.len()) == theirs.len());
            }
        }
    }
}
