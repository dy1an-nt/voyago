const profileMenuButton = document.getElementById("profileMenuButton");
const profileMenu = document.getElementById("profileMenu");

/* open and close profile dropdown */

function openProfileMenu() {
  profileMenu.classList.add("show");
  profileMenu.setAttribute("aria-hidden", "false");
  profileMenuButton.setAttribute("aria-expanded", "true");
}

function closeProfileMenu() {
  profileMenu.classList.remove("show");
  profileMenu.setAttribute("aria-hidden", "true");
  profileMenuButton.setAttribute("aria-expanded", "false");
}

function toggleProfileMenu() {
  const menuIsOpen = profileMenu.classList.contains("show");

  if (menuIsOpen) {
    closeProfileMenu();
  } else {
    openProfileMenu();
  }
}

/* profile dropdown events */

profileMenuButton.addEventListener("click", (event) => {
  event.stopPropagation();
  toggleProfileMenu();
});

profileMenu.addEventListener("click", (event) => {
  event.stopPropagation();
});

document.addEventListener("click", () => {
  closeProfileMenu();
});

document.addEventListener("keydown", (event) => {
  if (
    event.key === "Escape" &&
    profileMenu.classList.contains("show")
  ) {
    closeProfileMenu();
    profileMenuButton.focus();
  }
});