# MeetSpace: technical design

| | |
|---|---|
| **Status** | Implemented (v0.1) |
| **Scope** | Meeting room booking for one office: find, book, reschedule and cancel rooms; admin room management and usage reporting |
| **Readers** | Engineers working on or reviewing the codebase |

## 1. Problem and goals

Employees waste time finding a free room with the right equipment, and double bookings cause conflicts. Remote colleagues get confused by time zones.

**Goals**
- Book a suitable room in three clicks or fewer.
- Make double bookings impossible, even under concurrent requests.
- Show every time in the viewer's own time zone, correctly across daylight-saving changes.
- Be fully usable by keyboard and screen reader (WCAG 2.2 AA).
- Keep booking details private: others only see that a room is busy.

**Non-goals (v0.1):** calendar sync (Google/Outlook), multiple offices, approval workflows, recurring patterns other than weekly, SSO.

## 2. Personas

| Persona | Needs |
|---|---|
| Priya, employee (IST) | Find a free room for 6 people with video, tomorrow at 3 pm |
| Arjun, remote lead (London) | See and book times in his own zone without converting in his head |
| Meera, office admin | Add, edit and close rooms; see which rooms are under- or over-used |

## 3. Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[React SPA<br/>TanStack Query cache]
  end
  subgraph "Web host (Vercel)"
    Static[Static build<br/>+ security headers]
    Rewrite["/api/* rewrite"]
  end
  subgraph "API host (Render)"
    API[Express 5 API<br/>Zod validation]
  end
  DB[(PostgreSQL 17<br/>no-overlap constraint)]
  Shared[["@meetspace/shared<br/>Zod schemas + booking rules"]]

  UI -->|HTTPS, same origin| Static
  UI -->|"/api/* + httpOnly cookie"| Rewrite --> API --> DB
  Shared -. imported by .-> UI
  Shared -. imported by .-> API
