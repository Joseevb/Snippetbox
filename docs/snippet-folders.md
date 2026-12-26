# Snippet folders and project cloning

## Current implementation

A snippet can hold a reusable directory tree. Collections organize whole snippets. A folder inside a snippet represents a directory to recreate in a project.

1. Open **New snippet** and enter a title.
2. Choose **New file** and enter a relative path such as `form/fields/text-field.tsx`. Missing parents are created automatically. Paste the code into the editor. If you already pasted code into the single-file editor, creating a file gives that draft a name.
3. Select a folder or **Root** to choose where to add files. **Upload files** accepts multiple selections. **Upload folder** includes the selected directory name and nested relative paths. Browsers omit empty directories during upload. Add those with **New folder**.
4. Drag a file or folder onto another folder or **Root** to change its parent. You can also use the pencil to rename or move an entry by changing its path. The destination parent must exist. Removing a folder removes its descendants after confirmation.
5. Save the snippet. Expand its card to browse files and copy individual contents. Search matches paths and file text.
6. Right-click a snippet or open its **…** menu and choose **Edit snippet**. Right-click a saved file or folder to start at that path. In the editor, right-click entries to rename, move, remove or add children. **Save changes** updates the original snippet and its collection memberships. **Cancel** discards snippet edits.

On desktop, drag the divider or focus it and use the arrow keys to resize the file tree. On narrow screens the tree sits above the source. Use the palette button to choose the syntax theme. The browser remembers the panel proportions and theme across the editor and previews.

Uploads stay in the draft until save. The limit is 500 entries including folders and 2 MB of combined UTF-8 content, with at most 32 path components. The picker skips `.git`, `node_modules`, `.next`, `dist`, `.DS_Store`, `.env` and its variants, `*.pem` and `*.key`. Review the remaining files for secrets. Binary files and duplicate paths reject the batch. Guest libraries are subject to browser storage quotas.

## Persistence and local development

The Drizzle schema stores the tree as JSON in `snippets.files`. Run `vp run db:push` to create or update the local SQLite database. Local development data is disposable and the database can be regenerated when needed. Existing browser libraries default to an empty file list.

- Single snippet — `files = []` and source in `code`.
- Tree snippet — `code = ""` and one or more files. Paths are relative to the snippet root. A null content value means a directory. An empty string means an empty file.

```json
[
  { "path": "form", "content": null },
  { "path": "form/fields", "content": null },
  { "path": "form/fields/input.tsx", "content": "export const Input = () => null;\n" }
]
```

See `src/features/snippets/files/tree.ts` for validation and `upload.ts` for decoding. Guest imports compare the complete tree in path order. Ownership, favorites, history and collection links remain attached to the snippet.

## Next milestone — clone into a local project

Cloning is deferred. The goal is to select a saved snippet and materialize its files under a chosen project directory without copying each file manually.

- Decide how to authenticate a CLI and whether to support a browser export for guest snippets.
- Define a versioned manifest using the relative paths and contents above. Check ownership before returning private snippets.
- Preview files, conflicts and the destination before writing. Reject absolute paths, traversal, symlink escapes, reserved names and platform-specific collisions. Never overwrite by default or execute downloaded code.
- Test against an actual form component folder, including nested imports, blank files, empty folders, Unicode, duplicate destinations and a second clone into an existing project.
