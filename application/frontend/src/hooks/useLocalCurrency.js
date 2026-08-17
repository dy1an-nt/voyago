import { useContext } from "react";
import { LocalCurrencyContext } from "../context/LocalCurrencyContext.jsx";

export function useLocalCurrency() {
    const context = useContext(LocalCurrencyContext);
    if (!context) throw new Error("useLocalCurrency must be used within a LocalCurrencyProvider");
    return context;
}
