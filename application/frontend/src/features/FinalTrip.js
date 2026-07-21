const openShareModalButton = document.getElementById("openShareModal");
const closeShareModalButton = document.getElementById("closeShareModal");
const cancelShareModalButton = document.getElementById("cancelShareModal");

const shareTripModal = document.getElementById("shareTripModal");
const shareTripForm = document.getElementById("shareTripForm");
const memberSearch = document.getElementById("memberSearch");
const memberOptions = document.querySelectorAll(".member-option");

/* open modal */

function openShareModal() {
  shareTripModal.classList.add("show");
  shareTripModal.setAttribute("aria-hidden", "false");

  document.body.classList.add("modal-open");

  memberSearch.focus();
}

/* close modal */

function closeShareModal() {
  shareTripModal.classList.remove("show");
  shareTripModal.setAttribute("aria-hidden", "true");

  document.body.classList.remove("modal-open");

  openShareModalButton.focus();
}

/* member search */

function filterMembers() {
  const searchValue = memberSearch.value.trim().toLowerCase();

  memberOptions.forEach((member) => {
    const memberText = member.textContent.toLowerCase();

    if (memberText.includes(searchValue)) {
      member.style.display = "flex";
    } else {
      member.style.display = "none";
    }
  });
}

/* modal events */

openShareModalButton.addEventListener("click", openShareModal);

closeShareModalButton.addEventListener("click", closeShareModal);

cancelShareModalButton.addEventListener("click", closeShareModal);

memberSearch.addEventListener("input", filterMembers);

shareTripModal.addEventListener("click", (event) => {
  if (event.target === shareTripModal) {
    closeShareModal();
  }
});

document.addEventListener("keydown", (event) => {
  if (
    event.key === "Escape" &&
    shareTripModal.classList.contains("show")
  ) {
    closeShareModal();
  }
});

/* submit share form */

shareTripForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const selectedMembers = document.querySelectorAll(
    'input[name="members"]:checked'
  );

  if (selectedMembers.length === 0) {
    alert("Select at least one group member.");
    return;
  }

  closeShareModal();
});