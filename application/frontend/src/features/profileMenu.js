// Toggles the navbar profile dropdown (My Profile / Notifications / Log Out)
// open and closed, and closes it on an outside click or Escape.
export function initProfileMenu() {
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
