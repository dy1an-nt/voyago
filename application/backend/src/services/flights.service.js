const { createSkyscannerAdapter } = require("../adapters/skyscanner.adapter");

// A fresh search often comes back "incomplete" with a sessionId that needs
// polling. We poll a bounded number of times server-side so the frontend
// gets a resolved (or best-effort) result in one round trip; if it's still
// incomplete after that, the frontend can hit pollSearch directly as a
// second round trip instead of us blocking the request indefinitely.
const MAX_POLL_ATTEMPTS = 3;
const POLL_INTERVAL_MS = 1500;

async function searchAirports(query, deps = {}) {
  const { adapter = createSkyscannerAdapter() } = deps;
  return adapter.searchAirport(query);
}

async function searchFlights(params, deps = {}) {
  const {
    adapter = createSkyscannerAdapter(),
    sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    maxPollAttempts = MAX_POLL_ATTEMPTS,
    pollIntervalMs = POLL_INTERVAL_MS,
  } = deps;

  let result = await adapter.searchFlights(params);

  let attempts = 0;
  while (result.status === "incomplete" && attempts < maxPollAttempts) {
    await sleep(pollIntervalMs);
    result = await adapter.pollIncompleteSearch({
      sessionId: result.sessionId,
      currency: params.currency,
      market: params.market,
      locale: params.locale,
    });
    attempts += 1;
  }

  return result;
}

async function pollSearch(params, deps = {}) {
  const { adapter = createSkyscannerAdapter() } = deps;
  return adapter.pollIncompleteSearch(params);
}

module.exports = { searchAirports, searchFlights, pollSearch };
