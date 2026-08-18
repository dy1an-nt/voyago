export default function CurrencySelect({ id, label, value, currencies, onChange, disabled }) {
    return (
        <div className="flex flex-1 flex-col gap-2">
            <label htmlFor={id} className="text-sm font-bold text-text-muted">{label}</label>
            <select
                id={id}
                value={value}
                disabled={disabled}
                onChange={(event) => onChange(event.target.value)}
                className="h-12 rounded-[9px] border border-white/50 bg-input-bg px-3.5 text-white outline-none focus:border-teal focus:shadow-focus disabled:cursor-not-allowed disabled:opacity-50"
            >
                {currencies.map((currency) => (
                    <option key={currency.code} value={currency.code}>
                        {currency.code} - {currency.name}
                    </option>
                ))}
            </select>
        </div>
    );
}
