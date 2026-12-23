<div align="center">

# MeetSpace

**Conflict-free meeting-room booking, built for accessibility and correctness.**
Find a room in three clicks · drag-to-book calendar · time-zone aware · recurring bookings · admin usage analytics · dark mode

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql&logoColor=white)
![Accessibility](https://img.shields.io/badge/WCAG-2.2%20AA-0E7490)
![Tests](https://img.shields.io/badge/tests-153%20passing-brightgreen)
![License](https://img.shields.io/badge/license-MIT-blue)

</div>

---

## Table of contents

- [Overview](#overview)
- [Screenshots](#screenshots)
- [Features](#features)
- [Architecture](#architecture)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Configuration](#configuration)
- [Usage](#usage)
- [API reference](#api-reference)
- [Accessibility](#accessibility)
- [Testing](#testing)
- [Project structure](#project-structure)
- [Design decisions](#design-decisions)
- [Deployment](#deployment)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [License](#license)

---

## Overview

MeetSpace helps employees find a free meeting room with the right capacity and equipment and book it in three clicks or fewer. Office admins can manage rooms and see how they are used.

Double bookings are impossible: a PostgreSQL exclusion constraint rejects overlapping bookings, even when two people book the same slot at the same moment. Every time is shown in the viewer's own time zone and stays correct across daylight-saving changes. The whole app can be used with a keyboard and a screen reader, and meets **WCAG 2.2 AA**.

Booking details stay private: other employees only see that a room is busy, never what the meeting is for. The server enforces this, so it doesn't rely on the UI hiding anything.

**Docs:** [Technical design](docs/design.md) · [User guide](docs/user-guide.md)

## Screenshots

**Find a room**: filter by date, time, people, floor and equipment

![Find a room](docs/screenshots/find-a-room.png)

**Calendar**: drag or use the keyboard to book, in light and dark mode

| Light | Dark |
|---|---|
| ![Calendar](docs/screenshots/calendar.png) | ![Calendar, dark](docs/screenshots/calendar-dark.png) |

**Admin console**: room management and utilisation charts

![Admin console](docs/screenshots/admin.png)

## Features

### Employees
| Feature | Description |
|---|---|
| **Find a room** | Filter by date, start time, duration, people, floor and equipment. Filters live in the URL, so a search can be shared or bookmarked. Each room shows Free, Busy or Maintenance as text and an icon, never colour alone. |
| **Drag-to-book calendar** | Rooms × 30-minute slots for one day, with a week strip. Drag across free slots to book, drag your own booking to move it (even to another room), or drag its edge to resize it. |
| **Keyboard booking** | The calendar is an ARIA grid: arrow keys move, Enter starts and finishes a selection, Escape cancels, and every change is announced. |
| **Optimistic updates** | Bookings, moves and cancellations appear instantly and roll back with an explanation if the server refuses. |
| **Recurring bookings** | Weekly series of up to 12 weeks, booked all or nothing. A clash names every conflicting date. |
| **My bookings** | Upcoming and past bookings grouped by day. Reschedule with a clash check, cancel with Undo, or cancel a series from one week onwards. |
| **Time zones** | Each user picks their zone, and every time is shown with its UTC offset. |
| **Dark mode** | Light, Dark or System, applied before first paint so there's no flash. |

### Admins
| Feature | Description |
|---|---|
| **Room management** | Add, edit, close for maintenance, reopen and delete rooms. Deleting a room with upcoming bookings is refused, and the dialog offers to close it instead. |
| **Usage analytics** | Hours booked, average utilisation and busiest room for this week, last week or the last four weeks, with charts by room and weekday. Each chart has a "Show as table" view. |

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[React SPA<br/>TanStack Query cache]
  end

  subgraph Shared
    Z[@meetspace/shared<br/>Zod schemas · time rules]
  end

  UI -->|JSON · httpOnly cookie| API[Express 5 API]
  UI -.uses.-> Z
  API -.uses.-> Z
  API -->|parameterised SQL| PG[(PostgreSQL 17<br/>EXCLUDE USING gist)]
```

**Request flow for a booking**

1. **Validate in the browser.** The form checks the request with the shared Zod schema, including room capacity, and the UI updates optimistically.
2. **Authenticate.** The API reads the JWT from an httpOnly cookie. Booking routes are rate-limited and capped by body size.
3. **Validate again on the server** with the same Zod schema, so client and server rules can never drift apart.
4. **Pre-check for clashes**, so the response can name each conflicting date.
5. **Insert.** The exclusion constraint makes overlaps impossible even under concurrent requests, and a constraint error maps to `409 BOOKING_CONFLICT`.
6. **Reconcile.** The client confirms the optimistic change, or rolls it back with the server's message.

## Tech stack

| Layer | Technology |
|---|---|
| Front end | React 19, TypeScript, Vite 7, Tailwind CSS 4, React Router 7, TanStack Query 5, React Hook Form |
| Design system | Design tokens for light and dark themes (WCAG AA pairs), components documented in Storybook |
| API | Node.js 22, Express 5, TypeScript, `pg` |
| Database | PostgreSQL 17 (`tstzrange` + GiST exclusion constraint), running in Docker locally |
| Shared | `@meetspace/shared`: Zod 4 schemas, booking rules and time helpers used by client and server |
| Auth & security | bcrypt, JWT in an httpOnly `SameSite=Lax` cookie, helmet, Content Security Policy, CORS, rate limiting |
| Testing | Vitest, Supertest, React Testing Library, MSW, Playwright, axe-core |
| Tooling | npm workspaces monorepo, ESLint (typescript-eslint, jsx-a11y, react-hooks), GitHub Actions, Dependabot |

## Getting started

### Prerequisites

- Node.js 22+
- Docker Desktop (for PostgreSQL)

### Run locally

```bash
git clone https://github.com/Ritika3004/Meet_Space.git
cd Meet_Space

npm install
npm run db:up                               # PostgreSQL on localhost:5434 (dev + test databases)
cp apps/api/.env.example apps/api/.env      # then set JWT_SECRET (the command is in the file)
npm run db:seed                             # demo rooms, users and bookings
npm run dev                                 # API on :4000 + web app on :5173
```

Open **http://localhost:5173**.

| URL | What |
|---|---|
| http://localhost:5173 | Web app |
| http://localhost:4000/api/health | API health check |
| http://localhost:6006 | Storybook component library (`npm run storybook`) |

### Demo accounts

The sign-in page also has one-click buttons for these accounts.

| Role | Email | Password |
|---|---|---|
| Admin | `admin@meetspace.dev` | `Admin@12345` |
| Employee (India) | `priya@meetspace.dev` | `Priya@12345` |
| Employee (London) | `arjun@meetspace.dev` | `Arjun@12345` |

## Configuration

The API reads its settings from `apps/api/.env`.

| Variable | Example | Description |
|---|---|---|
| `DATABASE_URL` | `postgres://meetspace:meetspace@localhost:5434/meetspace` | PostgreSQL connection string |
| `JWT_SECRET` | – | 48+ random bytes. **Required; never commit it.** |
| `PORT` | `4000` | API port |
| `CORS_ORIGIN` | `http://localhost:5173` | The web app's origin |
| `OFFICE_TIME_ZONE` | `Asia/Kolkata` | Office hours for usage reports (Mon–Fri, 09:00–18:00) |

The web app reads one setting: `VITE_SHOW_DEMO_ACCOUNTS`. Set it to `false` in production to hide the demo buttons.

## Usage

**Try these as `priya@meetspace.dev`:**

| Try | What happens |
|---|---|
| Find a room for 6 people with Video, tomorrow at 3 PM | Matching free rooms are listed first |
| Book a room and choose "Repeat weekly" | A weekly series is created, or every clashing date is named |
| Drag across free slots on the Calendar | A booking dialog opens for that time |
| Drag your booking to another room | It moves instantly, or snaps back with a reason |
| Book using only the keyboard | Arrow keys, then Enter, Enter |
| Change your time zone to Europe/London | Every time on every page updates |
| Cancel a booking, then press Undo | It's removed at once and restored |

**As `arjun@meetspace.dev`:** open the same room as Priya and see that her booking shows as *Busy*, with no title.

**As `admin@meetspace.dev`:** add a room, close one for maintenance, and look at usage for "Last 4 weeks".

## API reference

All routes are under `/api`. Everything except register and login needs the session cookie. Errors always look like `{ "error": { "code", "message", "details?" } }`.

| Method | Endpoint | Who | Description |
|---|---|---|---|
| `POST` | `/auth/register` · `/auth/login` · `/auth/logout` | anyone | Sets or clears the session cookie. Login is rate-limited. |
| `GET` / `PATCH` | `/auth/me` | signed in | Current user; PATCH updates name or time zone |
| `GET` | `/rooms?from&to&capacity&equipment&floor` | signed in | Rooms, with availability when `from`/`to` are given |
| `POST` / `PATCH` / `DELETE` | `/rooms/:id` | admin | Manage rooms |
| `GET` | `/bookings?from&to&roomId` | signed in | Calendar feed; others' bookings show as busy only |
| `GET` | `/bookings/mine?scope=upcoming\|past` | signed in | Your bookings |
| `POST` | `/bookings` | signed in | Create a booking; `repeatWeeks` 0–11 makes a weekly series |
| `PATCH` / `DELETE` | `/bookings/:id` | owner or admin | Reschedule or cancel; `?series=true` cancels later occurrences |
| `GET` | `/stats/usage?from&to` | admin | Room utilisation in office hours |
| `GET` | `/health` | anyone | Health check |

## Accessibility

- **WCAG 2.2 AA**, checked by axe-core in component tests and again in a real browser, including colour contrast in light and dark mode.
- **No dragging required** (WCAG 2.5.7): everything you can drag can also be done by keyboard or a single click.
- Native `<dialog>` modals with a real focus trap, Escape to close, and focus returned to the opener.
- Form errors linked with `aria-describedby` and `aria-invalid`, toasts announced in a polite live region, a skip link, one visible focus style and unique page titles.
- Status is never shown by colour alone, and animations respect `prefers-reduced-motion`.

## Testing

```bash
npm test            # shared, API and web tests
npm run test:e2e    # Playwright: production build behind the real CSP, real API
npm run check       # lint + typecheck + tests
```

| Suite | Tools | Tests | Runs against |
|---|---|---|---|
| Shared rules | Vitest | 19 | Pure functions: overlap, slots, DST, schemas |
| API | Vitest + Supertest | 40 | Real PostgreSQL (`meetspace_test`) |
| Web | Vitest + Testing Library + MSW + axe-core | 78 | jsdom with a mocked API |
| End to end | Playwright + @axe-core/playwright | 16 | Production build + real API on `meetspace_e2e` |

CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs lint, typecheck, every test suite, a dependency audit and the production build on every push and pull request.

## Project structure

```
Meet_Space/
├── apps/
│   ├── api/                # Express 5 API
│   │   └── src/
│   │       ├── db/         # migrations, pool, seed
│   │       ├── middleware/ # auth, rate limit, errors
│   │       ├── routes/     # auth, rooms, bookings, stats
│   │       └── lib/
│   └── web/                # React 19 single-page app
│       └── src/
│           ├── components/ # UI kit (Storybook) and layout
│           ├── features/   # admin, auth, bookings, calendar, rooms, theme
│           ├── pages/      # route-level screens
│           └── styles/     # design tokens (light/dark)
├── packages/
│   └── shared/             # Zod schemas, booking rules, time helpers
├── e2e/                    # Playwright + axe end-to-end tests
├── docs/                   # technical design, user guide, screenshots
├── docker/                 # test database setup
├── .github/                # CI workflow, Dependabot
└── docker-compose.yml      # PostgreSQL 17
```

## Design decisions

- **No double bookings, enforced by the database.** `bookings` has `EXCLUDE USING gist (room_id WITH =, during WITH &&)` on a half-open `[start, end)` range. Even simultaneous requests can't both win, and back-to-back meetings are allowed.
- **Times are stored in UTC** (`timestamptz`) and only converted to the viewer's time zone for display. Bookings snap to 30-minute slots, last at most 8 hours, and can't start in the past.
- **One set of rules.** The same Zod schemas validate the browser forms and the API requests, and server field errors land on the matching input.
- **Privacy on the server.** For anyone other than the owner or an admin, the API returns `title`, `description`, `attendees` and `ownerName` as `null`. Hiding them only in the UI wouldn't protect anything.
- **Secure by default.** bcrypt hashes, a JWT in an httpOnly cookie that JavaScript never reads, JSON-only bodies (blocks form-based CSRF), a 20 KB body limit, parameterised SQL only, the same error for a wrong email or password, and no internal error details sent to clients.
- **Optimistic UI with honest rollback.** The cache updates instantly, and every failure restores the previous state and says why.
- **Testable time logic.** Calendar slot maths lives in pure functions with their own tests, including a daylight-saving day.

## Deployment

- **Database:** any PostgreSQL 13+ (for example Neon). The API runs its migrations on start.
- **API** (for example Render): build with `npm ci && npm run build -w @meetspace/api` and start with `npm start -w @meetspace/api`. Set `DATABASE_URL`, `JWT_SECRET`, `NODE_ENV=production`, `CORS_ORIGIN` and `OFFICE_TIME_ZONE`.
- **Web** (Vercel, root `apps/web`): set `VITE_SHOW_DEMO_ACCOUNTS=false` and replace `YOUR-API-HOST` in [`apps/web/vercel.json`](apps/web/vercel.json). `/api/*` is rewritten to the API so the session cookie stays first-party.

## Roadmap

- [ ] Live demo deployment
- [ ] Multi-day week view in the calendar
- [ ] List-style agenda view on small screens
- [ ] Google Calendar / Outlook sync
- [ ] SSO for company sign-in
- [ ] Multiple offices and buildings

## Contributing

1. Fork the repo and create a branch: `git checkout -b feature/my-change`
2. Make sure `npm run check` and `npm run test:e2e` pass
3. Open a pull request

## License

Released under the [MIT License](LICENSE).
