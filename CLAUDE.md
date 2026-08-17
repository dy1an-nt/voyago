# VoyaGo

Full-stack travel planning web app: search destinations, build trips, generate day-by-day
itineraries, estimate budgets, track expenses, convert currency, and surface health/safety
advisories. Express REST API, MySQL 8, and a frontend currently being rewritten in React.

CSC 648/848 SU26 team project (Sciber Dragons 05). Milestones M1–M5 are submitted; the app is
deployed to EC2 at http://18.221.127.14/.

## Current Phase: Frontend Rewrite

**The active work is replacing the vanilla multi-page frontend with a Vite + React + Tailwind
SPA.** The backend is finished and stable — treat it as a fixed contract and change it only when
the rewrite exposes a real API gap, not to make a component more convenient.

**The SPA is already live and deploying** — `/` serves React, and Landing, LogIn, SignUp, Home,
Dashboard, Trips, and the trip-creation wizard are done. Itinerary (progressive loading + Gemini
fallback) is next, then budget/expenses/currency, then notifications and the static Info pages.

Two frontends coexist until that list is finished: the legacy `.html` pages still build and serve,
and the wizard still hands off to `Loading.html`/`Itinerary.html`. Read the vanilla site as the
specification for what remains — each `src/features/*.js` module is the behavior its React
replacement owes, including the fallback and degradation paths that are easy to lose in a rewrite:
each `src/features/*.js` module is the behavior its React replacement owes, including the fallback
and degradation paths that are easy to lose in a rewrite (stale-cache destination summaries,
progressive itinerary loading, per-feature isolation so one broken widget can't blank a page).

Settled decisions — do not relitigate:

- **JavaScript with `.jsx`**, not TypeScript. Matches `documentation/coding_standards.md`.
- **SPA with React Router** — one `index.html`, client-side routes.
- **React Router only.** No TanStack Query, no shadcn/ui, no Zustand. Data fetching stays in a
  hand-rolled `api/client.js` called from hooks; shared state uses React context.
- **Tailwind utility classes only.** No custom CSS files; the old per-page `.css` files do not get
  ported.

## Operating Rules

This project runs on a usage-limited plan. These rules define how a session operates here —
follow them over default habits.

**Act, don't ask.** When you have enough information to proceed, proceed. Reversible actions that
follow from the request need no permission. Stop for exactly two things: destructive or
outward-facing operations (dropping DB data, force-push, deploys, anything that touches EC2) and
genuine scope changes. Never end a turn on a plan or a promise ("I'll do X next") — do X, then end
the turn. When a command errors, read the error, adapt, and retry; don't hand it back.

**A question is not a change request.** When the user asks a question or describes a symptom, the
deliverable is your analysis — report findings and stop. Fix when asked.

**Read before you edit.** Read the file you are editing, in this session, first — never edit from
memory or from what a neighboring file implies. When a task names a file, read its immediate
neighbors too: route ↔ service ↔ adapter, or page HTML ↔ its `src/features/` module.

**Copy the existing pattern.** Every route, service, adapter, and feature module in this repo has
the same shape (see Code Conventions). Find the closest existing one and match it. Novel structure
needs a stated reason.

**Never invent an API.** Before calling a function, endpoint, or library method not read this
session: read its definition, or confirm the package is in the relevant `package.json`. There are
two separate `package.json` files here and the backend is CommonJS while the frontend is ESM — a
helper existing on one side says nothing about the other.

**Smallest diff that solves the problem.** No drive-by refactors, renames, or formatting churn.
If a second bug surfaces mid-task, report it; don't silently widen the diff.

**Decide once.** Don't re-derive facts already established in the conversation or re-open settled
decisions. When a real choice appears, give one recommendation with the reason.

**Lead with the outcome.** The first sentence of the final message answers "what happened / what
did you find." Report failures verbatim with real command output — "should work" is a banned
phrase.

**Spend tokens like they're yours.** Batch independent tool calls into one block. Read the slice of
a file you need. Don't re-read a file you just edited — a failed edit errors loudly. Don't spawn a
subagent for work you can do inline; every spawn starts cold and re-buys context you already have.

**When stuck.** Two failed attempts at the same fix = stop, re-read the actual error text, and
re-derive the cause from evidence before attempt three. Never loop on variations of a guess.
Prefer `grep` / reading / `curl` over asking the user; ask only for user-owned decisions (scope,
spending money, destructive operations).

## Hard Gates Before Claiming Done

There is no TypeScript and no frontend test suite here, so "it compiles" is not available as
evidence. Work is not done until every line below is true; if a gate failed or couldn't run, the
summary says so explicitly.

1. `npm test` passes in `application/backend/` when anything under `src/adapters`,
   `src/services`, or `scripts/` changed (Node's built-in runner — no network or API keys needed;
   adapters are tested against stubbed `fetchImpl`).
2. `npm run build` passes in `application/frontend/` when React code changed. This is the only
   static check the frontend has — a bad import or missing export fails here and nowhere else, so
   it is not optional.
3. The changed flow was **exercised, not just written** — `curl` the endpoint, or load the route in
   the Vite dev server and drive the interaction — or the summary states exactly what wasn't run
   and why. For a rewritten page, that means clicking through it against a running backend, not
   confirming it renders.
4. The full diff was re-read top to bottom after the last edit.
5. Invariants re-checked against the diff: `requireAuth` + `requireTripOwnership` present on every
   trip-scoped route, errors thrown as `AppError`, no `console.log` left behind, validator enums
   still matching `schema.sql`, no `fetch` outside `api/client.js`.
6. If a schema change requires manual SQL (the containers only run `schema.sql` + seeds on **first**
   MySQL init — an existing volume will not pick up edits), the summary says so in its own
   paragraph, every time, even if mentioned earlier.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend (target) | React 19 + React Router, Vite 8, Tailwind, plain JS (`.jsx`) |
| Frontend (legacy, live) | Vanilla HTML/CSS/JS, multi-page, bundled by Vite |
| Backend | Node.js + Express 4 (CommonJS) |
| Database | MySQL 8 via `mysql2/promise` pool |
| Auth | JWT (`jsonwebtoken`) + `bcryptjs`, per-trip ownership checks |
| Testing | Node built-in test runner (`node --test`), backend only |
| Local env | Docker Compose (MySQL + backend + one-shot migration service) |
| Deploy | GitHub Actions → GHCR image → SSH to EC2 → `deploy/deploy.sh`, nginx in front |

**External services**, each isolated behind an adapter in `src/adapters/` so a provider outage
degrades one feature instead of failing the request: ExchangeRate-API, Nominatim, Geoapify,
Skyscanner (RapidAPI), Google Gemini, Tripadvisor hotels, REST Countries/Wikidata.

Gemini is an *optional* assistant. Its itinerary JSON is validated for a complete daily schedule
and plausible costs before display, and `flightFallback.service.js` / the local itinerary fallback
keep the workflow alive when it times out (`GEMINI_TIMEOUT_MS`). Never make an AI call a hard
dependency of a user flow.

## Folder Structure

```
.
├── application/
│   ├── backend/
│   │   ├── server.js                # Express entry: middleware, route mounting, listen
│   │   ├── src/
│   │   │   ├── routes/              # HTTP layer only — parse, call service, respond
│   │   │   ├── services/            # business logic + all SQL, one file per domain
│   │   │   │   └── recommendationStrategies/   # gemini.strategy.js
│   │   │   ├── adapters/            # third-party clients, factory + injectable fetchImpl
│   │   │   ├── middleware/          # auth.js, tripOwnership.js, errorHandler.js
│   │   │   ├── utils/               # AppError, validators, jwt, dbErrors
│   │   │   ├── db/pool.js           # mysql2 pool singleton
│   │   │   └── data/airports.json
│   │   ├── database/                # schema.sql, *_seeds.sql, migrations, voyagoERD.mwb
│   │   └── scripts/                 # one-off maintenance (destination summary generation)
│   ├── frontend/                    # React SPA (target shape)
│   │   ├── index.html               # the single entry; loads src/main.jsx
│   │   ├── src/
│   │   │   ├── main.jsx             # createRoot + <BrowserRouter>
│   │   │   ├── App.jsx              # route table, layout, protected-route wrapper
│   │   │   ├── pages/               # one PascalCase.jsx per route
│   │   │   ├── components/          # shared presentational components
│   │   │   ├── context/             # AuthContext, TripWizardContext
│   │   │   ├── hooks/               # useAuth, useTrip, per-resource fetch hooks
│   │   │   ├── api/client.js        # every fetch to the backend lives here (carried over)
│   │   │   └── utils/               # localCurrency, text (carried over)
│   │   ├── tailwind.config.js
│   │   └── vite.config.mjs          # single index.html entry after cutover
│   │   ⋮ legacy, still live until cutover:
│   │   ├── *.html, Info_html/, *.css
│   │   └── src/main.js, src/features/   # behavioral spec for the rewrite
│   ├── deploy/                      # deploy.sh, nginx-voyago.conf
│   ├── credentials/                 # access instructions only, no secrets committed
│   └── docker-compose.yml           # + docker-compose.override.yml for local builds
├── documentation/                   # team coding standards, git guidelines, mysql refs
├── milestones/M1..M5/               # submitted course deliverables — historical, do not edit
└── .github/workflows/deploy.yml     # build → GHCR → SSH deploy on push to master
```

## Commands

Backend (`application/backend/`):

```bash
npm run dev          # nodemon on :3000
npm test             # node --test over adapters, services, scripts
curl http://localhost:3000/api/health    # expect {"status":"ok","db":true}
```

Frontend (`application/frontend/`):

```bash
npm run dev          # docker compose up --wait, then vite
npm run build        # vite build → dist/  (the only static check the frontend has)
npm run preview      # serve the built output — use this to catch build-only breakage
```

Full stack from `application/`: `docker compose up` — MySQL on `127.0.0.1:3307`, API on
`127.0.0.1:3000`, migration service runs once MySQL is healthy.

## Deployment

The SPA is live and deploys through CI. The pipeline, in order:

1. **`build`** — backend Docker image → `ghcr.io/dy1an-nt/…-backend:latest`. This path must stay in
   lockstep with the `image:` in `docker-compose.yml`; when they diverge the server pulls a stale
   image and the deploy still reports success.
2. **`frontend`** — `npm ci && npm run build`, then rsync `dist/` to `dist.incoming` on the server.
   rsync, not scp: `public/` is mostly images that rarely change. The build never runs on the
   instance — it is memory-constrained, the same reason the backend image is built in CI.
3. **`deploy`** — SSH, then `deploy.sh`: `git pull`, compose pull/up, publish `dist.incoming` by
   directory rename, install and validate `nginx-voyago.conf`, reload, then verify.

Things that are easy to get wrong here, all of them already paid for once:

- `nginx-voyago.conf` **is** the live config — `deploy.sh` installs it every deploy and rolls back
  if `nginx -t` fails. Edit it in the repo; a change made directly on the server is overwritten.
- nginx roots at `application/frontend/dist` with `try_files $uri $uri/ /index.html`. Without that
  fallback every deep link and refresh outside `/` returns 404.
- `systemctl reload` returns *before* the new config serves. Anything checking the result must
  retry; `deploy.sh` polls for 20s.
- Under `set -o pipefail`, a `grep` that matches nothing aborts the script at the assignment,
  before any error branch runs. Guard such pipelines with `|| true` and test the captured value.
- The server pulls from this repo over SSH using a read-only deploy key (`~/.ssh/voyago_deploy`).
  It is private, so anonymous `git pull` will not work.
- Deploy verification asserts the hashed bundle loads and that an unknown path falls back. A plain
  200 on `index.html` proves nothing — it stays 200 over a white screen.

Legacy `.html` pages still build and serve alongside the SPA, which is what allows a page-by-page
cutover. Deleting one is part of cutover, not part of building its React replacement, and
`vite.config.mjs` must keep auto-discovering entries until they are actually gone.

## Rewrite Order

Port in dependency order, and keep each step shippable rather than opening every page at once:

1. Scaffold: Vite React plugin, Tailwind, router, `AuthContext`, `ProtectedRoute`, the ported
   `api/client.js` and `utils/`.
2. Auth (login, signup, profile menu) — everything else depends on a working session.
3. Home / destination search and summary — the highest-traffic read path.
4. Trip wizard (destination → budget → interests → details). Its cross-page state currently lives
   scattered in `localStorage`; in React it becomes one context, and `tripWizardReset.js` explains
   the stale-state cases that context has to keep handling.
5. Itinerary, including the progressive-loading and Gemini-fallback behavior.
6. Budget, expenses, currency conversion.
7. Notifications, dashboard, static Info pages, 404.
8. Cutover: delete the legacy pages, point `vite.config.mjs` at the single entry, update nginx.

## Database

MySQL schema `VoyaGoDB`, 29 tables. Core chain:
`Traveler → Trip → {Budget → Expense → SharedExpense, ItineraryItem, TripDestination,
TripInterest, FlightRecommendation, GroupTrip → GroupTraveler}`, with reference data in
`Destination / DestinationSummary / Country / Continent / Currency / ExchangeRate /
HealthRequirement / SafetyAdvisory / ActivityWarning / PointOfInterest / Attraction /
Accommodation / FoodStop / Shop / Notification / TripStatus / Profile`.

- Columns are `snake_case`; queries alias them to `camelCase` in the SELECT list so services and
  the API speak camelCase and only the SQL string knows about column names.
- Money is `DECIMAL(10,2)` — **not** integer cents. Keep it decimal end to end; format for display
  only, in the frontend.
- Composite primary keys are common (`Expense` is keyed on `expense_id, budget_id,
  itinerary_item_id`). Check the actual key before assuming a single-column PK.
- `schema.sql` and the seed files run only on first MySQL container init. Schema changes to an
  existing environment need a numbered, idempotent file in `database/` plus an explicit note that
  it must be applied by hand.
- Several ENUMs (`ItineraryItem.item_type`, `Expense.expense_status`, `GroupTraveler.role`) are
  mirrored as constant arrays in `src/utils/validators.js`. Change one, change both.

## Code Conventions

**Backend**

- Layering is strict: routes parse and respond, services own business logic and every SQL query,
  adapters own every outbound HTTP call. A route must not touch `pool`; a service must not touch
  `req`/`res`.
- Every route handler is `async (req, res, next)` wrapped in `try/catch` with `catch (err)
  { next(err) }`. Errors are thrown as `new AppError(status, message)` and formatted in one place
  by `middleware/errorHandler.js`.
- Error response shape is `{ error: { message } }`. Success responses are the bare resource
  (object or array), `201` on create, `204` with no body on delete.
- Trip sub-resources use `express.Router({ mergeParams: true })` and `router.use(requireAuth,
  requireTripOwnership)` at the top. `requireTripOwnership` puts `req.tripId` and `req.trip` on the
  request and 404s (never 403s) on someone else's trip — do not leak existence.
- Input is validated at the route boundary with helpers from `utils/validators.js`
  (`parsePositiveInt`, `parsePositiveDecimal`, `parse<Domain>Fields`), never inside the service.
- All SQL goes through `pool.execute` with `?` placeholders. No string interpolation of user input.
- Adapters are factory functions (`createXAdapter({ fetchImpl = fetch, apiKey = process.env.X })`)
  so tests inject a stub. Missing config throws `AppError(500, "X is not configured")`; upstream
  failures become `AppError(502, ...)`.
- Tests live next to the file as `<name>.test.js` and use `node:test` + `node:assert`. New adapter
  or service logic gets a test.
- No `console.log` in committed code (the backend is currently clean — keep it that way).
  `console.error` in the 500 branch of the error handler is the one intentional exception.

**Frontend (React)**

- One component per file. `PascalCase.jsx` for anything returning JSX, `camelCase.js` for hooks
  and utilities, `SCREAMING_SNAKE_CASE` for module constants. Default-export the component.
- Every backend call goes through `src/api/client.js` — no `fetch` in a component, hook, or page.
  Authenticated calls use `authenticatedRequest()`, which reads the JWT and sends
  `Authorization: Bearer`. The existing client is already framework-agnostic; port it, don't
  rewrite it.
- `API_BASE_URL` resolves to `http://localhost:3000/api` on localhost and same-origin `/api` in
  production. Never hardcode a host.
- Data fetching lives in a hook per resource (`useTrip`, `useExpenses`), not inline in a component.
  Each hook returns `{ data, loading, error }` and every consumer renders all three states plus
  empty — the old site handled these and losing them is the most likely rewrite regression.
- `useEffect` fetches must be cancellable: pass the `AbortSignal` through to `api/client.js` (it
  already accepts `signal`) and abort in the cleanup, so a fast route change can't set state on an
  unmounted component or land a stale response.
- Auth state lives in `AuthContext`; the token stays in `localStorage` under `"token"` so existing
  sessions survive the cutover. Route protection is one `<ProtectedRoute>` wrapper in the route
  table, never an ad-hoc redirect inside a page.
- Routes mirror the old URLs where practical so links and muscle memory survive, and every route
  has a catch-all `*` mapping to the 404 page.
- Tailwind utilities in the markup. No `.css` files, no `style` props, no CSS-in-JS. Repeated
  clusters become a component, not an `@apply` class.
- Render user data as JSX text (`{trip.name}`), never `dangerouslySetInnerHTML` — the app displays
  user-supplied trip, expense, and itinerary text.
- Lists rendered from API data key on the resource id (`expense.expenseId`), never the array index.

**Both**

- What + Why comments only, on the non-obvious: budget math, trip lifecycle, complex joins, auth
  and ownership logic, external-API quirks (rate limits, required headers). Never comment what the
  next line does or what changed.
- No secrets in the repo. All config comes from `application/backend/.env`, documented in
  `.env.example`; `application/credentials/` holds access instructions only.

## Git

Team conventions live in `documentation/git_guidelines.md`. What binds a session here:

- **`dy1an-nt/…-backup2` is the only repo that matters now.** The course org repo
  (`sfsu-joseo/…`) is retired; the class is over. It still holds its own secrets and an active
  workflow pointed at the same server, so never push there — a deploy from it would overwrite this
  one.
- Work lands on `master` (the default branch); a push to `master` touching `application/**` or the
  workflow **deploys to EC2**. Treat every commit as a potential deploy and never push without the
  gates above passing.
- More than one agent session works in this repo, sharing one working tree. HEAD and the branch can
  change under you mid-task. Stage explicit paths — never `git commit -a` or `git add -A` — and
  re-check `git branch --show-current` immediately before committing.
- Commit titles under 60 characters, details in the body. Small commits grouped by concept — never
  one monolith for a multi-part change.
- Sizable features go on `feature/<lowercase-name>` branches.
- Never `git push --force` (use `--force-with-lease` only when rebasing your own feature branch).
- Never delete or merge the `feedback` branch.
- `milestones/` holds submitted coursework — read it for context, don't edit it.

## Agent Team System

**Default: the lead session does every role itself, inline.** This is a maintenance-phase project
where most tasks are single-file fixes; a subagent spawn starts cold and re-buys context the lead
already has. Spawn only when the user asks, or when a task has genuinely independent backend and
frontend halves that are each large.

Roles, in workflow order, for anything sprint-sized:

1. **Architect** — before any code: requirements, DB changes, the API contract with concrete
   request/response examples, risks, success criteria. Both build steps read this, not each
   other's code.
2. **Backend** — routes, services, adapters, SQL, middleware, built to the contract. Report
   deviations from the contract explicitly, or "built to contract, no deviations."
3. **Frontend** — pages, components, hooks, `api/client.js` additions. Every data-fetching path
   handles loading, error, and empty state. When porting a page, read the vanilla module it
   replaces first and list the behaviors carried over — a rewrite that silently drops a fallback
   path is a regression, not a simplification.
4. **Security** — adversarial pass before commit, read-only (reports, never fixes): `requireAuth`
   on every protected route, `requireTripOwnership` on every `:tripId` route, ownership checks
   scoping *nested* resources too (an expense id from another trip, an itinerary item from another
   trip), parameterized SQL, no API keys in responses or logs, no `innerHTML` on user data, JWT
   secret never shipped to the client.
5. **QA** — before commit, read-only: happy path, invalid input, unauthenticated request, another
   traveler's trip id, empty data, and external-API failure (kill the key or stub a 502 and confirm
   the fallback path). Run `npm test`. Ends with BLOCK or CLEAR.
