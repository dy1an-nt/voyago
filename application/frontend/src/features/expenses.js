import {
  fetchTripBudget,
  fetchExpenses,
  createExpense,
  deleteExpense,
  fetchDatabaseTrip,
} from "../api/client.js";

function money(amount, currencyCode) {
  return Number(amount).toLocaleString("en-US", { style: "currency", currency: currencyCode, maximumFractionDigits: 2 });
}

function renderSummary(budget) {
  const ceiling = document.getElementById("budget_ceiling");
  const spent = document.getElementById("budget_spent");
  const remaining = document.getElementById("budget_remaining");
  const currencyCode = document.getElementById("expense_currency_code");
  if (ceiling) ceiling.textContent = money(budget.budgetCeiling, budget.currencyCode);
  if (spent) spent.textContent = money(budget.spent, budget.currencyCode);
  if (remaining) remaining.textContent = money(budget.remaining, budget.currencyCode);
  if (currencyCode) currencyCode.textContent = budget.currencyCode;
}

function expenseCard(template, expense, budgetCurrencyCode) {
  const node = template.content.firstElementChild.cloneNode(true);
  node.dataset.expenseId = expense.expenseId;
  node.querySelector("[data-expense-description]").textContent = expense.description;
  node.querySelector("[data-expense-amount]").textContent = Number(expense.amount).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  node.querySelector("[data-expense-currency]").textContent =
    expense.currencyCode === budgetCurrencyCode
      ? expense.currencyCode
      : `${expense.currencyCode} (≈ ${money(expense.convertedAmount, budgetCurrencyCode)})`;
  node.querySelector("[data-expense-status]").textContent = expense.expenseStatus;
  return node;
}

function renderExpenses(container, template, expenses, budgetCurrencyCode) {
  container.innerHTML = "";
  expenses.forEach((expense) => container.appendChild(expenseCard(template, expense, budgetCurrencyCode)));
}

function populateItinerarySelect(select, itinerary) {
  select.innerHTML = "";
  itinerary.forEach((item) => {
    const option = document.createElement("option");
    option.value = item.itineraryItemId;
    option.textContent = item.dayNumber ? `Day ${item.dayNumber} — ${item.name}` : item.name;
    select.appendChild(option);
  });
}

export async function initExpenses() {
  const form = document.getElementById("expense_form");
  const list = document.getElementById("expenses_list");
  const template = document.getElementById("expense_row_template");
  if (!form || !list || !template) return;

  const loading = document.getElementById("expenses_loading");
  const errorDisplay = document.getElementById("expenses_error");
  const empty = document.getElementById("expenses_empty");
  const itinerarySelect = document.getElementById("expense_itinerary");
  const formError = document.getElementById("expense_form_error");
  const submitButton = document.getElementById("expense_submit");

  const tripId = new URLSearchParams(window.location.search).get("tripId") || sessionStorage.getItem("voyagoTripId");
  if (!tripId) {
    empty?.removeAttribute("hidden");
    if (empty) empty.textContent = "No trip selected — start from your Trips page.";
    return;
  }

  const convertLink = document.getElementById("convert_currency_link");
  if (convertLink) convertLink.href = `./CurrencySelection.html?tripId=${encodeURIComponent(tripId)}`;

  async function refresh() {
    loading?.removeAttribute("hidden");
    errorDisplay?.setAttribute("hidden", "");
    empty?.setAttribute("hidden", "");
    try {
      const [budget, expenses] = await Promise.all([fetchTripBudget(tripId), fetchExpenses(tripId)]);
      renderSummary(budget);
      renderExpenses(list, template, expenses, budget.currencyCode);
      empty?.toggleAttribute("hidden", expenses.length > 0);
    } catch (error) {
      if (errorDisplay) {
        errorDisplay.textContent = error.message;
        errorDisplay.removeAttribute("hidden");
      }
    } finally {
      loading?.setAttribute("hidden", "");
    }
  }

  try {
    const trip = await fetchDatabaseTrip(tripId);
    if (itinerarySelect) populateItinerarySelect(itinerarySelect, trip.itinerary || []);
  } catch {
    // Itinerary dropdown is best-effort — the expense list/budget below still load.
  }

  list.addEventListener("click", async (event) => {
    const deleteButton = event.target.closest("[data-expense-delete]");
    if (!deleteButton) return;
    const card = deleteButton.closest("[data-expense-id]");
    const expenseId = card?.dataset.expenseId;
    if (!expenseId) return;

    deleteButton.disabled = true;
    try {
      await deleteExpense(tripId, expenseId);
      await refresh();
    } catch (error) {
      if (errorDisplay) {
        errorDisplay.textContent = error.message;
        errorDisplay.removeAttribute("hidden");
      }
      deleteButton.disabled = false;
    }
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (formError) formError.textContent = "";
    submitButton.disabled = true;
    try {
      await createExpense(tripId, {
        description: form.description.value.trim(),
        amount: Number(form.amount.value),
        currencyCode: form.currencyCode.value.trim().toUpperCase(),
        itineraryItemId: Number(form.itineraryItemId.value),
      });
      form.reset();
      await refresh();
    } catch (error) {
      if (formError) formError.textContent = error.message;
    } finally {
      submitButton.disabled = false;
    }
  });

  await refresh();
}
