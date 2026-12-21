# Changelog

All notable changes to this project are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses
[Semantic Versioning](https://semver.org/).

## [0.3.0] — Q2 Find a Time

### Added
- **Find a Time page** at `/find-a-time`: choose a date, a meeting length D and attendees to see a 09:00–18:00
  timeline with one row of busy blocks per attendee and a highlighted row of common free slots (each ≥ D minutes).
- **Pure free-slot function** `findFreeSlots` (`src/lib/freeSlots.ts`), split into `mergeIntervals` and
  `gapsAtLeast` so changing D reuses the merged busy list. Unit tests cover an empty day, a fully booked day,
  one booking inside another, unsorted bookings, a gap exactly equal to D, and the acceptance example.
- **Book a free slot**: opens a dialog with the start time (15-minute steps within the slot) and the smallest free
  room that fits the group. A conflict closes the dialog, explains what happened and recalculates.
- **Live availability**: refreshes every 10 seconds while the tab is visible, pauses while hidden, and refetches as
  soon as the tab is visible again. Responses for an older selection, or older polls, never overwrite newer data.
- **Keyboard support**: arrow keys, Home and End move between free slots, Enter books; slots are announced as
  "Free HH:MM to HH:MM".
- **Mock API endpoints**: `listPeople`, `listBookingsForPeople(emails, date)` (room bookings plus personal events,
  which may overlap) and `findFreeRooms(date, start, end, minCapacity)`.
- A people directory with 10 named people and 30 load-test people who have 20 bookings each, plus a one-click
  *Load test: 30 people* preset.
- `.gitattributes` pinning LF line endings.

### Changed
- `createBooking` in the mock API now also simulates someone else booking the same room and time first (10% of
  requests), returning a `CONFLICT`. The Room Booking page already handles this by showing the reason and reloading.
- Base styles are imported before feature styles so features can refine shared components.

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
