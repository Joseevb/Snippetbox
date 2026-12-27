# Snippetbox CLI

Run `snippetbox` in the directory where you want the saved paths to begin. Saving `src/components/form/index.ts` creates that exact path. Saving `form/index.ts` creates only `form/index.ts`. There is no init step, project config, dependency installation or code execution.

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

Approve in the browser on the same machine within three minutes. If signed out, sign in in a new tab and return to the approval page. Check the email before approving. Browser access lasts one hour and covers ordinary snippets. Run login again when it expires. One login is stored per origin in Secret Service. Use `snippetbox auth logout` to revoke and remove it.

For SSH or CI, choose **Account → CLI access → Manage CLI tokens** after a recent sign-in. Choose a name, lifetime and a single snippet, collection or library. Save the displayed token in a secret manager. Single-snippet tokens require the snippet ID and cannot list the library. Revoke lost credentials on the same page.

- `snippetbox auth login --token` prompts privately and saves the validated token to Secret Service.
- `snippetbox --token list` prompts privately for just one command.
- Pipe a secret manager's output into `snippetbox --token-stdin list` or provide `SNIPPETBOX_TOKEN` through a CI secret. Piped and environment credentials are never saved. Unset the variable when finished.
- Noninteractive and JSON modes use externally supplied credentials to avoid keyring prompts.

Import guest snippets into an account before cloning. Vault secrets are always excluded.

## Clone

Use **Copy CLI command** on a saved ordinary snippet or copy its ID from the list. Replace the shell variables below with the ID and optional revision from inspect.

```sh
snippetbox inspect "$ID"
snippetbox clone "$ID" --dry-run
snippetbox clone "$ID"
snippetbox clone "$SINGLE_ID" --file src/hooks/useDebounce.ts
```

Review the plan before confirming. Use `d` for a local diff, `1` to replace, `2` to skip, `3` to rename the incoming file, `4` to rename the local file or `q` to cancel. Renames stay in the same folder and imports remain unchanged. Identical files require no writes. Renames and skips can prompt again on the next clone.

For automation, supply a token and a revision. Only the current revision is available.

```sh
snippetbox clone "$ID" --no-input --yes --json --revision "$REV"
```

`--yes` permits safe creates only. Conflicts and sensitive paths such as `.env` and GitHub workflows need interactive review. Symlinks, special files, traversal and Git metadata are blocked. Existing files larger than 2 MB cannot be compared. Review new code before using it.

Planning never changes the project. Application is per file. If an operation fails, check the reported paths and review your working tree before retrying. Avoid other writers while installing. An abrupt termination during replacement can leave a hidden `.snippetbox-*` staging or backup file in the same directory.

Exit statuses are 0 for success, 1 for I/O failure, 2 for usage, 3 for authentication or scope, 4 for unavailable content or revision, 5 for blocked plans or installation failures and 6 for transport or server errors.
