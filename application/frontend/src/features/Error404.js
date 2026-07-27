const previousPageButton = document.getElementById("previousPageButton");

previousPageButton.addEventListener("click", () => {
  const fallbackPage = "/application/frontend/index.html";
  const previousPage = document.referrer;

  if (!previousPage) {
    window.location.href = fallbackPage;
    return;
  }

  try {
    const previousUrl = new URL(previousPage);

    if (previousUrl.origin === window.location.origin) {
      window.history.back();
      return;
    }
  } catch (error) {
    console.error("Unable to read the previous page URL:", error);
  }

  window.location.href = fallbackPage;
});