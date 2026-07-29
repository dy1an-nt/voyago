import { convertCurrency, fetchCurrencies, fetchDatabaseTrip, fetchTripBudget } from "../api/client.js";

function formatUpdated(retrievedAt) {
  const date = new Date(retrievedAt);
  if (Number.isNaN(date.getTime())) return "";
  return `Last updated: ${new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date)}`;
}

function populateSelect(select, currencies, selectedCode) {
  select.innerHTML = "";
  currencies.forEach((currency) => {
    const option = document.createElement("option");
    option.value = currency.code;
    option.textContent = `${currency.code} - ${currency.name}`;
    if (currency.code === selectedCode) option.selected = true;
    select.appendChild(option);
  });
}

export async function initCurrencySelection() {
  const loading = document.getElementById("currency_selection_loading");
  const errorDisplay = document.getElementById("currency_selection_error");
  const content = document.getElementById("currency_selection_content");
  if (!loading || !errorDisplay || !content) return;

  const tripId = new URLSearchParams(window.location.search).get("tripId") || sessionStorage.getItem("voyagoTripId");
  if (!tripId) {
    errorDisplay.textContent = "No trip selected — start from your Trips page.";
    errorDisplay.hidden = false;
    return;
  }

  const fromSelect = document.getElementById("fromCurrency");
  const toSelect = document.getElementById("toCurrency");
  const rateText = document.getElementById("exchange_rate_text");
  const rateUpdated = document.getElementById("exchange_rate_updated");
  const updateButton = document.getElementById("update_rate_button");
  const switchButton = document.getElementById("switch_currencies");
  const convertLink = document.getElementById("convert_now_link");
  const tripLink = document.getElementById("breadcrumb_trip");
  const budgetLink = document.getElementById("breadcrumb_budget");
  const expensesLink = document.getElementById("breadcrumb_expenses");

  loading.hidden = false;
  try {
    const [trip, budget, currencies] = await Promise.all([
      fetchDatabaseTrip(tripId),
      fetchTripBudget(tripId),
      fetchCurrencies(),
    ]);

    tripLink.textContent = trip.name;
    tripLink.href = `./Budget.html?tripId=${encodeURIComponent(tripId)}`;
    budgetLink.href = `./Budget.html?tripId=${encodeURIComponent(tripId)}`;
    expensesLink.href = `./EnterExpenses.html?tripId=${encodeURIComponent(tripId)}`;

    const codes = currencies.map((currency) => currency.code);
    const fromDefault = codes.includes(budget.currencyCode) ? budget.currencyCode : codes[0];
    const toDefault = codes.find((code) => code !== fromDefault) || fromDefault;

    populateSelect(fromSelect, currencies, fromDefault);
    populateSelect(toSelect, currencies, toDefault);

    function updateConvertLink() {
      const params = new URLSearchParams({ tripId, from: fromSelect.value, to: toSelect.value });
      convertLink.href = `./ConversionResults.html?${params.toString()}`;
    }

    async function refreshRate() {
      rateText.textContent = "Loading…";
      rateUpdated.textContent = "";
      try {
        const result = await convertCurrency(1, fromSelect.value, toSelect.value);
        if (result.convertedAmount == null) {
          rateText.textContent = `No exchange rate available for ${fromSelect.value} → ${toSelect.value}.`;
          return;
        }
        rateText.textContent = `1 ${result.from} = ${Number(result.convertedAmount).toLocaleString(undefined, { maximumFractionDigits: 4 })} ${result.to}`;
        if (result.retrievedAt) rateUpdated.textContent = formatUpdated(result.retrievedAt);
      } catch (error) {
        rateText.textContent = "Could not reach the currency service.";
      }
    }

    fromSelect.addEventListener("change", () => {
      updateConvertLink();
      refreshRate();
    });
    toSelect.addEventListener("change", () => {
      updateConvertLink();
      refreshRate();
    });
    updateButton.addEventListener("click", refreshRate);
    switchButton.addEventListener("click", () => {
      const temp = fromSelect.value;
      fromSelect.value = toSelect.value;
      toSelect.value = temp;
      updateConvertLink();
      refreshRate();
    });

    updateConvertLink();
    await refreshRate();
    content.hidden = false;
  } catch (error) {
    errorDisplay.textContent = error.message;
    errorDisplay.hidden = false;
  } finally {
    loading.hidden = true;
  }
}
