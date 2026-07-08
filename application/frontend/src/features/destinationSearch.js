import { fetchDestinationSuggestions } from "../api/client.js";
import { normalizeDestinationName } from "../utils/text.js";

export function initDestinationSearch() {
    const searchInput = document.getElementById("dest_search");
    const suggestionsList = document.getElementById("destination_suggestions");
    const nextBtn = document.querySelector(".next_btn");
    const validationMessage = document.getElementById("destination_validation");

    if (!searchInput || !suggestionsList || !nextBtn) return;

    let searchTimeout;
    let currentResults = [];

    function findExactDestination(value, destinations = currentResults) {
        const normalizedValue = normalizeDestinationName(value);
        return destinations.find((destination) => normalizeDestinationName(destination.name) === normalizedValue) || null;
    }

    function setValidationMessage(message) {
        if (!validationMessage) return;
        validationMessage.textContent = message;
    }

    function setNextDestination(destination) {
        nextBtn.href = `Itinerary.html?destination=${encodeURIComponent(destination.name)}`;
        nextBtn.classList.remove("disabled");
        nextBtn.setAttribute("aria-disabled", "false");
        setValidationMessage("");
    }

    function disableNext(message) {
        nextBtn.href = "#";
        nextBtn.classList.add("disabled");
        nextBtn.setAttribute("aria-disabled", "true");
        setValidationMessage(message);
    }

    function validateDestination(showMessage = false) {
        const query = searchInput.value.trim();

        if (!query) {
            disableNext("");
            return null;
        }

        const destination = findExactDestination(query);
        if (destination) {
            setNextDestination(destination);
            return destination;
        }

        disableNext(showMessage ? "Please choose a destination from the database suggestions." : "");
        return null;
    }

    async function validateDestinationFromDatabase(showMessage = false) {
        const query = searchInput.value.trim();

        if (!query) {
            disableNext(showMessage ? "Please enter a destination." : "");
            return null;
        }

        try {
            currentResults = await fetchDestinationSuggestions(query);
            showSuggestions(currentResults);

            const destination = findExactDestination(query, currentResults);
            if (destination) {
                setNextDestination(destination);
                return destination;
            }

            disableNext(showMessage ? "Please choose a destination from the database suggestions." : "");
            return null;
        } catch (error) {
            hideSuggestions();
            currentResults = [];
            disableNext(showMessage ? "Could not connect to the destination database. Please make sure the backend is running." : "");
            return null;
        }
    }

    function hideSuggestions() {
        suggestionsList.style.display = "none";
        suggestionsList.innerHTML = "";
    }

    function showSuggestions(destinations) {
        suggestionsList.innerHTML = "";

        if (destinations.length === 0) {
            hideSuggestions();
            return;
        }

        destinations.forEach((destination) => {
            const item = document.createElement("li");
            const name = document.createElement("div");
            const detailsElement = document.createElement("div");
            const details = [destination.locationName, destination.countryName]
                .filter(Boolean)
                .join(", ");

            name.className = "suggestion-name";
            name.textContent = destination.name;
            detailsElement.className = "suggestion-details";
            detailsElement.textContent = details;

            item.appendChild(name);
            item.appendChild(detailsElement);

            item.addEventListener("click", () => {
                searchInput.value = destination.name;
                setNextDestination(destination);
                hideSuggestions();
            });

            suggestionsList.appendChild(item);
        });

        suggestionsList.style.display = "block";
    }

    disableNext("");

    searchInput.addEventListener("input", () => {
        const query = searchInput.value.trim();
        clearTimeout(searchTimeout);
        currentResults = [];
        disableNext("");

        // Type at least one letter for database suggestions.
        if (query.length < 1) {
            hideSuggestions();
            return;
        }

        searchTimeout = setTimeout(async () => {
            try {
                currentResults = await fetchDestinationSuggestions(query);
                showSuggestions(currentResults);
                validateDestination(false);
            } catch (error) {
                hideSuggestions();
                currentResults = [];
                disableNext("Could not load suggestions. Please make sure the backend is running.");
            }
        }, 250);
    });

    searchInput.addEventListener("blur", () => {
        validateDestination(Boolean(searchInput.value.trim()));
    });

    nextBtn.addEventListener("click", async (event) => {
        const destination = validateDestination(false);
        if (destination) return;

        event.preventDefault();
        const databaseDestination = await validateDestinationFromDatabase(true);
        if (databaseDestination) {
            window.location.href = nextBtn.href;
        }
    });

    document.addEventListener("click", (event) => {
        if (!event.target.closest(".destination-search")) {
            hideSuggestions();
        }
    });
}
