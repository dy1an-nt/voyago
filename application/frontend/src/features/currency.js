import { convertCurrency } from "../api/client.js";

function describeResult(result) {
    const formattedFrom = result.amount.toLocaleString();
    const formattedTo = result.convertedAmount.toLocaleString(undefined, { maximumFractionDigits: 2 });
    const staleness = result.source === "cached" ? " (cached rate)" : result.source === "unavailable" ? " (rate unavailable)" : "";
    return `${formattedFrom} ${result.from} = ${formattedTo} ${result.to}${staleness}`;
}

export function initCurrencyConverter() {
    const form = document.getElementById("currencyForm");
    const fromAmount = document.getElementById("fromAmount");
    const fromCurrency = document.getElementById("fromCurrency");
    const toCurrency = document.getElementById("toCurrency");
    const result = document.getElementById("currencyResult");
    const swapBtn = document.getElementById("swapCurrencies");
    if (!form || !fromAmount || !fromCurrency || !toCurrency || !result || !swapBtn) return;

    async function convert() {
        const amount = Number(fromAmount.value) || 0;
        const from = fromCurrency.value;
        const to = toCurrency.value;

        result.textContent = "Converting…";
        try {
            const converted = await convertCurrency(amount, from, to);
            if (converted.convertedAmount == null) {
                result.textContent = `No exchange rate available for ${from} → ${to} right now.`;
                return;
            }
            result.textContent = describeResult(converted);
        } catch (error) {
            result.textContent = "Could not reach the currency service. Please make sure the backend is running.";
        }
    }

    form.addEventListener("submit", (event) => {
        event.preventDefault();
        convert();
    });

    swapBtn.addEventListener("click", () => {
        const temp = fromCurrency.value;
        fromCurrency.value = toCurrency.value;
        toCurrency.value = temp;
        convert();
    });

    convert();
}
