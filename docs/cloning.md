# Snippetbox CLI

Run `snippetbox` in the directory where you want the saved paths to begin. Saving `src/components/form/index.ts` creates that exact path. Saving `form/index.ts` creates only `form/index.ts`. There is no init step, project config, dependency installation or code execution.

## Local development

Set `SNIPPETBOX_URL=http://localhost:3000` in the repository's `.env.local`, or omit it to use `BETTER_AUTH_URL`. Start the [local app](../README.md#run-locally), then run `vp run cli auth login` and `vp run cli list` in a second terminal. The development launcher uses Cargo and the Linux prerequisites below. From a scratch directory, run `node /absolute/path/to/Snippetbox/scripts/cli.mjs clone <id>` to clone there. The installed binary ignores project env files.

## Install on Linux

Build from a checkout with current stable Rust, a C toolchain, pkg-config and D-Bus development headers (`libdbus-1-dev` on Ubuntu). Browser login uses `xdg-open` and an unlocked Secret Service keyring. A headless token works without either service.

```sh
cargo install --locked --path cli
snippetbox --version
```

Update by checking out a newer version and repeating the install with `--force`. To uninstall, log out and run `cargo uninstall snippetbox`. Linux is the first supported target because the installer requires no-follow directory descriptors and atomic no-replace renames.

## Sign in

The default server is the hosted Snippetbox instance. For self-hosting, set `SNIPPETBOX_URL` or pass `--server https://your-host` consistently. Use plain HTTP only on loopback. Server operators must run `vp run db:migrate` before using the [v1 routes](../contracts/cli/v1/README.md).

```sh
snippetbox auth login
snippetbox auth status
snippetbox list --search Form
```

Approve in the browser on the same machine within three minutes. Sign in or create an account in the same tab. You’ll return to the approval page automatically. Check the email before approving. Browser login covers ordinary snippets. Use `snippetbox auth login --device-name "Work laptop"` to label the session. By default the CLI sends no hostname.

Secret Service stores one active login per server origin. The CLI renews one-hour access credentials on demand within a minute of expiry. Sign in again after 30 days without renewal or 90 days total. Existing logins created before this upgrade require one new browser login for automatic renewal.

Concurrent commands share a lock under `~/.cache/snippetbox/locks`. Only the server origin hash appears in the filename. The file holds no credentials. Each process reads the keyring under the lock before deciding whether to refresh. The OS releases the lock on exit. Do not remove the file while commands are running.

Use `snippetbox auth logout` to revoke and remove the saved login. In **Account → CLI access**, match the session ID from `snippetbox auth status` to revoke one or all browser sessions. If a refresh is interrupted after the server rotates credentials, you may need to sign in again.

For SSH or CI, choose **Account → CLI access → Manage CLI access** after a recent sign-in. Choose a name, lifetime and a single snippet, collection or library. Save the displayed token in a secret manager. Single-snippet tokens require the snippet ID and cannot list the library. Revoke lost credentials on the same page.

- `snippetbox auth login --token` prompts privately and saves the validated token to Secret Service.
- `snippetbox --token list` prompts privately for just one command.
- Pipe a secret manager's output into `snippetbox --token-stdin list` or provide `SNIPPETBOX_TOKEN` through a CI secret. Piped and environment credentials are never saved. Unset the variable when finished.
- Noninteractive and JSON modes use externally supplied credentials to avoid keyring prompts.

Import guest snippets into an account before cloning. Vault secrets are always excluded.

## Clone

Run `snippetbox clone` to choose between snippets and collections. Use ↑/↓ or `j`/`k` in the clone and conflict menus. Enter selects and `q` cancels. Searchable pickers start in insert mode so you can type to filter the current page. Press Esc for Vim mode, then use `j`/`k` to move down/up, `h`/`l` to move the search cursor, `i` to resume typing or `q` to cancel. Arrow keys and Enter work in either mode. Choose **Next page** to browse further. Supply a title to search the whole library. A unique match opens directly.

```sh
snippetbox clone
snippetbox clone "Form"
snippetbox clone --collection
snippetbox clone --collection "React" --dry-run
```

A collection clone combines the saved paths of all accessible ordinary snippets into one preview. It adds no enclosing directory. Supply a relative filename when prompted for each standalone snippet. Identical files are shared. If two incoming files disagree at the same path, clone the snippets separately. The CLI stops before writing if a collection exceeds 100 snippets, 500 entries including directories or 32 MB. Membership is read in pages and each snippet is fetched separately. There is no collection-wide revision.

Terminals with fewer than three rows or `TERM=dumb` use numbered choices. Set `NO_COLOR=1` to disable color. Automation requires a UUID. Single-snippet tokens can only clone that snippet by UUID.

Use **Copy CLI command** on a saved ordinary snippet or copy its ID from the list. Replace the shell variables below with the ID and optional revision from inspect.

```sh
snippetbox inspect "$ID"
snippetbox clone "$ID" --dry-run
snippetbox clone "$ID"
snippetbox clone "$SINGLE_ID" --file src/hooks/useDebounce.ts
```

Review the plan before confirming. Use the conflict menu to compare, replace, skip or rename files. In the numbered fallback, use `d` for a local diff, `1` to replace, `2` to skip, `3` to rename the incoming file, `4` to rename the local file or `q` to cancel. Renames stay in the same folder and imports remain unchanged. Identical files require no writes. Renames and skips can prompt again on the next clone.

For automation, supply a token and a revision. Only the current revision is available.

```sh
snippetbox clone "$ID" --no-input --yes --json --revision "$REV"
```

`--yes` permits safe creates only. Conflicts and sensitive paths such as `.env` and GitHub workflows need interactive review. Symlinks, special files, traversal and Git metadata are blocked. Existing files larger than 2 MB cannot be compared. Review new code before using it.

Planning never changes the project. Application is per file. If an operation fails, check the reported paths and review your working tree before retrying. Avoid other writers while installing. An abrupt termination during replacement can leave a hidden `.snippetbox-*` staging or backup file in the same directory.

Exit statuses are 0 for success, 1 for I/O failure, 2 for usage, 3 for authentication or scope, 4 for unavailable content or revision, 5 for blocked plans or installation failures and 6 for transport or server errors.