```

- **Monorepo** (npm workspaces): `packages/shared`, `apps/api`, `apps/web`, `e2e`.
- **Same-origin API.** In development Vite proxies `/api`. In production the web host rewrites `/api/*` to the API. The session cookie stays first-party, so `SameSite=Lax` works and CORS isn't needed in the browser.
- **One source of truth for rules.** The shared package exports Zod schemas (`bookingCreateSchema`, `roomInputSchema`, …) and pure helpers (`overlaps`, `bookingWindowError`, `floorToSlot`). The web forms and the API validate with the same code, so they can't drift apart.

## 4. Data model

```mermaid
erDiagram
  users ||--o{ bookings : owns
  rooms ||--o{ bookings : "booked in"
  users { uuid id PK; text email UK; text password_hash; text role; text time_zone }
  rooms { uuid id PK; text name UK; int floor; int capacity; text[] equipment; bool blocked }
  bookings { uuid id PK; uuid room_id FK; uuid owner_id FK; uuid series_id; text title; int attendees; timestamptz start_time; timestamptz end_time; tstzrange during }
```

- All instants are `timestamptz` (UTC). Time zones are a display concern only.
- `during` is a generated `tstzrange(start_time, end_time, '[)')`. The half-open range means back-to-back meetings (10:00–11:00, 11:00–12:00) don't overlap.
- A weekly series is N independent rows sharing a `series_id`. That keeps queries and the overlap constraint simple, and still lets you cancel "this and later weeks".

## 5. Key decisions

### 5.1 Double bookings are prevented by the database
```sql
CONSTRAINT bookings_no_overlap EXCLUDE USING gist (room_id WITH =, during WITH &&)
```
An application-level "check then insert" has a race: two requests can both see the slot as free. The exclusion constraint makes the second insert fail atomically (`23P01`), and the API maps that to `409 BOOKING_CONFLICT`. The API also pre-checks inside the transaction, but only to give a better message that lists each clashing date of a weekly series. Correctness doesn't depend on that pre-check. A test fires five simultaneous requests for one slot and asserts that exactly one succeeds.

### 5.2 Time zones without a date library
The browser converts with `Intl.DateTimeFormat`: `zonedToUtc(date, time, tz)` guesses the offset, then corrects it once, which handles DST transitions. Each calendar slot boundary is converted on its own, so a DST day still shows 07:00–22:00 wall-clock time. There are tests for IST (+05:30), London in summer and winter, and the 29 March 2026 change. Chrome lists some zones under older names ("Asia/Calcutta"), so the time-zone menu always includes the user's saved zone.

### 5.3 Privacy is enforced by the server
`GET /bookings` returns `title`, `description`, `attendees` and `ownerName` as `null` unless the viewer owns the booking or is an admin. Hiding them only in the UI would still send them to every browser.

### 5.4 Optimistic updates with rollback
Moving or cancelling a booking updates every cached list (calendar week and My bookings) at once through TanStack Query `onMutate`. It restores a snapshot on error, then refetches. The user sees the change immediately, and a refused change snaps back with an explanation.

### 5.5 Accessible calendar
The calendar is an ARIA `grid` with a roving tabindex. Every cell has a name such as "Orion, 3:00 PM, free". Keyboard users press Enter to start a selection, use the arrow keys to extend it, and press Enter to book. Booking blocks are `aria-hidden` visuals for the pointer, and the same information and actions are available on the cells. Clicking or pressing Enter on a booking opens a details dialog with Reschedule and Cancel, so dragging is never required (WCAG 2.5.7).

### 5.6 Design tokens
Colours are CSS variables in `apps/web/src/styles/tokens.css`, named to match Figma variables, with separate Light and Dark modes (not an automatic inversion). Every text and background pair meets 4.5:1. Chart marks have their own token, checked with a palette validator for lightness band and 3:1 contrast in each mode.

## 6. Security

| Threat | Mitigation |
|---|---|
| Session theft through XSS | JWT in an `httpOnly` cookie that scripts can't read. A strict CSP: `script-src 'self'`, no inline scripts, no eval. React escapes output and `dangerouslySetInnerHTML` is never used. |
| CSRF | `SameSite=Lax` cookie, and mutating requests must be `application/json` (forms can't send that cross-site) |
| Brute-force login | `express-rate-limit` (10 per 15 minutes per IP). bcrypt cost 12. The same error and timing for an unknown email or a wrong password. |
| Privilege escalation | Role is never taken from the request body. Admin routes check the role server-side. The user is reloaded on every request, so role changes apply immediately. |
| Injection | Parameterised SQL only. Zod validates every body, query and param. A 20 KB body limit. |
| Open redirect | `?next=` only accepts same-site paths (`/x`, not `//x` or `https://…`) |
| Information leaks | Errors return `{code, message}` only, never stacks or SQL. Logs exclude request bodies. |
| Clickjacking and other attacks | `frame-ancestors 'none'`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, COOP (shared by `vite preview` and `vercel.json`, and checked by a test) |
| Vulnerable dependencies | `npm audit --omit=dev` in CI, and Dependabot weekly |

## 7. Testing strategy

| Layer | Tool | What it covers |
|---|---|---|
| Shared rules | Vitest | overlap, slot alignment, windows, DST, schemas |
| API | Vitest + Supertest on real Postgres | auth and cookies, validation, overlap constraint and concurrency, weekly series all-or-nothing, privacy, permissions, stats maths |
| Components and pages | Vitest + Testing Library + MSW | forms, dialogs, filters in URL, optimistic rollback, calendar keyboard and pointer, axe-core checks (WCAG 2.2 AA, no colour contrast in jsdom) |
| End to end | Playwright + @axe-core/playwright | production build behind the real CSP, real mouse drag, keyboard-only booking, privacy across users and time zones, axe including colour contrast in light and dark |

E2E tests fail on any console error, which catches CSP violations. They run against their own database (`meetspace_e2e`), reseeded on each run.

## 8. Trade-offs and future work

- **Day view with week navigation** rather than a full week grid: rooms × slots × 7 days is too dense to read or navigate by keyboard. A per-room week view would be the next addition.
- **ESLint 9** is pinned because `eslint-plugin-jsx-a11y` doesn't support ESLint 10 yet.
- **No WebSocket push:** other people's changes arrive on refetch (window focus, or after your own change). Server-sent events would make the calendar live.
- **Single office time zone for stats** (`OFFICE_TIME_ZONE`). Multiple offices would need a per-room zone.
