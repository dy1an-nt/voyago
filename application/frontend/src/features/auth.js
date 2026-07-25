import { registerAccount, loginAccount } from "../api/client.js";

function extractErrorMessage(data, fallback) {
    if (typeof data.message === "string") return data.message;
    if (typeof data.error === "string") return data.error;
    if (data.message && typeof data.message === "object") return Object.values(data.message).join(" ");
    if (data.error && typeof data.error === "object") return Object.values(data.error).join(" ");
    return fallback;
}

function getSafeReturnTarget() {
    const target = new URLSearchParams(window.location.search).get("returnTo");
    return target && /^[A-Za-z0-9_-]+\.html(?:\?[^#]*)?$/.test(target)
        ? `./${target}`
        : "./Home.html";
}

export function initAuthModals() {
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
    const errorDisplay = document.getElementById("errorMessage");

    const loginForm = document.getElementById("loginForm");
    const loginErrorDisplay = document.getElementById("loginErrorMessage");

    const storedUser = localStorage.getItem("currentUser");
    const storedToken = localStorage.getItem("token");
    if (storedUser && !storedToken) {
        localStorage.removeItem("currentUser");
    }

    if (storedUser && storedToken && openLoginBtn) {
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
            const confirmPasswordInput = document.getElementById("confirm-password");

            if (!name || !email || !username || !password) {
                errors.push("- Please fill out all fields");
                errorCheck = true;
            }

            if (confirmPasswordInput && confirmPasswordInput.value !== password) {
                errors.push("- Passwords do not match");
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
                const { response, data } = await registerAccount({ name, email, username, password });

                if (!response.ok) {
                    throw new Error(extractErrorMessage(data, "Registration failed"));
                }

                // auto-login using the token returned by the backend
                if (!data.token) throw new Error("The server did not create a login session. Please try again.");
                localStorage.setItem("token", data.token);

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

                // On the standalone SignUp page (no modal) continue to Home.
                if (!modalCreate) {
                    window.location.href = getSafeReturnTarget();
                }

            } catch (error) {
                errorDisplay.textContent = error.message;
                errorDisplay.style.display = "block";
            }
        });
    }

    if (loginForm) {
        loginForm.addEventListener("submit", async (event) => {
            event.preventDefault();

            loginErrorDisplay.style.display = "none";
            loginErrorDisplay.textContent = "";

            const email = document.getElementById("loginEmail").value.trim();
            const password = document.getElementById("loginPassword").value;

            if (!email || !password) {
                loginErrorDisplay.textContent = "Please fill out all fields";
                loginErrorDisplay.style.display = "block";
                return;
            }

            try {
                const { response, data } = await loginAccount({ email, password });

                if (!response.ok) {
                    throw new Error(extractErrorMessage(data, "Login failed"));
                }

                if (!data.token) throw new Error("The server did not create a login session. Please try again.");
                localStorage.setItem("token", data.token);

                const currentUser = data.user || data.traveler || { email };
                localStorage.setItem("currentUser", JSON.stringify(currentUser));

                if (openLoginBtn) {
                    openLoginBtn.textContent = "Log out";
                }

                loginForm.reset();

                if (modalLogin) {
                    modalLogin.style.display = "none";
                } else {
                    // Return to the interrupted workflow when login was requested there.
                    window.location.href = getSafeReturnTarget();
                }
            } catch (error) {
                loginErrorDisplay.textContent = error.message;
                loginErrorDisplay.style.display = "block";
            }
        });
    }

    window.addEventListener("click", (event) => {
        if (event.target === modalCreate) modalCreate.style.display = "none";
        if (event.target === modalLogin) modalLogin.style.display = "none";
        if (event.target === modal) modal.style.display = "none";
    });
}
