# Secret snippets

Sign in, choose **New snippet**, then turn on **Secret snippet** before entering content. Accept the warning. Use **Unlock vault** to set a unique password of at least 12 characters. Save the optional recovery key somewhere separate. The key appears once. This works with password, Google and GitHub accounts.

- Classification is permanent for the entire tree. A previously saved ordinary snippet may already exist in backups. Rotate any credentials it exposed.
- Use **Vault settings** to change the password. If you forget it, sign in and choose **Use recovery key** in the unlock dialog. Both flows replace the previous recovery option. When generating a recovery key, confirm that you saved it to activate the change. Cancelling before confirmation leaves the previous credentials active. Resetting the login password does not reset vault credentials.
- Permanently losing account access or both unlock credentials makes recovery impossible. No support override exists.
- Locking discards unsaved secret edits. Saves already sent to the server can still finish. Lock manually, leave the library, sign out, or wait five idle minutes. You can also enable locking when the tab is hidden. Background browsers may suspend timers. Lock before stepping away.
- Unlocking decrypts all secrets locally for search. Titles and descriptions appear immediately. Reveal code explicitly. Copies can persist in clipboard history. Collection names are ordinary data. Keep sensitive information out of them.

## Design and operational limits

Use HTTPS and a trusted client. Run `vp run db:push` and restart the app so SQLite installs its triggers. Existing rows default to ordinary. Each secret has a placeholder row, a separate encrypted payload and an owner-bound foreign key. Server functions authenticate the owner and compare the vault revision on writes. The revision prevents stale credential changes. Concurrent snippet edits still use last-write-wins semantics.

Version 1 uses Argon2id with a 16-byte salt, 64 MiB, three iterations and four lanes to derive a 256-bit wrapping key in the browser. The random 256-bit vault key is independently wrapped by password and optional random recovery key. Each save generates a fresh 256-bit content key. AES-GCM uses random 96-bit nonces and authenticates version, purpose, owner and, for snippet payloads, record ID. Password changes rewrap the vault key. They cannot revoke earlier backups or keys already held by another device.

The server sees account and snippet IDs, timestamps, classification, approximate size, favorites, viewing history and collection membership. Titles, descriptions, language, code, paths and tree contents are inside the encrypted payload. Include future dependency metadata there too. Keep secrets out of guest imports, sharing, exports, registry responses and token-based installs. No CLI secret delivery is implemented.

The client needs plaintext in memory. A compromised device, XSS, malicious extension or modified application bundle can read it. Locking releases application references without guaranteeing memory erasure. An attacker with an authenticated session can still delete or replace encrypted data. Database rollback and availability attacks are outside this design. Obtain independent security review before using production credentials.

## Review checklist

Use disposable accounts and dummy markers. Inspect network requests, browser storage and SQLite for the markers. Test a single snippet and a folder including a confirmed .env file. Check locked search, edit, reveal, favorite, recovery, old key rejection, reload, logout across tabs and deletion. Repeat reads from a second account using each owner ID. Confirm that classification changes and plaintext writes fail. Run `vp check`, `vp test --run` and `vp run build`.
