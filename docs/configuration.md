# Configuration and runtime

Start with the [local setup](../README.md#run-locally). Keep server settings in the environment or an uncommitted `.env.local`. Restart after changes. Omit unused optional values because [environment validation](../src/env.ts) treats empty strings as values.

## Local database and authentication

| Variable             | Value                                                                                  |
| -------------------- | -------------------------------------------------------------------------------------- |
| `DATABASE_URL`       | SQLite file path. Set it explicitly for Drizzle Kit. The app defaults to `./dev.db`.   |
| `BETTER_AUTH_URL`    | App origin including scheme and port, such as `http://localhost:3000`                  |
| `BETTER_AUTH_SECRET` | A randomly generated secret of at least 32 characters. Keep it stable across restarts. |

Run `vp run db:push` from the repository root for a new local database. The [Drizzle configuration](../drizzle.config.ts) reads `.env.local` and `.env`. The [schema](../src/db/schema.ts) includes the [Better Auth tables](../src/db/auth-schema.ts). The app enables SQLite foreign keys when it [opens the database](../src/db/index.ts).

If a table is missing, check that the server and Drizzle point to the same file. Back up databases containing real data and review schema changes before applying them.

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

The Nitro server uses Bun's SQLite driver. Set `PORT` to change the listening port. For a hosted instance, use the public HTTPS origin for Better Auth and a persistent, writable path for SQLite outside the build output.
