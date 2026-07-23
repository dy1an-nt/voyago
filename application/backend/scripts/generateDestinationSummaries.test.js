const test = require("node:test");
const assert = require("node:assert/strict");
const { run, buildPrompt, extractJsonObject } = require("./generateDestinationSummaries");

const DESTINATIONS = [
  { destinationId: 1, name: "Kyoto", countryName: "Japan" },
  { destinationId: 2, name: "Lima", countryName: "Peru" },
];

function fakeAdapter(responses) {
  let call = 0;
  return {
    generateText: async () => {
      const text = responses[call];
      call += 1;
      return { text, model: "gemini-2.0-flash" };
    },
  };
}

test("run generates and saves a summary for every destination missing one", async () => {
  const saved = [];
  const result = await run({
    adapter: fakeAdapter([
      '{"summary":"Historic temples and gardens.","readinessNotes":"Best visited in spring."}',
      '{"summary":"Coastal capital known for its cuisine.","readinessNotes":"No special advisories."}',
    ]),
    listMissing: async () => DESTINATIONS,
    saveSummary: async (destinationId, summary) => saved.push({ destinationId, ...summary }),
    sleepImpl: async () => {},
  });

  assert.deepEqual(result, { generated: 2, failed: 0 });
  assert.equal(saved.length, 2);
  assert.equal(saved[0].destinationId, 1);
  assert.equal(saved[0].summary, "Historic temples and gardens.");
  assert.equal(saved[1].destinationId, 2);
});

test("run skips the DB and Gemini entirely when nothing is missing", async () => {
  let listCalls = 0;
  const result = await run({
    adapter: fakeAdapter([]),
    listMissing: async () => {
      listCalls += 1;
      return [];
    },
    saveSummary: async () => assert.fail("should not save when there is nothing to generate"),
    sleepImpl: async () => assert.fail("should not sleep when there is nothing to generate"),
  });

  assert.deepEqual(result, { generated: 0, failed: 0 });
  assert.equal(listCalls, 1);
});

test("run counts a destination as failed instead of throwing when Gemini returns malformed JSON", async () => {
  const saved = [];
  const result = await run({
    adapter: fakeAdapter(["not json at all", '{"summary":"Coastal capital.","readinessNotes":"Fine."}']),
    listMissing: async () => DESTINATIONS,
    saveSummary: async (destinationId, summary) => saved.push({ destinationId, ...summary }),
    sleepImpl: async () => {},
  });

  assert.deepEqual(result, { generated: 1, failed: 1 });
  assert.equal(saved.length, 1);
  assert.equal(saved[0].destinationId, 2);
});

test("run counts a destination as failed instead of throwing when the adapter rejects", async () => {
  const result = await run({
    adapter: {
      generateText: async () => {
        throw new Error("Gemini responded with 502");
      },
    },
    listMissing: async () => DESTINATIONS,
    saveSummary: async () => assert.fail("should not save a failed generation"),
    sleepImpl: async () => {},
  });

  assert.deepEqual(result, { generated: 0, failed: 2 });
});

test("buildPrompt includes the destination name and country", () => {
  const prompt = buildPrompt({ name: "Kyoto", countryName: "Japan" });

  assert.match(prompt, /Kyoto, Japan/);
  assert.match(prompt, /"summary"/);
  assert.match(prompt, /"readinessNotes"/);
});

test("extractJsonObject parses a bare JSON object", () => {
  const result = extractJsonObject('{"summary":"a","readinessNotes":"b"}');
  assert.deepEqual(result, { summary: "a", readinessNotes: "b" });
});

test("extractJsonObject strips a ```json fence", () => {
  const result = extractJsonObject('```json\n{"summary":"a","readinessNotes":"b"}\n```');
  assert.deepEqual(result, { summary: "a", readinessNotes: "b" });
});

test("extractJsonObject returns null for a JSON array (not an object)", () => {
  assert.equal(extractJsonObject("[1,2,3]"), null);
});

test("extractJsonObject returns null for unparseable text", () => {
  assert.equal(extractJsonObject("not json"), null);
});

test("extractJsonObject returns null for empty input", () => {
  assert.equal(extractJsonObject(""), null);
  assert.equal(extractJsonObject(null), null);
});
