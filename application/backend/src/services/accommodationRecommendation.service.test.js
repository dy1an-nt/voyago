const test = require("node:test");
const assert = require("node:assert/strict");
const { nightsBetween, withStayCost, selectRecommendations, getForTrip } = require("./accommodationRecommendation.service");

const destination = { destinationId: 3, city: "Tokyo", countryName: "Japan" };
const hotels = Array.from({ length: 8 }, (_, index) => ({ accommodationId: String(index + 1), name: `Hotel ${index + 1}`, nightlyRate: 100 + index * 10, imageUrl: `https://img/${index}.jpg`, rating: 4.2, reviewCount: 100 }));

test("nights exclude the final return date", () => assert.equal(nightsBetween("2026-08-05", "2026-08-12"), 7));

test("stay cost is nightly provider rate times nights", () => {
  const result = withStayCost(hotels[0], 7, destination);
  assert.equal(result.totalCost, 700);
  assert.equal(result.priceDateMatched, true);
});

test("stay cost multiplies the nightly rate by traveler count", () => {
  const result = withStayCost(hotels[0], 7, destination, 3);
  assert.equal(result.partyNightlyRate, 300);
  assert.equal(result.totalCost, 2100);
  assert.equal(result.travelers, 3);
});

test("budget selection returns three priced candidates", () => {
  const candidates = hotels.map((hotel) => withStayCost(hotel, 5, destination));
  assert.equal(selectRecommendations(candidates, { remaining: 3000 }).length, 3);
});

test("trip response enriches only three shortlisted hotels with live offers", async () => {
  let offerCalls = 0;
  const adapter = {
    resolveDestination: async () => ({ geoId: 298184 }),
    searchHotels: async () => hotels,
    getBestOffer: async () => { offerCalls += 1; return { nightlyRate: 95, provider: "Provider", priceSourceUrl: "https://tripadvisor.com/offer" }; },
  };
  const result = await getForTrip(12, { startDate: "2026-08-05", endDate: "2026-08-12" }, { adapter, listDestinations: async () => [destination], getBudget: async () => ({ remaining: 3000 }), travelers: 1 });
  assert.equal(result.candidates.length, 8);
  assert.equal(result.recommendations.length, 3);
  assert.equal(offerCalls, 3);
  assert.ok(result.recommendations.every((item) => item.totalCost === 665));
});

test("trip response prices accommodations for the whole traveler party", async () => {
  const adapter = {
    resolveDestination: async () => ({ geoId: 298184 }),
    searchHotels: async () => hotels,
    getBestOffer: async () => ({ nightlyRate: 95, provider: "Provider", priceSourceUrl: "https://tripadvisor.com/offer" }),
  };
  const result = await getForTrip(12, { startDate: "2026-08-05", endDate: "2026-08-12" }, { adapter, listDestinations: async () => [destination], getBudget: async () => ({ remaining: 6000 }), travelers: 2 });
  assert.equal(result.travelers, 2);
  assert.equal(result.rooms, 1);
  assert.ok(result.recommendations.every((item) => item.totalCost === 1330));
});

test("a provider outage during resolveDestination degrades to no recommendations instead of throwing", async () => {
  const adapter = {
    resolveDestination: async () => { throw new Error("You are not subscribed to this API"); },
    searchHotels: async () => hotels,
    getBestOffer: async () => ({ nightlyRate: 95 }),
  };
  const result = await getForTrip(12, { startDate: "2026-08-05", endDate: "2026-08-12" }, { adapter, listDestinations: async () => [destination], getBudget: async () => ({ remaining: 3000 }), travelers: 1 });
  assert.deepEqual(result.candidates, []);
  assert.deepEqual(result.recommendations, []);
});

test("a provider outage during searchHotels degrades to no recommendations instead of throwing", async () => {
  const adapter = {
    resolveDestination: async () => ({ geoId: 298184 }),
    searchHotels: async () => { throw new Error("Hotel provider responded with 502"); },
    getBestOffer: async () => ({ nightlyRate: 95 }),
  };
  const result = await getForTrip(12, { startDate: "2026-08-05", endDate: "2026-08-12" }, { adapter, listDestinations: async () => [destination], getBudget: async () => ({ remaining: 3000 }), travelers: 1 });
  assert.deepEqual(result.candidates, []);
  assert.deepEqual(result.recommendations, []);
});
