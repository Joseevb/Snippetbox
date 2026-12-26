# Project cloning roadmap

Cloning is deferred. The goal is to select a saved snippet and materialize its files under a chosen project directory without copying each file manually.

- Decide how to authenticate a CLI and whether to support a browser export for guest snippets.
- Define a versioned manifest using the relative paths and contents in the saved file tree. Check ownership before returning private snippets.
- Preview files, conflicts and the destination before writing. Reject absolute paths, traversal, symlink escapes, reserved names and platform-specific collisions. Never overwrite by default or execute downloaded code.
- Test against an actual form component folder, including nested imports, blank files, empty folders, Unicode, duplicate destinations and a second clone into an existing project.

See the [current file tree format](snippet-folders.md#persistence-and-local-development).
