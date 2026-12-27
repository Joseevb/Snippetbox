# Snippetbox

Snippetbox is a personal library for code snippets and reusable folders. Save a shell command, a React hook or a whole component directory, then find it by title, language, file path or a line of code.

- **Capture** code in the editor, upload individual files or import a directory with its structure intact.
- **Organize** snippets into collections, mark favorites and revisit recently viewed snippets.
- **Browse** a resizable file tree, switch syntax themes and copy the file you need.

Start as a guest to save in this browser. Sign in to use a separate Turso Cloud library and optionally import your browser library. Ordinary snippets are stored in plaintext. Signed-in users can create [encrypted secret snippets](docs/secret-snippets.md).

## Run locally

Install [Bun](https://bun.sh/), [Node.js](https://nodejs.org/) and [Vite+](https://viteplus.dev/). CI uses Bun 1.5.0 and Node.js 24.

```sh
git clone https://github.com/Joseevb/Snippetbox.git
cd Snippetbox
vp install --frozen-lockfile
```

Create a development [Turso Cloud](https://docs.turso.tech/turso-cloud) libSQL database and generate a database token. Put the URL and token in `.env.local` in the project root. Generate a fresh value with `openssl rand -hex 32` and paste it after `BETTER_AUTH_SECRET=`.

```dotenv
TURSO_DATABASE_URL=libsql://your-database.turso.io
TURSO_AUTH_TOKEN=
BETTER_AUTH_URL=http://localhost:3000
BETTER_AUTH_SECRET=
```

Apply the migrations and start the app.

```sh
vp run db:migrate
vpr dev
```

Open [localhost:3000](http://localhost:3000). If Vite picks another port, match `BETTER_AUTH_URL` to the printed address and restart.

## Try it

1. Choose **New snippet** or press **Ctrl/⌘ + K**. Enter a title, choose a language, paste code and save.
2. Open the **…** menu on the card to edit the snippet, add it to a collection or mark it as a favorite.
3. Press **Ctrl/⌘ + P** on the dashboard and search for a phrase from the code.

## Guides

| Guide                                       | What it covers                                                          |
| ------------------------------------------- | ----------------------------------------------------------------------- |
| [Libraries and accounts](docs/libraries.md) | Guest storage, imports, collections and account settings                |
| [Sharing links](docs/sharing.md)            | Permissions, expiration and revocation                                  |
| [Snippet folders](docs/snippet-folders.md)  | Building a file tree, uploading folders, moving files and import limits |
| [Secret snippets](docs/secret-snippets.md)  | Vault setup, recovery and security limits                               |
| [Configuration](docs/configuration.md)      | SQLite, Better Auth, OAuth, email and running the production build      |
| [Development](docs/development.md)          | Source layout, project commands, tests and PR coverage                  |
| [Rust CLI](docs/cloning.md)                 | Installation, login, safe previews and conflict resolution              |
