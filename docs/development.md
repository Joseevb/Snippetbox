# Development

Follow the [quick start](../README.md#run-locally) first. Use `vpr dev` or `vp run dev` for the project's Bun wrapper. The built-in `vp dev` bypasses that script.

## Find the code

| Area                                                          | Entry point                                                                                                     |
| ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| File-based routes and layouts                                 | [src/routes](../src/routes/)                                                                                    |
| Dashboard, search and browser storage                         | [dashboard](../src/features/dashboard/)                                                                         |
| Snippet editor, validation, repositories and server functions | [snippets](../src/features/snippets/)                                                                           |
| Collection membership and history                             | [snippet-collections](../src/features/snippet-collections/) and [snippet-views](../src/features/snippet-views/) |
| Profile and guest imports                                     | [account](../src/features/account/)                                                                             |
| Reusable form and sidebar builders                            | [form](../src/components/form/) and [sidebar](../src/components/sidebar/)                                       |
| Database and auth tables                                      | [src/db](../src/db/)                                                                                            |

The [library loader](../src/features/dashboard/lib/load-library.ts) resolves the session. Signed-in requests load account data through server functions. The [library provider](../src/features/dashboard/library-provider.tsx) coordinates browser storage for guests. When changing a snippet field, check both persistence paths and the account import logic.

## Common tasks

- Run `vp run db:studio` to inspect the configured database.
- Run `vp run cn:add button` to invoke the project's shadcn CLI script for a component.
- Add routes under `src/routes`. The development server and build regenerate `src/routeTree.gen.ts`.
- Import test helpers from `vite-plus/test`. Run `vp test --run` for a single pass or `vp test` during development.

## Validate a pull request

[PR validation](../.github/workflows/validation.yml) runs two required checks on pull requests and merge groups. To reproduce them locally, commit your changes, then run

```sh
git fetch origin main
vp check
vp test --run --coverage
vpx ./scripts/check-coverage.ts "$(git merge-base origin/main HEAD)"
```

**vp check** checks formatting, lint and types. Use `vp check --fix` to apply automatic fixes and review the diff.

**changed-line coverage** runs the full test suite and requires at least 90% of added or modified executable JavaScript and TypeScript lines under `src/` to be covered across the change. For 20 changed executable lines, at least 18 must be covered.

The [coverage script](../scripts/check-coverage.ts) reads `coverage/lcov.info` and prints uncovered line numbers. Unimported files count. Tests, TypeScript declaration files and the generated route tree are excluded. Detected renames count only edited lines. Documentation-only changes still run the tests.

CI compares the proposed merge with its base commit. The local command compares committed changes with the common ancestor of your branch and `origin/main`. Update your branch before merging to satisfy the rules on `main`.
