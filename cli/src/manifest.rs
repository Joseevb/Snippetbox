use crate::{Error, Result, blocked, plan::prompt};
use serde::Deserialize;
use std::collections::{BTreeMap, HashMap};
use unicode_normalization::UnicodeNormalization;
use uuid::Uuid;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Manifest {
    schema_version: u32,
    id: Uuid,
    revision: String,
    #[serde(flatten)]
    payload: Payload,
}
#[derive(Deserialize)]
#[serde(tag = "kind", rename_all = "lowercase")]
enum Payload {
    Tree { entries: Vec<Entry> },
    Single { code: String },
}
#[derive(Deserialize)]
struct Entry {
    path: String,
    content: serde_json::Value,
}
pub type Tree = BTreeMap<String, Option<String>>;

pub fn fold(path: &str) -> String {
    path.nfkc().flat_map(char::to_lowercase).collect()
}
pub fn check(path: &str) -> Result<()> {
    if path.encode_utf16().count() > 1024 || path.len() > 4095 || path.split('/').count() > 32 {
        return Err(blocked("Path too long or deep"));
    }
    for part in path.split('/') {
        let key = fold(part);
        let stem = key.split('.').next().unwrap_or_default().trim_end();
        let device = matches!(stem, "con" | "nul" | "aux" | "prn" | "conin$" | "conout$")
            || ["com", "lpt"].iter().any(|prefix| {
                stem.strip_prefix(prefix)
                    .is_some_and(|s| s.len() == 1 && s.as_bytes()[0].is_ascii_digit())
            });
        if device
            || part.len() > 255
            || key.is_empty()
            || key.trim() != key
            || key.ends_with('.')
            || matches!(key.as_str(), ".git" | "git~1")
            || key.chars().any(|c| {
                c.is_control()
                    || "\\/:*?\"<>|".contains(c)
                    || matches!(c,'\u{202a}'..='\u{202e}'|'\u{2066}'..='\u{2069}')
            })
        {
            return Err(blocked(format!("Unsafe path {path:?}")));
        }
    }
    Ok(())
}
pub fn sensitive(path: &str) -> bool {
    fold(path).split('/').any(|p| {
        p.starts_with(".env")
            || matches!(
                p,
                ".github"
                    | ".gitlab-ci.yml"
                    | ".gitmodules"
                    | ".gitattributes"
                    | ".ssh"
                    | "hooks"
                    | ".husky"
                    | ".npmrc"
                    | ".cargo"
                    | ".vscode"
                    | ".gitconfig"
            )
    })
}
impl Manifest {
    pub fn validate(
        self,
        id: Uuid,
        revision: Option<&str>,
        file: Option<String>,
        interactive: bool,
    ) -> Result<Tree> {
        if self.schema_version != 1
            || self.id != id
            || self.revision.is_empty()
            || revision.is_some_and(|v| v != self.revision)
        {
            return Err(Error::Unavailable(
                "Unexpected manifest version, identity or revision".into(),
            ));
        }
        let entries = match self.payload {
            Payload::Tree { entries } => {
                if file.is_some() {
                    return Err(Error::Usage(
                        "--file applies only to single snippets".into(),
                    ));
                }
                entries
            }
            Payload::Single { code } => {
                if code.is_empty() || code.encode_utf16().count() > 100_000 {
                    return Err(blocked("Invalid single snippet length"));
                }
                let path = match file {
                    Some(p) => p,
                    None if interactive => prompt("Relative filename: ")?,
                    None => return Err(Error::Usage("Single snippet requires --file".into())),
                };
                // Only user-entered single-file destinations accept Windows separators.
                #[cfg(windows)]
                let path = path.replace('\\', "/");
                vec![Entry {
                    path,
                    content: code.into(),
                }]
            }
        };
        if entries.is_empty() || entries.len() > 500 {
            return Err(blocked("Invalid entry count"));
        }
        let mut tree = Tree::new();
        let mut bytes = 0;
        for Entry { path, content } in entries {
            check(&path)?;
            let data = match content {
                serde_json::Value::Null => None,
                serde_json::Value::String(s) if !s.contains('\0') => {
                    bytes += s.len();
                    Some(s)
                }
                _ => return Err(blocked("Invalid text content")),
            };
            if bytes > 2_000_000 || tree.insert(path, data).is_some() {
                return Err(blocked("Duplicate path or excessive content"));
            }
        }
        validate_tree(tree)
    }
}

pub fn validate_tree(mut tree: Tree) -> Result<Tree> {
    let mut names = HashMap::new();
    for path in tree.keys().cloned().collect::<Vec<_>>() {
        let mut p = path.as_str();
        loop {
            if names
                .insert(fold(p), p.to_owned())
                .is_some_and(|old| old != p)
            {
                return Err(blocked("Case or Unicode path collision"));
            }
            let Some((parent, _)) = p.rsplit_once('/') else {
                break;
            };
            if tree.entry(parent.to_owned()).or_default().is_some() {
                return Err(blocked("File used as a directory"));
            }
            p = parent;
        }
    }
    if tree.len() > 500 {
        return Err(blocked("Too many entries including implied directories"));
    }
    Ok(tree)
}
