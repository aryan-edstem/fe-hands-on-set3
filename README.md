# fe-hands-on-set3

A small meeting room booking app built with React and TypeScript (strict mode), across two questions.

| # | Question | PR link |
|---|---|---|
| 1 | Room Booking | [#1](https://github.com/aryan-edstem/fe-hands-on-set3/pull/1) |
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
| Data | In-memory mock API behind a React context, so tests can swap it |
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

## Pages

### Q1 — Room Booking (`/rooms`)

See a room's schedule for a day, then book or cancel meetings.

- **Room and date in the URL:** `/rooms?room=boardroom&date=2026-12-21`. Refresh or share the link to get the same view.
- **Schedule:** that day's bookings in time order on a 09:00–18:00 grid.
- **Booking form:** title, start and end in 15-minute steps, and attendee emails. Errors appear next to each field
  before anything is sent: outside 09:00–18:00, start not before end, longer than 4 hours, invalid or duplicate
  emails, or overlap with an existing booking. Back-to-back bookings (10:00–11:00, then 11:00–12:00) are allowed.
- **Server rejections** (10% random failure, or someone booking the slot meanwhile) show the reason and keep what
  you typed.
- **Cancel** asks for confirmation, removes the booking at once, and puts it back with an error if the API fails.

To try it, open the Boardroom and try booking over an existing meeting to see the overlap message, then book a
free slot. Submit a few times to hit the simulated 10% failure.

## Project structure

```
src/
├── api/                 mock API, types, errors, API context
├── components/          shared UI (layout, alert, confirm dialog)
├── features/
│   └── room-booking/    Q1 page, hooks, form, schedule, validation + tests
├── lib/time.ts          time helpers (HH:MM ↔ minutes, overlap, dates)
├── pages/               home and not-found pages
├── styles/index.css     design tokens and shared styles
└── test/                test setup and helpers
```

## Continuous integration

`.github/workflows/ci.yml` runs on every push to `main` and every pull request into `main`:
install, lint, typecheck, tests with coverage, then a production build. The coverage report is uploaded
as a build artifact.

## Changelog

See [CHANGELOG.md](CHANGELOG.md).

## Workflow

Each question is one branch, one PR and one merge into `main`: `feature/q1-room-booking`, then
`feature/q2-find-a-time`. PRs use the template in `.github/pull_request_template.md`.
