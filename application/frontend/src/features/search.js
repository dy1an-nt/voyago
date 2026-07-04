import { searchDestinations } from "../api/client.js";

// TODO: destination search flow. No search input exists in the markup yet -
// add one, then wire it to searchDestinations().
export function initDestinationSearch() {
  const input = document.getElementById("destinationSearch");
  if (!input) return;

  input.addEventListener("input", () => {
    // TODO: implement search
  });
}
