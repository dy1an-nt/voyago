const VARIANTS = {
    upcoming: "bg-info-bg text-info-text",
    progress: "bg-warn-bg text-warn-text",
    completed: "bg-good-bg text-good-text",
};

export default function Badge({ status, children }) {
    return (
        <span
            className={`whitespace-nowrap rounded-full px-3.5 py-1 text-xs font-bold uppercase tracking-wide ${VARIANTS[status]}`}
        >
            {children}
        </span>
    );
}
