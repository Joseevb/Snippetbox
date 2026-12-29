use crate::{Result, blocked};
use console::{Term, style};
use dialoguer::{FuzzySelect, Select, theme::ColorfulTheme};
use std::io::{self, IsTerminal};

pub fn init() {
    if std::env::var_os("NO_COLOR").is_some() || std::env::var("TERM").as_deref() == Ok("dumb") {
        console::set_colors_enabled(false);
        console::set_colors_enabled_stderr(false);
    }
}

pub fn menus() -> bool {
    io::stdin().is_terminal()
        && io::stderr().is_terminal()
        && std::env::var("TERM").as_deref() != Ok("dumb")
        // Dialoguer needs a prompt, an item and a footer. Use console's default
        // dimensions when the terminal doesn't report a window size.
        && Term::stderr().size().0 >= 3
}

pub fn heading(label: &str) {
    eprintln!(
        "{}  {}",
        style("◆").for_stderr().cyan(),
        style(label).for_stderr().bold()
    );
}
pub fn success(label: &str) {
    eprintln!("{}  {label}", style("✓").for_stderr().green().bold());
}

fn theme() -> ColorfulTheme {
    ColorfulTheme {
        prompt_prefix: style("◆".to_owned()).for_stderr().cyan().bold(),
        ..ColorfulTheme::default()
    }
}

pub fn select(label: &str, options: &[&str], default: usize) -> Result<usize> {
    eprintln!(
        "{}",
        style("↑↓ or j/k move · Enter select · q cancel")
            .for_stderr()
            .dim()
    );
    Select::with_theme(&theme())
        .with_prompt(label)
        .items(options)
        .default(default)
        .interact_opt()
        .map_err(|e| blocked(e.to_string()))?
        .ok_or_else(|| blocked("Cancelled"))
}

pub fn search(label: &str, options: &[String]) -> Result<usize> {
    eprintln!(
        "{}",
        style(
            "Type to filter · ↑↓ move · Enter select · Esc for Vim (j/k move · i edit · q cancel)"
        )
        .for_stderr()
        .dim()
    );
    FuzzySelect::with_theme(&theme())
        .with_prompt(label)
        .items(options)
        .default(0)
        .vim_mode(true)
        .max_length(10)
        .interact_opt()
        .map_err(|e| blocked(e.to_string()))?
        .ok_or_else(|| blocked("Cancelled"))
}
