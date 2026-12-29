#![forbid(unsafe_code)]
#[cfg(not(target_os = "linux"))]
compile_error!("The safe file installer currently requires Linux.");

mod api;
mod args;
mod disk;
mod login;
mod manifest;
mod plan;
mod select;
mod session;

use args::{Args, Command};
use clap::Parser;
use serde_json::json;
use std::{
    io::{self, IsTerminal},
    process::ExitCode,
};

mod error;
use error::{Error, Result, blocked};

fn run(args: Args) -> Result<()> {
    let interactive =
        !args.no_input && !args.json && io::stdin().is_terminal() && io::stderr().is_terminal();
    if let Command::Auth { command } = &args.command {
        match command {
            args::Auth::Login { device_name } => {
                return login::login(&args, interactive, device_name.as_deref());
            }
            args::Auth::Logout => return login::logout(&args, interactive),
            args::Auth::Status => {}
        }
    }
    let api = api::Client::new(&args, interactive)?;
    match args.command {
        Command::Auth { .. } => api.status(args.json),
        Command::List {
            search,
            collection_id,
            cursor,
        } => api.list(search, collection_id, cursor, args.json),
        Command::Inspect { id } => api.inspect(id, args.json),
        Command::Clone {
            snippet,
            file,
            revision,
            yes,
            dry_run,
        } => {
            let id = select::resolve(&api, snippet.as_deref(), interactive)?;
            let root = std::fs::File::open(".")?;
            let snapshot = api.download(id, revision.as_deref())?;
            let entries = snapshot.validate(id, revision.as_deref(), file, interactive)?;
            let mut plan = plan::Plan::scan(&root, entries)?;
            plan.execute(&root, interactive, yes, dry_run, args.json)
        }
    }
}

fn main() -> ExitCode {
    let args = Args::parse();
    let machine = args.json;
    match run(args) {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            let code = error.exit_code();
            let message = error.to_string();
            if machine {
                eprintln!("{}", json!({"error":message,"code":code}));
            } else {
                eprintln!("snippetbox: {message}");
            }
            ExitCode::from(code)
        }
    }
}
