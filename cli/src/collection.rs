use crate::{
    Error, Result,
    api::Client,
    blocked,
    manifest::{Tree, validate_tree},
    ui,
};
use uuid::Uuid;

pub fn download(api: &Client, id: Uuid, interactive: bool) -> Result<Tree> {
    let mut cursor = None;
    let mut items = Vec::new();
    loop {
        let page = api.page(None, Some(id), cursor)?;
        items.extend(page.items);
        if items.len() > 100 {
            return Err(blocked("A collection clone is limited to 100 snippets"));
        }
        let Some(next) = page.next_cursor else { break };
        if cursor.is_some_and(|last| last >= next) {
            return Err(blocked("Invalid collection cursor"));
        }
        cursor = Some(next);
    }
    if items.is_empty() {
        return Err(Error::Unavailable(
            "Collection is empty or unavailable".into(),
        ));
    }
    let mut tree = Tree::new();
    let mut bytes = 0;
    for (i, item) in items.iter().enumerate() {
        if interactive {
            ui::heading(&format!("[{}/{}] {:?}", i + 1, items.len(), item.title));
        }
        let entries = api
            .download(item.id, None)?
            .validate(item.id, None, None, interactive)?;
        merge(&mut tree, entries, &mut bytes)?;
    }
    validate_tree(tree)
}

fn merge(tree: &mut Tree, entries: Tree, bytes: &mut usize) -> Result<()> {
    for (path, data) in entries {
        if let Some(existing) = tree.get(&path) {
            if existing == &data {
                continue;
            }
            return Err(blocked(format!(
                "Collection contains different entries at {path:?}. Clone the snippets separately."
            )));
        }
        *bytes += data.as_ref().map_or(0, String::len);
        if tree.len() >= 500 || *bytes > 32_000_000 {
            return Err(blocked("Collection exceeds 500 entries or 32 MB"));
        }
        tree.insert(path, data);
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    fn file(name: &str, text: &str) -> Tree {
        Tree::from([(name.into(), Some(text.into()))])
    }
    #[test]
    fn combines_shared_parents_and_identical_files_once() {
        let mut tree = Tree::new();
        let mut bytes = 0;
        for path in ["src/a", "src/b", "src/a"] {
            merge(
                &mut tree,
                validate_tree(file(path, "text")).unwrap(),
                &mut bytes,
            )
            .unwrap();
        }
        assert_eq!(bytes, 8);
        assert_eq!(validate_tree(tree).unwrap().len(), 3);
    }
    #[test]
    fn rejects_colliding_trees_and_excessive_content() {
        let mut tree = file("src/a", "a");
        assert!(merge(&mut tree, file("src/a", "b"), &mut 0).is_err());
        assert!(merge(&mut tree, file("src/b", "b"), &mut 32_000_000).is_err());
        merge(&mut tree, file("SRC/c", "c"), &mut 0).unwrap();
        assert!(validate_tree(tree).is_err());
    }
}
