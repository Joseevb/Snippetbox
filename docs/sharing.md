# Sharing links

Sign in and choose **Share link** from a snippet’s menu or open a collection and use its share button. Choose a permission and lifetime, then create and copy the link. Browser-only snippets and vault secrets cannot be shared.

- **Read only** lets anyone with the link view and copy the content without an account. This is the default.
- **Read and edit** also lets any signed-in holder change the original snippet, including its files. The link gives no permission to delete the snippet, change membership or issue more links. If another edit wins, copy your changes before reloading.
- Links last one hour, one day (default), seven days or until revoked.

Treat the URL like a password. Recipients can forward it. A collection link includes current and future non-secret members. Removing a member ends access through that collection. Edits affect the same snippet wherever it appears.

Choose **Revoke previous links** and confirm to invalidate every link issued for that specific snippet or collection. Direct links and collection links are independent. Revoke both if needed. Revocation and expiry block subsequent requests and cannot recall content already viewed or copied.

## Deployment

Apply the database migration before serving requests. Each URL carries a signed grant in the fragment after `/share#`. The client submits the grant in a POST body. Keep request bodies out of logs. The signature protects the grant against modification, and the payload contains no snippet content. Rotating `BETTER_AUTH_SECRET` invalidates existing links.

Creating a link stores no invitation record. Revocation stores one generation per revoked resource. The server checks the generation, expiry, current membership and secret status on each request.
