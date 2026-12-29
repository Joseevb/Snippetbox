use crate::ui;
use crate::{
    Result, blocked,
    disk::{self, State},
    manifest::{self, Tree},
};
use console::style;
use serde::Serialize;
use std::{
    collections::HashSet,
    io::{self, Write},
};

pub fn prompt(message: &str) -> Result<String> {
    eprint!("{} {message}", style("?").for_stderr().cyan().bold());
    io::stderr().flush()?;
    let mut line = String::new();
    if io::stdin().read_line(&mut line)? == 0 {
        return Err(blocked("Cancelled"));
    }
    Ok(line.trim_end_matches(['\r', '\n']).to_owned())
}
#[derive(Serialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
enum Action {
    Create,
    Directory,
    Unchanged,
    Conflict,
    Skip,
    Replace,
    RenameIncoming,
    RenameLocal,
}
#[derive(Serialize)]
struct Step {
    path: String,
    action: Action,
    sensitive: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    sibling: Option<String>,
    #[serde(skip)]
    prior: State,
    #[serde(skip)]
    content: Option<String>,
}
pub struct Plan(Vec<Step>);
impl Plan {
    pub fn scan(root: &disk::Root, tree: Tree) -> Result<Self> {
        let mut steps = Vec::new();
        let mut bytes = 0;
        for (path, content) in tree {
            let prior =
                disk::inspect(root, &path).map_err(|e| blocked(format!("{path:?}: {}", e)))?;
            let action = match (&prior, &content) {
                (State::Absent, None) => Action::Directory,
                (State::Absent, Some(_)) => Action::Create,
                (State::Directory, None) => Action::Unchanged,
                (State::Regular { bytes: old, .. }, Some(text)) => {
                    bytes += old.len();
                    if bytes > 32_000_000 {
                        return Err(blocked("Local preview exceeds 32 MB"));
                    }
                    if old == text.as_bytes() {
                        Action::Unchanged
                    } else {
                        Action::Conflict
                    }
                }
                _ => return Err(blocked(format!("File/directory conflict at {path:?}"))),
            };
            steps.push(Step {
                sensitive: manifest::sensitive(&path),
                path,
                action,
                sibling: None,
                prior,
                content,
            });
        }
        Ok(Self(steps))
    }
    fn show(&self, json: bool) {
        if json {
            println!("{}", serde_json::json!({"plan":self.0}))
        } else {
            ui::heading("Clone preview");
            for s in &self.0 {
                let label = serde_json::json!(s.action);
                let text = style(format!("{:16}", label.as_str().unwrap_or_default())).for_stderr();
                let action = match s.action {
                    Action::Create | Action::Directory => text.green(),
                    Action::Conflict | Action::Replace => text.yellow().bold(),
                    Action::RenameLocal | Action::RenameIncoming => text.cyan(),
                    Action::Unchanged | Action::Skip => text.dim(),
                };
                eprint!("  {action} {:?}", s.path);
                if let Some(other) = &s.sibling {
                    eprint!(" -> {other:?}")
                }
                if s.sensitive {
                    eprint!(" {}", style("[sensitive]").for_stderr().red().bold())
                }
                eprintln!();
            }
        }
    }
    pub fn execute(
        &mut self,
        root: &disk::Root,
        interactive: bool,
        yes: bool,
        dry: bool,
        json: bool,
    ) -> Result<()> {
        let conflicts = self.0.iter().any(|s| s.action == Action::Conflict);
        let risky = self
            .0
            .iter()
            .any(|s| s.sensitive && s.action != Action::Unchanged);
        self.show(json);
        if dry || self.0.iter().all(|s| s.action == Action::Unchanged) {
            return Ok(());
        }
        if !interactive || yes {
            if risky || conflicts {
                return Err(blocked(
                    "Sensitive paths and conflicts require interactive review without --yes",
                ));
            }
            if !yes {
                return Err(blocked(
                    "Confirmation required. Use --yes for safe creates.",
                ));
            }
        } else {
            if conflicts {
                let mut reserved = self.0.iter().map(|s| manifest::fold(&s.path)).collect();
                for step in &mut self.0 {
                    if step.action == Action::Conflict {
                        step.resolve(root, &mut reserved)?
                    }
                }
                self.show(false);
            }
            if prompt("Apply this plan? [y/N] ")? != "y" {
                return Err(blocked("Cancelled"));
            }
        }
        for step in &self.0 {
            if disk::inspect(root, &step.path)? != step.prior {
                return Err(blocked(format!("Changed since preview: {:?}", step.path)));
            }
            if let Some(other) = &step.sibling
                && disk::inspect(root, other)? != State::Absent
            {
                return Err(blocked(format!("Rename target appeared: {other:?}")));
            }
        }
        let mut completed = Vec::new();
        for step in &self.0 {
            if matches!(step.action, Action::Skip | Action::Unchanged) {
                continue;
            }
            let path = step.destination();
            if let Err(e) = step.apply(root) {
                return Err(blocked(format!(
                    "Stopped at {path:?}: {}. Already applied: {completed:?}",
                    e
                )));
            }
            completed.push(path);
        }
        if interactive {
            ui::success(&format!("Applied {} changes", completed.len()));
        }
        Ok(())
    }
}
impl Step {
    fn destination(&self) -> &str {
        if self.action == Action::RenameIncoming {
            self.sibling.as_deref().unwrap_or(&self.path)
        } else {
            &self.path
        }
    }
    fn apply(&self, root: &disk::Root) -> Result<()> {
        let expected = if self.action == Action::RenameIncoming {
            &State::Absent
        } else {
            &self.prior
        };
        let keep = if self.action == Action::RenameLocal {
            self.sibling.as_deref().and_then(|s| s.rsplit('/').next())
        } else {
            None
        };
        disk::install(
            root,
            self.destination(),
            self.content.as_deref(),
            expected,
            keep,
        )
    }
    fn resolve(&mut self, root: &disk::Root, reserved: &mut HashSet<String>) -> Result<()> {
        ui::heading(&format!("Conflict: {:?}", self.path));
        loop {
            let typed;
            let answer = if ui::menus() {
                let choice = ui::select(
                    "How should this file be handled?",
                    &[
                        "View diff",
                        "Keep local file",
                        "Replace local file",
                        "Rename incoming file",
                        "Rename local file",
                        "Cancel clone",
                    ],
                    0,
                )?;
                ["d", "2", "1", "3", "4", "q"][choice]
            } else {
                typed = prompt(
                    "1 Replace local | 2 Skip incoming | 3 Rename incoming | 4 Rename local | d Diff | q Cancel\n> ",
                )?;
                typed.as_str()
            };
            self.action = match answer {
                "1" => Action::Replace,
                "2" => Action::Skip,
                "3" | "4" => {
                    let name = prompt("New sibling filename: ")?;
                    let sibling = self
                        .path
                        .rsplit_once('/')
                        .map_or_else(|| name.clone(), |(dir, _)| format!("{dir}/{name}"));
                    if name.contains('/')
                        || manifest::check(&sibling).is_err()
                        || !matches!(disk::inspect(root, &sibling), Ok(State::Absent))
                        || !reserved.insert(manifest::fold(&sibling))
                    {
                        eprintln!("Invalid or occupied filename. Choose again.");
                        continue;
                    }
                    eprintln!("Renaming may require manual import updates.");
                    self.sensitive |= manifest::sensitive(&sibling);
                    self.sibling = Some(sibling);
                    if answer == "3" {
                        Action::RenameIncoming
                    } else {
                        Action::RenameLocal
                    }
                }
                "d" => {
                    self.diff();
                    continue;
                }
                "q" => return Err(blocked("Cancelled")),
                _ => continue,
            };
            return Ok(());
        }
    }
    fn diff(&self) {
        if let (State::Regular { bytes, .. }, Some(new)) = (&self.prior, &self.content) {
            if let Ok(old) = std::str::from_utf8(bytes) {
                let diff = similar::TextDiff::configure()
                    .timeout(std::time::Duration::from_secs(1))
                    .diff_lines(old, new);
                for line in diff.unified_diff().to_string().lines().take(400) {
                    let text = style(line.escape_debug()).for_stderr();
                    eprintln!(
                        "{}",
                        match line.as_bytes().first() {
                            Some(b'+') => text.green(),
                            Some(b'-') => text.red(),
                            _ => text.dim(),
                        }
                    )
                }
            } else {
                eprintln!("Local file is not UTF-8.")
            }
        }
    }
}
