# MeetSpace

A meeting room booking app: find a free room with the right equipment and book it in three clicks or fewer. Accessible (WCAG 2.2 AA), time-zone aware, and double bookings are impossible.

![Find a room](docs/screenshots/find-a-room.png)

**Docs:** [Technical design](docs/design.md) · [User guide](docs/user-guide.md)

| Calendar (drag or keyboard to book) | Dark mode |
|---|---|
| ![Calendar](docs/screenshots/calendar.png) | ![Calendar, dark](docs/screenshots/calendar-dark.png) |

## Phases

| # | Phase | Status |
|---|---|---|
| 1 | Monorepo, shared Zod schemas, Express API, PostgreSQL no-overlap constraint, API tests | ✅ Done |
| 2 | Web foundation: Vite/React/Tailwind design tokens, Storybook components, sign-in | ✅ Done |
| 3 | Room finder, booking dialog, My bookings | ✅ Done |
| 4 | Drag-to-book weekly calendar, time zones, optimistic updates with rollback | ✅ Done |
| 5 | Admin console and usage chart, dark mode, accessibility pass | ✅ Done |
| 6 | Playwright + axe tests, lint, CI, CSP, code splitting, design doc, user guide | ✅ Done |

## Stack

- **Front end:** React 19, TypeScript, Vite, Tailwind CSS 4, React Router, TanStack Query, React Hook Form
- **Design system:** tokens in [`apps/web/src/styles/tokens.css`](apps/web/src/styles/tokens.css) (light and dark, WCAG AA pairs), components in Storybook with the a11y addon
- **API:** Node.js, Express 5, TypeScript
- **Database:** PostgreSQL 17 in Docker
- **Shared:** `@meetspace/shared`, Zod schemas and booking rules used by both the API and the web app
- **Tests:** Vitest, Supertest, React Testing Library, MSW, Playwright, axe-core
- **Quality:** ESLint (typescript-eslint, jsx-a11y, react-hooks), GitHub Actions CI, Dependabot, `npm audit`

## Run it locally

Needs Node 22+ and Docker Desktop.

```bash
npm install
npm run db:up                                # Postgres on localhost:5434 (dev + test databases)
cp apps/api/.env.example apps/api/.env       # then set JWT_SECRET (command is in the file)
npm run db:seed                              # demo rooms, users and bookings
npm run dev                                  # API on :4000 + web app on http://localhost:5173
npm run storybook                            # component library on http://localhost:6006
npm test                                     # shared, API and web tests
npm run test:e2e                             # Playwright: production build + real API (own DB)
npm run check                                # lint + typecheck + tests
```

## Testing

| Suite | Tool | Runs against |
|---|---|---|
| Shared rules | Vitest | pure functions (overlap, slots, DST, schemas) |
| API | Vitest + Supertest | real PostgreSQL (`meetspace_test`) |
| Web | Vitest + Testing Library + MSW + axe-core | jsdom, fake API |
| End to end | Playwright + @axe-core/playwright | production build behind the real CSP, real API on `meetspace_e2e`. Includes colour contrast in light and dark. |

CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs lint, typecheck, all tests, a dependency audit and the build, then the Playwright suite, on every push and pull request.

## Deploying

- **Database:** any PostgreSQL 13+ (for example Neon). The API migrates itself on start.
- **API** (for example Render): `npm ci && npm run build -w @meetspace/api`, start with `npm start -w @meetspace/api`. Set `DATABASE_URL`, `JWT_SECRET` (48+ random bytes), `NODE_ENV=production`, `CORS_ORIGIN` and `OFFICE_TIME_ZONE`.
- **Web** (Vercel, root `apps/web`): set `VITE_SHOW_DEMO_ACCOUNTS=false`, and replace `YOUR-API-HOST` in [`apps/web/vercel.json`](apps/web/vercel.json). `/api/*` is rewritten to the API so the session cookie stays first-party. The same security headers are served there as in the tested preview build.

Demo accounts (local seed data only):

| Role | Email | Password |
|---|---|---|
| Admin | admin@meetspace.dev | Admin@12345 |
| Employee (IST) | priya@meetspace.dev | Priya@12345 |
| Employee (London) | arjun@meetspace.dev | Arjun@12345 |

## API

All routes are under `/api`. Everything except `auth/register` and `auth/login` needs the session cookie.

