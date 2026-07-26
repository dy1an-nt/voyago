const AppError = require("../utils/AppError");

const BASE_URL = "https://restcountries.com/v3.1";
const FIELDS = "name,cca2,cca3,currencies,region,capital";

// REST Countries nests currencies under their ISO code (e.g. { EUR: { name: "Euro" } }).
// Countries only ever price in one currency for our purposes, so we take the first.
function normalizeCountry(raw) {
  const currencyCode = raw.currencies ? Object.keys(raw.currencies)[0] ?? null : null;
  const currency = currencyCode ? raw.currencies[currencyCode] : null;

  return {
    name: raw.name?.common ?? null,
    officialName: raw.name?.official ?? null,
    cca2: raw.cca2 ?? null,
    cca3: raw.cca3 ?? null,
    currencyCode,
    currencyName: currency?.name ?? null,
    region: raw.region ?? null,
    capital: Array.isArray(raw.capital) ? raw.capital[0] ?? null : null,
  };
}

function createRestCountriesAdapter({ fetchImpl = fetch, baseUrl = BASE_URL } = {}) {
  async function fetchAllCountries() {
    let response;
    try {
      response = await fetchImpl(`${baseUrl}/all?fields=${FIELDS}`);
    } catch (err) {
      throw new AppError(502, `REST Countries request failed: ${err.message}`);
    }

    if (!response.ok) {
      throw new AppError(502, `REST Countries responded with ${response.status}`);
    }

    const data = await response.json();
    return data.map(normalizeCountry);
  }

  return { fetchAllCountries };
}

module.exports = { createRestCountriesAdapter, normalizeCountry };
