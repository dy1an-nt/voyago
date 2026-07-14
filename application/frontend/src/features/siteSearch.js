// Sends the navbar search box and the home page "Where do you want to go?"
// card to the destination search page, carrying the typed query along as ?q=.
export function initSiteSearch() {
    function goToDestinationSearch(query) {
        const trimmed = query.trim();
        window.location.href = trimmed
            ? `./Destination.html?q=${encodeURIComponent(trimmed)}`
            : "./Destination.html";
    }

    const navSearchInput = document.querySelector(".navbar .search-box input");
    // The destination page has its own live search; don't hijack its navbar box.
    if (navSearchInput && !document.getElementById("dest_search")) {
        navSearchInput.addEventListener("keydown", (event) => {
            if (event.key === "Enter" && navSearchInput.value.trim()) {
                goToDestinationSearch(navSearchInput.value);
            }
        });
    }

    const heroCard = document.querySelector(".destination-search-card");
    if (!heroCard) return;

    const heroInput = heroCard.querySelector(".destination-search input");
    const heroButton = heroCard.querySelector(".destination-search button");

    if (heroButton && heroInput) {
        heroButton.addEventListener("click", () => goToDestinationSearch(heroInput.value));
    }

    if (heroInput) {
        heroInput.addEventListener("keydown", (event) => {
            if (event.key === "Enter") {
                goToDestinationSearch(heroInput.value);
            }
        });
    }
}
