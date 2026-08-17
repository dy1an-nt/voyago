import { Link } from "react-router-dom";
import LocalMoney from "./LocalMoney.jsx";
import RateNote from "./RateNote.jsx";
import { money } from "../lib/itinerary.js";

const ROWS = [
    { key: "flight", label: "Flight", unsetText: "Not set" },
    { key: "accommodation", label: "Accommodation", unsetText: "Not selected" },
    { key: "activities", label: "Activities", unsetText: "Not set" },
    { key: "food", label: "Food & Dining", unsetText: "Not set" },
    { key: "transportation", label: "Transportation", unsetText: "Not set" },
];

export default function BudgetBreakdown({ rows, ceiling, rowStatus = {}, transportationNote }) {
    // Single owner of the total: every panel reports its own row and this is the
    // only place they are summed, so the table can never show a total that
    // disagrees with the rows above it.
    const total = Object.values(rows).reduce((sum, amount) => sum + (Number(amount) || 0), 0);
    const hasCeiling = Number.isFinite(ceiling) && ceiling != null;
    const remaining = hasCeiling ? ceiling - total : null;
    const overBudget = hasCeiling && remaining < 0;

    return (
        <section aria-labelledby="budget-title">
            <h2 id="budget-title" className="font-heading text-2xl font-normal">Budget Breakdown</h2>
            <div className="mt-3 rounded-md border border-white/20 bg-panel p-5">
                <table className="w-full text-sm">
                    <tbody>
                        {ROWS.map((row) => {
                            const status = rowStatus[row.key];
                            const amount = rows[row.key];
                            return (
                                <tr
                                    key={row.key}
                                    className="border-b border-white/10 last:border-none"
                                    title={row.key === "transportation" ? transportationNote : undefined}
                                >
                                    <th scope="row" className="py-2 text-left font-normal text-white/78">{row.label}</th>
                                    <td className="py-2 text-right">
                                        {status === "loading" ? (
                                            "Loading…"
                                        ) : status === "unavailable" ? (
                                            "Unavailable"
                                        ) : amount > 0 ? (
                                            <LocalMoney formattedUsd={money(amount)} usd={amount} />
                                        ) : (
                                            row.unsetText
                                        )}
                                    </td>
                                </tr>
                            );
                        })}
                        <tr className="border-t border-white/20 font-bold">
                            <th scope="row" className="py-2 text-left">Estimated Total</th>
                            <td className="py-2 text-right"><LocalMoney formattedUsd={money(total)} usd={total} /></td>
                        </tr>
                        <tr className={`font-bold ${overBudget ? "text-danger-text" : ""}`}>
                            <th scope="row" className="py-2 text-left">Remaining</th>
                            <td className="py-2 text-right">
                                {hasCeiling ? (
                                    <>
                                        {remaining < 0 ? "−" : ""}
                                        <LocalMoney formattedUsd={money(Math.abs(remaining))} usd={Math.abs(remaining)} />
                                    </>
                                ) : (
                                    "Not set"
                                )}
                            </td>
                        </tr>
                    </tbody>
                </table>
                <RateNote />
            </div>
            <Link to="/app/Home" className="mt-4 inline-block text-sm font-bold text-teal hover:text-white">Go back to Home</Link>
        </section>
    );
}
