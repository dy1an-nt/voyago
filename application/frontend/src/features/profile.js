import { fetchCurrentTraveler } from "../api/client.js";

function formatMemberSince(createdAt) {
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return "";
  return `Traveler since ${date.getFullYear()}`;
}

export async function initProfile() {
  const loading = document.getElementById("profile_loading");
  const errorDisplay = document.getElementById("profile_error");
  const content = document.getElementById("profile_content");
  if (!loading || !errorDisplay || !content) return;

  if (!localStorage.getItem("token")) {
    errorDisplay.textContent = "Log in to view your profile.";
    errorDisplay.hidden = false;
    return;
  }

  loading.hidden = false;
  try {
    const traveler = await fetchCurrentTraveler();
    document.getElementById("profile_name").textContent = traveler.name || traveler.username;
    document.getElementById("profile_since").textContent = formatMemberSince(traveler.createdAt);
    document.getElementById("profile_full_name").value = traveler.name || "";
    document.getElementById("profile_email").value = traveler.email || "";
    document.getElementById("profile_location").value = traveler.homeCountryName || "Not set";
    document.getElementById("profile_currency").value = traveler.homeCurrencyCode || "Not set";
    content.hidden = false;
  } catch (error) {
    errorDisplay.textContent = error.message;
    errorDisplay.hidden = false;
  } finally {
    loading.hidden = true;
  }
}
