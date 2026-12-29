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
        && Term::stderr()
            .size_checked()
            .is_some_and(|(rows, cols)| rows >= 10 && cols >= 40)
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

pub fn select(label: &str, options: &[&str], default: usize) -> Result<usize> {
    Select::with_theme(&ColorfulTheme::default())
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
        style("Type to filter · ↑↓ move · Enter select · Esc cancel")
            .for_stderr()
            .dim()
    );
    FuzzySelect::with_theme(&ColorfulTheme::default())
        .with_prompt(label)
        .items(options)
        .max_length(10)
        .interact_opt()
        .map_err(|e| blocked(e.to_string()))?
        .ok_or_else(|| blocked("Cancelled"))
}