| Method | Path | Who | Notes |
|---|---|---|---|
| POST | `/auth/register` · `/auth/login` · `/auth/logout` | anyone | Sets or clears an httpOnly session cookie. Login is rate-limited. |
| GET / PATCH | `/auth/me` | signed in | PATCH updates name or time zone |
| GET | `/rooms?from&to&capacity&equipment&floor` | signed in | With `from`/`to`, each room has `available` |
| POST / PATCH / DELETE | `/rooms/:id` | admin | Delete is refused while upcoming bookings exist |
| GET | `/bookings?from&to&roomId` | signed in | Calendar feed. Others' bookings show as busy only. |
| GET | `/bookings/mine?scope=upcoming\|past` | signed in | |
| POST | `/bookings` | signed in | `repeatWeeks` 0–11 creates a weekly series, all or nothing |
| PATCH / DELETE | `/bookings/:id` | owner or admin | `DELETE ?series=true` cancels this and later occurrences |
| GET | `/stats/usage?from&to` | admin | Utilisation over Mon–Fri 09:00–18:00 office time |

Errors always look like `{ "error": { "code", "message", "details?" } }`.

## Front-end notes

- **Accessibility built into the components:** labels, hints and errors are linked with `aria-describedby` and `aria-invalid`. Dialogs use native `<dialog>` (real focus trap, Escape to close, focus goes back to the opener). Toasts announce through a polite live region. There's a skip link, one visible focus style, unique page titles, and support for reduced motion.
- **The same Zod schemas** drive the browser forms (`zodResolver`) and the API checks. Server field errors land on the matching input.
- **Session:** an httpOnly cookie, never read by JavaScript. `?next=` redirects only accept same-site paths. Signing out clears every cached response.

## Screens so far

- **Find a room** (`/`): date, start, duration, people, floor and equipment filters, all kept in the URL so a search can be shared or bookmarked. Free rooms are listed first. Each card shows Free, Busy or Maintenance as text and an icon, never colour alone. Loading, empty and error states are handled.
- **Booking dialog:** a summary line with the time in your zone and its UTC offset, a title, a people count checked against the room's capacity before sending, weekly repeats, and notes. A clash names every date that conflicts, and nothing is booked.
- **My bookings** (`/bookings`): Upcoming and Past, grouped by day in your time zone. Reschedule with a clash check. Cancelling needs confirmation, removes the booking from the list at once (and puts it back if the server refuses), and offers Undo. A weekly series can be cancelled from one week onwards.

- **Calendar** (`/calendar`): one day at a time (rooms × 30-minute slots, 07:00–22:00), with a week strip and previous/next week. The whole week loads in one request.
  - *Pointer:* drag across free slots to book. Selections stop at busy or past slots and at 8 hours. Drag your own booking to move it, even to another room, or drag its right edge to resize it. A preview turns red where it can't go.
  - *Keyboard:* it's an ARIA `grid` with a roving tabindex. Arrow keys move, Enter starts and finishes a selection, Escape cancels, and changes are announced in a live region. Every cell has a name like "Orion, 3:00 PM, free".
  - *No dragging required* (WCAG 2.5.7): clicking or pressing Enter on a booking opens its details, with Reschedule and Cancel.
  - *Optimistic:* moves and cancels show at once and roll back with an explanation if the server refuses.
  - The slot maths lives in pure functions ([`model.ts`](apps/web/src/features/calendar/model.ts)) with their own tests, including a DST day.

- **Admin** (`/admin`, admins only):
  - A rooms table to add, edit, close for maintenance and reopen, and delete. Delete is refused while the room has upcoming bookings, and the dialog offers to close the room instead.
  - Usage for this week, last week or the last 4 weeks: three stat tiles and two single-series bar charts. Each chart has one validated hue with its own dark-mode step, hover and focus tooltips, only the top value labelled, and a "Show as table" view.
- **Dark mode:** Light, Dark or System, saved per browser. A tiny external script applies it before first paint, so there's no flash and no inline script that a CSP would need to allow.
- **Accessibility testing:** every page and the booking dialog are checked by axe-core against WCAG 2.2 AA in the component tests. Colour contrast is checked in a real browser in Phase 6.

## Key design decisions

- **No double bookings, enforced by the database.** `bookings` has `EXCLUDE USING gist (room_id WITH =, during WITH &&)` on a half-open `[start, end)` range. Even simultaneous requests can't both win, and back-to-back meetings are allowed. The API also pre-checks, so it can name the clashing dates, and maps the constraint error to `409 BOOKING_CONFLICT`.
- **Times are stored in UTC** (`timestamptz`) and are only converted to a user's time zone for display. Bookings snap to 30-minute slots, last at most 8 hours, and can't start in the past.
- **One set of rules.** The same Zod schemas validate forms in the browser and requests on the server.
- **Privacy on the server.** People who aren't the owner or an admin get `title`, `description`, `attendees` and `ownerName` as `null`. Hiding them only in the UI wouldn't protect anything.
- **Security.** bcrypt password hashes, JWT in an `httpOnly` + `SameSite=Lax` cookie, helmet headers, CORS limited to the web origin, JSON-only request bodies (blocks form-based CSRF), a 20 KB body limit, parameterised SQL only, the same error for a wrong email or a wrong password, and no internal error details sent to clients.
