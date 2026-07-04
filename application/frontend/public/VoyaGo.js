    const modal = document.getElementById("myModal");
    const modalCreate = document.getElementById("myCreateModal");
    const modalLogin = document.getElementById("myLoginModal");

    const openBtn = document.getElementById("openModalBtn");
    const openCreateBtn = document.getElementById("openModalCreateBtn");
    const openLoginBtn = document.getElementById("openModalLoginBtn");

    const closeBtn = document.getElementById("closeModalBtn");
    const closeCreateBtn = document.getElementById("closeModalCreateBtn");
    const closeLoginBtn = document.getElementById("closeModalLoginBtn");

    if (localStorage.getItem("currentUser")) {
    openLoginBtn.textContent = "Log out";
    }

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
