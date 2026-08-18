import { useEffect, useState } from "react";
import { fetchCurrencies } from "../api/client.js";

// The Currency reference table is the source of the picker's options — the old
// converter hardcoded a handful of codes in its markup and silently disagreed
// with what the API would actually accept.
export function useCurrencies() {
    const [state, setState] = useState({ data: [], loading: true, error: null });

    useEffect(() => {
        const controller = new AbortController();

        fetchCurrencies({ signal: controller.signal })
            .then((currencies) => setState({ data: currencies, loading: false, error: null }))
            .catch((error) => {
                if (error?.name === "AbortError") return;
                setState({ data: [], loading: false, error: error.message || "Currency list could not be loaded." });
            });

        return () => controller.abort();
    }, []);

    return state;
}
