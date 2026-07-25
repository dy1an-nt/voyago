// Toggles the navbar profile dropdown (My Profile / Notifications / Log Out)
// open and closed, and closes it on an outside click or Escape.
export function initProfileMenu() {
    let user = null;
    if (localStorage.getItem("token")) {
        try {
            user = JSON.parse(localStorage.getItem("currentUser") || "null");
        } catch {
            user = null;
        }
    }

    if (user) {
        const displayName = user.name || user.username || user.email || "Traveler";
        const initials = displayName
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((part) => part[0])
            .join("")
            .toUpperCase();

        const compactName = document.querySelector("#profileMenuButton > span:not(.profile-icon)");
        if (compactName) compactName.textContent = initials;

        const userLink = document.querySelector(".user-menu .user-link");
        if (userLink) {
            const nameNode = [...userLink.childNodes].find(
                (node) => node.nodeType === Node.TEXT_NODE && node.textContent.trim()
            );
            if (nameNode) nameNode.textContent = ` ${initials} `;
        }

        const welcomeName = document.querySelector(".welcome-text h1 span");
        if (welcomeName) welcomeName.textContent = displayName;

        if (document.body.querySelector(".profile-fields")) {
            const heading = document.querySelector(".profile-header h2");
            if (heading) heading.textContent = displayName;
            document.querySelectorAll(".profile-field").forEach((field) => {
                const label = field.querySelector("label")?.textContent.trim();
                const input = field.querySelector("input");
                if (label === "Full Name" && input) input.value = displayName;
                if (label === "Email" && input && user.email) input.value = user.email;
            });
        }
    }

    document.querySelectorAll("a").forEach((link) => {
        if (link.textContent.trim().toLowerCase() !== "log out") return;
        link.addEventListener("click", () => {
            localStorage.removeItem("token");
            localStorage.removeItem("currentUser");
        });
    });

    const toggle = document.querySelector(".user-menu .user-link");
    const dropdown = document.querySelector(".user-menu .user-dropdown");
    if (!toggle || !dropdown) return;

    function close() {
        dropdown.hidden = true;
        toggle.setAttribute("aria-expanded", "false");
    }

    function open() {
        dropdown.hidden = false;
        toggle.setAttribute("aria-expanded", "true");
    }

    toggle.addEventListener("click", (event) => {
        event.preventDefault();
        dropdown.hidden ? open() : close();
    });

    document.addEventListener("click", (event) => {
        if (!dropdown.hidden && !event.target.closest(".user-menu")) close();
    });

    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") close();
    });
}
