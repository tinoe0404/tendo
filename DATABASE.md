# Database architecture

Tendo uses Neon PostgreSQL and Drizzle ORM. The application connection uses
Neon's serverless HTTP driver (`neon-http`), which makes stateless requests and
avoids keeping a WebSocket connection pool alive between Vercel function
invocations. The database client is isolated in `src/db/client.ts` and marked
server-only. Database queries belong under `src/db/queries/`.

Drizzle schema definitions live in `src/db/schema.ts`. Drizzle Kit reads that
schema through `drizzle.config.ts` and writes SQL migrations to `drizzle/`.
The application uses Neon's HTTP driver; Drizzle Kit uses the `pg` driver for
migration commands. Generated migrations should be reviewed and committed
alongside schema changes.

## End-to-end test database

Browser tests require `TEST_DATABASE_URL` to point to a dedicated, disposable
Neon test database. They refuse to fall back to `DATABASE_URL` and also require
`TENDO_E2E_CONFIRM_DISPOSABLE_DB=1` before starting. The suite creates unique
accounts and deletes each test account afterward; database cascades remove its
owned records. Never point either variable at production.

Apply migrations to the dedicated test database, then run:

```bash
TEST_DATABASE_URL=<disposable-test-database-url> \
TENDO_E2E_CONFIRM_DISPOSABLE_DB=1 npm run test:e2e
```

The Playwright web server receives that test URL as `DATABASE_URL` and uses a
separate `.next-e2e` build directory so it does not conflict with a running
development server.

Authentication changes that must be atomic use a single PostgreSQL statement or
Neon's non-interactive HTTP transaction API; the application does not open
interactive or long-lived database sessions.

## Tables and relationships

- **users** — UUID primary key, required name/email/password hash, and creation
  and update timestamps. Email uniqueness is case-insensitive.
- **sessions** — belongs to a user; its token hash is unique. Deleting a user
  cascades to their sessions. Authentication stores only a hash of the
  high-entropy cookie token.
- **auth_login_rate_limits** — stores HMAC-hashed email/IP identifiers and
  attempt counts for persistent login rate limiting. Expired buckets are
  cleaned up during later login requests.
- **tasks** — belongs to a user and has priority/status enums. Description,
  due date, estimate, and completion time are optional. A task is stored
  independently of any daily plan.
- **task_completion_history** — immutable task details and timestamp for each
  completion event. Task IDs are retained without a task foreign key so edits,
  reopening, and permanent task deletion do not erase completion records.
- **notification_preferences** — one authenticated-user-owned record of the
  notification opt-in, delivery channels, reminder choices, local reminder
  time, and IANA time zone.
- **notification_deliveries** — reminder snapshots and per-channel delivery
  state. The task ID is intentionally not a foreign key, so deleting a task
  does not erase its notification history. A unique deduplication key prevents
  the scheduler from creating the same task/channel reminder twice on one local
  day.
- **daily_plans** — belongs to a user. A user can have at most one plan per
  calendar date. `available_minutes` cannot be negative.
- **daily_plan_tasks** — joins a plan to an existing task. A task can be listed
  in multiple plans, but only once in a given plan. Positions are unique within
  a plan. The row snapshots title, description, priority, due date, estimate,
  and plan-specific completion time. Its task ID is retained after task
  deletion so the historical association remains intact.

## Task inbox queries

The active inbox applies owner, active-status, search, priority, and due-date
filters in PostgreSQL before sorting and limiting results. Existing
`tasks_user_status_idx` and `tasks_user_due_date_idx` support the main scoped
queries; no new indexes or database extensions were added. Title and description
substring search uses `ILIKE` within the authenticated user's active tasks.
If task volume grows substantially, measure query plans before considering a
PostgreSQL trigram index. The inbox currently returns up to 100 matching tasks.

Task inbox due-date categories and filters use the UTC calendar day. Because
due dates are date-only values, users near UTC midnight may see a due date
categorized differently from their local calendar day. Notifications use the
separately configured notification time zone; they do not change task inbox
filtering or rewrite due dates.

