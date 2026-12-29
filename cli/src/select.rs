use crate::{
    Error, Result,
    api::{Client, Page},
    blocked,
    plan::prompt,
    ui,
};
use uuid::Uuid;

pub fn collection_mode() -> Result<bool> {
    if ui::menus() {
        return Ok(ui::select(
            "What would you like to clone?",
            &["Snippet", "Collection"],
            0,
        )? == 1);
    }
    loop {
        match prompt("Clone [1] snippet or [2] collection? [1/q] ")?.as_str() {
            "" | "1" => return Ok(false),
            "2" => return Ok(true),
            "q" => return Err(blocked("Cancelled")),
            _ => continue,
        }
    }
}

pub fn resolve(
    api: &Client,
    snippet: Option<&str>,
    interactive: bool,
    collection: bool,
) -> Result<Uuid> {
    let query = snippet.map(str::trim).filter(|s| !s.is_empty());
    if let Some(id) = query.and_then(|s| Uuid::parse_str(s).ok()) {
        return Ok(id);
    }
    if !interactive {
        return Err(Error::Usage("Non-interactive clone requires a UUID".into()));
    }
    let fetch = |cursor| {
        if collection {
            api.collections(query.map(str::to_owned), cursor)
        } else {
            api.page(query.map(str::to_owned), None, cursor)
        }
    };
    let label = if collection { "Collection" } else { "Snippet" };
    choose(query.is_some(), fetch, |page| pick(page, label))
}

fn choose(
    searching: bool,
    mut fetch: impl FnMut(Option<Uuid>) -> Result<Page>,
    mut pick_page: impl FnMut(&Page) -> Result<Option<Uuid>>,
) -> Result<Uuid> {
    let mut cursor = None;
    loop {
        let page = fetch(cursor)?;
        if page.items.is_empty() {
            return Err(Error::Unavailable(
                "No matches. Check the title or use a UUID.".into(),
            ));
        }
        if searching
            && cursor.is_none()
            && page.next_cursor.is_none()
            && let [item] = page.items.as_slice()
        {
            ui::success(&format!("Selected {:?}", item.title));
            return Ok(item.id);
        }
        if let Some(id) = pick_page(&page)? {
            return Ok(id);
        }
        cursor = page.next_cursor;
    }
}

fn pick(page: &Page, label: &str) -> Result<Option<Uuid>> {
    let labels: Vec<_> = page
        .items
        .iter()
        .map(|item| {
            let language = if item.language.is_empty() {
                String::new()
            } else {
                format!(" · {:?}", item.language)
            };
            format!("{:?}{language} · {}", item.title, &item.id.to_string()[..8])
        })
        .collect();
    if ui::menus() {
        let mut options = labels;
        if page.next_cursor.is_some() {
            options.push("Next page →".into());
        }
        let n = ui::search(label, &options)?;
        return Ok(page.items.get(n).map(|item| item.id));
    }
    for (i, text) in labels.iter().enumerate() {
        eprintln!("  {}. {text}", i + 1);
    }
    numbered(page, prompt)
}
fn numbered(page: &Page, mut ask: impl FnMut(&str) -> Result<String>) -> Result<Option<Uuid>> {
    let message = if page.next_cursor.is_some() {
        "Select an item by number, n for next page or q to cancel: "
    } else {
        "Select an item by number or q to cancel: "
    };
    loop {
        let input = ask(message)?;
        match input.trim() {
            "q" => return Err(blocked("Cancelled")),
            "n" if page.next_cursor.is_some() => {
                return Ok(None);
            }
            number => {
                if let Some(item) = number
                    .parse::<usize>()
                    .ok()
                    .and_then(|n| n.checked_sub(1))
                    .and_then(|i| page.items.get(i))
                {
                    return Ok(Some(item.id));
                }
                eprintln!("Enter a number from 1 to {}.", page.items.len());
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::api::Item;

    fn page(ids: &[Uuid], next_cursor: Option<Uuid>) -> Page {
        Page {
            items: ids
                .iter()
                .map(|&id| Item {
                    id,
                    title: "Test`".into(),
                    language: "typescript".into(),
                })
                .collect(),
            next_cursor,
        }
    }

    #[test]
    fn unique_search_skips_picker_but_browsing_does_not() {
        let id = Uuid::new_v4();
        assert_eq!(
            choose(true, |_| Ok(page(&[id], None)), |_| panic!()).unwrap(),
            id
        );
        assert!(matches!(
            choose(
                false,
                |_| Ok(page(&[id], None)),
                |p| numbered(p, |_| Ok("q".into()))
            ),
            Err(Error::Blocked(_))
        ));
        assert!(matches!(
            choose(true, |_| Ok(page(&[], None)), |_| panic!()),
            Err(Error::Unavailable(_))
        ));
    }

    #[test]
    fn pages_and_retries_invalid_choices_for_duplicate_titles() {
        let [a, b, c] = [Uuid::new_v4(), Uuid::new_v4(), Uuid::new_v4()];
        let mut inputs = ["n", "0", "3", "2"].into_iter();
        let selected = choose(
            true,
            |cursor| match cursor {
                None => Ok(page(&[a], Some(a))),
                Some(id) => {
                    assert_eq!(id, a);
                    Ok(page(&[b, c], None))
                }
            },
            |p| numbered(p, |_| Ok(inputs.next().unwrap().into())),
        )
        .unwrap();
        assert_eq!(selected, c);
    }
}
