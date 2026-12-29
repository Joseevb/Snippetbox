use clap::{Parser, Subcommand};
use uuid::Uuid;

#[derive(Parser)]
#[command(version, about = "Copy a Snippetbox tree into the current directory")]
pub struct Args {
    /// Instance origin. HTTP is allowed only on loopback.
    #[arg(
        long,
        env = "SNIPPETBOX_URL",
        global = true,
        default_value = "https://snippetbox-production-bce7a0f3.up.railway.app"
    )]
    pub server: String,
    /// Read a one-use credential from standard input.
    #[arg(long, global = true, conflicts_with = "token")]
    pub token_stdin: bool,
    /// Prompt for a hidden one-use credential.
    #[arg(long, global = true)]
    pub token: bool,
    #[arg(long, global = true)]
    pub no_input: bool,
    #[arg(long, global = true)]
    pub json: bool,
    #[command(subcommand)]
    pub command: Command,
}

#[derive(Subcommand)]
pub enum Command {
    /// Manage the read-only CLI login.
    Auth {
        #[command(subcommand)]
        command: Auth,
    },
    /// List one page of accessible snippets.
    List {
        #[arg(long)]
        search: Option<String>,
        #[arg(long)]
        collection_id: Option<Uuid>,
        #[arg(long)]
        cursor: Option<Uuid>,
    },
    /// Show inventory without printing source.
    Inspect { id: Uuid },
    /// Preview or install the complete saved tree.
    Clone {
        /// Snippet UUID or title search. Omit to browse. Automation requires a UUID.
        snippet: Option<String>,
        /// Clone a collection by title or UUID, or browse collections.
        #[arg(long, short='c', conflicts_with_all=["file","revision"])]
        collection: bool,
        /// Required for single snippets without a stored path.
        #[arg(long)]
        file: Option<String>,
        #[arg(long)]
        revision: Option<String>,
        /// Confirm safe creations only.
        #[arg(long)]
        yes: bool,
        #[arg(long)]
        dry_run: bool,
    },
}
#[derive(Subcommand)]
pub enum Auth {
    /// Open a browser or use --token to save a personal token.
    Login {
        /// Optional name shown in Account → CLI access. No hostname is sent by default.
        #[arg(long, conflicts_with_all=["token","token_stdin"])]
        device_name: Option<String>,
    },
    Status,
    /// Revoke and remove the saved login.
    Logout,
}
