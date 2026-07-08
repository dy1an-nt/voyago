const COMBINING_MARKS_RE = new RegExp(
    "[" + String.fromCharCode(0x0300) + "-" + String.fromCharCode(0x036f) + "]",
    "g"
);

export function normalizeDestinationName(value) {
    return value.trim().toLowerCase().normalize("NFD").replace(COMBINING_MARKS_RE, "");
}
