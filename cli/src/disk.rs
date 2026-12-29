use crate::{Result, blocked};
use std::io::Write;
use uuid::Uuid;
#[cfg(unix)]
#[path = "disk/unix.rs"]
mod platform;
#[cfg(windows)]
#[path = "disk/windows.rs"]
mod platform;
pub use platform::{Root, open_root};
use platform::{create, exact, mkdir, move_new, parent, permissions, remove, state};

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

pub fn inspect(root: &Root, path: &str) -> Result<State> {
    match parent(root, path)? {
        Some((dir, name)) => state(&dir, name),
        None => Ok(State::Absent),
    }
}
fn temporary() -> String {
    format!(".snippetbox-{}", Uuid::new_v4())
}
struct Stage<'a> {
    dir: &'a Root,
    name: String,
}
impl Drop for Stage<'_> {
    fn drop(&mut self) {
        let _ = remove(self.dir, &self.name);
    }
}

pub fn install(
    root: &Root,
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
        return mkdir(&dir, name);
    };
    let tmp = temporary();
    let mut file = create(&dir, &tmp)?;
    let staged = Stage {
        dir: &dir,
        name: tmp,
    };
    file.write_all(text.as_bytes())?;
    if let State::Regular { mode, .. } = expected {
        permissions(&file, *mode)?;
    }
    file.sync_all()?;
    drop(file);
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
            || remove(&dir, &backup).is_err())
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

    use tempfile::tempdir;
    #[test]
    fn replace_preserves_the_original_and_never_overwrites_a_backup() {
        let dir = tempdir().unwrap();
        let root = open_root(dir.path()).unwrap();
        let path = dir.path().join("file");
        let backup = dir.path().join("saved");
        std::fs::write(&path, "old").unwrap();
        std::fs::write(&backup, "occupied").unwrap();
        let before = inspect(&root, "file").unwrap();
        assert!(install(&root, "file", Some("new"), &before, Some("saved")).is_err());
        assert_eq!(std::fs::read(&backup).unwrap(), b"occupied");
        std::fs::remove_file(&backup).unwrap();
        install(&root, "file", Some("new"), &before, Some("saved")).unwrap();
        assert_eq!(std::fs::read(&backup).unwrap(), b"old");
        let after = inspect(&root, "file").unwrap();
        install(&root, "file", Some("last"), &after, None).unwrap();
        assert_eq!(std::fs::read(path).unwrap(), b"last");
        assert_eq!(std::fs::read_dir(dir.path()).unwrap().count(), 2);
    }

    #[test]
    fn refuses_replaced_parent_and_concurrent_edits() {
        let dir = tempdir().unwrap();
        let root = open_root(dir.path()).unwrap();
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
        #[cfg(unix)]
        std::os::unix::fs::symlink(&moved, &folder).unwrap();
        #[cfg(windows)]
        junction::create(&moved, &folder).unwrap();
        assert!(install(&root, "folder/new", Some("bad"), &State::Absent, None).is_err());
        assert!(!moved.join("new").exists());
    }
}
