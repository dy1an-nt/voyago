const AppError = require("../utils/AppError");

const BASE_URL = "https://generativelanguage.googleapis.com/v1beta";
const DEFAULT_MODEL = "gemini-2.5-flash";

function normalizeResponse(raw, model) {
  const candidate = raw.candidates?.[0];
  const text = candidate?.content?.parts?.map((part) => part.text).join("") ?? null;

  return { text, model, finishReason: candidate?.finishReason ?? null };
}

function createGeminiAdapter({
  fetchImpl = fetch,
  apiKey = process.env.GEMINI_API_KEY,
  baseUrl = BASE_URL,
  model = DEFAULT_MODEL,
  timeoutMs = Number(process.env.GEMINI_TIMEOUT_MS) || 20000,
} = {}) {
  async function generateText(prompt) {
    if (!apiKey) {
      throw new AppError(500, "GEMINI_API_KEY is not configured");
    }

    const url = `${baseUrl}/models/${model}:generateContent?key=${apiKey}`;
    let response;
    try {
      response = await fetchImpl(url, {
        method: "POST",
        signal: AbortSignal.timeout(timeoutMs),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            maxOutputTokens: 8192,
            temperature: 0.45,
            // Itinerary generation is a structured retrieval/writing task.
            // Disabling 2.5 Flash's optional reasoning keeps it within the UI
            // deadline and prevents an unnecessary generic fallback.
            thinkingConfig: { thinkingBudget: 0 },
          },
        }),
      });
    } catch (err) {
      throw new AppError(502, `Gemini request failed: ${err.message}`);
    }

    if (!response.ok) {
      throw new AppError(502, `Gemini responded with ${response.status}`);
    }

    const raw = await response.json();
    return normalizeResponse(raw, model);
  }

  async function generateGroundedText(prompt) {
    if (!apiKey) throw new AppError(500, "GEMINI_API_KEY is not configured");
    const url = `${baseUrl}/models/${model}:generateContent?key=${apiKey}`;
    let response;
    try {
      response = await fetchImpl(url, {
        method: "POST",
        signal: AbortSignal.timeout(timeoutMs),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          tools: [{ google_search: {} }],
          generationConfig: { maxOutputTokens: 8192, temperature: 0.1 },
        }),
      });
    } catch (err) {
      throw new AppError(502, `Gemini grounded request failed: ${err.message}`);
    }
    if (!response.ok) throw new AppError(502, `Gemini grounded search responded with ${response.status}`);
    return normalizeResponse(await response.json(), model);
  }

  return { generateText, generateGroundedText };
}

module.exports = { createGeminiAdapter, normalizeResponse };
