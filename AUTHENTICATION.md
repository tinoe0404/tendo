# Authentication

Tendo uses custom authentication with server-side validation, Argon2id password
hashes, and database-backed sessions. Authentication code is kept in
`src/auth/`; database operations are centralized in `src/db/queries/`; forms
submit to Next.js Server Actions in `src/app/actions/auth.ts`.

## Password policy

- Passwords must contain 12–128 characters.
- Spaces are allowed; no composition rules are imposed.
- Passwords are hashed with Argon2id using 64 MiB memory, 3 iterations, and
  parallelism 1.
- Passwords and hashes are never included in application responses or logs.
- Email addresses are trimmed and lowercased before lookup and storage.

## Sessions and cookies

- Session tokens contain 32 cryptographically random bytes.
- Only a SHA-256 hash of each token is stored in the `sessions` table.
- Sessions have a fixed 30-day expiration and are checked against the database
  on protected requests. They are not silently extended.
- The `tendo_session` cookie is `HttpOnly`, `SameSite=Lax`, path `/`, and
  `Secure` in production.
- Logout removes the database session and clears the cookie.
- Password changes require the current password and atomically update the
  password hash while revoking all other sessions.

## Login rate limiting

Failed and successful login attempts are counted in persistent PostgreSQL
windows: at most 5 attempts per normalized email and 30 per IP address per
15-minute window. A successful login clears that email's bucket. IP buckets
are used when the deployment supplies `x-real-ip` or `x-forwarded-for`; ensure
these headers are set by a trusted reverse proxy and are not passed through
from untrusted clients.

Rate-limit identifiers are HMAC-SHA-256 hashed with `AUTH_SECRET` before
storage. Expired buckets are removed on subsequent login requests. Set a
unique secret of at least 32 bytes in every environment; generate one with:

```bash
openssl rand -base64 32
```

Add it to local `.env.local` or the deployment's server-side environment
variables. Never prefix it with `NEXT_PUBLIC_` or commit its value.

## Request protections

Authentication mutations use Next.js Server Actions. Next.js checks the
request `Origin` against the host for Server Actions; the `SameSite=Lax`
cookie provides an additional CSRF mitigation. Each action validates its own
inputs and password-change action independently checks the current database
session. Protected pages and authentication pages also check sessions on the
server.

## Current limitations

- Email verification, password reset, multi-factor authentication, and
  registration rate limiting are not included in this phase.
- Rate limiting depends on the PostgreSQL database and `AUTH_SECRET`; login
  fails closed if the secret is missing or too short.
- For deployments behind a proxy, configure trusted client IP forwarding so
  the IP-based limit is effective.
