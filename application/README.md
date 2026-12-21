# VoyaGo developer guide

For an overview and screenshots, start with the [project README](../README.md).

**Plan smarter · Travel safer · Experience more**

VoyaGo is a full stack travel planning web application that helps travelers search destinations,
create trips, generate itineraries, estimate budgets, track expenses, view safety and health
information, and receive trip related notifications. It uses a React frontend built with Vite, an
Express REST API, and a MySQL database seeded with destination, currency, itinerary, and
health/safety data.

---

## Overview

Rather than making travelers use separate tools for destination research, itinerary planning,
budgeting, expenses, and currency conversion, VoyaGo connects those activities into one continuous
workflow. A traveler creates an account, searches the destination catalog, reviews a destination's
summary and stored U.S. Department of State advisory level, then enters travel dates, a budget, and
personal interests. VoyaGo builds a structured daily itinerary from that input, which the traveler
can review and edit.

Google Gemini is used as an *optional assistant* for personalized itinerary recommendations. AI
output is validated for a complete daily schedule and plausible estimated costs before it is shown.
If Gemini is unavailable or returns an unusable response, a non-AI fallback itinerary is generated
so the planning workflow can continue. The traveler remains responsible for reviewing and editing
all recommendations.

---

## Features

| Area | Description |
|---|---|
| **Accounts** | Registration and login with hashed passwords and JWT sessions |
| **Destination search** | Search a MySQL backed catalog by name or city |
| **Live discovery and maps** | Explicit Nominatim location search plus Geoapify nearby places and static maps, with seeded database fallback |
| **Destination summaries** | City, country, overview, and stored U.S. State Department advisory level |
| **Travel readiness** | Persistent health checklists, sourced safety advisories, and dismissible activity warnings |
| **Trip wizard** | Destination → Budget → Interests → Trip details, then itinerary generation |
| **Itinerary** | Day-by-day activities, meals, nearby places, and persisted travel-time segments |
| **Packing** | Per-trip categorized packing lists with packed state |
| **Group planning** | Itinerary approval state and consensus enforcement for trip groups |
| **Flight recommendation** | Nearest-airport lookup from a city/state/ZIP origin, with round trip pricing |
| **Accommodation** | Candidate lodging suggestions with nightly and total cost |
| **Budget** | Flight, accommodation, activities, food, and transportation totalled against the trip budget |
| **Expenses** | Recorded expenses compared against the budget, with over-budget indication |
| **Currency** | Live conversion, plus destination currency equivalents shown alongside USD |
| **Notifications** | Trip status, health reminders, and advisory change alerts |
| **Info pages** | FAQ, Features, How It Works, Privacy Policy, Terms of Use, and a custom 404 |

---

## Tech Stack

- **Frontend:** React 19 + React Router, Tailwind, built with Vite
- **Backend:** Node.js + Express REST API
- **Database:** MySQL 8
- **Auth:** JSON Web Tokens, hashed passwords, per-trip ownership checks
- **Testing:** Node's built-in test runner (`node --test`)
- **Deployment:** Docker Compose, nginx, GitHub Actions → GHCR → EC2

The React single-page application owns the complete traveler workflow. React Router handles app
and information routes; nginx redirects supported legacy `.html` URLs to their React equivalents.

---

## Project Structure

```
application/
├── backend/
│   ├── server.js              # Express entry point and route mounting
│   ├── src/
│   │   ├── routes/            # HTTP route handlers
│   │   ├── services/          # business logic per domain
│   │   ├── adapters/          # third-party API clients
│   │   ├── middleware/        # auth guard, trip ownership, error handling
│   │   ├── utils/             # validators, JWT, error helpers
│   │   └── db/                # MySQL connection pool
│   ├── database/              # schema, seeds, migrations, ERD
│   └── scripts/               # one-off maintenance scripts
├── frontend/
│   ├── index.html             # React SPA entry
│   ├── src/
│   │   ├── main.jsx, App.jsx  # root render and route table
│   │   ├── pages/             # one component per route
│   │   ├── components/        # shared UI
│   │   ├── context/           # auth and wizard state
│   │   ├── hooks/             # per-resource data fetching
│   │   ├── api/client.js      # fetch wrappers for the backend
│   │   └── lib/, utils/       # shared helpers
│   └── vite.config.mjs        # single index.html entry
├── deploy/                    # deploy.sh, nginx config, deployment README
├── credentials/               # access instructions (no secrets committed)
└── docker-compose.yml         # backend + MySQL for local and production
```

