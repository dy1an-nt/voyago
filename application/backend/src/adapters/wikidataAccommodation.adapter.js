const ENDPOINT = "https://query.wikidata.org/sparql";
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const cache = new Map();

function sparqlFor(latitude, longitude, limit = 30) {
  const lat = Number(latitude);
  const lon = Number(longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  return `SELECT DISTINCT ?item ?itemLabel ?image ?coord WHERE {
    SERVICE wikibase:around {
      ?item wdt:P625 ?coord.
      bd:serviceParam wikibase:center "Point(${lon} ${lat})"^^geo:wktLiteral;
                      wikibase:radius "12".
    }
    ?item wdt:P18 ?image;
          wdt:P31/wdt:P279* wd:Q27686.
    SERVICE wikibase:label { bd:serviceParam wikibase:language "en,auto". }
  } LIMIT ${Math.max(8, Math.min(50, Number(limit) || 30))}`;
}

function imageUrl(fileUrl) {
  const fileName = String(fileUrl || "").split("Special:FilePath/")[1];
  return fileName
    ? `https://commons.wikimedia.org/wiki/Special:Redirect/file/${fileName}?width=1200`
    : String(fileUrl || "").replace(/^http:/, "https:");
}

async function search(destination, options = {}) {
  const query = sparqlFor(destination.latitude, destination.longitude, options.limit);
  if (!query) return [];
  const cacheKey = `${destination.latitude},${destination.longitude}`;
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.savedAt < CACHE_TTL_MS) return cached.items;
  const fetchImpl = options.fetchImpl || global.fetch;
  if (typeof fetchImpl !== "function") return [];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs || 6500);
  try {
    const response = await fetchImpl(`${ENDPOINT}?format=json&query=${encodeURIComponent(query)}`, {
      signal: controller.signal,
      headers: { Accept: "application/sparql-results+json", "User-Agent": process.env.WIKIMEDIA_USER_AGENT || "VoyaGo/1.0 (student travel planner)" },
    });
    if (!response.ok) return [];
    const payload = await response.json();
    const seen = new Set();
    const items = (payload?.results?.bindings || []).flatMap((row) => {
      const name = row.itemLabel?.value?.trim();
      const sourceUrl = row.item?.value;
      const photo = imageUrl(row.image?.value);
      if (!name || !photo || !sourceUrl || /^Q\d+$/.test(name) || /-juku$/i.test(name) || seen.has(sourceUrl)) return [];
      seen.add(sourceUrl);
      return [{ propertyId: sourceUrl.split("/").pop(), name, imageUrl: photo, sourceUrl }];
    });
    cache.set(cacheKey, { savedAt: Date.now(), items });
    return items;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { search, sparqlFor, imageUrl };
