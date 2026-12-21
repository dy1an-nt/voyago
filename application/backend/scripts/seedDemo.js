// Creates a demo traveler with one fully planned trip, through the public API
// rather than SQL so every row passes the same validation and ownership checks
// as real traffic. Safe to re-run: an account that already has trips is left alone.
//
//   npm run seed:demo
//
// API_URL, DEMO_EMAIL and DEMO_PASSWORD override the local defaults.
const API_URL = process.env.API_URL || "http://localhost:3000/api";
const DEMO_EMAIL = process.env.DEMO_EMAIL || "demo@voyago.example";
const DEMO_PASSWORD = process.env.DEMO_PASSWORD || "voyago-demo";

const DAYS_UNTIL_TRIP = 60;
const TRIP_LENGTH_DAYS = 5;

// [day, start hour, end hour, itemType, name, description, estimated cost]
const ITINERARY = [
  [1, 18, 19, "Accommodation", "Check in and unpack", "Settle in after the arrival flight.", null],
  [1, 20, 21, "Food Stop", "Try tonkotsu ramen in Shinjuku", "An easy first dinner close to the station.", 14],
  [2, 8, 9, "Food Stop", "Sample tamagoyaki at Tsukiji Outer Market", "Graze the stalls before the crowds arrive.", 18],
  [2, 9, 12, "Activity", "Explore Senso-ji and Nakamise-dori", "Tokyo's oldest temple and its shopping street.", 10],
  [2, 13, 14, "Food Stop", "Eat tempura soba in Asakusa", "Buckwheat noodles near the temple gate.", 16],
  [2, 14, 17, "Activity", "Tour the Tokyo National Museum in Ueno", "Samurai armor, ceramics, and woodblock prints.", 12],
  [2, 18, 20, "Activity", "Watch the lights from Shibuya Sky", "Rooftop view over Shibuya Crossing.", 22],
  [2, 20, 21, "Food Stop", "Share yakitori in Omoide Yokocho", "Grilled skewers in a narrow lantern-lit alley.", 28],
  [3, 8, 9, "Food Stop", "Pick up onigiri and coffee in Harajuku", "Quick breakfast before the shrine.", 9],
  [3, 9, 12, "Activity", "Walk the forest path to Meiji Jingu", "A quiet shrine inside a 170-acre forest.", 5],
  [3, 13, 14, "Food Stop", "Order gyoza in Harajuku", "Crisp pan-fried dumplings.", 13],
  [3, 14, 17, "Activity", "Browse Shimokitazawa's vintage shops", "Record stores, thrift shops, and small cafes.", 30],
  [3, 18, 20, "Activity", "Wander Akihabara's arcades", "Retro games across several floors.", 20],
  [3, 20, 21, "Food Stop", "Have sushi at a standing bar", "Counter-only, made to order.", 35],
  [4, 8, 9, "Food Stop", "Have a kissaten breakfast in Ginza", "Thick toast and siphon coffee.", 12],
  [4, 9, 12, "Activity", "Stroll Shinjuku Gyoen", "Japanese, French, and English gardens.", 5],
  [4, 13, 14, "Food Stop", "Eat okonomiyaki in Tsukishima", "Cooked at the table on Monja Street.", 17],
  [4, 14, 17, "Activity", "Cruise the Sumida River to Odaiba", "Under a dozen bridges to the bay.", 16],
  [4, 18, 20, "Activity", "See Tokyo Tower after dark", "Main deck views toward the bay.", 12],
  [4, 20, 21, "Food Stop", "Try wagyu yakiniku in Roppongi", "Farewell dinner.", 60],
  [5, 8, 9, "Food Stop", "Grab a matcha parfait at Tokyo Station", "Last treat before the train.", 11],
  [5, 9, 12, "Activity", "Pick up gifts on Character Street", "Shops beneath Tokyo Station.", 40],
];

// [itinerary index, description, amount, status]
const EXPENSES = [
  [0, "Hotel, 4 nights", 520, "Confirmed"],
  [6, "Shibuya Sky tickets", 44, "Paid"],
  [17, "River cruise tickets", 32, "Paid"],
  [19, "Yakiniku reservation", 120, "Estimated"],
  [21, "Souvenirs", 80, "Estimated"],
];

