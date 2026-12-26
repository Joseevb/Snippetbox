# Libraries and accounts

[Snippetbox](../README.md) opens a different library depending on whether you are signed in.

|             | Guest                                               | Signed in                                            |
| ----------- | --------------------------------------------------- | ---------------------------------------------------- |
| Storage     | Browser local storage under `snippetbox.library.v1` | Turso Cloud database                                 |
| Access      | Same site, browser and profile                      | Same account on any device connected to this server  |
| Persistence | Subject to browser quota and site-data clearing     | Depends on the server's database storage and backups |

Anyone using the same browser profile can see the guest library. Switching ports or hostnames also changes which browser storage the app can read.

## Move a browser library into your account

1. In the browser and site where you created the snippets, sign in to the destination account.
2. Open the sidebar user menu and select **Account**.
3. Under **Browser library**, check the counts and select **Import browser library**. The option appears when the browser has snippets or collections to copy.
4. Return to the dashboard and check the imported snippets.

The import leaves local copies in place. Signing out brings them back into view. Later changes stay in their respective libraries. Viewing history stays on the device during import.

Same-name collections merge. The import skips snippets with matching titles, descriptions, languages, code and file trees. Changing a file before importing again can create a separate snippet.

## Organize and find code

A **collection** groups whole snippets. A [folder](snippet-folders.md) lives inside one snippet. For example, a React collection can contain a hook and a reusable form directory as two separate snippets.

Choose **New collection** in the sidebar to select existing snippets. Use the card menu to change membership later. Search filters the current collection or library view. Switch to **All snippets** to search across the library.

Right-click a card or use **…** to edit or delete it. Confirming deletion removes the snippet from every collection. To keep the snippet, change its collection membership instead.

## Manage your account

Open **Account** to edit your profile and sign out. Password management depends on your sign-in method. Social-only accounts manage passwords with their provider. Email changes require [verification email configuration](configuration.md).
