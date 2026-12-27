// Walk each component through a pinned directory descriptor. Never follow a
// symlink, including after the user has spent time reviewing the plan.
use crate::{Result, blocked, manifest::fold};
use rustix::fs::{self, AtFlags, Dir, FileType, Mode, OFlags, RenameFlags};
use rustix::io::Errno;
use std::{
    fs::File,
    io::{Read, Write},
};
use uuid::Uuid;

const FLAGS: OFlags = OFlags::CLOEXEC
    .union(OFlags::NOFOLLOW)
    .union(OFlags::RDONLY);
#[derive(Debug, PartialEq, Eq)]
pub enum State {
    Absent,
    Directory,
    Regular {
        bytes: Vec<u8>,
        mode: u32,
        ino: u64,
        dev: u64,
    },
}

fn exact(dir: &File, name: &str) -> Result<()> {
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

pub fn parent<'a>(root: &File, path: &'a str) -> Result<Option<(File, &'a str)>> {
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
fn state(dir: &File, name: &str) -> Result<State> {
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
                mode: meta.st_mode & 0o777,
                ino: meta.st_ino,
                dev: meta.st_dev,
            })
        }
        _ => Err(blocked(format!("Refusing link or special file {name:?}"))),
    }
}
pub fn inspect(root: &File, path: &str) -> Result<State> {
    match parent(root, path)? {
        Some((dir, name)) => state(&dir, name),
        None => Ok(State::Absent),
    }
}
fn move_new(dir: &File, from: &str, to: &str) -> Result<()> {
    fs::renameat_with(dir, from, dir, to, RenameFlags::NOREPLACE)?;
    Ok(())
}
fn temporary() -> String {
    format!(".snippetbox-{}", Uuid::new_v4())
}
struct Stage<'a> {
    dir: &'a File,
    name: String,
}
impl Drop for Stage<'_> {
    fn drop(&mut self) {
        let _ = fs::unlinkat(self.dir, self.name.as_str(), AtFlags::empty());
    }
}

pub fn install(
    root: &File,
    path: &str,
    content: Option<&str>,
    expected: &State,
    keep: Option<&str>,
) -> Result<()> {
    let (dir, name) = parent(root, path)?.ok_or_else(|| blocked("Missing parent"))?;
    if &state(&dir, name)? != expected {
        return Err(blocked("Destination changed during preview"));
    }
    let Some(text) = content else {
        fs::mkdirat(&dir, name, Mode::from_raw_mode(0o755))?;
        return Ok(());
    };
    let tmp = temporary();
    let mut file = File::from(fs::openat(
        &dir,
        tmp.as_str(),
        OFlags::CREATE | OFlags::EXCL | OFlags::WRONLY | OFlags::NOFOLLOW | OFlags::CLOEXEC,
        Mode::from_raw_mode(0o600),
    )?);
    let staged = Stage {
        dir: &dir,
        name: tmp,
    };
    file.write_all(text.as_bytes())?;
    if let State::Regular { mode, .. } = expected {
        fs::fchmod(&file, Mode::from_raw_mode(*mode))?;
    }
    file.sync_all()?;
    if *expected == State::Absent {
        return move_new(&dir, &staged.name, name);
    }
    let backup = keep.map(str::to_owned).unwrap_or_else(temporary);
    exact(&dir, &backup)?;
    move_new(&dir, name, &backup)?;
    let saved = match path.rsplit_once('/') {
        Some((base, _)) => format!("{base}/{backup}"),
        None => backup.clone(),
    };
    let result = state(&dir, &backup).and_then(|current| {
        if &current != expected {
            return Err(blocked("Local file changed"));
        }
        move_new(&dir, &staged.name, name)
    });
    if let Err(e) = result {
        if move_new(&dir, &backup, name).is_err() {
            return Err(blocked(format!(
                "Original preserved at {saved:?}. Restore manually."
            )));
        }
        return Err(e);
    }
    if keep.is_none()
        && (!matches!(state(&dir,&backup),Ok(ref s) if s==expected)
            || fs::unlinkat(&dir, backup.as_str(), AtFlags::empty()).is_err())
    {
        return Err(blocked(format!(
            "Installed file, prior copy preserved at {saved:?}"
        )));
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::os::unix::fs::symlink;
    use tempfile::tempdir;
    #[test]
    fn refuses_replaced_parent_and_concurrent_edits() {
        let dir = tempdir().unwrap();
        let root = File::open(dir.path()).unwrap();
        let folder = dir.path().join("folder");
        std::fs::create_dir(&folder).unwrap();
        let file = folder.join("file");
        std::fs::write(&file, b"old").unwrap();
        let before = inspect(&root, "folder/file").unwrap();
        std::fs::write(&file, b"other").unwrap();
        assert!(install(&root, "folder/file", Some("new"), &before, None).is_err());
        assert_eq!(std::fs::read(&file).unwrap(), b"other");
        let moved = dir.path().join("moved");
        std::fs::rename(&folder, &moved).unwrap();
        symlink(&moved, &folder).unwrap();
        assert!(install(&root, "folder/new", Some("bad"), &State::Absent, None).is_err());
        assert!(!moved.join("new").exists());
    }
}
