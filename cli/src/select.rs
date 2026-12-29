use crate::{
    Error, Result,
    api::{Client, Page},
    blocked,
    plan::prompt,
};
use uuid::Uuid;

pub fn resolve(api: &Client, snippet: Option<&str>, interactive: bool) -> Result<Uuid> {
    let query = snippet.map(str::trim).filter(|s| !s.is_empty());
    if let Some(id) = query.and_then(|s| Uuid::parse_str(s).ok()) {
        return Ok(id);
    }
    if !interactive {
        return Err(Error::Usage(
            "Non-interactive clone requires a snippet UUID".into(),
        ));
    }
    choose(
        query.is_some(),
        |cursor| api.page(query.map(str::to_owned), None, cursor),
        prompt,
    )
}

fn choose(
    searching: bool,
    mut fetch: impl FnMut(Option<Uuid>) -> Result<Page>,
    mut ask: impl FnMut(&str) -> Result<String>,
) -> Result<Uuid> {
    let mut cursor = None;
    loop {
        let page = fetch(cursor)?;
        if page.items.is_empty() {
            return Err(Error::Unavailable(
                "No matching snippets. Check the title or use a snippet UUID.".into(),
            ));
        }
        if searching
            && cursor.is_none()
            && page.next_cursor.is_none()
            && let [item] = page.items.as_slice()
        {
            eprintln!("Selected {:?} ({:?})", item.title, item.language);
            return Ok(item.id);
        }
        for (index, item) in page.items.iter().enumerate() {
            eprintln!(
                "  {}. {:?}  {:?}  {}",
                index + 1,
                item.title,
                item.language,
                item.id
            );
        }
        let message = if page.next_cursor.is_some() {
            "Select a snippet by number, n for next page or q to cancel: "
        } else {
            "Select a snippet by number or q to cancel: "
        };
        loop {
            let input = ask(message)?;
            match input.trim() {
                "q" => return Err(blocked("Cancelled")),
                "n" if page.next_cursor.is_some() => {
                    cursor = page.next_cursor;
                    break;
                }
                number => {
                    if let Some(item) = number
                        .parse::<usize>()
                        .ok()
                        .and_then(|n| n.checked_sub(1))
                        .and_then(|i| page.items.get(i))
                    {
                        return Ok(item.id);
                    }
                    eprintln!("Enter a number from 1 to {}.", page.items.len());
                }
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
            choose(false, |_| Ok(page(&[id], None)), |_| Ok("q".into())),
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
            |_| Ok(inputs.next().unwrap().into()),
        )
        .unwrap();
        assert_eq!(selected, c);
    }
}