---

## Prerequisites

- Node.js 22+ (the test script uses glob patterns that older versions do not expand)
- npm
- Docker and Docker Compose (or a local MySQL 8 instance)

---

## Environment Setup

The backend requires a `.env` in `application/backend/`, based on `.env.example`:

```bash
cd application/backend
cp .env.example .env
```

The example file holds working local defaults, so no edits are needed to boot the stack. External API keys
are optional locally. Replace every password and `JWT_SECRET` anywhere else.

| Variable | Purpose |
|---|---|
| `PORT` | Port the Express server listens on |
| `DB_HOST` / `DB_PORT` / `DB_USER` / `DB_PASSWORD` / `DB_NAME` | MySQL connection |
| `MYSQL_ROOT_PASSWORD` / `MYSQL_DATABASE` / `MYSQL_USER` / `MYSQL_PASSWORD` | Consumed by the MySQL container on first init |
| `JWT_SECRET` | Signing secret for auth tokens |
| `EXCHANGE_RATE_API_KEY` | Live currency conversion |
| `NOMINATIM_USER_AGENT` | Required User-Agent for Nominatim geocoding |
| `GEOCODING_API_KEY` / `GEOCODING_API_HOST` | Geoapify origin geocoding, nearby places, and static maps |
| `SKYSCANNER_API_KEY` / `SKYSCANNER_API_HOST` | Flight search via RapidAPI |
| `GEMINI_API_KEY` / `GEMINI_TIMEOUT_MS` | AI itinerary recommendations |

No secrets are committed to the repo. See `application/credentials/` for access instructions
(SSH, DB, API keys), provided to authorized team members.

---

## Running Locally

### Full stack via Docker

From `application/`:

```bash
docker compose up
```

Starts MySQL on `127.0.0.1:3307`, the backend API on `127.0.0.1:3000`, and a migration service
that runs once MySQL reports healthy. `docker-compose.override.yml` is picked up automatically for
local development and builds the backend image from source instead of pulling from GHCR.

### Backend

```bash
cd application/backend
npm install
npm run dev              # nodemon, http://localhost:3000
```

Confirm the stack is wired up correctly:

```bash
curl http://localhost:3000/api/health
```

Expected: `{"status":"ok","db":true}`

Create a demo account with a planned trip (safe to re-run):

```bash
npm run seed:demo
```

### Frontend

```bash
cd application/frontend
npm install
npm run dev
```

The `dev` script brings up Docker Compose first (waiting for healthy containers), then opens Vite.
The frontend calls `http://localhost:3000/api` when served from localhost, and the same-origin
`/api` when deployed.

`npm run build` produces `dist/` and is the only static check the frontend has — there is no type
checker and no frontend test suite, so run it before pushing anything under `frontend/`.

---

## Database Setup

Docker initializes the schema and seed data automatically, in this order:

```
backend/database/schema.sql
backend/database/lookup_seeds.sql
backend/database/destination_seeds.sql
backend/database/itinerary_seeds.sql
backend/database/health_safety_seeds.sql
```

The one-shot migrator then applies numbered migrations in order. Migrations `001` through `004`
add destination uniqueness, packing items, group itinerary approvals, and activity-warning state.

The entity-relationship model is in `backend/database/voyagoERD.mwb`, with exported diagrams in the
milestone folders.

---

## API Overview

All routes are prefixed with `/api`. Trip sub-resources are nested under a trip ID and enforce
ownership, so a traveler can only reach their own trips.

| Route | Purpose |
|---|---|
| `GET /api/health` | Service and database health |
| `/api/auth` | Register, log in |
| `/api/travelers` | Current traveler profile |
| `/api/destinations` | Seeded/live search, summary, readiness, popular, and nearby places |
| `/api/maps/static` | Validated Geoapify static-map proxy |
| `/api/flights` | Airport search, flight search, round-trip recommendation |
| `/api/currency` | Live conversion between supported currencies |
| `/api/notifications` | List and mark notifications read |
| `/api/trips` | Create, list, update, and delete trips |
| `/api/trips/:tripId/destinations` | Destinations attached to a trip |
| `/api/trips/:tripId/interests` | Traveler interests for a trip |
| `/api/trips/:tripId/itinerary` | Itinerary items and travel-time segments |
| `/api/trips/:tripId/health-requirements` | Persistent trip health checklist |
| `/api/trips/:tripId/packing-items` | Per-trip packing list |
| `/api/trips/:tripId/budget` | Trip budget |
| `/api/trips/:tripId/recommendations` | AI itinerary recommendations |
| `/api/trips/:tripId/advisories` | Safety, health, and persistent activity-warning status |
| `/api/trips/:tripId/accommodations` | Accommodation recommendations |
| `/api/trips/:tripId/expenses` | Recorded expenses |
| `/api/trips/:tripId/expenses/:expenseId/shares` | Shared expense splits |
| `/api/trips/:tripId/group` | Trip group |
| `/api/trips/:tripId/group/members` | Group membership |

