const test = require("node:test");
const assert = require("node:assert/strict");
const { createGeminiAdapter, normalizeResponse } = require("./gemini.adapter");

test("normalizeResponse joins text parts from the first candidate", () => {
  const raw = {
    candidates: [
      { content: { parts: [{ text: "Pack layers, " }, { text: "the coast is cold in July." }] }, finishReason: "STOP" },
    ],
  };

  assert.deepEqual(normalizeResponse(raw, "gemini-2.5-flash"), {
    text: "Pack layers, the coast is cold in July.",
    model: "gemini-2.5-flash",
    finishReason: "STOP",
  });
});

test("normalizeResponse tolerates an empty candidates array", () => {
  assert.deepEqual(normalizeResponse({ candidates: [] }, "gemini-2.5-flash"), {
    text: null,
    model: "gemini-2.5-flash",
    finishReason: null,
  });
});

test("generateText posts the prompt and the API key as a query param", async () => {
  const mockPayload = {
    candidates: [{ content: { parts: [{ text: "Hello traveler" }] }, finishReason: "STOP" }],
  };
  let capturedUrl;
  let capturedOptions;

  const fetchImpl = async (url, options) => {
    capturedUrl = url;
    capturedOptions = options;
    return { ok: true, status: 200, json: async () => mockPayload };
  };

  const adapter = createGeminiAdapter({ fetchImpl, apiKey: "test-key", model: "gemini-2.5-flash" });
  const result = await adapter.generateText("Say hello");

  assert.match(capturedUrl, /models\/gemini-2\.5-flash:generateContent\?key=test-key$/);
  assert.equal(capturedOptions.method, "POST");
  assert.deepEqual(JSON.parse(capturedOptions.body), {
    contents: [{ parts: [{ text: "Say hello" }] }],
    generationConfig: { responseMimeType: "application/json", maxOutputTokens: 8192, temperature: 0.45, thinkingConfig: { thinkingBudget: 0 } },
  });
  assert.equal(result.text, "Hello traveler");
});

test("generateGroundedText enables Google Search with low temperature", async () => {
  let capturedBody;
  const adapter = createGeminiAdapter({
    apiKey: "test-key",
    fetchImpl: async (_url, options) => {
      capturedBody = JSON.parse(options.body);
      return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: "{\"prices\":[]}" }] } }] }) };
    },
  });
  await adapter.generateGroundedText("research hotels");
  assert.deepEqual(capturedBody.tools, [{ google_search: {} }]);
  assert.equal(capturedBody.generationConfig.responseMimeType, undefined);
  assert.equal(capturedBody.generationConfig.temperature, 0.1);
});

test("generateText throws AppError(500) when no API key is configured", async () => {
  const adapter = createGeminiAdapter({ fetchImpl: async () => ({ ok: true, json: async () => ({}) }), apiKey: undefined });

  await assert.rejects(() => adapter.generateText("hi"), (err) => {
    assert.equal(err.statusCode, 500);
    return true;
  });
});

test("generateText throws AppError(502) on a non-OK response", async () => {
  const fetchImpl = async () => ({ ok: false, status: 400 });
  const adapter = createGeminiAdapter({ fetchImpl, apiKey: "test-key" });

  await assert.rejects(() => adapter.generateText("hi"), (err) => {
    assert.equal(err.statusCode, 502);
    assert.match(err.message, /responded with 400/);
    return true;
  });
});

test("generateText throws AppError(502) when the network call fails", async () => {
  const fetchImpl = async () => {
    throw new Error("timeout");
  };
  const adapter = createGeminiAdapter({ fetchImpl, apiKey: "test-key" });

  await assert.rejects(() => adapter.generateText("hi"), (err) => {
    assert.equal(err.statusCode, 502);
    assert.match(err.message, /timeout/);
    return true;
  });
});
