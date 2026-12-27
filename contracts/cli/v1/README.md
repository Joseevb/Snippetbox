# Snippetbox HTTP contract v1

The read API accepts `Authorization: Bearer <token>` over HTTPS. Responses are private JSON with no-store caching. Source and credentials must stay out of request URLs. Reads are limited to 120 per minute per grant per server process. A 429 includes Retry-After.

| Route                              | Response                                                                                               |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------ |
| GET /api/v1/me                     | userId, name, scope, target, expiresAt                                                                 |
| GET /api/v1/snippets               | items with id, title and language, plus nextCursor (nullable)                                          |
| GET /api/v1/snippets/{id}          | schemaVersion, id, revision, title, kind, bytes and entries with path and bytes (null for directories) |
| GET /api/v1/snippets/{id}/manifest | [Tree example](tree.json) or single with language and code in place of entries                         |
| POST /api/v1/revoke                | Revoke the presented bearer token, 204                                                                 |

Pass `q`, `collectionId`, `cursor` and `limit` (1–100, default 30) to list. Results are ordered by UUID. Single-snippet credentials cannot enumerate. Collection scope follows live membership. Guest libraries and secrets are excluded. Both detail routes accept an optional opaque `revision` parameter. A changed revision returns 409. No historical versions are stored.

Trees use relative paths, at most 500 entries, 32 components per path and 2,000,000 bytes of UTF-8 content. Directory content is null. An empty string creates an empty file. Single snippets require a client-supplied filename and support up to 100,000 UTF-16 code units.

Error responses include an error code. Read requests include an X-Request-Id header. Handle 400 for malformed queries, 401 for invalid credentials, 403 for denied listing, 404 for inaccessible IDs and 409 for a changed snapshot. Do not follow redirects with credentials.

## Browser grants

The public client `snippetbox-cli` opens `/cli` with response_type=code, client_id, state, redirect_uri, code_challenge and code_challenge_method=S256. Only `http://127.0.0.1:{port}/callback` is accepted. Approval uses the signed-in account. The callback carries state and a single-use code valid for 60 seconds or error=access_denied.

POST form data to `/api/v1/token` with grant_type=authorization_code, client_id, redirect_uri, code and code_verifier. Success returns access_token, token_type=Bearer and expires_in=3600. There is no refresh token. Personal tokens are issued separately in Account and expire after 1, 7 or 30 days.
