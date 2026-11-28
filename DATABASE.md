# Database architecture

Tendo uses Neon PostgreSQL and Drizzle ORM. The application connection uses
Neon's serverless HTTP driver (`neon-http`), which makes stateless requests and
avoids keeping a TCP connection pool alive between Vercel function invocations.
The database client is isolated in `src/db/client.ts` and marked server-only.
Database queries belong under `src/db/queries/`; none are implemented in this
phase.

Drizzle schema definitions live in `src/db/schema.ts`. Drizzle Kit reads that
schema through `drizzle.config.ts` and writes SQL migrations to `drizzle/`.
The application uses Neon's HTTP driver; Drizzle Kit uses the `pg` driver for
migration commands. Generated migrations should be reviewed and committed
alongside schema changes.

## Tables and relationships

- **users** — UUID primary key, required name/email/password hash, and creation
  and update timestamps. Email uniqueness is case-insensitive.
- **sessions** — belongs to a user; its token hash is unique. Deleting a user
  cascades to their sessions.
- **tasks** — belongs to a user and has priority/status enums. Description,
  due date, estimate, and completion time are optional. A task is stored
  independently of any daily plan.
- **daily_plans** — belongs to a user. A user can have at most one plan per
  calendar date. `available_minutes` cannot be negative.
- **daily_plan_tasks** — joins a plan to an existing task. A task can be listed
  in multiple plans, but only once in a given plan. Positions are unique within
  a plan.

All foreign keys cascade on parent deletion. The join table includes an
additional `user_id` so composite foreign keys can enforce that a plan and its
task belong to the same user. Deleting a plan or task removes only its join
entries, not the other parent record.

## Schema decisions

- Status and priority values are PostgreSQL enums: task priorities are
  `low`, `medium`, `high`; task statuses are `open`, `in_progress`, `completed`,
  `cancelled`; plan-entry statuses are `planned`, `completed`, `skipped`.
  Changing these values later requires a database migration.
- `due_date` and `plan_date` are date-only values. Other timestamps use
  `timestamp with time zone`.
- `description`, `due_date`, `estimated_duration`, and `completed_at` are
  nullable. Estimates and plan positions must be positive/nonnegative
  respectively; available minutes and positions may be zero.
- `created_at` and `updated_at` default to the current time. There is no
  database trigger for `updated_at`; future write code must update it.
- The database enforces case-insensitive unique emails. Future registration code
  should still normalize email addresses consistently.

These are initial defaults for the data model. Product-specific status names,
priority rules, and deletion/retention requirements can be adjusted before
application behavior is introduced.

## Environment configuration

Copy `.env.example` to `.env.local` (use `cp -n` to preserve an existing local
file) and set `DATABASE_URL` to a PostgreSQL connection string from the Neon
console:

```env
DATABASE_URL=postgresql://user:password@host/database?sslmode=require
```

The value above is an example shape only; use the actual value from Neon. Do not
commit `.env.local` or expose this variable with a `NEXT_PUBLIC_` prefix. The
database client validates the PostgreSQL URL and is imported only by
server-side code.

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