const PACKING = [
  ["Passport", "Documents", true],
  ["Travel insurance card", "Documents", true],
  ["Type A plug adapter", "Electronics", false],
  ["Walking shoes", "Clothing", true],
  ["Rain jacket", "Clothing", false],
  ["Prescription medication", "Health", false],
];

async function request(path, { method = "GET", token, body } = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = response.status === 204 ? null : await response.json();
  if (!response.ok) {
    const error = new Error(`${method} ${path} failed (${response.status}): ${data?.error?.message}`);
    error.status = response.status;
    throw error;
  }
  return data;
}

async function signIn(name, username, email) {
  try {
    return await request("/auth/register", {
      method: "POST",
      body: { name, username, email, password: DEMO_PASSWORD },
    });
  } catch (error) {
    if (error.status !== 409) throw error;
    return request("/auth/login", { method: "POST", body: { email, password: DEMO_PASSWORD } });
  }
}

function dateAfter(days, from = new Date()) {
  const date = new Date(from);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function buildItineraryItems(startDate, destinationId) {
  return ITINERARY.map(([dayNumber, startHour, endHour, itemType, name, description, cost]) => {
    const date = dateAfter(dayNumber - 1, new Date(`${startDate}T00:00:00Z`));
    const at = (hour) => `${date} ${String(hour).padStart(2, "0")}:00:00`;
    return {
      name,
      itemType,
      // The frontend parses the cost back out of this exact suffix.
      description: cost === null ? description : `${description} Estimated cost: $${cost.toFixed(2)}.`,
      startDatetime: at(startHour),
      endDatetime: at(endHour),
      dayNumber,
      locationName: "Tokyo",
      destinationId,
    };
  });
}

async function seedDemo() {
  const { token } = await signIn("Demo Traveler", "voyago_demo", DEMO_EMAIL);
  const existing = await request("/trips", { token });
  if (existing.length > 0) return { created: false, tripId: existing[0].tripId };

  const { results } = await request("/destinations/search?q=Tokyo");
  const destination = results.find((result) => result.name === "Tokyo");
  if (!destination) throw new Error("Tokyo is not in the Destination table. Load the seed files first.");

  const startDate = dateAfter(DAYS_UNTIL_TRIP);
  const trip = await request("/trips", {
    method: "POST",
    token,
    body: {
      name: "Tokyo Trip",
      description: "Five days of food, temples, and city views.",
      startDate,
      endDate: dateAfter(DAYS_UNTIL_TRIP + TRIP_LENGTH_DAYS - 1),
      destinationId: destination.destinationId,
    },
  });
  const tripPath = `/trips/${trip.tripId}`;
  const post = (path, body) => request(`${tripPath}${path}`, { method: "POST", token, body });

  await post("/itinerary/bulk", { items: buildItineraryItems(startDate, destination.destinationId) });
  const items = await request(`${tripPath}/itinerary`, { token });
  const itemIdByName = new Map(items.map((item) => [item.name, item.itineraryItemId]));

  for (const keyword of ["Food", "Culture"]) await post("/interests", { keyword });
  await post("/budget", { budgetCeiling: 3000, currencyCode: "USD" });
  for (const [index, description, amount, expenseStatus] of EXPENSES) {
    await post("/expenses", {
      description,
      amount,
      currencyCode: "USD",
      itineraryItemId: itemIdByName.get(ITINERARY[index][4]),
      expenseStatus,
    });
  }
  for (const [name, category, isPacked] of PACKING) await post("/packing-items", { name, category, isPacked });

  return { created: true, tripId: trip.tripId };
}

if (require.main === module) {
  seedDemo()
    .then(({ created, tripId }) => {
      const state = created ? "Created" : "Already seeded:";
      process.stdout.write(`${state} trip ${tripId}. Log in as ${DEMO_EMAIL} / ${DEMO_PASSWORD}\n`);
    })
    .catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    });
}

module.exports = { buildItineraryItems, dateAfter, ITINERARY, EXPENSES };
