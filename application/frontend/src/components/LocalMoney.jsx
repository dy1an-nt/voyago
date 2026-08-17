import { useLocalCurrency } from "../hooks/useLocalCurrency.js";

// Renders "$50" plus a muted "≈ €44" when a local-currency rate is loaded.
export default function LocalMoney({ formattedUsd, usd, sourceCurrency = "USD" }) {
    const { withLocal } = useLocalCurrency();
    const { primary, local } = withLocal(formattedUsd, usd, sourceCurrency);
    return (
        <>
            {primary}
            {local && <span className="ml-1.5 text-xs text-white/60">≈ {local}</span>}
        </>
    );
}
