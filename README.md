# Tendo

Tendo is a personal task management application built around one principle:
**Never let an unfinished task become a forgotten task.**

This repository contains the project foundation and initial database
infrastructure. Authentication, task workflows, and the product dashboard are
intentionally not implemented yet.

## Technology stack

- [Next.js](https://nextjs.org/) App Router
- [React](https://react.dev/) and strict [TypeScript](https://www.typescriptlang.org/)
- [Tailwind CSS](https://tailwindcss.com/) 4
- [shadcn/ui](https://ui.shadcn.com/) with Base UI primitives
- [Neon](https://neon.tech/) PostgreSQL with [Drizzle ORM](https://orm.drizzle.team/)
- [Zod](https://zod.dev/) for shared schema validation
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
required when using the database; see [DATABASE.md](./DATABASE.md) for Neon
setup and migration instructions.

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
├── app/             # App Router routes, root layout, and global styles
├── components/
│   └── ui/          # Reusable shadcn/ui components
├── db/              # Database client, schema, and query modules
├── lib/             # Shared utilities and environment configuration
├── schemas/         # Shared Zod validation schemas
├── server/          # Future server-side logic
└── types/           # Shared TypeScript types
```

The database schema is an initial foundation only. No authentication or
task-management behavior is included yet.
