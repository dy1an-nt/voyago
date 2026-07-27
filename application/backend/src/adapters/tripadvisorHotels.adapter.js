const AppError = require("../utils/AppError");

const DEFAULT_HOST = "tripadvisor-com1.p.rapidapi.com";

function numberFromPrice(value) {
  const amount = Number(String(value || "").replace(/[^0-9.]/g, ""));
  return Number.isFinite(amount) && amount > 0 ? amount : null;
}

function photoUrl(template) {
  return template ? template.replace("{width}", "1200").replace("{height}", "800") : null;
}

function normalizeHotel(card) {
  const contentId = card?.cardLink?.route?.params?.contentId || card?.saveId?.id;
  const nightlyRate = numberFromPrice(card?.commerceInfo?.priceForDisplay?.string);
  if (!contentId || !nightlyRate) return null;
  return {
    accommodationId: String(contentId),
    name: String(card?.cardTitle?.string || "Accommodation").replace(/^\d+\.\s*/, ""),
    imageUrl: photoUrl(card?.cardPhotos?.[0]?.sizes?.urlTemplate),
    rating: Number(card?.bubbleRating?.rating) || null,
    reviewCount: Number(String(card?.bubbleRating?.numberReviews?.string || "").replace(/[^0-9]/g, "")) || null,
    nightlyRate,
    description: card?.primaryInfo?.text || card?.commerceInfo?.details?.text || "Available for the selected dates.",
    propertySourceUrl: `https://www.tripadvisor.com/Hotel_Review-d${contentId}`,
  };
}

function normalizeOffer(payload) {
  const offers = (payload?.data?.sections || []).flatMap((section) => section?.offersV2 || [])
    .filter((offer) => offer?.status === "AVAILABLE" && numberFromPrice(offer?.displayPrice?.string));
  if (!offers.length) return null;
  const best = offers.sort((a, b) => numberFromPrice(a.displayPrice.string) - numberFromPrice(b.displayPrice.string))[0];
  const path = best?.commerceLink?.externalUrl;
  return {
    nightlyRate: numberFromPrice(best.displayPrice.string),
    provider: best.providerName || "Tripadvisor partner",
    priceNote: best.details?.[0]?.string || "Available for the selected dates.",
    priceSourceUrl: path ? new URL(path, "https://www.tripadvisor.com").href : null,
  };
}

function createTripadvisorHotelsAdapter({
  fetchImpl = fetch,
  apiKey = process.env.HOTEL_API_KEY || process.env.SKYSCANNER_API_KEY,
  apiHost = process.env.HOTEL_API_HOST || DEFAULT_HOST,
} = {}) {
  async function request(path, params) {
    if (!apiKey) throw new AppError(500, "HOTEL_API_KEY is not configured");
    const url = new URL(`https://${apiHost}${path}`);
    Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, String(value)));
    for (let attempt = 0; attempt < 3; attempt += 1) {
      let response;
      try {
        response = await fetchImpl(url, { headers: { "Content-Type": "application/json", "x-rapidapi-key": apiKey, "x-rapidapi-host": apiHost } });
      } catch (error) {
        if (attempt < 2) continue;
        throw new AppError(502, `Hotel provider request failed: ${error.message}`);
      }
      const payload = await response.json().catch(() => ({}));
      if (response.ok && payload?.status !== false) return payload;
      const detail = payload?.errors ? JSON.stringify(payload.errors) : payload?.message;
      const transient = response.status === 429 || response.status >= 500 || /PersistedQueryNotFound/i.test(detail || "") || (payload?.status === false && payload?.message === "Errors" && !payload?.errors);
      if (attempt < 2 && transient) continue;
      throw new AppError(502, detail || `Hotel provider responded with ${response.status}`);
    }
    throw new AppError(502, "Hotel provider request failed");
  }

  async function resolveDestination(query) {
    const payload = await request("/auto-complete", { query });
    const result = (payload.data || []).find((item) => item?.trackingItems?.placeType === "REGION") || (payload.data || []).find((item) => item?.geoId);
    return result ? { geoId: result.geoId, name: result.trackingItems?.text || query } : null;
  }

  async function searchHotels({ geoId, checkIn, checkOut, currency = "USD", adults = 1, rooms = 1 }) {
    const payload = await request("/hotels/search", { geoId, checkIn, checkOut, currency, adults, rooms });
    return (payload?.data?.hotels || []).map(normalizeHotel).filter(Boolean);
  }

  async function getBestOffer({ contentId, checkIn, checkOut, currency = "USD", adults = 1, rooms = 1 }) {
    return normalizeOffer(await request("/hotels/offers", { contentId, checkIn, checkOut, currency, adults, rooms }));
  }

  return { resolveDestination, searchHotels, getBestOffer };
}

module.exports = { createTripadvisorHotelsAdapter, normalizeHotel, normalizeOffer, numberFromPrice, photoUrl };
