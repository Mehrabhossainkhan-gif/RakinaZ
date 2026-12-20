import { navigate, registerRoute, start } from "./router.js";
import { initializeOfflineSupport } from "./offline.js";

const app = document.querySelector("#app");
const navigationButtons = [...document.querySelectorAll(".nav-button")];
const dataVersion = document.querySelector("#data-version");
const reviewDate = document.querySelector("#review-date");

function createScreen(title, description, id) {
  const section = document.createElement("section");
  section.className = "screen";
  section.setAttribute("aria-labelledby", `${id}-title`);

  const heading = document.createElement("h2");
  heading.id = `${id}-title`;
  heading.textContent = title;

  const copy = document.createElement("p");
  copy.textContent = description;

  section.append(heading, copy);
  return section;
}

function renderScreen(title, description, id, activeTab) {
  app.replaceChildren(createScreen(title, description, id));
  updateNavigation(activeTab);
}

function updateNavigation(activeTab) {
  for (const button of navigationButtons) {
    if (button.dataset.route === activeTab) {
      button.setAttribute("aria-current", "page");
    } else {
      button.removeAttribute("aria-current");
    }
  }
}

function renderDetail(type, id, activeTab) {
  const section = createScreen(`${type} reference`, "Drug reference content will be added after data review.", "detail");
  const identifier = document.createElement("p");
  identifier.className = "empty-state";
  identifier.textContent = `Reference ID: ${id}`;
  section.append(identifier);
  app.replaceChildren(section);
  updateNavigation(activeTab);
}

function renderNotFound() {
  const section = createScreen("Page not found", "This page is not available.", "not-found");
  const link = document.createElement("a");
  link.className = "text-link";
  link.href = "#/search";
  link.textContent = "Back to Search";
  section.append(link);
  app.replaceChildren(section);
  updateNavigation(null);
}

registerRoute("/search", () => {
  renderScreen("Search", "Search for a drug or condition. Reference data has not been added yet.", "search", "/search");
});

registerRoute("/browse", () => {
  renderScreen("Browse", "Browse categories will be available when reviewed reference data is added.", "browse", "/browse");
});

registerRoute("/favourites", () => {
  renderScreen("Favourites", "Your favourites will appear here. This app shell does not save user data yet.", "favourites", "/favourites");
});

registerRoute("/settings", () => {
  renderScreen("Settings", "Display and reference settings will be available in a future update.", "settings", "/settings");
});

registerRoute("/generic/:id", ({ id }) => renderDetail("Generic", id, "/search"));
registerRoute("/brand/:id", ({ id }) => renderDetail("Brand", id, "/search"));
registerRoute("/class/:id", ({ id }) => renderDetail("Class", id, "/browse"));
registerRoute("/condition/:id", ({ id }) => renderDetail("Condition", id, "/search"));

for (const button of navigationButtons) {
  button.addEventListener("click", () => navigate(button.dataset.route));
}

window.addEventListener("route:not-found", renderNotFound);
start();
void loadDataVersion();
void initializeOfflineSupport();

async function loadDataVersion() {
  try {
    const response = await fetch(new URL("../data/version.json", import.meta.url), {
      cache: "no-cache",
    });
    if (!response.ok) {
      throw new Error(`Could not load data version: ${response.status}`);
    }

    const versionInfo = await response.json();
    if (typeof versionInfo.version !== "string" || typeof versionInfo.reviewDate !== "string") {
      throw new TypeError("Data version metadata has an invalid shape.");
    }

    dataVersion.textContent = `Data version: ${versionInfo.version}`;
    reviewDate.textContent = `Review date: ${versionInfo.reviewDate}`;
  } catch (error) {
    dataVersion.textContent = "Data version unavailable";
    reviewDate.textContent = "Review date unavailable";
    console.error("Unable to load local data version metadata.", error);
  }
}