6. **Fix + commit** — apply findings, then land scoped commits.

While inline, keep role discipline: during the security and QA steps you only *record* findings —
write them down before applying any fix, so the review stays honest.

## Environment Variables

`application/backend/.env`, from `.env.example`:

```env
PORT=3000
DB_HOST=            # mysql under docker-compose, 127.0.0.1 natively
DB_PORT=3306
DB_USER=
DB_PASSWORD=
DB_NAME=

# Consumed by the mysql container on first init only
MYSQL_ROOT_PASSWORD=
MYSQL_DATABASE=
MYSQL_USER=
MYSQL_PASSWORD=

JWT_SECRET=

EXCHANGE_RATE_API_KEY=          # free tier ~50 calls/day — adapter caches rates for 24h
NOMINATIM_USER_AGENT=           # required by Nominatim policy: AppName/Version (contact_email)
GEOCODING_API_KEY=              # Geoapify, US City/State/ZIP origin lookup
GEOCODING_API_HOST=api.geoapify.com
SKYSCANNER_API_KEY=             # RapidAPI "Flights Scraper Sky"; 403s if not subscribed
SKYSCANNER_API_HOST=flights-sky.p.rapidapi.com
GEMINI_API_KEY=
GEMINI_TIMEOUT_MS=20000         # past this, the local fallback itinerary is used
HOTEL_API_KEY=
HOTEL_API_HOST=
```

