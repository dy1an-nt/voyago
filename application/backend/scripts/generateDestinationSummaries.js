require("dotenv").config();

const pool = require("../src/db/pool");
const { createGeminiAdapter } = require("../src/adapters/gemini.adapter");

// Gemini's free-tier "flash" model caps requests per minute; spacing calls
// out keeps a full-catalog run from getting throttled mid-batch.
const MIN_INTERVAL_MS = 4000;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function getDestinationsMissingSummary() {
  const [rows] = await pool.execute(
    `SELECT d.destination_id AS destinationId, d.city AS name, c.name AS countryName
     FROM Destination d
     JOIN Country c ON c.country_id = d.country_id
     LEFT JOIN DestinationSummary s ON s.destination_id = d.destination_id
     WHERE s.destination_id IS NULL
     ORDER BY d.city ASC`
  );
  return rows;
}

function buildPrompt({ name, countryName }) {
  return `You are a travel content writer. Write a short destination summary for trip planners.

Destination: ${name}, ${countryName}

Respond with ONLY a JSON object (no markdown, no commentary) with exactly these keys:
- "summary": a 2-3 sentence overview of what the destination is known for (plain text, no markdown)
- "readinessNotes": 1-2 sentences on practical travel-readiness info (e.g. typical visa/entry expectations, best time to visit, or safety considerations). If nothing notable, say "No special advisories."

Example: {"summary":"...","readinessNotes":"..."}`;
}

// Model output isn't guaranteed to be bare JSON; strip a ```json fence if present.
function extractJsonObject(text) {
  if (!text) return null;
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1] : text;

  try {
    const parsed = JSON.parse(candidate.trim());
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

async function upsertSummary(destinationId, { summary, readinessNotes }) {
  await pool.execute(
    `INSERT INTO DestinationSummary (destination_id, summary, readiness_notes)
     VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE summary = VALUES(summary), readiness_notes = VALUES(readiness_notes)`,
    [destinationId, summary, readinessNotes]
  );
}

async function run({
  adapter = createGeminiAdapter(),
  minIntervalMs = MIN_INTERVAL_MS,
  listMissing = getDestinationsMissingSummary,
  saveSummary = upsertSummary,
  sleepImpl = sleep,
} = {}) {
  const destinations = await listMissing();
  if (destinations.length === 0) {
    console.log("Every destination already has a summary. Nothing to do.");
    return { generated: 0, failed: 0 };
  }

  console.log(`Generating summaries for ${destinations.length} destination(s)...`);

  let generated = 0;
  let failed = 0;

  for (const [index, destination] of destinations.entries()) {
    const label = `${destination.name}, ${destination.countryName}`;
    try {
      const { text } = await adapter.generateText(buildPrompt(destination));
      const parsed = extractJsonObject(text);

      if (!parsed || typeof parsed.summary !== "string" || typeof parsed.readinessNotes !== "string") {
        throw new Error("Gemini response was not valid JSON with summary/readinessNotes strings");
      }

      await saveSummary(destination.destinationId, parsed);
      generated += 1;
      console.log(`[${index + 1}/${destinations.length}] OK - ${label}`);
    } catch (err) {
      failed += 1;
      console.error(`[${index + 1}/${destinations.length}] FAILED - ${label}: ${err.message}`);
    }

    if (index < destinations.length - 1) {
      await sleepImpl(minIntervalMs);
    }
  }

  console.log(`Done. ${generated} generated, ${failed} failed.`);
  return { generated, failed };
}

if (require.main === module) {
  run()
    .then(async ({ failed }) => {
      await pool.end();
      process.exit(failed > 0 ? 1 : 0);
    })
    .catch(async (err) => {
      console.error("Script crashed:", err);
      await pool.end();
      process.exit(1);
    });
}

module.exports = {
  run,
  buildPrompt,
  extractJsonObject,
  getDestinationsMissingSummary,
  upsertSummary,
};