## Today page

The Today page derives the current calendar date in the browser's local time
zone, sends that ISO date to a server action, validates it with Zod, and
retrieves only the authenticated user's matching daily plan. The user ID always
comes from the server session, not from the browser. The unique
`daily_plans_user_date_unique_idx` constraint prevents duplicate plans for one
user and date; viewing the page does not create a plan.

Planned-task rows are read through owner-matched plan/task joins. Skipped plan
entries and cancelled tasks are excluded. Planned, completed, and remaining
counts are derived from the returned database records. Completing a task updates
the task's status and timestamps, its daily-plan entry, and the plan's
`updated_at` in one PostgreSQL statement. Repeated completion preserves an
existing completion timestamp. The browser-local date is not persisted as a
user preference; a different device or browser time zone can therefore show a
different day's plan.

## Planning recommendations

The recommendation service is deterministic and reads only persisted,
authenticated-user task rows that are active and not already linked to the
requested day's plan. Completed and cancelled tasks are excluded; hard-deleted
tasks have no row to select. Prior plan entries still marked `planned` or
explicitly marked `carried_forward` (excluding skipped entries) identify
unfinished work. A pure service scores and sorts candidates; recommendation
generation does not write task records.

Scores add 100 for overdue, 70 for due today, 30 for high priority, 20 for
carried-forward, 10 for estimates up to 30 minutes, and 5 for estimates of
31–60 minutes. Longer or missing estimates add no points. Every result includes
plain-language reasons for its applicable signals; missing dates and estimates
are explained without extra score. Ties sort by due date ascending (no date
last), priority high-to-low, duration ascending (missing last), oldest creation
time first, then task ID. The numeric score is not presented as a productivity
metric.

Dismissal is temporary for the current page view. Adding a recommendation
creates only a `daily_plan_tasks` link; it never creates or duplicates a task.
The existing plan row is locked while choosing the next position, and the
unique plan/task index prevents duplicate links.

## Daily plan management

The Today page creates one plan per authenticated user and local date using the
existing `(user_id, plan_date)` unique index. New plans start with
`available_minutes = 0`; workload configuration and capacity calculations
remain out of scope. The `confirmed_at` timestamp records explicit user
confirmation. Adding, removing, or reordering tasks preserves the same plan
record and its confirmation timestamp; users can explicitly update the
confirmation.

Plan membership snapshots the task details when the task is added. Add
operations lock the plan and active task, and reject completed, cancelled,
foreign, or already-planned tasks. Removing a planned task marks its
association `skipped` instead of deleting it. Reordering locks the plan,
verifies the submitted membership still matches the database, shifts positions
within a transaction to avoid the unique position index, and writes the new
zero-based order. Plan mutations are scoped to the authenticated user and
date.

The task foreign key on `daily_plan_tasks` is intentionally omitted: permanent
task deletion must not cascade into historical plan associations. `user_id`
continues to be constrained to the owning daily plan, while application
queries only create associations from active tasks belonging to that same
authenticated user. Task IDs and snapshots remain available to history after
the live task is deleted. Completion events are captured by a database trigger
on transitions to `completed`; reopening does not remove prior events. Existing
plan snapshots and current completion records are backfilled during migration
from the values available at migration time. Previous edits, deletions, or
completion events already lost before this migration cannot be reconstructed.

## Notifications

Notification preferences default to disabled. Browser permission is requested
only from the explicit browser-channel control in Settings. Browser reminders
are claimed by the authenticated session and only displayed while Tendo is open
in a browser with permission granted. Email reminders are sent by the
server-side scheduled route to the registered account email.

