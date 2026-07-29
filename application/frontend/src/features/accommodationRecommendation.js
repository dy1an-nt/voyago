import { fetchAccommodationRecommendations } from "../api/client.js";
import { withLocal } from "../utils/localCurrency.js";

function currency(value, code = "USD") {
  return Number(value).toLocaleString("en-US", { style: "currency", currency: code, maximumFractionDigits: 0 });
}

function updateBudget(item) {
  const accommodation = document.getElementById("budget_accommodation");
  const total = document.getElementById("estimated_total");
  const remaining = document.getElementById("remaining_budget");
  if (!accommodation || !total || !remaining) return;
  accommodation.dataset.amount = String(item.totalCost);
  accommodation.innerHTML = withLocal(currency(item.totalCost, item.currency), item.totalCost, item.currency);
  const ids = ["budget_flight", "budget_accommodation", "budget_activities", "budget_food", "budget_transportation"];
  const estimated = ids.reduce((sum, id) => sum + Number(document.getElementById(id)?.dataset.amount || 0), 0);
  const tripBudget = Number(sessionStorage.getItem("voyagoBudget") || new URLSearchParams(location.search).get("budget") || 5000);
  total.innerHTML = withLocal(currency(estimated, item.currency), estimated, item.currency);
  const balance = tripBudget - estimated;
  remaining.innerHTML = `${balance < 0 ? "−" : ""}${withLocal(currency(Math.abs(balance), item.currency), Math.abs(balance), item.currency)}`;
  remaining.closest("tr")?.classList.toggle("over-budget", balance < 0);
}

function accommodationCard(item, index, onSelect) {
  const article = document.createElement("article");
  article.className = "accommodation-slide";
  article.setAttribute("aria-label", `Accommodation ${index + 1} of 3: ${item.name}`);

  const heading = document.createElement("h3");
  heading.className = "accommodation-name";
  heading.textContent = item.name;
  const address = document.createElement("p");
  address.className = "accommodation-address";
  address.textContent = item.address;
  const image = document.createElement("img");
  image.className = "accommodation-image";
  image.alt = `${item.name} accommodation`;
  image.loading = index === 0 ? "eager" : "lazy";
  if (item.imageUrl) image.src = item.imageUrl;
  else image.hidden = true;
  image.addEventListener("error", () => { image.hidden = true; article.classList.add("image-unavailable"); });

  const rating = document.createElement("div");
  rating.className = "accommodation-rating";
  if (Number.isFinite(item.rating)) {
    rating.setAttribute("aria-label", `${item.rating} out of 5 from ${item.reviewCount || 0} reviews`);
    rating.innerHTML = `<span aria-hidden="true">★</span><strong>${item.rating.toFixed(1)}</strong><small>${item.reviewCount ? `(${item.reviewCount.toLocaleString()} reviews)` : "Tripadvisor rating"}</small>`;
  } else rating.textContent = "Guest rating unavailable";
  const description = document.createElement("p");
  description.className = "accommodation-description";
  description.textContent = item.description;

  const hasPrice = Number.isFinite(item.nightlyRate) && Number.isFinite(item.totalCost);
  const pricing = document.createElement("div");
  pricing.className = "accommodation-pricing";
  const nightly = document.createElement("span");
  const travelers = Math.max(1, Number(item.travelers) || 1);
  nightly.textContent = hasPrice ? `${currency(item.nightlyRate, item.currency)} per traveler/night × ${travelers} traveler${travelers === 1 ? "" : "s"} × ${item.nights} night${item.nights === 1 ? "" : "s"}` : "Grounded nightly price unavailable";
  const total = document.createElement("strong");
  total.textContent = hasPrice ? `Total ${currency(item.totalCost, item.currency)}` : "—";
  pricing.append(nightly, total);
  const priceNote = document.createElement("p");
  priceNote.className = `accommodation-price-note${item.priceDateMatched ? " date-matched" : ""}`;
  priceNote.textContent = hasPrice ? (item.priceDateMatched ? `Dates verified: ${item.priceNote}` : `Current researched rate; selected dates not verified: ${item.priceNote}`) : "Gemini could not verify a sourced price for the selected dates.";
  const priceSource = document.createElement("a");
  priceSource.className = "accommodation-price-source";
  priceSource.href = item.priceSourceUrl || item.propertySourceUrl;
  priceSource.target = "_blank";
  priceSource.rel = "noopener noreferrer";
  priceSource.textContent = hasPrice ? "View researched price source" : "View property source";

  const select = document.createElement("button");
  select.type = "button";
  select.className = "accommodation-select";
  select.textContent = hasPrice ? "Select this accommodation" : "Price required before selection";
  select.disabled = !hasPrice;
  select.addEventListener("click", () => onSelect(item, article, select));
  article.append(heading, address, image, rating, description, pricing, priceNote, priceSource, select);
  return article;
}

