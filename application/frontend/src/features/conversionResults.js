import { convertCurrency, fetchDatabaseTrip, fetchExpenses, fetchTripBudget } from "../api/client.js";

const CATEGORY_META = {
  "Food Stop": { label: "Meals", icon: "fa-bowl-food" },
  Accommodation: { label: "Lodging", icon: "fa-hotel" },
  Transportation: { label: "Transportation", icon: "fa-car" },
  Flight: { label: "Flights", icon: "fa-plane-departure" },
  Activity: { label: "Activities", icon: "fa-person-hiking" },
  Attraction: { label: "Attractions", icon: "fa-landmark" },
  Shop: { label: "Shopping", icon: "fa-cart-shopping" },
  Other: { label: "Other", icon: "fa-receipt" },
};

function money(amount, currencyCode) {
  return Number(amount).toLocaleString("en-US", { style: "currency", currency: currencyCode, maximumFractionDigits: 2 });
}

function tripIdLinks(tripId) {
  const suffix = `?tripId=${encodeURIComponent(tripId)}`;
  document.getElementById("breadcrumb_trip").href = `./Budget.html${suffix}`;
  document.getElementById("breadcrumb_budget").href = `./Budget.html${suffix}`;
  document.getElementById("breadcrumb_expenses").href = `./EnterExpenses.html${suffix}`;
  document.getElementById("breadcrumb_selection").href = `./CurrencySelection.html${suffix}`;
  document.getElementById("convert_again_link").href = `./CurrencySelection.html${suffix}`;
}

// Expenses aren't tagged with a category of their own - they're tied to an
// itinerary item, whose itemType is the closest real equivalent to the
// mockup's "Meals/Transportation/Lodging/Shopping" grouping.
async function convertExpenses(expenses, itemTypeById, to) {
  return Promise.all(
    expenses.map(async (expense) => {
      const itemType = itemTypeById.get(expense.itineraryItemId) || "Other";
      if (expense.currencyCode === to) {
        return { ...expense, itemType, converted: Number(expense.amount) };
      }
      try {
        const result = await convertCurrency(expense.amount, expense.currencyCode, to);
        return { ...expense, itemType, converted: result.convertedAmount == null ? null : Number(result.convertedAmount) };
      } catch (error) {
        return { ...expense, itemType, converted: null };
      }
    })
  );
}

function groupByCategory(convertedExpenses) {
  const groups = new Map();
  convertedExpenses.forEach((expense) => {
    const key = expense.itemType;
    if (!groups.has(key)) {
      groups.set(key, { count: 0, originalTotal: 0, currencies: new Set(), convertedTotal: 0, hasUnavailable: false });
    }
    const group = groups.get(key);
    group.count += 1;
    group.originalTotal += Number(expense.amount);
    group.currencies.add(expense.currencyCode);
    if (expense.converted == null) {
      group.hasUnavailable = true;
    } else {
      group.convertedTotal += expense.converted;
    }
  });
  return groups;
}

function renderExpenseGroups(groups, to) {
  const list = document.getElementById("expense_category_list");
  const template = document.getElementById("expense_category_template");
  const empty = document.getElementById("expenses_empty");
  list.replaceChildren();

  groups.forEach((group, itemType) => {
    const meta = CATEGORY_META[itemType] || CATEGORY_META.Other;
    const fragment = template.content.cloneNode(true);
    fragment.querySelector("[data-category-icon] i").className = `fa-solid ${meta.icon}`;
    fragment.querySelector("[data-category-name]").textContent = meta.label;
    fragment.querySelector("[data-category-count]").textContent = `${group.count} expense${group.count === 1 ? "" : "s"}`;
    fragment.querySelector("[data-category-original]").textContent =
      group.currencies.size === 1 ? money(group.originalTotal, [...group.currencies][0]) : "Mixed currencies";
    fragment.querySelector("[data-category-converted]").textContent = group.hasUnavailable
      ? `${money(group.convertedTotal, to)}+`
      : money(group.convertedTotal, to);
    list.append(fragment);
  });

  empty.toggleAttribute("hidden", groups.size > 0);
}

function renderBudgetMessage({ convertedBudget, totalConverted, to, budgetCurrencyCode }) {
  const icon = document.getElementById("budget_message_icon");
  const heading = document.getElementById("budget_message_heading");
  const text = document.getElementById("budget_message_text");

  if (convertedBudget == null) {
    icon.innerHTML = '<i class="fa-solid fa-circle-question"></i>';
    icon.classList.remove("over-budget");
    heading.classList.remove("over-budget");
    heading.textContent = "Exchange rate unavailable";
    text.textContent = `We couldn't fetch a live rate for ${budgetCurrencyCode} → ${to} right now.`;
    return;
  }

  const remaining = convertedBudget - totalConverted;
  if (remaining >= 0) {
    icon.innerHTML = '<i class="fa-solid fa-check"></i>';
    icon.classList.remove("over-budget");
    heading.classList.remove("over-budget");
    heading.textContent = "Great news! You're within budget.";
    text.textContent = "Your estimated expenses fit within your planned budget.";
  } else {
    icon.innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i>';
    icon.classList.add("over-budget");
    heading.classList.add("over-budget");
    heading.textContent = "Heads up — you're over budget.";
    text.textContent = `Your estimated expenses exceed your planned budget by ${money(Math.abs(remaining), to)}.`;
  }
}

