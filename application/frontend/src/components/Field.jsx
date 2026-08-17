export default function Field({ label, error, children }) {
    return (
        <div className="flex flex-col gap-2">
            {label && (
                <label className="font-body text-xs font-bold uppercase tracking-wider text-text-muted">
                    {label}
                </label>
            )}
            {children}
            {error && <p className="mt-1 text-xs text-danger-text">{error}</p>}
        </div>
    );
}
