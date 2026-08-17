import { useLocalCurrency } from "../hooks/useLocalCurrency.js";

export default function RateNote() {
    const { rateNoteText } = useLocalCurrency();
    const text = rateNoteText();
    if (!text) return null;
    return <p className="mt-2 text-xs text-white/60">{text}</p>;
}
