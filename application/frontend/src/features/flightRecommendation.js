import { fetchDatabaseTrip, fetchRoundTripFlight } from "../api/client.js";
import { withLocal } from "../utils/localCurrency.js";

const FLIGHT_RESULT_KEY = "voyagoFlightRecommendation:v5";

function isExplicitUSLocation(value) {
  return /\b\d{5}(?:-\d{4})?\b/.test(String(value || ""))
    || /,\s*(?:CA|California)(?:\s*,|\s|$)/i.test(String(value || ""));
}

function recommendationMatchesRequest(prepared) {
  if (!prepared?.request || !prepared?.result?.originPlace) return false;
  if (!isExplicitUSLocation(prepared.request.origin)) return true;
  const place = `${prepared.result.originPlace.name || ""} ${prepared.result.originPlace.subtitle || ""}`;
  return /\b(united states|usa|us)\b/i.test(place);
}

function tripContextKey(tripId) {
  return `voyagoTripContext:${tripId}`;
}

function flightResultKey(tripId) {
  return `${FLIGHT_RESULT_KEY}:${tripId}`;
}

function savedTripContext(tripId) {
  if (!tripId) return {};
  try {
    return JSON.parse(localStorage.getItem(tripContextKey(tripId)) || "{}") || {};
  } catch {
    return {};
  }
}

function sessionValue(key) {
  return sessionStorage.getItem(key) || "";
}

function tripContext(trip, saved = {}) {
  const description = String(trip?.description || "");
  const originMatch = description.match(/\sfrom\s(.+?)\.?$/i);
  const travelerMatch = description.match(/for\s(\d+)\straveler/i);
  const displayOrigin = (saved.currentLocation || originMatch?.[1] || "").replace(/\.$/, "");
  return {
    origin: displayOrigin,
    displayOrigin,
    destination: trip?.destinations?.[0]?.city || saved.destination || "",
    departDate: String(trip?.startDate || saved.startDate || "").slice(0, 10),
    returnDate: String(trip?.endDate || saved.endDate || "").slice(0, 10),
    adults: Math.max(1, Number(saved.travelers || travelerMatch?.[1]) || 1),
  };
}

function formatMoney(amount, currency = "USD") {
  return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
}