export async function initConversionResults() {
  const loading = document.getElementById("results_loading");
  const errorDisplay = document.getElementById("results_error");
  const content = document.getElementById("results_content");
  if (!loading || !errorDisplay || !content) return;

  const params = new URLSearchParams(window.location.search);
  const tripId = params.get("tripId") || sessionStorage.getItem("voyagoTripId");
  const from = params.get("from");
  const to = params.get("to");

  if (!tripId || !from || !to) {
    errorDisplay.textContent = "Missing conversion details — start from your trip's Enter Expenses page.";
    errorDisplay.hidden = false;
    return;
  }

  loading.hidden = false;
  try {
    const [trip, budget, expenses] = await Promise.all([
      fetchDatabaseTrip(tripId),
      fetchTripBudget(tripId),
      fetchExpenses(tripId),
    ]);

    document.getElementById("breadcrumb_trip").textContent = trip.name;
    tripIdLinks(tripId);

    document.getElementById("results_subtitle").textContent = `Here's your budget in ${to}.`;
    document.getElementById("planned_budget_label").textContent = `Planned Budget (${to})`;
    document.getElementById("total_converted_label").textContent = `Total Converted Cost (${to})`;
    document.getElementById("remaining_label").textContent = `Remaining (${to})`;
    document.getElementById("expenses_card_title").textContent = `Converted Expenses (${to})`;

    const budgetCeiling = Number(budget.budgetCeiling);
    let convertedBudget = budgetCeiling;
    let rateResult = null;
    if (budget.currencyCode === to) {
      rateResult = { rate: 1, retrievedAt: new Date().toISOString() };
    } else {
      rateResult = await convertCurrency(budgetCeiling, budget.currencyCode, to);
      convertedBudget = rateResult.convertedAmount == null ? null : Number(rateResult.convertedAmount);
    }

    const itemTypeById = new Map((trip.itinerary || []).map((item) => [item.itineraryItemId, item.itemType]));
    const convertedExpenses = await convertExpenses(expenses, itemTypeById, to);
    const groups = groupByCategory(convertedExpenses);
    renderExpenseGroups(groups, to);

    const totalConverted = convertedExpenses.reduce((sum, expense) => sum + (expense.converted || 0), 0);
    const totalOriginalCurrencies = new Set(expenses.map((expense) => expense.currencyCode));

    document.getElementById("planned_budget").textContent = convertedBudget == null ? "—" : money(convertedBudget, to);
    document.getElementById("total_converted").textContent = money(totalConverted, to);
    document.getElementById("expense_total_original").textContent =
      totalOriginalCurrencies.size === 1 && expenses.length
        ? money(expenses.reduce((sum, expense) => sum + Number(expense.amount), 0), [...totalOriginalCurrencies][0])
        : "";
    document.getElementById("expense_total_converted").textContent = money(totalConverted, to);

    if (convertedBudget != null) {
      const remaining = convertedBudget - totalConverted;
      const percentUsed = convertedBudget > 0 ? Math.round((totalConverted / convertedBudget) * 100) : 0;
      document.getElementById("remaining_amount").textContent = money(remaining, to);
      document.getElementById("remaining_amount").classList.toggle("red-text", remaining < 0);
      document.getElementById("remaining_amount").classList.toggle("green-text", remaining >= 0);
      document.getElementById("budget_used_percent").textContent = `${percentUsed}%`;
      document.getElementById("budget_used_bar").style.width = `${Math.min(100, Math.max(0, percentUsed))}%`;
    } else {
      document.getElementById("remaining_amount").textContent = "—";
      document.getElementById("budget_used_percent").textContent = "—";
    }

    renderBudgetMessage({ convertedBudget, totalConverted, to, budgetCurrencyCode: budget.currencyCode });

    document.getElementById("summary_exchange_rate").textContent =
      rateResult.rate != null
        ? `1 ${budget.currencyCode} = ${Number(rateResult.rate).toLocaleString(undefined, { maximumFractionDigits: 4 })} ${to}`
        : "Rate unavailable";
    const convertedOn = rateResult.retrievedAt ? new Date(rateResult.retrievedAt) : new Date();
    document.getElementById("summary_converted_on").textContent = Number.isNaN(convertedOn.getTime())
      ? ""
      : new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }).format(convertedOn);

    content.hidden = false;
  } catch (error) {
    errorDisplay.textContent = error.message;
    errorDisplay.hidden = false;
  } finally {
    loading.hidden = true;
  }
}
