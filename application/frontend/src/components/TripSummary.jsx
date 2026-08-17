function formatDate(value) {
    return new Date(`${value}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export default function TripSummary({ summary }) {
    const rows = [
        { label: "Destination", value: summary.destination || "Not set" },
        { label: "Budget", value: summary.budget ? `$${summary.budget.toLocaleString("en-US")}` : "Not set" },
        { label: "Number of Travelers", value: summary.travelers || "Not set" },
        { label: "Current Location", value: summary.currentLocation || "Not set" },
        { label: "Interests", value: summary.interests.join(", ") || "None" },
        {
            label: "Travel Dates",
            value: summary.startDate && summary.endDate ? `${formatDate(summary.startDate)} – ${formatDate(summary.endDate)}` : "Not set",
        },
    ];

    return (
        <section aria-labelledby="summary-title">
            <h2 id="summary-title" className="font-heading text-2xl font-normal">Summary of Input</h2>
            <div className="mt-3 grid grid-cols-3 gap-4 rounded-md border border-white/20 bg-panel p-5 max-[900px]:grid-cols-1">
                {rows.map((row) => (
                    <div key={row.label} className="flex flex-col gap-1">
                        <span className="text-xs font-bold uppercase tracking-wide text-text-muted">{row.label}</span>
                        <span className="text-white">{row.value}</span>
                    </div>
                ))}
            </div>
        </section>
    );
}
