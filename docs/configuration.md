# Configuration and runtime

Start with the [local setup](../README.md#run-locally). Keep server settings in the environment or an uncommitted `.env.local`. Restart after changes. Omit unused optional values because [environment validation](../src/env.ts) treats empty strings as values.

## Turso Cloud and authentication

| Variable             | Value                                                                                  |
| -------------------- | -------------------------------------------------------------------------------------- |
| `TURSO_DATABASE_URL` | Database URL beginning with `libsql://`.                                               |
| `TURSO_AUTH_TOKEN`   | Database token with read and write access. Keep it server-side.                        |
| `BETTER_AUTH_URL`    | App origin including scheme and port, such as `http://localhost:3000`                  |
| `BETTER_AUTH_SECRET` | A randomly generated secret of at least 32 characters. Keep it stable across restarts. |

Use separate development and production databases. In the [Turso dashboard](https://app.turso.tech), create a libSQL database near the app, copy its URL and generate a database token. Use both variables for the server and Drizzle Kit. Run `vp run db:migrate` with schema permissions. Schema push alone skips the vault triggers.

### Switching Railway

1. Back up the current SQLite database and keep the volume until the switch is verified. For an empty library, start with a fresh Turso database. To preserve data, pause writes, take a consistent SQLite backup and import it into a new Turso database including the Drizzle migration history. If the schema was created by push without migration history, reconcile it before running migrations.
2. Set both Turso variables on the Snippetbox service. Keep the existing Better Auth secret and public HTTPS origin. Remove the old file path variable. Use `vp run build` for the build and `vp run db:migrate` for pre-deploy. Start with `bun .output/server/index.mjs`.
3. Check `PRAGMA foreign_keys` returns 1 and `PRAGMA foreign_key_check` returns no rows. Compare account and snippet counts, sign in, open a vault and test a write before resuming traffic. If verification fails, roll back to the previous app and volume before accepting writes.

## Optional social sign-in

Email and password sign-up works without social providers. Set both variables for each provider you want to display. Register the callback at your app origin with the provider.

| Provider                                                     | Client ID          | Client secret          | Callback path               |
| ------------------------------------------------------------ | ------------------ | ---------------------- | --------------------------- |
| [Google](https://better-auth.com/docs/authentication/google) | `GOOGLE_CLIENT_ID` | `GOOGLE_CLIENT_SECRET` | `/api/auth/callback/google` |
| [GitHub](https://better-auth.com/docs/authentication/github) | `GITHUB_CLIENT_ID` | `GITHUB_CLIENT_SECRET` | `/api/auth/callback/github` |

For example, the local GitHub callback is `http://localhost:3000/api/auth/callback/github`. If you change ports, update both the registered callback and `BETTER_AUTH_URL`.

The provider icons in [public](../public/) come from [Simple Icons v13](https://github.com/simple-icons/simple-icons/tree/13.21.0/icons).

## Optional verification email

Set `RESEND_API_KEY` and `MAIL_FROM` to enable email changes in production. Use a bare sender address on a verified Resend domain. Development falls back to `onboarding@resend.dev` when the sender is omitted. Use the Resend account owner's inbox for that test sender.

See the [auth configuration](../src/lib/auth.ts) for the conditions that enable each feature.

## Run the production build

From the repository root, with the server environment configured and database initialized, run

```sh
vp run build
bun .output/server/index.mjs
```

Set `PORT` to change the listening port.
