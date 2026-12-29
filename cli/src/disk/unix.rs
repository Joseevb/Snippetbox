// Walk each component through a pinned directory descriptor. Never follow a
// symlink, including after the user has spent time reviewing the plan.
use super::State;
use crate::{Result, blocked, manifest::fold};
use rustix::fs::{self, AtFlags, Dir, FileType, Mode, OFlags, RenameFlags};
use rustix::io::Errno;
use std::{fs::File, io::Read};

const FLAGS: OFlags = OFlags::CLOEXEC
    .union(OFlags::NOFOLLOW)
    .union(OFlags::RDONLY);
pub type Root = File;
pub fn open_root(path: &std::path::Path) -> Result<Root> {
    Ok(File::open(path)?)
}

pub(super) fn exact(dir: &File, name: &str) -> Result<()> {
    let key = fold(name);
    for entry in Dir::read_from(dir)? {
        let entry = entry?;
        if let Ok(other) = entry.file_name().to_str()
            && other != name
            && fold(other) == key
        {
            return Err(blocked(format!("Name collides with {other:?}")));
        }
    }
    Ok(())
}

pub(super) fn parent<'a>(root: &File, path: &'a str) -> Result<Option<(File, &'a str)>> {
    let mut dir = root.try_clone()?;
    let mut parts = path.split('/');
    let name = parts.next_back().ok_or_else(|| blocked("Empty path"))?;
    for part in parts {
        exact(&dir, part)?;
        match fs::openat(&dir, part, FLAGS | OFlags::DIRECTORY, Mode::empty()) {
            Ok(fd) => dir = fd.into(),
            Err(Errno::NOENT) => return Ok(None),
            Err(e) => return Err(e.into()),
        }
    }
    exact(&dir, name)?;
    Ok(Some((dir, name)))
}
pub(super) fn state(dir: &File, name: &str) -> Result<State> {
    let stat = match fs::statat(dir, name, AtFlags::SYMLINK_NOFOLLOW) {
        Ok(s) => s,
        Err(Errno::NOENT) => return Ok(State::Absent),
        Err(e) => return Err(e.into()),
    };
    match FileType::from_raw_mode(stat.st_mode) {
        FileType::Directory => Ok(State::Directory),
        FileType::RegularFile => {
            let file = File::from(fs::openat(
                dir,
                name,
                FLAGS | OFlags::NONBLOCK,
                Mode::empty(),
            )?);
            let meta = fs::fstat(&file)?;
            if !FileType::from_raw_mode(meta.st_mode).is_file() {
                return Err(blocked("File changed type"));
            }
            let mut bytes = Vec::new();
            file.take(2_000_001).read_to_end(&mut bytes)?;
            if bytes.len() > 2_000_000 {
                return Err(blocked("Local file exceeds preview limit"));
            }
            Ok(State::Regular {
                bytes,
                mode: (meta.st_mode & 0o777) as _,
                ino: meta.st_ino,
                dev: meta.st_dev as _,
            })
        }
        _ => Err(blocked(format!("Refusing link or special file {name:?}"))),
    }
}
pub(super) fn move_new(dir: &File, from: &str, to: &str) -> Result<()> {
    fs::renameat_with(dir, from, dir, to, RenameFlags::NOREPLACE)?;
    Ok(())
}

pub(super) fn mkdir(dir: &File, name: &str) -> Result<()> {
    fs::mkdirat(dir, name, Mode::from_raw_mode(0o755))?;
    Ok(())
}
pub(super) fn remove(dir: &File, name: &str) -> Result<()> {
    fs::unlinkat(dir, name, AtFlags::empty())?;
    Ok(())
}
pub(super) fn create(dir: &File, name: &str) -> Result<File> {
    Ok(File::from(fs::openat(
        dir,
        name,
        OFlags::CREATE | OFlags::EXCL | OFlags::WRONLY | OFlags::NOFOLLOW | OFlags::CLOEXEC,
        Mode::from_raw_mode(0o600),
    )?))
}
pub(super) fn permissions(file: &File, mode: u32) -> Result<()> {
    fs::fchmod(file, Mode::from_raw_mode(mode as _))?;
    Ok(())
}
