# VoyaGo

This directory contains the complete source code for VoyaGo, a trip-planning web application.

---

## About the Project

VoyaGo helps travelers search for destinations and organize trip itineraries. Users create an
account, search a database-backed catalog of destinations, and build out a trip around the
destinations they pick.

- **Frontend:** static, multi-page site (vanilla HTML/CSS/JS) served with Vite
- **Backend:** Node.js/Express REST API
- **Database:** MySQL

---

## Features

- **Account registration and login** — email/username/password auth with hashed passwords and
  JWT-based sessions (`/api/auth/register`, `/api/auth/login`)
- **Destination search** — full-text search against a MySQL-backed destination catalog
  (`/api/destinations/search`)
- **Traveler profile** — authenticated lookup of the current user (`/api/travelers/me`)
- **Itinerary and trip pages** — dedicated pages for browsing destinations and building an
  itinerary (`Destination.html`, `Itinerary.html`)

---

## Installation and Setup

### Prerequisites

- Node.js 18+
- npm
- MySQL 8 (or Docker, see below)

### Backend

```bash
cd application/backend
npm install
cp .env.example .env   # fill in DB_HOST, DB_USER, DB_PASSWORD, DB_NAME, JWT_SECRET, etc.
npm run dev             # nodemon, http://localhost:3000
```

### Frontend

```bash
cd application/frontend
npm install
npm run dev              # vite dev server, opens VoyaGo.html
```

### Full stack via Docker

From `application/`:

```bash
docker compose up
```

This starts MySQL (seeded from `backend/database/schema.sql` and `seeds.sql`) and the backend
API. `docker-compose.override.yml` is picked up automatically for local development and builds
the backend image from source instead of pulling from GHCR.

---

## Usage

1. Start the backend (native or Docker) so the API is available on `http://localhost:3000`.
2. Start the frontend dev server and open `VoyaGo.html`.
3. Register an account, then search for a destination to start building an itinerary.

`GET /api/health` reports API and database connectivity and is useful for confirming the stack
is wired up correctly.

---

## Configuration

Backend configuration lives in `application/backend/.env` (see `.env.example` for the full list):

| Variable | Purpose |
|---|---|
| `PORT` | Port the Express server listens on |
| `DB_HOST` / `DB_PORT` / `DB_USER` / `DB_PASSWORD` / `DB_NAME` | MySQL connection |
| `MYSQL_ROOT_PASSWORD` / `MYSQL_DATABASE` / `MYSQL_USER` / `MYSQL_PASSWORD` | Consumed by the MySQL container on first init |
| `JWT_SECRET` | Signing secret for auth tokens |

No secrets are committed to the repo — see `application/credentials/` for access instructions
(SSH, DB, API keys), which is provided out-of-band to authorized team members.

---

## Project Structure

```
application/
├── backend/
│   ├── server.js              # Express entry point
│   ├── src/
│   │   ├── routes/            # auth, destinations, travelers, health
│   │   ├── services/          # business logic per domain
│   │   ├── middleware/        # auth guard, error handling
│   │   └── db/                # MySQL connection pool
│   └── database/               # schema.sql, seeds.sql, ERD
├── frontend/
│   ├── *.html                  # VoyaGo, Destination, Itinerary, index, about pages
│   ├── src/                    # api client and feature modules
│   └── vite.config.mjs
├── deploy/                     # deploy.sh, nginx config, deployment README
├── credentials/                # access instructions (no secrets committed)
└── docker-compose.yml          # backend + MySQL for local/prod
```

---

## Contributing

- All work is committed directly to `master` (see `documentation/git_guidelines.md` for the
  team's git conventions — commit style, branching for larger features, and pull rules).
- Follow `documentation/coding_standards.md` for code style.
- Run and verify changes locally (frontend dev server + backend + DB) before pushing.

---

## Deployment

The site is deployed to an EC2 instance behind nginx. See
[`application/deploy/README.md`](deploy/README.md) for the live URL and deploy steps.

---

## License

No license has been chosen yet.

---

## Credits

| Name | Role(s) |
|---|---|
| Dylan Teopaco | Team Lead, Backend |
| Rosa Melton | Database |
| Patricia Ann Payumo | Technical Writer, Backend |
| Yuya Hamase | Technical Writer, Frontend |
| Gokul Krishna Radhakrishnan Nair | Frontend |

Built for CSC648/848 — Software Engineering, San Francisco State University.
