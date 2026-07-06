const modal = document.getElementById("myModal");
const modalCreate = document.getElementById("myCreateModal");
const modalLogin = document.getElementById("myLoginModal");

const openBtn = document.getElementById("openModalBtn");
const openCreateBtn = document.getElementById("openModalCreateBtn");
const openLoginBtn = document.getElementById("openModalLoginBtn");

const closeBtn = document.getElementById("closeModalBtn");
const closeCreateBtn = document.getElementById("closeModalCreateBtn");
const closeLoginBtn = document.getElementById("closeModalLoginBtn");

const createAccountForm = document.getElementById("createAccount")
$(document).ready(function(){
    alert("hello")
// signup form wired to API
createAccountForm.addEventListener("click", (event) =>{
    const username = document.getElementById("username");
    const password = document.getElementById("password");
    console.log(username.value, password.value)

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

})

if (localStorage.getItem("currentUser")) {
    openLoginBtn.textContent = "Log out";
}

