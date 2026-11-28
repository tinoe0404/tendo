# Tendo

Tendo is a personal task management application built around one principle:
**Never let an unfinished task become a forgotten task.**

This repository contains the project foundation. Authentication, database
functionality, task workflows, and the product dashboard are intentionally not
implemented yet.

## Technology stack

- [Next.js](https://nextjs.org/) App Router
- [React](https://react.dev/) and strict [TypeScript](https://www.typescriptlang.org/)
- [Tailwind CSS](https://tailwindcss.com/) 4
- [shadcn/ui](https://ui.shadcn.com/) with Base UI primitives
- [ESLint](https://eslint.org/) and [Prettier](https://prettier.io/)
- npm

## Requirements

- Node.js 20.18.1 or later
- npm

## Installation

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to view the app.

## Environment setup

Next.js loads environment files from the repository root. Copy `.env.example`
to `.env.local` for local development. `NEXT_PUBLIC_APP_URL` is optional and,
when set, provides the canonical base URL for metadata. Update it to the
deployment URL in production.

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
├── db/              # Future database infrastructure
├── lib/             # Shared utilities and environment configuration
├── schemas/         # Future input validation schemas
├── server/          # Future server-side logic
└── types/           # Shared TypeScript types
```

The `db`, `schemas`, `server`, and `types` directories are placeholders for
future phases; no database or task-management behavior is included yet.
# tendo
