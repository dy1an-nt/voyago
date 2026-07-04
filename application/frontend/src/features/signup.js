import { registerTraveler } from "../api/client.js";

// TODO: wire the signup form to registerTraveler(). Note the backend needs
// name + email in addition to username + password.
export function initSignupForm() {
  const form = document.getElementById("createAccountForm");
  if (!form) return;

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    // TODO: implement signup
  });
}
