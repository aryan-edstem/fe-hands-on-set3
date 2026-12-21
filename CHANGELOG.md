# Changelog

All notable changes to this project are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses
[Semantic Versioning](https://semver.org/).

## [0.2.0] — Q1 Room Booking

### Added
- **Room booking page** at `/rooms`: pick a room and a date to see that day's bookings in time order on a
  09:00–18:00 schedule. The room and date live in the URL (`?room=…&date=…`), so refreshing or sharing the link
  shows the same view; missing or invalid values fall back to the first room and today.
- Previous day / Today / Next day shortcuts.
- **Booking form** with title, start and end (15-minute steps) and an attendee list (add with Enter or the Add
  button, remove with the × on each chip).
- **Validation before sending**, with each error shown next to its field: title required, times within
  09:00–18:00, start before end, at most 4 hours, valid and unique attendee emails, and no overlap with the
  room's bookings. Back-to-back bookings are allowed.
- **Server errors keep the user's input**: a rejected booking (random failure or someone booking the slot in the
  meantime) shows the reason and leaves the form filled in; a conflict also refreshes the schedule.
- **Optimistic cancel**: cancelling asks for confirmation, removes the booking from the screen right away, and
  restores it with an error message if the API call fails.
- **Mock API** (`src/api/mockApi.ts`): rooms, bookings, create and cancel, each call waiting 300–800 ms; creating
  fails 10% of the time and re-checks overlaps on the "server". Seed data is deterministic per room and date.
- Shared `Alert` and `ConfirmDialog` components, and time helpers in `src/lib/time.ts`.
- Unit tests for validation, the mock API and the time helpers; integration tests for the page.

## [0.1.0] — Project setup

### Added
- Vite + React 19 + TypeScript in strict mode (`noUncheckedIndexedAccess` on).
- React Router with an app shell, home page and not-found page.
- oxlint (React, hooks, a11y and Vitest rules; warnings fail the run).
- Vitest + Testing Library + jsdom, with V8 coverage.
- GitHub Actions CI: lint, typecheck, tests with coverage, build.
- Pull request template and a design-token stylesheet.