Rotation steps are in `application/credentials/API_Keys_info.md`.

## Sharp Edges

- Two npm roots. `cd` into the right one; `npm test` only exists on the backend, `npm run build`
  only on the frontend.
- Backend is CommonJS (`require`), frontend is ESM (`import`). Don't copy module syntax across.
- The frontend has no test suite and no type checker. `npm run build` plus actually clicking the
  route is the entire safety net — treat both as mandatory, not as a formality.
- `application/frontend/` holds two frontends at once during the rewrite. Confirm which one a file
  belongs to before editing; a fix applied to a vanilla page that's about to be deleted is wasted.
- The live site serves the **build**, not the source. A `git pull` alone no longer ships frontend
  changes — CI has to build and upload them, so a frontend fix reaches production only via a
  deploy. See Deployment.
- `application/frontend/npm run dev` starts Docker Compose first — if it hangs, the containers are
  unhealthy, not Vite.
- Editing `schema.sql` does nothing to a database whose volume already exists. Apply changes by
  hand or recreate the volume (destructive — confirm with the user first).
- `Expense.itinerary_item_id` has only a bare FK to `ItineraryItem`, with no `trip_id` on
  `Expense`. Cross-trip attachment is blocked in the service layer, not the DB — preserve that
  check when touching expenses.
- `Dashboard.html` still references `./src/features/NavBar.js`, which does not exist; the browser
  404s on it. Dies with the rewrite — don't spend time fixing it.
- `vite.config.mjs` currently auto-discovers every `.html` as a build entry. It stays that way
  while both frontends coexist, and collapses to the single `index.html` entry only at cutover.
