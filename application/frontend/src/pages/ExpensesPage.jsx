import { useState } from "react";
import { Link } from "react-router-dom";
import AppNavbar from "../components/AppNavbar.jsx";
import BudgetSummary from "../components/BudgetSummary.jsx";
import ExpenseForm from "../components/ExpenseForm.jsx";
import ExpenseList from "../components/ExpenseList.jsx";
import WidgetBoundary from "../components/WidgetBoundary.jsx";
import LoadingState from "../components/LoadingState.jsx";
import ErrorState from "../components/ErrorState.jsx";
import EmptyState from "../components/EmptyState.jsx";
import { createExpense, deleteExpense } from "../api/client.js";
import { useTripExpenses } from "../hooks/useTripExpenses.js";

function Shell({ children }) {
    return (
        <div className="min-h-screen bg-[#0b1728] text-white">
            <AppNavbar active="trips" />
            <main className="flex justify-center px-10 py-8 max-[900px]:px-4">
                <div className="w-full max-w-3xl">{children}</div>
            </main>
        </div>
    );
}

export default function ExpensesPage() {
    const { tripId, budget, expenses, itinerary, loading, error, sessionExpired, budgetMissing, itineraryFailed, refetch } =
        useTripExpenses();
    const [deletingId, setDeletingId] = useState(null);
    const [listError, setListError] = useState("");

    async function handleCreate(payload) {
        await createExpense(tripId, payload);
        refetch();
    }

    // The budget totals are derived server-side, so a delete has to round-trip
    // before "spent" and "remaining" can be trusted.
    async function handleDelete(expense) {
        setDeletingId(expense.expenseId);
        setListError("");
        try {
            await deleteExpense(tripId, expense.expenseId);
            refetch();
        } catch (deleteError) {
            setListError(deleteError.message || "This expense could not be deleted.");
        } finally {
            setDeletingId(null);
        }
    }

    if (loading) {
        return (
            <Shell>
                <LoadingState message="Loading your budget…" />
            </Shell>
        );
    }

    if (sessionExpired) {
        return (
            <Shell>
                <ErrorState message={error || "Your login has expired. Please log in again."} />
                <Link
                    to={`/app/LogIn?returnTo=${encodeURIComponent(`/app/Expenses${tripId ? `?tripId=${tripId}` : ""}`)}`}
                    className="mt-4 inline-block rounded-xl border border-white/45 bg-primary px-5 py-2.5 text-sm font-bold"
                >
                    Log in to continue
                </Link>
            </Shell>
        );
    }

    if (error) {
        return (
            <Shell>
                <ErrorState message={error} />
                <Link to="/app/Trips" className="mt-4 inline-block text-sm font-bold text-teal hover:text-white">
                    Back to your trips
                </Link>
            </Shell>
        );
    }

    if (budgetMissing) {
        return (
            <Shell>
                <h1 className="font-heading text-3xl">Expenses</h1>
                <div className="mt-6">
                    <EmptyState message="This trip has no budget yet, so there is nothing to spend against. Create the trip through the planner to set one." />
                </div>
                <Link to="/app/Trips" className="mt-4 inline-block text-sm font-bold text-teal hover:text-white">
                    Back to your trips
                </Link>
            </Shell>
        );
    }

    return (
        <Shell>
            <header className="flex items-end justify-between gap-4 max-[900px]:flex-col max-[900px]:items-start">
                <div>
                    <h1 className="font-heading text-3xl">Enter Your Expenses</h1>
                    <p className="mt-1 text-white/78">Add your estimated costs in the currency you actually paid in.</p>
                </div>
                <Link
                    to={`/app/CurrencySelection?tripId=${encodeURIComponent(tripId)}`}
                    className="text-sm text-white/70 hover:text-white"
                >
                    Budget currency: <strong className="text-teal">{budget.currencyCode}</strong>{" "}
                    <i className="fa-solid fa-right-left" aria-hidden="true" />
                </Link>
            </header>

            <div className="mt-6 flex flex-col gap-8">
                <WidgetBoundary label="The budget summary">
                    <BudgetSummary budget={budget} />
                </WidgetBoundary>

                <section aria-labelledby="expenses-title">
                    <h2 id="expenses-title" className="font-heading text-2xl font-normal">Recorded expenses</h2>
                    <div className="mt-3">
                        {listError && (
                            <div className="mb-3">
                                <ErrorState message={listError} />
                            </div>
                        )}
                        {expenses.length === 0 ? (
                            <EmptyState message="No expenses yet — add your first one below." />
                        ) : (
                            <WidgetBoundary label="The expense list">
                                <ExpenseList expenses={expenses} onDelete={handleDelete} deletingId={deletingId} />
                            </WidgetBoundary>
                        )}
                    </div>
                </section>

                <section aria-labelledby="add-expense-title">
                    <h2 id="add-expense-title" className="font-heading text-2xl font-normal">Add an expense</h2>
                    <div className="mt-3">
                        <ExpenseForm
                            budgetCurrencyCode={budget.currencyCode}
                            itinerary={itinerary}
                            itineraryFailed={itineraryFailed}
                            onSubmit={handleCreate}
                        />
                    </div>
                </section>

                <div className="flex gap-6">
                    <Link
                        to={`/app/Itinerary?tripId=${encodeURIComponent(tripId)}`}
                        className="text-sm font-bold text-teal hover:text-white"
                    >
                        Back to itinerary
                    </Link>
                    <Link to="/app/Trips" className="text-sm font-bold text-teal hover:text-white">
                        All trips
                    </Link>
                </div>
            </div>
        </Shell>
    );
}
