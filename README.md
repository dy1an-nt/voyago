# VoyaGo

[![CI](https://github.com/dy1an-nt/voyago/actions/workflows/ci.yml/badge.svg)](https://github.com/dy1an-nt/voyago/actions/workflows/ci.yml)

**A full-stack travel planner that checks whether you're ready for a trip, not just where you're going.**

VoyaGo puts destination research, itineraries, budgets, and expenses in one workflow. Before you commit to a place, it shows U.S. State Department advisory levels and CDC health guidance next to your other options.

React 19 · Express · MySQL 8 · Docker Compose · nginx · GitHub Actions

![VoyaGo landing page](documentation/images/landing.jpg)

## What it does

**Compare destinations on safety and health.** Up to three side by side, each linked to its official source. The seed data covers 211 destinations and 1,808 health guidance entries.

![Tokyo, Mexico City and Cairo compared by travel advisory and health guidance](documentation/images/compare.png)

**Plan each day, then track the money.** Itineraries can be generated or edited by hand, and expenses count against the trip budget.

| Itinerary | Expenses |
|---|---|
| ![Day-by-day Tokyo itinerary with costs](documentation/images/itinerary.png) | ![Expenses tracked against a $3,000 budget](documentation/images/expenses.png) |

It also handles packing lists, health checklists, notifications, currency conversion, flight and lodging suggestions, and group trips that can't move forward until every member approves the itinerary.

*Screenshots show the demo trip created by `npm run seed:demo`.*

## Architecture

```mermaid
flowchart LR
    Browser["React SPA"] --> nginx
    nginx -->|"/api"| Routes
    subgraph API["Express API"]
        Routes["Routes<br/>auth, ownership, validation"] --> Services["Services<br/>business logic, SQL"]
        Services --> Adapters["Adapters<br/>one per provider"]
    end
    Services --> MySQL[("MySQL 8")]
    Adapters --> External["Gemini, Geoapify, Nominatim,<br/>ExchangeRate-API, Skyscanner, Tripadvisor"]
```

The core of the data model, designed by Rosa Melton:

<details>
<summary>Entity-relationship diagram</summary>

![Entity-relationship diagram of the core VoyaGo tables](documentation/images/erd.png)

</details>

## Engineering decisions

- **AI is optional.** Gemini's itinerary must fill every expected day and time slot with a valid cost. If it times out or returns something unusable, a local generator fills the same slots. See [`recommendation.service.js`](application/backend/src/services/recommendation.service.js).
- **One provider failing doesn't take down the page.** Each third-party API sits behind its own adapter with an injectable `fetch`, so failures are contained and tests need no network or API keys.
- **Trip IDs can't be probed.** Requesting someone else's trip returns 404, not 403, so the response never confirms that it exists. See [`tripOwnership.js`](application/backend/src/middleware/tripOwnership.js).
- **Trip status updates are safe under concurrent reads.** Status follows the trip dates through a conditional `UPDATE`, so only one request records the change and sends the notification. See [`trip.service.js`](application/backend/src/services/trip.service.js).
- **Deploys verify themselves.** The script rolls back an invalid nginx config, then checks that the JavaScript bundle loads, deep links resolve, and the API can reach its database. See [`deploy.sh`](application/deploy/deploy.sh).

## Deployment

VoyaGo ran on AWS EC2 behind nginx. GitHub Actions built the backend image and the frontend, then shipped both on every push to `master`. The server has since been shut down to save costs, so the workflow is now manual and there is no live demo. The [deployment guide](application/deploy/README.md) covers how it worked.

## Run it locally

You need [Docker Desktop](https://www.docker.com/products/docker-desktop/) and Node.js 22 or later. No API keys are required: features without a key show their fallback state.

```bash
git clone https://github.com/dy1an-nt/voyago.git
cd voyago/application
cp backend/.env.example backend/.env
docker compose up -d --build --wait      # MySQL, migrations, API on :3000

cd backend && npm run seed:demo          # demo account and Tokyo trip
cd ../frontend && npm ci && npm run dev  # opens the app
```

Log in with `demo@voyago.example` / `voyago-demo`.

## Tests

```bash
cd application/backend && npm ci && npm test
```

The backend has 214 tests on Node's built-in runner. CI runs them, builds the frontend, then starts the whole Docker Compose stack and creates the demo trip through the live API. The frontend has no automated tests yet.

## Team

Built by five students for CSC 648 (Software Engineering) at San Francisco State University, Summer 2026.

| Member | Focus |
|---|---|
| [**Dylan Teopaco**](https://github.com/dy1an-nt) | Team lead. Backend architecture, API, authentication, integrations, deployment pipeline, and the later React rewrite |
| [**Rosa Melton**](https://github.com/murlokian) | Database schema, ERD, seed data, migrations, and QA |
| [**Yuya Hamase**](https://github.com/YuyaHamase) | Trip flow, itinerary generation, recommendations, and advisories |
| [**Patricia Ann Payumo**](https://github.com/tsuchiii) | Original frontend pages, styling, navigation, and technical writing |
| [**Gokul Krishna Radhakrishnan Nair**](https://github.com/gokulkrishnaradhakrishnannair) | Original responsive UI, team pages, loading and error states |

AI coding tools (Claude, ChatGPT, and Copilot) were used during development, including on the React rewrite.

## More documentation

- [Developer guide](application/README.md): configuration, API routes, and database setup
- [Coding standards](documentation/coding_standards.md)

[MIT License](LICENSE)
