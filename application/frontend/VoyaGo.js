const API_BASE_URL = (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1")
    ? "http://localhost:3000/api"
    : "/api";

function normalizeDestinationName(value) {
    return value.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

async function fetchDestinationSuggestions(query) {
    const response = await fetch(`${API_BASE_URL}/destinations/search?q=${encodeURIComponent(query)}`);

    if (!response.ok) {
        throw new Error("Destination search request failed.");
    }

    const data = await response.json();
    return Array.isArray(data.results) ? data.results : [];
}
document.addEventListener("DOMContentLoaded", () => {
    // =========================================================================
    // 1. ITINERARY PAGE LOGIC
    // =========================================================================
    const header = document.getElementById("itinerary_header");
    if (header) {
        const urlParams = new URLSearchParams(window.location.search);
        const destination = urlParams.get("destination");

        if (destination) {
            header.innerHTML = `Destination: <span class="highlight">${destination}</span> | Budget: | Number of Travelers: | Location:`;
        }
    }

    // =========================================================================
    // 2. DESTINATION SEARCH LOGIC
    // =========================================================================
    const searchInput = document.getElementById("dest_search");
    const suggestionsList = document.getElementById("destination_suggestions");
    const nextBtn = document.querySelector(".next_btn");
    const validationMessage = document.getElementById("destination_validation");
    let searchTimeout;
    let currentResults = [];

    if (searchInput && suggestionsList && nextBtn) {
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
    // =========================================================================
    // 3. MODAL & AUTH LOGIC
    // =========================================================================
    const modal = document.getElementById("myModal");
    const modalCreate = document.getElementById("myCreateModal");
    const modalLogin = document.getElementById("myLoginModal");

    const openBtn = document.getElementById("openModalBtn");
    const openCreateBtn = document.getElementById("openModalCreateBtn");
    const openLoginBtn = document.getElementById("openModalLoginBtn");

    const closeBtn = document.getElementById("closeModalBtn");
    const closeCreateBtn = document.getElementById("closeModalCreateBtn");
    const closeLoginBtn = document.getElementById("closeModalLoginBtn");

    const createAccountForm = document.getElementById("createAccountForm");
    const errorDisplay = document.getElementById('errorMessage');

    if (localStorage.getItem("currentUser") && openLoginBtn) {
        openLoginBtn.textContent = "Log out";
    }

    if (openLoginBtn && modalLogin) {
        openLoginBtn.addEventListener("click", () => {
            if (openLoginBtn.textContent === "Log out") {
                localStorage.removeItem("currentUser");
                localStorage.removeItem("token");
                openLoginBtn.textContent = "Login";
                alert("You have been logged out.");
            } else {
                modalLogin.style.display = "block";
            }
        });
    }

    if (openBtn && modal) {
        openBtn.addEventListener("click", () => { modal.style.display = "block"; });
    }

    if (openCreateBtn && modalCreate) {
        openCreateBtn.addEventListener("click", () => { modalCreate.style.display = "block"; });
    }

    if (closeBtn && modal) {
        closeBtn.addEventListener("click", () => { modal.style.display = "none"; });
    }

    if (closeCreateBtn && modalCreate) {
        closeCreateBtn.addEventListener("click", () => { modalCreate.style.display = "none"; });
    }

    if (closeLoginBtn && modalLogin) {
        closeLoginBtn.addEventListener("click", () => { modalLogin.style.display = "none"; });
    }


    if (createAccountForm) {

        createAccountForm.addEventListener("submit", async (event) => {
            event.preventDefault();

            let errorCheck = false;
            const errors = [];

            errorDisplay.style.display = "none";
            errorDisplay.textContent = "";

            const name = document.getElementById("name").value.trim();
            const email = document.getElementById("email").value.trim();
            const username = document.getElementById("username").value.trim();
            const password = document.getElementById("password").value;

            if (!name || !email || !username || !password) {
                errors.push("- Please fill out all fields");
                errorCheck = true;
            }

            if (!/[A-Z]/.test(password)) {
                errors.push("- Password must have at least one Capitalized letter");
                errorCheck = true;
            }

            if (!/\d/.test(password)) {
                errors.push("- Password must have at least one Numerical character");
                errorCheck = true;
            }

            if (password.length < 8) {
                errors.push("- Password must have at least 8 characters");
                errorCheck = true;
            }

            if (!/^[a-zA-Z0-9_]+$/.test(username)) {
                errors.push("- Username must not contain special characters");
                errorCheck = true;
            }

            if (errorCheck) {
                errorDisplay.innerHTML = errors.join("<br/>");
                errorDisplay.style.display = "block";
                return;
            }

            try {
                const response = await fetch(API_BASE_URL + "/auth/register", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        name: name,
                        email: email,
                        username: username,
                        password: password,
                    }),
                });

                const data = await response.json().catch(() => ({}));

                if (!response.ok) {
                    let message = "Registration failed";

                    if (typeof data.message === "string") {
                        message = data.message;
                    } else if (typeof data.error === "string") {
                        message = data.error;
                    } else if (data.message && typeof data.message === "object") {
                        message = Object.values(data.message).join(" ");
                    } else if (data.error && typeof data.error === "object") {
                        message = Object.values(data.error).join(" ");
                    }

                    throw new Error(message);
                }

                // auto-login using the token returned by the backend
                if (data.token) {
                    localStorage.setItem("token", data.token);
                }

                const currentUser = data.user || data.traveler || {
                    name: name,
                    email: email,
                    username: username
                };

                localStorage.setItem("currentUser", JSON.stringify(currentUser));

                // update login button to Log out
                if (openLoginBtn) {
                    openLoginBtn.textContent = "Log out";
                }

                // clear form and close create account modal
                createAccountForm.reset();

                if (modalCreate) {
                    modalCreate.style.display = "none";
                }

                alert("Account created successfully. You are now logged in.");

            } catch (error) {
                errorDisplay.textContent = error.message;
                errorDisplay.style.display = "block";
            }
        });
    }

    window.addEventListener("click", (event) => {
        if (event.target === modalCreate) modalCreate.style.display = "none";
        if (event.target === modalLogin) modalLogin.style.display = "none";
        if (event.target === modal) modal.style.display = "none";
    });
});

