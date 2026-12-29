# Snippetbox HTTP contract v1

The read API accepts `Authorization: Bearer <token>` over HTTPS. Responses are private JSON with no-store caching. Source and credentials must stay out of request URLs. Reads are limited to 120 per minute per grant per server process. A 429 includes Retry-After.

| Route                              | Response                                                                                               |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------ |
| GET /api/v1/me                     | userId, name, scope, target, expiresAt, sessionId (nullable)                                           |
| GET /api/v1/collections            | items with id and title, plus nextCursor (nullable)                                                    |
| GET /api/v1/snippets               | items with id, title and language, plus nextCursor (nullable)                                          |
| GET /api/v1/snippets/{id}          | schemaVersion, id, revision, title, kind, bytes and entries with path and bytes (null for directories) |
| GET /api/v1/snippets/{id}/manifest | [Tree example](tree.json) or single with language and code in place of entries                         |
| POST /api/v1/revoke                | Revoke the presented bearer token, 204                                                                 |

Pass `q`, `collectionId`, `cursor` and `limit` (1–100, default 30) to list. Collection listing takes the same parameters except `collectionId`. Library grants list owned collections, collection grants see only their own target and single-snippet grants receive 403. Results are ordered by UUID. Single-snippet credentials cannot enumerate. Collection scope follows live membership. Guest libraries and secrets are excluded. Both detail routes accept an optional opaque `revision` parameter. A changed revision returns 409. No historical versions are stored.

Trees use relative paths, at most 500 entries, 32 components per path and 2,000,000 bytes of UTF-8 content. Directory content is null. An empty string creates an empty file. Single snippets require a client-supplied filename and support up to 100,000 UTF-16 code units.

Error responses include an error code. Read requests include an X-Request-Id header. Handle 400 for malformed queries, 401 for invalid credentials, 403 for denied listing, 404 for inaccessible IDs and 409 for a changed snapshot. Do not follow redirects with credentials.

## Browser grants

The public client `snippetbox-cli` opens `/cli` with response_type=code, client_id, state, redirect_uri, code_challenge and code_challenge_method=S256. Only `http://127.0.0.1:{port}/callback` is accepted. Approval uses the signed-in account. The callback carries state and a single-use code valid for 60 seconds or error=access_denied.

POST form data to `/api/v1/token` with grant_type=authorization_code, client_id, redirect_uri, code and code_verifier. Optionally include device_name (1–64 characters). Success returns access_token, token_type=Bearer, expires_in, refresh_token and refresh_expires_in. Durations are in seconds. Access lasts up to one hour.

To rotate, POST form data with grant_type=refresh_token, client_id=snippetbox-cli and refresh_token to the same endpoint. Serialize requests for a given login and save the complete replacement pair together. The server invalidates the previous pair atomically. Reuse of a consumed refresh token revokes that session. Never blindly retry a refresh. A 400 invalid_grant requires a new browser login.

Renewal extends the idle deadline by 30 days, up to 90 days from browser approval. Revocation by the current access credential works even after access expiry. Personal tokens are separate, expire after 1, 7 or 30 days and cannot be refreshed.