### External services

Adapters isolate every third-party dependency, so a provider outage degrades one feature rather
than failing the whole request:

REST Countries · Nominatim · Geoapify · ExchangeRate API · Skyscanner (RapidAPI) · Google Gemini ·
Wikidata accommodation lookup · Tripadvisor hotels

---

## Testing

```bash
cd application/backend
npm test
```

Runs Node's built-in test runner across `src/adapters`, `src/services`, and `scripts` 
Adapters are tested against stubbed responses, so the suite needs no
network access or API keys.

---

## Contributing

- All work is committed to `master`; see `documentation/git_guidelines.md` for the team's git
  conventions (commit style, branching for larger features, and pull rules).
- Follow `documentation/coding_standards.md` for code style.
- Run and verify changes locally (frontend dev server + backend + DB) before pushing.

---

## Deployment

> The EC2 server has been retired and the workflow is manual only. This section describes the pipeline as it ran.

The application was deployed to an AWS EC2 instance behind nginx. A push to `master` touching
`application/**` (or the workflow itself) runs `.github/workflows/deploy.yml`, which has three
jobs:

1. **`build`** — builds the backend image and pushes it to GHCR. This tag must match the `image:`
   in `docker-compose.yml`; if they diverge, the server pulls a stale image and the deploy still
   reports success.
2. **`frontend`** — runs `npm ci && npm run build`, then rsyncs `dist/` to the server. Neither
   build runs on the instance: it is memory-constrained.
3. **`deploy`** — connects over SSH and runs `deploy/deploy.sh`, which pulls the latest code,
   reclaims disk if space is low, pulls the new image, restarts containers, publishes the uploaded
   frontend build, installs and validates the nginx config, then reloads.

nginx serves the **built** frontend from `application/frontend/dist` and reverse-proxies `/api` to
the backend container. Unmatched paths fall back to `index.html` so React Router owns client-side
routes, and legacy `.html` URLs redirect to their React equivalents. A `git pull` alone no longer ships
frontend changes — they have to be built and uploaded, so use the pipeline rather than editing
files on the server.

The deploy verifies its own work before reporting success: it requires the hashed JS bundle
referenced by `index.html` to load, an unknown path to fall back to the SPA, and `/api/health` to
report a reachable database. A plain `200` on `index.html` is not treated as proof, because that
stays `200` over a white screen.

To deploy manually:

```bash
gh workflow run deploy.yml -R dy1an-nt/voyago --ref master
```

See [`application/deploy/README.md`](deploy/README.md) for the server rules.

---

## License

MIT. See [`LICENSE`](../LICENSE).

---

## Team Contributions

| Member | Role(s) | Contributions |
|---|---|---|
| **Dylan Gabe Teopaco** | Team Lead, Backend | Backend architecture, API design, deployment pipeline, third party integration, bug fixes |
| **Rosa Melton** | Database | Schema design, ERD, seed data, migrations, documentation, QA and data cleanup |
| **Yuya Hamase** | Technical Writer, Frontend | Trip flow, itinerary generation and editing, recommendations, advisories and warnings |
| **Patricia Ann Payumo** | Technical Writer, Backend | Frontend pages, styling consistency, informational pages, navigation |
| **Gokul Krishna Radhakrishnan Nair** | Frontend | Responsive UI, about and team pages, loading and error states, layout fixes |

---

## Credits

**Data and services.** Destination advisory levels are based on U.S. Department of State guidance
and health requirements on U.S. CDC guidance, both stored in the project database. Live data is
retrieved from the external services listed under *API Overview*, each used under its own terms of
service.

**AI assistance.** Claude, Chatgpt, and Copilot was used as a productivity aid during development — for code
review, debugging, and iteration. Consistent with the course policy in the course README,
AI was not a substitute for the team's own understanding, judgment, or ownership: all committed
work is understood and defensible by the team member who committed it.

Built for CSC648/848 — Software Engineering, San Francisco State University.
