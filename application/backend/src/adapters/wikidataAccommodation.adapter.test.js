const test = require("node:test");
const assert = require("node:assert/strict");
const { sparqlFor, imageUrl } = require("./wikidataAccommodation.adapter");

test("hotel query is centered on destination coordinates", () => {
  const query = sparqlFor(41.9028, 12.4964);
  assert.match(query, /Point\(12\.4964 41\.9028\)/);
  assert.match(query, /wd:Q27686/);
});

test("Commons file paths become browser-safe image redirects", () => {
  assert.equal(imageUrl("http://commons.wikimedia.org/wiki/Special:FilePath/Hotel%20Eden.jpg"), "https://commons.wikimedia.org/wiki/Special:Redirect/file/Hotel%20Eden.jpg?width=1200");
});
