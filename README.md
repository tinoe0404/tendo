# Tendo

Tendo is a personal task management application built around one principle:
**Never let an unfinished task become a forgotten task.**

This repository contains the project foundation, database infrastructure,
custom authentication, the authenticated dashboard interface, and task
creation, editing, completion, reopening, permanent deletion, an active inbox,
completed-task history, inbox search, filters and sorting, and the Today view
with deterministic recommendations and user-managed daily plans.

## Technology stack

- [Next.js](https://nextjs.org/) App Router
- [React](https://react.dev/) and strict [TypeScript](https://www.typescriptlang.org/)
- [Tailwind CSS](https://tailwindcss.com/) 4
- [shadcn/ui](https://ui.shadcn.com/) with Base UI primitives
- [Neon](https://neon.tech/) PostgreSQL with [Drizzle ORM](https://orm.drizzle.team/)
- [Zod](https://zod.dev/) for shared schema validation
- [Argon2id](https://github.com/ranisalt/node-argon2) password hashing
- [Vitest](https://vitest.dev/) for authentication, task, and daily-plan tests
- [Playwright](https://playwright.dev/) for desktop and mobile end-to-end tests
- [ESLint](https://eslint.org/) and [Prettier](https://prettier.io/)
- npm

## Requirements

- Node.js 20.18.1 or later
- npm

## Installation

```bash
npm install
cp -n .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to view the app.

## Environment setup

Next.js loads environment files from the repository root. Copy `.env.example`
to `.env.local` for local development. `NEXT_PUBLIC_APP_URL` is optional and,
when set, provides the canonical base URL for metadata. `DATABASE_URL` is
required for authentication and database access. `AUTH_SECRET` must be a
unique random value of at least 32 bytes; generate one with
`openssl rand -base64 32`. See [DATABASE.md](./DATABASE.md) for Neon setup and
migration instructions and [AUTHENTICATION.md](./AUTHENTICATION.md) for the
password, session, and rate-limit policies.

Local environment files are ignored by Git. Only variables prefixed with
`NEXT_PUBLIC_` should be considered safe for exposure to the browser; never put
secrets in them.

## Development commands

| Command                | Description                                |
| ---------------------- | ------------------------------------------ |
| `npm run dev`          | Start the development server               |
| `npm run build`        | Create a production build                  |
| `npm start`            | Serve the production build                 |
| `npm run typecheck`    | Run TypeScript without emitting files      |
| `npm run lint`         | Run ESLint                                 |
| `npm test`             | Run authentication and business-logic tests |
| `npm run test:e2e`      | Run browser journeys on desktop and mobile |
| `npm run format`       | Format project files with Prettier         |
| `npm run format:check` | Check formatting without modifying files   |
| `npm run db:generate`  | Generate a migration from schema changes   |
| `npm run db:migrate`   | Apply pending migrations                   |
| `npm run db:studio`    | Open Drizzle Studio                        |

Add shadcn/ui components with:

```bash
npx shadcn@latest add <component>
```

End-to-end tests require a dedicated disposable database configured through
`TEST_DATABASE_URL` and an explicit cleanup confirmation. See
[DATABASE.md](./DATABASE.md) before running them; production databases must
never be used for browser tests.

## Project structure

```text
src/
├── app/             # App Router routes, Server Actions, root layout, styles
├── auth/            # Password, session, rate-limit, and auth service logic
├── components/
│   ├── auth/        # Authentication forms and presentation
│   ├── dashboard/   # User-scoped task counts, progress, and active preview
│   ├── tasks/       # Task creation, editing, lifecycle controls, and lists
│   ├── today/       # Daily plan management and task interactions
│   └── ui/          # Reusable shadcn/ui components
├── db/              # Neon client, schema, migrations, and query modules
├── lib/             # Shared utilities and environment configuration
├── planning/        # Deterministic recommendations and workload calculations
├── schemas/         # Shared Zod validation schemas
└── types/           # Shared TypeScript types
```

Authentication routes are functional. The dashboard is protected and uses
user-scoped task queries for active and completed counts, overall completion
progress, and a short active-task preview. The Today page manages tasks in a
user-confirmed daily plan and derives its counts from those task records. Tasks
can be created, edited, completed, reopened, and permanently deleted. The
active inbox supports title/description search, combined priority and due-date
filters, deterministic sorting, and UTC-based due-date categories.

## Authenticated application

Routes inside `src/app/(protected)/` share a server-protected application shell.
The shell displays the authenticated user's profile, reuses the existing
logout action, and provides desktop sidebar navigation plus a mobile bottom
navigation bar.

The primary destinations are `/dashboard`, `/tasks`, `/today`, `/upcoming`, and
`/completed`. `/tasks` provides task creation and the active task inbox;
`/today` displays the authenticated user's local-date plan. Users can create
the plan, add active inbox or recommended tasks, remove or reorder plan entries,
confirm or update confirmation, and complete planned tasks. Rule-based
suggestions can be dismissed for the current page view; `/completed` preserves
completed tasks and allows reopening them. Upcoming remains a placeholder for
later planning features.

Unfinished active tasks from any earlier plan appear as carried-forward
recommendations until the user adds or dismisses them. Adding one reuses the
original task record and marks only its new daily-plan association; opening or
dismissing a recommendation does not change task records or historical plans.

Today capacity is configured in whole minutes from 1 to 1,440. A stored value
of `0` means the user has not configured capacity. Setting capacity before
creating a plan creates an empty plan for that date. Workload totals use the
current estimated durations on planned tasks; tasks without a valid estimate
are counted separately and prevent the interface from claiming that a plan
fits. New recommendations with known durations are only included when they fit
within the remaining known capacity. Carried-forward tasks remain visible even
when over capacity, with a clear warning; unknown-duration tasks also remain
visible. Users can still add any active task manually.
Password settings remain available at `/settings/password`.

Task counts and previews are fetched server-side for the authenticated user.
Completion updates the original task's status and timestamps; completed tasks
are excluded from active work and remain available in `/completed`.
The inbox applies search, filters, and sorting in the user-scoped database
query. Due-date categories use UTC until user time-zone preferences are added;
see [DATABASE.md](./DATABASE.md) for the implications. The Today page uses the
browser's local calendar date, validated and used only in server-side,
user-scoped daily-plan queries.

## Design system

Tendo uses a calm, minimalist visual language with warm neutral surfaces and a
restrained green accent. Design tokens are centralized in
[`src/app/globals.css`](./src/app/globals.css), and reusable shadcn/Base UI
components live in [`src/components/ui/`](./src/components/ui/). See
[`DESIGN_SYSTEM.md`](./DESIGN_SYSTEM.md) for token guidance, accessibility
expectations, component locations, and instructions for adding components.
