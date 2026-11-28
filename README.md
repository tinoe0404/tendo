# Tendo

Tendo is a personal task management application built around one principle:
**Never let an unfinished task become a forgotten task.**

This repository contains the project foundation, database infrastructure,
custom authentication, and the authenticated dashboard interface. Task
workflows and daily planning are not implemented yet.

## Technology stack

- [Next.js](https://nextjs.org/) App Router
- [React](https://react.dev/) and strict [TypeScript](https://www.typescriptlang.org/)
- [Tailwind CSS](https://tailwindcss.com/) 4
- [shadcn/ui](https://ui.shadcn.com/) with Base UI primitives
- [Neon](https://neon.tech/) PostgreSQL with [Drizzle ORM](https://orm.drizzle.team/)
- [Zod](https://zod.dev/) for shared schema validation
- [Argon2id](https://github.com/ranisalt/node-argon2) password hashing
- [Vitest](https://vitest.dev/) for authentication tests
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

| Command                | Description                              |
| ---------------------- | ---------------------------------------- |
| `npm run dev`          | Start the development server             |
| `npm run build`        | Create a production build                |
| `npm start`            | Serve the production build               |
| `npm run typecheck`    | Run TypeScript without emitting files    |
| `npm run lint`         | Run ESLint                               |
| `npm test`             | Run authentication and validation tests  |
| `npm run format`       | Format project files with Prettier       |
| `npm run format:check` | Check formatting without modifying files |
| `npm run db:generate`  | Generate a migration from schema changes |
| `npm run db:migrate`   | Apply pending migrations                 |
| `npm run db:studio`    | Open Drizzle Studio                      |

Add shadcn/ui components with:

```bash
npx shadcn@latest add <component>
```

## Project structure

```text
src/
├── app/             # App Router routes, Server Actions, root layout, styles
├── auth/            # Password, session, rate-limit, and auth service logic
├── components/
│   ├── auth/        # Authentication forms and presentation
│   ├── dashboard/   # Dashboard overview and explicit unavailable states
│   └── ui/          # Reusable shadcn/ui components
├── db/              # Neon client, schema, migrations, and query modules
├── lib/             # Shared utilities and environment configuration
├── schemas/         # Shared Zod validation schemas
└── types/           # Shared TypeScript types
```

Authentication routes are functional. The dashboard is protected and presents
the current product direction without fabricated task or productivity data;
task-management behavior remains out of scope.

## Authenticated application

Routes inside `src/app/(protected)/` share a server-protected application shell.
The shell displays the authenticated user's profile, reuses the existing
logout action, and provides desktop sidebar navigation plus a mobile bottom
navigation bar.

The primary destinations are `/dashboard`, `/tasks`, `/today`, `/upcoming`, and
`/completed`. The latter four pages are placeholders; task management and daily
planning are not implemented yet. Password settings remain available at
`/settings/password`.

The dashboard currently uses the authenticated session for the welcome name
and displays explicit unavailable states for task counts, daily progress, and
task previews. Task and planning query services are not implemented yet, so
these sections do not report invented values. The quick-add dialog is
presentation-only and does not save task data.

## Design system

Tendo uses a calm, minimalist visual language with warm neutral surfaces and a
restrained green accent. Design tokens are centralized in
[`src/app/globals.css`](./src/app/globals.css), and reusable shadcn/Base UI
components live in [`src/components/ui/`](./src/components/ui/). See
[`DESIGN_SYSTEM.md`](./DESIGN_SYSTEM.md) for token guidance, accessibility
expectations, component locations, and instructions for adding components.
