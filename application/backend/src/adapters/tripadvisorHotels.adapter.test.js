const test = require("node:test");
const assert = require("node:assert/strict");
const { createTripadvisorHotelsAdapter, normalizeHotel, normalizeOffer } = require("./tripadvisorHotels.adapter");

test("normalizes a dated hotel search card", () => {
  const hotel = normalizeHotel({ cardTitle: { string: "1. Hotel Example" }, cardLink: { route: { params: { contentId: "42" } } }, commerceInfo: { priceForDisplay: { string: "$154" }, details: { text: "Refundable" } }, bubbleRating: { rating: 4.3, numberReviews: { string: "(2,550)" } }, cardPhotos: [{ sizes: { urlTemplate: "https://img/{width}/{height}.jpg" } }] });
  assert.equal(hotel.name, "Hotel Example");
  assert.equal(hotel.nightlyRate, 154);
  assert.equal(hotel.reviewCount, 2550);
  assert.equal(hotel.imageUrl, "https://img/1200/800.jpg");
});

test("chooses the lowest available partner offer", () => {
  const offer = normalizeOffer({ data: { sections: [{ offersV2: [
    { status: "AVAILABLE", displayPrice: { string: "$114" }, providerName: "A" },
    { status: "AVAILABLE", displayPrice: { string: "$103" }, providerName: "B", commerceLink: { externalUrl: "/Commerce?id=1" } },
  ] }] } });
  assert.equal(offer.nightlyRate, 103);
  assert.equal(offer.provider, "B");
  assert.match(offer.priceSourceUrl, /^https:\/\/www\.tripadvisor\.com\/Commerce/);
});

test("adapter sends exact dates and occupancy to hotel search", async () => {
  let url;
  const adapter = createTripadvisorHotelsAdapter({ apiKey: "key", fetchImpl: async (requested) => { url = requested; return { ok: true, json: async () => ({ status: true, data: { hotels: [] } }) }; } });
  await adapter.searchHotels({ geoId: 298184, checkIn: "2026-08-05", checkOut: "2026-08-12", adults: 2, rooms: 1 });
  assert.equal(url.searchParams.get("checkIn"), "2026-08-05");
  assert.equal(url.searchParams.get("checkOut"), "2026-08-12");
  assert.equal(url.searchParams.get("adults"), "2");
});

test("adapter retries a transient provider Errors response once", async () => {
  let calls = 0;
  const adapter = createTripadvisorHotelsAdapter({ apiKey: "key", fetchImpl: async () => {
    calls += 1;
    return calls === 1
      ? { ok: true, status: 200, json: async () => ({ status: false, message: "Errors" }) }
      : { ok: true, status: 200, json: async () => ({ status: true, data: [] }) };
  } });
  await adapter.resolveDestination("Rome");
  assert.equal(calls, 2);
});