export async function initAccommodationRecommendation() {
  const section = document.getElementById("accommodation_section");
  const track = document.getElementById("accommodation_track");
  if (!section || !track) return;
  section.removeAttribute("hidden");
  if (!localStorage.getItem("token")) {
    track.innerHTML = '<article class="accommodation-slide accommodation-placeholder"><p>Log in to view accommodation recommendations.</p></article>';
    return;
  }
  const tripId = new URLSearchParams(window.location.search).get("tripId") || sessionStorage.getItem("voyagoTripId");
  if (!tripId) {
    track.innerHTML = '<article class="accommodation-slide accommodation-placeholder"><p>Trip information is unavailable.</p></article>';
    return;
  }
  const travelers = Math.max(1, Number(sessionStorage.getItem("voyagoTravelers")) || 1);

  const resultKey = `voyagoAccommodationRecommendations:${tripId}`;
  let preparedResult = null;
  try {
    preparedResult = JSON.parse(sessionStorage.getItem(resultKey) || "null");
    const cachedTravelers = Number(preparedResult?.travelers || preparedResult?.recommendations?.[0]?.travelers);
    if (preparedResult && cachedTravelers !== travelers) {
      preparedResult = null;
      sessionStorage.removeItem(resultKey);
    }
  } catch {
    sessionStorage.removeItem(resultKey);
  }

  const placeholder = document.createElement("article");
  placeholder.className = "accommodation-slide accommodation-placeholder";
  placeholder.setAttribute("role", "status");
  placeholder.innerHTML = "<p>Finding accommodation recommendations&hellip;</p>";
  if (!preparedResult) track.replaceChildren(placeholder);

  try {
    const result = preparedResult || await fetchAccommodationRecommendations(tripId, travelers);
    const recommendations = Array.isArray(result.recommendations) ? result.recommendations : [];
    if (!recommendations.length) {
      placeholder.innerHTML = "<p>No accommodation recommendations are available right now.</p>";
      track.replaceChildren(placeholder);
      return;
    }
    const storageKey = `voyagoAccommodation:${tripId}`;
    const selectItem = (item, article, button) => {
      localStorage.setItem(storageKey, JSON.stringify(item));
      track.querySelectorAll(".accommodation-slide").forEach((card) => card.classList.toggle("selected", card === article));
      track.querySelectorAll(".accommodation-select").forEach((control) => { control.textContent = control === button ? "Selected" : "Select this accommodation"; });
      updateBudget(item);
    };
    const cards = recommendations.map((item, index) => accommodationCard(item, index, selectItem));
    track.replaceChildren(...cards);
    document.getElementById("accommodation_disclaimer").textContent = result.disclaimer || "Prices are estimates.";

    const dots = document.getElementById("accommodation_dots");
    let activeIndex = 0;
    const buttons = recommendations.map((item, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "carousel-dot";
      button.setAttribute("aria-label", `Show ${item.name}`);
      button.addEventListener("click", () => show(index));
      return button;
    });
    dots.replaceChildren(...buttons);
    function show(index) {
      activeIndex = (index + recommendations.length) % recommendations.length;
      track.style.transform = `translateX(-${activeIndex * 100}%)`;
      buttons.forEach((button, dotIndex) => button.toggleAttribute("aria-current", dotIndex === activeIndex));
    }
    document.getElementById("accommodation_previous").addEventListener("click", () => show(activeIndex - 1));
    document.getElementById("accommodation_next").addEventListener("click", () => show(activeIndex + 1));
    show(0);
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      const index = recommendations.findIndex((item) => item.accommodationId === saved?.accommodationId);
      if (index >= 0) selectItem(recommendations[index], cards[index], cards[index].querySelector(".accommodation-select"));
    } catch { localStorage.removeItem(storageKey); }
  } catch (error) {
    placeholder.classList.add("accommodation-load-failed");
    const message = document.createElement("p");
    message.textContent = error?.message || "Accommodation recommendations could not be loaded.";
    placeholder.replaceChildren(message);
    track.replaceChildren(placeholder);
  }
}
