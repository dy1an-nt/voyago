
var modal
var modalCreate
var modalLogin

var openBtn
var openCreateBtn
var openLoginBtn

var closeBtn
var closeCreateBtn
var closeLoginBtn

var createAccountForm

document.addEventListener("DOMContentLoaded", function () {

    modal = document.getElementById("myModal");
    modalCreate = document.getElementById("myCreateModal");
    modalLogin = document.getElementById("myLoginModal");

    openBtn = document.getElementById("openModalBtn");
    openCreateBtn = document.getElementById("openModalCreateBtn");
    openLoginBtn = document.getElementById("openModalLoginBtn");

    closeBtn = document.getElementById("closeModalBtn");
    closeCreateBtn = document.getElementById("closeModalCreateBtn");
    closeLoginBtn = document.getElementById("closeModalLoginBtn");

    createAccountForm = document.getElementById("createAccount")

    // signup form wired to API
    createAccountForm.addEventListener("click", (event) => {
        const username = document.getElementById("username").value;
        const password = document.getElementById("password").value;
        alert(username + " " +  password) 

    });


    openLoginBtn.addEventListener("click", () => {
        // If the button says "Log out", handle the logout logic
        if (openLoginBtn.textContent === "Log out") {
            localStorage.removeItem("currentUser");
            openLoginBtn.textContent = "Login";
            alert("You have been logged out.");
        } else {
            modalLogin.style.display = "block";
        }
    });


    // Open modal
    openBtn.addEventListener("click", () => {
        modal.style.display = "block";
    });


    openCreateBtn.addEventListener("click", () => {
        modalCreate.style.display = "block";
    });


    // Close modal on X click
    closeBtn.addEventListener("click", () => {
        modal.style.display = "none";
    });


    closeCreateBtn.addEventListener("click", () => {
        modalCreate.style.display = "none";
    });


    closeLoginBtn.addEventListener("click", () => {
        modalLogin.style.display = "none";
    });


    // Close modal when clicking outside content
    window.addEventListener("click", (event) => {
        if (event.target === modalCreate) {
            modalCreate.style.display = "none";
        }

        if (event.target === modalLogin) {
            modalLogin.style.display = "none";
        }

        if (event.target === modal) {
            modal.style.display = "none";
        }
    });


});

if (localStorage.getItem("currentUser")) {
    openLoginBtn.textContent = "Log out";
}