Vercel Schedules invokes `/api/notifications/run` every 15 minutes. Its
`CRON_SECRET` bearer token is checked before any work. The scheduler evaluates
each user's local date and daily reminder time in their configured IANA time
zone; `Intl` applies daylight-saving transitions. The 30-minute reminder
window accommodates Vercel's schedule jitter. Reminders use a unique key per
user, task, channel, and local day. Completed/deleted tasks and disabled
preferences are rechecked before delivery. Pending records older than one hour
are cancelled; interrupted `sending` records are marked failed rather than
resent, avoiding an uncertain duplicate after an SMTP interruption.

Nodemailer sends through an administrator-configured SMTP relay. An email is
marked accepted only when the relay accepts the message; generic SMTP does not
confirm inbox delivery. Failed or unconfigured deliveries are recorded as
failed and are not automatically retried. Configure `SMTP_HOST`, `SMTP_PORT`,
`SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, and `EMAIL_FROM` only in
server-side environment settings. The scheduler also needs a random
`CRON_SECRET` of at least 16 characters. Vercel Schedules is Beta; the
15-minute cadence works with Hobby's schedule limit, but a missed/failed run is
picked up only by a later invocation if its pending records remain eligible.

## Schema decisions

- Status and priority values are PostgreSQL enums: task priorities are
  `low`, `medium`, `high`; task statuses are `open`, `in_progress`, `completed`,
  `cancelled`; plan-entry statuses are `planned`, `completed`, `skipped`.
  Changing these values later requires a database migration.
- `due_date` and `plan_date` are date-only values. Other timestamps use
  `timestamp with time zone`.
- `daily_plans.confirmed_at` is nullable until the user confirms a plan.
- `description`, `due_date`, `estimated_duration`, and `completed_at` are
  nullable. Estimates and plan positions must be positive/nonnegative
  respectively; available minutes and positions may be zero.
- `created_at` and `updated_at` default to the current time. There is no
  database trigger for `updated_at`; task edits set it in application code and
  leave `created_at` unchanged.
- Task completion and reopening update `status`, `completed_at`, and
  `updated_at` together. Repeated requests for the current state are no-ops,
  preserving the original completion timestamp.
- The database enforces case-insensitive unique emails. Future registration code
  should still normalize email addresses consistently.

These are initial defaults for the data model. Product-specific status names,
priority rules, and deletion/retention requirements can be adjusted before
application behavior is introduced.

## Environment configuration

Copy `.env.example` to `.env.local` (use `cp -n` to preserve an existing local
file), set `DATABASE_URL` to a PostgreSQL connection string from Neon, and set
`AUTH_SECRET` to a unique random value of at least 32 bytes:

```env
DATABASE_URL=postgresql://user:password@host/database?sslmode=require
AUTH_SECRET=
CRON_SECRET=
SMTP_HOST=
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=
SMTP_PASSWORD=
EMAIL_FROM=
```

The database URL above is only an example shape; use the actual value from Neon.
Generate `AUTH_SECRET` with `openssl rand -base64 32` and `CRON_SECRET` with
`openssl rand -hex 32`. Configure SMTP values from your chosen SMTP relay; do
not expose credentials with a `NEXT_PUBLIC_` prefix. Do not commit
`.env.local`. The database client validates the PostgreSQL URL and is imported
only by server-side code.

## Migrations

```bash
npm run db:generate
npm run db:migrate
npm run db:studio
```

`db:generate` creates SQL migration files from the Drizzle schema and does not
need a live database. `db:migrate` requires `DATABASE_URL` and records applied
migrations in Drizzle's migration table. Review generated SQL before applying
it, especially when changing existing production data.

## Neon setup and environments

1. Create a Neon project and database.
2. Copy the connection string for the intended branch from the Neon console.
3. Use a development branch and its URL in local `.env.local`.
4. Configure a separate production branch URL as the `DATABASE_URL` environment
   variable in Vercel's production environment settings.
5. Keep preview deployments on a non-production branch/URL where possible.

Neon branches provide isolated schemas/data for development and production.
Never reuse a production URL for local experimentation. Vercel environment
variables are supplied at runtime to server-side code; do not put credentials
in client components or public variables.
