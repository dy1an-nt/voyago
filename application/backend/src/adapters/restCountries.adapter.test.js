const test = require("node:test");
const assert = require("node:assert/strict");
const { createRestCountriesAdapter, normalizeCountry } = require("./restCountries.adapter");

test("normalizeCountry maps a REST Countries record to the internal shape", () => {
  const raw = {
    name: { common: "France", official: "French Republic" },
    cca2: "FR",
    cca3: "FRA",
    currencies: { EUR: { name: "Euro", symbol: "€" } },
    region: "Europe",
    capital: ["Paris"],
  };

  assert.deepEqual(normalizeCountry(raw), {
    name: "France",
    officialName: "French Republic",
    cca2: "FR",
    cca3: "FRA",
    currencyCode: "EUR",
    currencyName: "Euro",
    region: "Europe",
    capital: "Paris",
  });
});

test("normalizeCountry tolerates missing currencies/capital", () => {
  const raw = { name: { common: "Antarctica" }, cca2: "AQ", cca3: "ATA", region: "Antarctic" };

  assert.deepEqual(normalizeCountry(raw), {
    name: "Antarctica",
    officialName: null,
    cca2: "AQ",
    cca3: "ATA",
    currencyCode: null,
    currencyName: null,
    region: "Antarctic",
    capital: null,
  });
});

test("fetchAllCountries normalizes every record in the response", async () => {
  const mockPayload = [
    {
      name: { common: "France", official: "French Republic" },
      cca2: "FR",
      cca3: "FRA",
      currencies: { EUR: { name: "Euro" } },
      region: "Europe",
      capital: ["Paris"],
    },
  ];

  const fetchImpl = async (url) => {
    assert.match(url, /\/all\?fields=/);
    return { ok: true, status: 200, json: async () => mockPayload };
  };

  const adapter = createRestCountriesAdapter({ fetchImpl });
  const countries = await adapter.fetchAllCountries();

  assert.equal(countries.length, 1);
  assert.equal(countries[0].name, "France");
  assert.equal(countries[0].currencyCode, "EUR");
});

test("fetchAllCountries throws AppError(502) on a non-OK response", async () => {
  const fetchImpl = async () => ({ ok: false, status: 500 });
  const adapter = createRestCountriesAdapter({ fetchImpl });

  await assert.rejects(() => adapter.fetchAllCountries(), (err) => {
    assert.equal(err.statusCode, 502);
    assert.match(err.message, /responded with 500/);
    return true;
  });
});

test("fetchAllCountries throws AppError(502) when the network call fails", async () => {
  const fetchImpl = async () => {
    throw new Error("network down");
  };
  const adapter = createRestCountriesAdapter({ fetchImpl });

  await assert.rejects(() => adapter.fetchAllCountries(), (err) => {
    assert.equal(err.statusCode, 502);
    assert.match(err.message, /network down/);
    return true;
  });
});
