const COMBINING_MARKS_RE = new RegExp(
    "[" + String.fromCharCode(0x0300) + "-" + String.fromCharCode(0x036f) + "]",
    "g"
);

export function normalizeDestinationName(value) {
    return value.trim().toLowerCase().normalize("NFD").replace(COMBINING_MARKS_RE, "");
}

const SENTENCE_RE = /[^.!?]+[.!?]+(?:\s|$)/g;

// Trim prose to whole sentences within a character budget, for fixed-size
// panels that cannot grow to fit their content. Generated destination
// summaries run 350-400 characters, which is more than the summary card can
// show. Prefer cutting at a sentence boundary; only fall back to a word-
// boundary cut with an ellipsis when even the first sentence is too long.
export function truncateToSentences(value, maxChars) {
    const text = typeof value === "string" ? value.trim() : "";
    if (!text || text.length <= maxChars) return text;

    let kept = "";
    for (const sentence of text.match(SENTENCE_RE) || []) {
        if ((kept + sentence).trim().length > maxChars) break;
        kept += sentence;
    }

    kept = kept.trim();
    if (kept) return kept;

    const clipped = text.slice(0, maxChars);
    const lastSpace = clipped.lastIndexOf(" ");
    return `${(lastSpace > 0 ? clipped.slice(0, lastSpace) : clipped).replace(/[,;:]$/, "")}…`;
}
