const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3000/api";

// TODO: call POST /auth/register. See the API contract for request/response shape.
export async function registerTraveler(payload) {
  throw new Error("TODO: implement registerTraveler");
}

// TODO: call GET /destinations/search?q=. See the API contract for request/response shape.
export async function searchDestinations(query) {
  throw new Error("TODO: implement searchDestinations");
}
