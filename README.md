# Snippetbox

See [snippet folders and the clone roadmap](docs/snippet-folders.md) for multi-file snippets and the SQLite upgrade.

Guest libraries live in localStorage under `snippetbox.library.v1`. Clearing site data deletes them. Signing in opens a separate SQLite library. **Account → Import browser library** copies snippets and collections, keeps the browser copies, and leaves viewing history on the device. Imports merge same-name collections and skip snippets with matching titles, descriptions, languages, code and file trees.

Set `DATABASE_URL`, `BETTER_AUTH_URL` and `BETTER_AUTH_SECRET` (at least 32 characters) in the server environment.

### Verification email

Set `RESEND_API_KEY` and `MAIL_FROM` in the server environment and restart the app. Use a bare sender address on a verified Resend domain. Keep the key out of client variables and version control. Development defaults to `onboarding@resend.dev` when the sender is omitted. This test sender only delivers to the Resend account owner. Production requires both settings for email changes. Signing up still works without mail configuration.

## Social sign-in

Configure each provider independently using server-only environment variables in `.env.local`. Each button appears when both credentials are present. Restart the server after changing them.

| Provider                                                     | Client ID          | Client secret          | Callback path               |
| ------------------------------------------------------------ | ------------------ | ---------------------- | --------------------------- |
| [Google](https://better-auth.com/docs/authentication/google) | `GOOGLE_CLIENT_ID` | `GOOGLE_CLIENT_SECRET` | `/api/auth/callback/google` |
| [GitHub](https://better-auth.com/docs/authentication/github) | `GITHUB_CLIENT_ID` | `GITHUB_CLIENT_SECRET` | `/api/auth/callback/github` |

Register the full callback URL with each provider using your `BETTER_AUTH_URL` origin and the corresponding path. For example, use `http://localhost:3000/api/auth/callback/google` when running on port 3000. Signing out ends the Snippetbox session for all sign-in methods.

The provider SVGs in `public/` come from [Simple Icons v13](https://github.com/simple-icons/simple-icons/tree/13.21.0/icons).

# Getting Started

To run this application:

```bash
vp install
vpr dev
```

Use `vpr dev` to run the project script with Bun SQLite. The built-in `vp dev` bypasses that script.

# Building For Production

To build this application for production:

```bash
vpr build
```

## Styling

This project uses [Tailwind CSS](https://tailwindcss.com/) for styling.

### Removing Tailwind CSS

If you prefer not to use Tailwind CSS:

1. Remove the demo pages in `src/routes/demo/`
2. Replace the Tailwind import in `src/styles.css` with your own styles
3. Remove `tailwindcss()` from the plugins array in `vite.config.ts`
4. Remove `@tailwindcss/vite` and `tailwindcss` from `package.json`

## Deploy with Nitro

This project uses Nitro as a generic server adapter, so it can run on any Node-compatible host.

```bash
npm run build
node .output/server/index.mjs
```

The build output is a self-contained Node server. To deploy, push the `.output/` directory to your host (Render, Fly.io, your own VPS, etc.) and run the server command above.

For host-specific presets (Vercel, Netlify, Cloudflare, AWS Lambda, etc.) and tuning, see https://v3.nitro.build/deploy.

## Shadcn

Add components using the latest version of [Shadcn](https://ui.shadcn.com/).

```bash
pnpm dlx shadcn@latest add button
```

## T3Env

- You can use T3Env to add type safety to your environment variables.
- Add Environment variables to the `src/env.mjs` file.
- Use the environment variables in your code.

### Usage

```ts
import { env } from '#/env';

console.log(env.VITE_APP_TITLE);
```

## Setting up Better Auth

1. Generate and set the `BETTER_AUTH_SECRET` environment variable in your `.env.local`:

   ```bash
   bunx --bun @better-auth/cli secret
   ```

2. Visit the [Better Auth documentation](https://www.better-auth.com) to unlock the full potential of authentication in your app.

### Create the auth tables

Better Auth uses your Drizzle database. Its user, session, account, and verification tables are included in `src/db/schema.ts`.

Set `DATABASE_URL` in `.env.local`, then run the `db:push` package script to create the tables. Use the ORM's migration workflow when deploying schema changes to an existing database.

## Routing

This project uses [TanStack Router](https://tanstack.com/router) with file-based routing. Routes are managed as files in `src/routes`.

### Adding A Route

To add a new route to your application just add a new file in the `./src/routes` directory.

TanStack will automatically generate the content of the route file for you.

Now that you have two routes you can use a `Link` component to navigate between them.

### Adding Links

To use SPA (Single Page Application) navigation you will need to import the `Link` component from `@tanstack/react-router`.

```tsx
import { Link } from '@tanstack/react-router';
```

Then anywhere in your JSX you can use it like so:

```tsx
<Link to="/about">About</Link>
```

This will create a link that will navigate to the `/about` route.

More information on the `Link` component can be found in the [Link documentation](https://tanstack.com/router/v1/docs/framework/react/api/router/linkComponent).

### Using A Layout

In the File Based Routing setup the layout is located in `src/routes/__root.tsx`. Anything you add to the root route will appear in all the routes. The route content will appear in the JSX where you render `{children}` in the `shellComponent`.

Here is an example layout that includes a header:

```tsx
import { HeadContent, Scripts, createRootRoute } from '@tanstack/react-router';

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'My App' },
    ],
  }),
  shellComponent: ({ children }) => (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <header>
          <nav>
            <Link to="/">Home</Link>
            <Link to="/about">About</Link>
          </nav>
        </header>
        {children}
        <Scripts />
      </body>
    </html>
  ),
});
```

More information on layouts can be found in the [Layouts documentation](https://tanstack.com/router/latest/docs/framework/react/guide/routing-concepts#layouts).

## Server Functions

TanStack Start provides server functions that allow you to write server-side code that seamlessly integrates with your client components.

```tsx
import { createServerFn } from '@tanstack/react-start';

const getServerTime = createServerFn({
  method: 'GET',
}).handler(async () => {
  return new Date().toISOString();
});

// Use in a component
function MyComponent() {
  const [time, setTime] = useState('');

  useEffect(() => {
    getServerTime().then(setTime);
  }, []);

  return <div>Server time: {time}</div>;
}
```

## API Routes

You can create API routes by using the `server` property in your route definitions:

```tsx
import { createFileRoute } from '@tanstack/react-router';
import { json } from '@tanstack/react-start';

export const Route = createFileRoute('/api/hello')({
  server: {
    handlers: {
      GET: () => json({ message: 'Hello, World!' }),
    },
  },
});
```

## Data Fetching

There are multiple ways to fetch data in your application. You can use TanStack Query to fetch data from a server. But you can also use the `loader` functionality built into TanStack Router to load the data for a route before it's rendered.

For example:

```tsx
import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/people')({
  loader: async () => {
    const response = await fetch('https://swapi.dev/api/people');
    return response.json();
  },
  component: PeopleComponent,
});

function PeopleComponent() {
  const data = Route.useLoaderData();
  return (
    <ul>
      {data.results.map((person) => (
        <li key={person.name}>{person.name}</li>
      ))}
    </ul>
  );
}
```

Loaders simplify your data fetching logic dramatically. Check out more information in the [Loader documentation](https://tanstack.com/router/latest/docs/framework/react/guide/data-loading#loader-parameters).

# Learn More

You can learn more about all of the offerings from TanStack in the [TanStack documentation](https://tanstack.com).

For TanStack Start specific documentation, visit [TanStack Start](https://tanstack.com/start).

See [Secret snippets](docs/secret-snippets.md) for vault setup, recovery and security limits.
## Pull request validation

GitHub Actions runs two checks on pull requests and merge groups.

- **vp check** verifies formatting, lint and types.
- **changed-line coverage** runs the entire test suite and requires at least 90% line coverage across changed executable JavaScript and TypeScript under `src/`. Tests, declaration files and the generated route tree are excluded. Untested files count. Changes without executable lines still run all tests.

To reproduce locally with a current `origin/main`, commit your changes and run

```sh
vp check
vp test --run --coverage
vpx ./scripts/check-coverage.ts "$(git merge-base origin/main HEAD)"
```

CI compares the proposed merge to its base SHA. The log lists uncovered line numbers. To block merging on failure, protect `main` with a ruleset requiring pull requests and both status checks above from GitHub Actions. Require up-to-date branches and leave the bypass list empty. Private repositories need a GitHub plan that supports protection.
