const { createGeminiAdapter } = require("../../adapters/gemini.adapter");

// Strategy interface expected by recommendation.service.js: generate(prompt)
// -> Promise<{ text, model }>. Swap this factory's return value for a
// different provider without touching the service or route.
function createGeminiStrategy(adapter = createGeminiAdapter()) {
  async function generate(prompt) {
    const { text, model } = await adapter.generateText(prompt);
    return { text, model };
  }

  return { generate };
}

module.exports = { createGeminiStrategy };