function formatDateTime(value) {
  if (!value) return "Time unavailable";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function duration(minutes) {
  const value = Number(minutes);
  if (!Number.isFinite(value)) return "Unavailable";
  return `${Math.floor(value / 60)}h ${value % 60}m`;
}

function stops(count) {
  const value = Number(count);
  if (!Number.isFinite(value)) return "Unavailable";
  return value === 0 ? "Non-stop" : `${value} stop${value === 1 ? "" : "s"}`;
}

function setText(id, text) {
  const node = document.getElementById(id);
  if (node) node.textContent = text;
}

// `usd` is optional: pass it (with the currency the amount is actually in) to
// have the destination-currency equivalent rendered alongside, the same way
// databaseItinerary writes the rows it owns. Without it the row is plain text,
// which is what the "Unavailable" states want.
function setBudgetRow(label, text, usd = null, sourceCurrency = "USD") {
  document.querySelectorAll(".budget-table tr").forEach((row) => {
    if (row.querySelector("th")?.textContent.trim() !== label) return;
    const cell = row.querySelector("td");
    if (usd == null) cell.textContent = text;
    else cell.innerHTML = withLocal(text, usd, sourceCurrency);
  });
}

// A failed lookup must not leave a stale price behind in data-amount, or the
// total would keep counting a flight the traveller is not being offered.
function unavailableFlightRow() {
  setBudgetRow("Flight", "Unavailable");
  const flightBudget = document.getElementById("budget_flight");
  if (flightBudget) flightBudget.dataset.amount = "0";
  document.dispatchEvent(new CustomEvent("voyago:budget-recalculate"));
}

function renderRecommendation(result, context) {
  const outbound = result.outbound;
  const inbound = result.return;
  const carrier = outbound.carrier === inbound.carrier
    ? outbound.carrier
    : [outbound.carrier, inbound.carrier].filter(Boolean).join(" / ");
  setText("flight_carrier", carrier || "Recommended round trip");
  setText("flight_price", formatMoney(result.totalPrice, result.currency));
  setText("flight_origin", context.displayOrigin || context.origin);
  setText("flight_from_airport", `${result.originPlace.name} (${outbound.origin || result.originPlace.skyId})`);
  setText("flight_to_airport", `${result.destinationPlace.name} (${outbound.destination || result.destinationPlace.skyId})`);
  setText("flight_outbound", `${formatDateTime(outbound.departureTime)} – ${formatDateTime(outbound.arrivalTime)}`);
  setText("flight_return", `${formatDateTime(inbound.departureTime)} – ${formatDateTime(inbound.arrivalTime)}`);
  setText("flight_duration", `Outbound ${duration(outbound.durationMinutes)} · Return ${duration(inbound.durationMinutes)}`);
  setText("flight_stops", `Outbound ${stops(outbound.stopCount)} · Return ${stops(inbound.stopCount)}`);
  setBudgetRow("Flight", formatMoney(result.totalPrice, result.currency), Number(result.totalPrice), result.currency);
  const flightBudget = document.getElementById("budget_flight");
  if (flightBudget) flightBudget.dataset.amount = String(Number(result.totalPrice) || 0);

  // Estimated Total and Remaining belong to recalculateBudget, which sums the
  // real per-row amounts. This used to write OTHER_TRIP_COSTS + the flight - a
  // hardcoded 3400 unrelated to the itinerary - and clamped Remaining with
  // Math.max(0, ...), so an over-budget trip read as exactly on budget. Both
  // values survived whenever no recalculate listener was registered. Set the
  // flight row, then let the single owner total everything up.
  document.dispatchEvent(new CustomEvent("voyago:budget-recalculate"));
  const status = document.getElementById("flight_status");
  status.dataset.state = "ready";
  status.textContent = result.estimated
    ? "Route-based round-trip estimate for your airports and dates."
    : "Best-priced complete round trip found for your route and dates.";
}

export async function initFlightRecommendation() {
  const panel = document.getElementById("flight_recommendation");
  if (!panel) return;
  const status = document.getElementById("flight_status");
  const tripId = new URLSearchParams(window.location.search).get("tripId") || sessionValue("voyagoTripId");
  const saved = savedTripContext(tripId);
  const cached = tripId ? localStorage.getItem(flightResultKey(tripId)) : null;
  if (cached) {
    try {
      const prepared = JSON.parse(cached);
      if (!recommendationMatchesRequest(prepared)) throw new Error("Cached airport does not match the U.S. origin");
      renderRecommendation(prepared.result, prepared.request);
      panel.setAttribute("aria-busy", "false");
      return;
    } catch (error) {
      localStorage.removeItem(flightResultKey(tripId));
    }
  }
  let trip = null;
  if (tripId && localStorage.getItem("token")) {
    try {
      trip = await fetchDatabaseTrip(tripId);
    } catch (error) {
      // Session storage still provides the just-created trip context.
    }
  }
  const context = tripContext(trip, saved);
  // renderRecommendation is the only other writer of flight_origin, so on the
  // failure paths below the field kept whatever the page was serving - which
  // used to be a hardcoded "San Jose, CA". Claim it as soon as the origin is
  // known so the panel can never show a departure city the traveler did not
  // enter, and shows "Not set" when it genuinely is not known.
  setText("flight_origin", context.displayOrigin || context.origin || "Not set");
  const missing = Object.entries(context).filter(([key, value]) => key !== "adults" && !value).map(([key]) => key);
  if (missing.length) {
    status.dataset.state = "error";
    status.textContent = "Enter a current location, destination, departure date, and return date to receive a live flight recommendation.";
    panel.setAttribute("aria-busy", "false");
    // Only the Flight row is unknown. Leave Estimated Total to the owner and
    // ask it to re-total, so the other components still add up instead of the
    // whole table reading "Unavailable" because one lookup failed.
    unavailableFlightRow();
    return;
  }

  try {
    const result = await fetchRoundTripFlight(context);
    if (!recommendationMatchesRequest({ request: context, result })) {
      throw new Error("The flight provider returned an airport outside the United States for this U.S. address.");
    }
    renderRecommendation(result, context);
  } catch (error) {
    status.dataset.state = "error";
    status.textContent = error.message;
    setText("flight_carrier", "No live recommendation");
    setText("flight_price", "Unavailable");
    unavailableFlightRow();
  } finally {
    panel.setAttribute("aria-busy", "false");
  }
}
