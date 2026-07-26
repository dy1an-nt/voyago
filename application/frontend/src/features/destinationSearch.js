import { fetchDestinationSuggestions, fetchPopularDestinations } from "../api/client.js";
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
        sessionStorage.setItem("voyagoDestination", destination.name);
        sessionStorage.setItem("voyagoDestinationId", String(destination.destinationId));
        const destinationParams = new URLSearchParams({
            destination: destination.name,
            destinationId: destination.destinationId,
        });
        nextBtn.href = `Budget.html?${destinationParams}`;
        nextBtn.classList.remove("disabled");
        nextBtn.setAttribute("aria-disabled", "false");
        setValidationMessage("");
        sessionStorage.setItem("voyagoDestinationId", String(destination.destinationId));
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
            await loadSuggestions(query);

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

    // Fetches suggestions for the query; when nothing matches, falls back to
    // the popular destinations so the user always has something to pick.
    async function loadSuggestions(query) {
        const results = await fetchDestinationSuggestions(query);

        if (results.length > 0) {
            currentResults = results;
            showSuggestions(results);
            return;
        }

        let popular = [];
        try {
            popular = await fetchPopularDestinations();
        } catch (error) {
            popular = [];
        }

        currentResults = popular;
        showSuggestions(popular, `No matches for "${query}" — popular destinations:`);
    }

    function showSuggestions(destinations, headerMessage = "") {
        suggestionsList.innerHTML = "";

        if (destinations.length === 0) {
            hideSuggestions();
            return;
        }

        if (headerMessage) {
            const header = document.createElement("li");
            header.className = "suggestion-header";
            header.textContent = headerMessage;
            suggestionsList.appendChild(header);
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
                await loadSuggestions(query);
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

    // Arriving from the navbar / home page search carries the query as ?q=;
    // prefill it and fire the input handler so suggestions load right away.
    const initialQuery = new URLSearchParams(window.location.search).get("q");
    if (initialQuery) {
        searchInput.value = initialQuery;
        searchInput.dispatchEvent(new Event("input"));
        searchInput.focus();
    }
}
