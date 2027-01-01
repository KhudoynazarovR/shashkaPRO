//! Read-only view of a whole file: memory-mapped on 64-bit Unix, read elsewhere.

use std::fs::File;
use std::io;
use std::path::Path;

#[cfg(all(unix, target_pointer_width = "64"))]
pub struct Map {
    start: *mut core::ffi::c_void,
    len: usize,
}

// SAFETY: nothing writes to the mapping.
#[cfg(all(unix, target_pointer_width = "64"))]
unsafe impl Send for Map {}
// SAFETY: as above.
#[cfg(all(unix, target_pointer_width = "64"))]
unsafe impl Sync for Map {}

#[cfg(all(unix, target_pointer_width = "64"))]
unsafe extern "C" {
    fn mmap(addr: *mut core::ffi::c_void, len: usize, prot: i32, flags: i32, fd: i32, offset: i64) -> *mut core::ffi::c_void;
    fn munmap(addr: *mut core::ffi::c_void, len: usize) -> i32;
}

#[cfg(all(unix, target_pointer_width = "64"))]
impl Map {
    pub fn open(path: &Path) -> io::Result<Map> {
        use std::os::fd::AsRawFd;
        const PROT_READ: i32 = 1;
        const MAP_SHARED: i32 = 1;
        let file = File::open(path)?;
        let len = usize::try_from(file.metadata()?.len()).map_err(io::Error::other)?;
        if len == 0 {
            return Err(io::ErrorKind::UnexpectedEof.into());
        }
        // SAFETY: a fresh read-only mapping of an open file.
        let start = unsafe { mmap(core::ptr::null_mut(), len, PROT_READ, MAP_SHARED, file.as_raw_fd(), 0) };
        if start.addr() == usize::MAX {
            return Err(io::Error::last_os_error());
        }
        Ok(Map { start, len })
    }

    /// The file must not be truncated while it is mapped; the builder only
    /// ever replaces table files by renaming.
    pub fn bytes(&self) -> &[u8] {
        // SAFETY: the mapping is readable and `len` bytes long until drop.
        unsafe { core::slice::from_raw_parts(self.start.cast(), self.len) }
    }
}

#[cfg(all(unix, target_pointer_width = "64"))]
impl Drop for Map {
    fn drop(&mut self) {
        // SAFETY: mapped in `open` with this length, and nobody can hold a
        // borrow of it any more.
        unsafe { munmap(self.start, self.len) };
    }
}

#[cfg(not(all(unix, target_pointer_width = "64")))]
pub struct Map(Vec<u8>);

#[cfg(not(all(unix, target_pointer_width = "64")))]
impl Map {
    pub fn open(path: &Path) -> io::Result<Map> {
        use std::io::Read;
        let mut bytes = Vec::new();
        File::open(path)?.read_to_end(&mut bytes)?;
        Ok(Map(bytes))
    }

    pub fn bytes(&self) -> &[u8] {
        &self.0
    }
}
