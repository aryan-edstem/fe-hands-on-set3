# fe-hands-on-set3

A small meeting room booking app built with React and TypeScript (strict mode), across two questions.

| # | Question | PR link |
|---|---|---|
| 1 | Room Booking | _pending_ |
| 2 | Find a Time | _pending_ |

## Stack

| Concern | Choice |
|---|---|
| Build tool | [Vite](https://vite.dev) |
| Language | TypeScript, `strict` + `noUncheckedIndexedAccess` |
| Routing | React Router; each question lives on its own route |
| Styling | Plain CSS with design tokens (CSS custom properties), no UI library |
| Linting | [oxlint](https://oxc.rs) with React, hooks, a11y and Vitest rules |
| Tests | [Vitest](https://vitest.dev) + Testing Library + jsdom |
| CI | GitHub Actions: lint → typecheck → test with coverage → build |

## Getting started

Requires Node.js 20 or later.

```bash
npm install
npm run dev          # http://localhost:5173
```

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Typecheck and build for production into `dist/` |
| `npm run preview` | Serve the production build |
| `npm run lint` | Lint (warnings fail the run) |
| `npm run typecheck` | Run the TypeScript compiler without emitting |
| `npm test` | Run all tests once |
| `npm run test:watch` | Run tests in watch mode |
| `npm run test:coverage` | Run tests with a coverage report in `coverage/` |

## Continuous integration

`.github/workflows/ci.yml` runs on every push to `main` and every pull request into `main`:
install, lint, typecheck, tests with coverage, then a production build. The coverage report is uploaded
as a build artifact.

## Workflow

Each question is one branch, one PR and one merge into `main`: `feature/q1-room-booking`, then
`feature/q2-find-a-time`. PRs use the template in `.github/pull_request_template.md`.
