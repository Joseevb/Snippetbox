// Keep directory handles open without delete sharing while resolving descendants.
// Never traverse junctions, symbolic links or 8.3 aliases supplied by a manifest.
use super::State;
use crate::{Result, blocked, manifest::fold};
use std::{
    fs::{self, File, OpenOptions},
    io::{ErrorKind, Read},
    os::windows::fs::{MetadataExt, OpenOptionsExt},
    path::{Path, PathBuf},
};
use windows_sys::Win32::Storage::FileSystem::{
    FILE_ATTRIBUTE_REPARSE_POINT, FILE_FLAG_BACKUP_SEMANTICS, FILE_FLAG_OPEN_REPARSE_POINT,
    FILE_SHARE_READ, FILE_SHARE_WRITE,
};

pub struct Root {
    path: PathBuf,
    guards: Vec<File>,
}

fn open(path: &Path, share: u32) -> Result<Option<File>> {
    let file = match OpenOptions::new()
        .read(true)
        .share_mode(share)
        .custom_flags(FILE_FLAG_BACKUP_SEMANTICS | FILE_FLAG_OPEN_REPARSE_POINT)
        .open(path)
    {
        Ok(file) => file,
        Err(e) if e.kind() == ErrorKind::NotFound => return Ok(None),
        Err(e) => return Err(blocked(e.to_string())),
    };
    if file.metadata()?.file_attributes() & FILE_ATTRIBUTE_REPARSE_POINT != 0 {
        return Err(blocked(format!("Refusing reparse point {path:?}")));
    }
    Ok(Some(file))
}

// Renames need write sharing on the parent. Keep delete sharing disabled.
pub fn open_root(path: &Path) -> Result<Root> {
    let path = path.canonicalize()?;
    let guard = open(&path, FILE_SHARE_READ | FILE_SHARE_WRITE)?
        .ok_or_else(|| blocked("Missing project directory"))?;
    Ok(Root {
        path,
        guards: vec![guard],
    })
}

pub(super) fn exact(dir: &Root, name: &str) -> Result<()> {
    let key = fold(name);
    let mut matched = false;
    for entry in fs::read_dir(&dir.path)? {
        let other = entry?.file_name();
        if other == name {
            matched = true;
        } else if fold(&other.to_string_lossy()) == key {
            return Err(blocked(format!("Name collides with {other:?}")));
        }
    }
    if !matched {
        match fs::symlink_metadata(dir.path.join(name)) {
            Err(e) if e.kind() == ErrorKind::NotFound => {}
            Err(e) => return Err(blocked(e.to_string())),
            Ok(_) => return Err(blocked(format!("Refusing alternate filename {name:?}"))),
        }
    }
    Ok(())
}

pub(super) fn parent<'a>(root: &Root, path: &'a str) -> Result<Option<(Root, &'a str)>> {
    let mut dir = Root {
        path: root.path.clone(),
        guards: vec![root.guards[0].try_clone()?],
    };
    let mut parts = path.split('/');
    let name = parts.next_back().ok_or_else(|| blocked("Empty path"))?;
    for part in parts {
        exact(&dir, part)?;
        dir.path.push(part);
        let Some(file) = open(&dir.path, FILE_SHARE_READ | FILE_SHARE_WRITE)? else {
            return Ok(None);
        };
        if !file.metadata()?.is_dir() {
            return Err(blocked("Expected a directory"));
        }
        dir.guards.push(file);
    }
    exact(&dir, name)?;
    Ok(Some((dir, name)))
}

pub(super) fn state(dir: &Root, name: &str) -> Result<State> {
    let Some(file) = open(&dir.path.join(name), FILE_SHARE_READ)? else {
        return Ok(State::Absent);
    };
    let meta = file.metadata()?;
    if meta.is_dir() {
        return Ok(State::Directory);
    }
    if !meta.is_file() || meta.len() > 2_000_000 {
        return Err(blocked(
            "Expected an ordinary file within the preview limit",
        ));
    }
    let info = winapi_util::file::information(&file)?;
    let mut bytes = Vec::new();
    file.take(2_000_001).read_to_end(&mut bytes)?;
    if bytes.len() > 2_000_000 {
        return Err(blocked("Local file exceeds preview limit"));
    }
    Ok(State::Regular {
        bytes,
        mode: meta.file_attributes(),
        ino: info.file_index(),
        dev: info.volume_serial_number(),
    })
}

pub(super) fn move_new(dir: &Root, from: &str, to: &str) -> Result<()> {
    renamore::rename_exclusive(dir.path.join(from), dir.path.join(to))?;
    Ok(())
}
pub(super) fn mkdir(dir: &Root, name: &str) -> Result<()> {
    fs::create_dir(dir.path.join(name))?;
    Ok(())
}
pub(super) fn remove(dir: &Root, name: &str) -> Result<()> {
    fs::remove_file(dir.path.join(name))?;
    Ok(())
}
pub(super) fn create(dir: &Root, name: &str) -> Result<File> {
    Ok(File::create_new(dir.path.join(name))?)
}
pub(super) fn permissions(_: &File, mode: u32) -> Result<()> {
    if mode & windows_sys::Win32::Storage::FileSystem::FILE_ATTRIBUTE_READONLY != 0 {
        return Err(blocked("Cannot replace a read-only file"));
    }
    Ok(())
}
