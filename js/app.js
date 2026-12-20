import { renderBrowseScreen } from "./browse.js";
import { loadData } from "./data.js";
import { debounce, buildSearchIndex, normalizeSearchText, searchEntries } from "./search.js";
import { navigate, registerRoute, start } from "./router.js";
import { initializeOfflineSupport } from "./offline.js";

const app = document.querySelector("#app");
const navigationButtons = [...document.querySelectorAll(".nav-button")];
const dataVersion = document.querySelector("#data-version");
const reviewDate = document.querySelector("#review-date");
const navigationByType = {
  brand: "/search",
  generic: "/search",
  class: "/browse",
  condition: "/search",
};

let dataStore = null;
let dataError = null;
let searchIndex = [];

function createElement(tagName, className, text) {
  const element = document.createElement(tagName);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function createScreen(title, id) {
  const section = createElement("section", "screen");
  section.setAttribute("aria-labelledby", `${id}-title`);
  const heading = createElement("h2", "", title);
  heading.id = `${id}-title`;
  section.append(heading);
  return section;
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

function renderSimpleScreen(title, description, id, activeTab) {
  const screen = createScreen(title, id);
  screen.append(createElement("p", "", description));
  app.replaceChildren(screen);
  updateNavigation(activeTab);
}

function renderLoading() {
  renderSimpleScreen(
    "Loading reference data",
    "Loading the bundled offline reference…",
    "loading",
    null,
  );
}

function renderDataError(error) {
  const screen = createScreen("Reference data unavailable", "data-error");
  screen.append(
    createElement(
      "p",
      "error-message",
      `The local reference data could not be loaded. ${error.message}`,
    ),
    createElement(
      "p",
      "",
      "Check the bundled JSON files and reload the app. No search data was saved.",
    ),
  );
  app.replaceChildren(screen);
  updateNavigation(null);
}

function ensureData() {
  if (dataError) {
    renderDataError(dataError);
    return false;
  }
  if (!dataStore) {
    renderLoading();
    return false;
  }
  return true;
}

function renderSearchResults(container, query) {
  container.replaceChildren();
  if (!normalizeSearchText(query)) {
    container.append(createElement("p", "empty-state", "Enter a brand, generic, class, or condition to search."));
    return;
  }

  const results = searchEntries(searchIndex, query);
  if (results.length === 0) {
    container.append(createElement("p", "empty-state", "No matches found."));
    return;
  }

  const groupedResults = new Map();
  for (const result of results) {
    if (!groupedResults.has(result.group)) {
      groupedResults.set(result.group, { minimumRank: result.rank, entries: [] });
    }
    const group = groupedResults.get(result.group);
    group.minimumRank = Math.min(group.minimumRank, result.rank);
    group.entries.push(result);
  }

  const groupOrder = ["Brands", "Generics", "Classes", "Conditions"];
  const groups = [...groupedResults.entries()].sort((left, right) =>
    left[1].minimumRank - right[1].minimumRank ||
    groupOrder.indexOf(left[0]) - groupOrder.indexOf(right[0]),
  );

  for (const [label, group] of groups) {
    const section = createElement("section", "search-result-group");
    section.append(createElement("h3", "", label));
    const list = createElement("ul", "record-list");

    for (const result of group.entries) {
      const item = createElement("li", "record-list-item");
      const link = createElement("a", "record-link", result.name);
      link.href = `#${result.route}`;
      item.append(link);
      if (result.record.verificationStatus === "pending") {
        item.append(createElement("span", "pending-label", "Pending review"));
      }
      list.append(item);
    }

    section.append(list);
    container.append(section);
  }
}

function renderSearchScreen() {
  if (!ensureData()) return;

  const screen = createScreen("Search", "search");
  screen.append(createElement("p", "", "Search bundled brands, generics, classes, and conditions."));

  const label = createElement("label", "search-label", "Search reference");
  label.htmlFor = "reference-search";
  const input = createElement("input", "search-input");
  input.id = "reference-search";
  input.type = "search";
  input.autocomplete = "off";
  input.autocapitalize = "off";
  input.spellcheck = false;
  input.placeholder = "Enter a name";

  const results = createElement("div", "search-results");
  results.setAttribute("aria-live", "polite");
  results.setAttribute("aria-label", "Search results");

  const updateResults = debounce((query) => renderSearchResults(results, query), 150);
  input.addEventListener("input", () => updateResults(input.value));
  renderSearchResults(results, "");

  screen.append(label, input, results);
  app.replaceChildren(screen);
  updateNavigation("/search");
}

function appendPendingNotice(screen, record) {
  if (record.verificationStatus === "pending") {
    screen.append(
      createElement(
        "p",
        "record-notice",
        "Pending review. Do not use this record for clinical decisions.",
      ),
    );
  }
}

function appendTextField(container, label, value) {
  if (typeof value !== "string" || !value.trim()) return;
  const paragraph = createElement("p", "detail-field");
  paragraph.append(createElement("strong", "", `${label}: `), document.createTextNode(value));
  container.append(paragraph);
}

function appendStringList(container, label, values) {
  if (!Array.isArray(values) || values.length === 0) return;
  const section = createElement("section", "detail-section");
  section.append(createElement("h3", "", label));
  const list = createElement("ul", "detail-list");
  for (const value of values) {
    if (typeof value === "string") list.append(createElement("li", "", value));
  }
  section.append(list);
  container.append(section);
}

function appendRecordLink(container, type, record, label) {
  if (!record) return;
  const paragraph = createElement("p", "detail-field");
  paragraph.append(createElement("strong", "", `${label}: `));
  const link = createElement("a", "text-link", record.genericName ?? record.className ?? record.conditionName ?? record.brandName ?? record.id);
  link.href = `#/${type}/${encodeURIComponent(record.id)}`;
  paragraph.append(link);
  if (record.verificationStatus === "pending") {
    paragraph.append(createElement("span", "pending-label", "Pending review"));
  }
  container.append(paragraph);
}

function appendGenericLinks(container, genericIds) {
  if (!Array.isArray(genericIds) || genericIds.length === 0) {
    container.append(createElement("p", "", "No related generic records are available."));
    return;
  }

  const list = createElement("ul", "detail-list");
  for (const genericId of genericIds) {
    const generic = dataStore.generics.find((record) => record.id === genericId);
    if (!generic) continue;
    const item = createElement("li", "");
    const link = createElement("a", "text-link", generic.genericName);
    link.href = `#/generic/${encodeURIComponent(generic.id)}`;
    item.append(link);
    if (generic.verificationStatus === "pending") {
      item.append(createElement("span", "pending-label", "Pending review"));
    }
    list.append(item);
  }
  container.append(list);
}

function renderGenericDetail(record) {
  const screen = createScreen(record.genericName, "generic-detail");
  if (record.banglaName) appendTextField(screen, "Bangla name", record.banglaName);
  appendPendingNotice(screen, record);

  const drugClass = dataStore.classes.find((entry) => entry.id === record.drugClassId);
  appendRecordLink(screen, "class", drugClass, "Class");

  if (record.verificationStatus === "verified") {
    appendStringList(screen, "Indications", record.indications);
    appendStringList(screen, "Contraindications", record.contraindications);
    appendStringList(screen, "Warnings", record.warnings);
    appendStringList(screen, "Adverse effects", record.adverseEffects);
    appendStringList(screen, "Monitoring", record.monitoring);

    const monograph = dataStore.monographs.find((entry) => entry.genericId === record.id);
    if (monograph?.verificationStatus === "verified") {
      appendTextField(screen, "Overview", monograph.overview);
      appendTextField(screen, "Mechanism", monograph.mechanism);
      appendTextField(screen, "Dosage summary", monograph.dosageSummary);
    }
  } else {
    screen.append(createElement("p", "", "Clinical details are withheld until this record is reviewed."));
  }

  return screen;
}

function renderBrandDetail(record) {
  const screen = createScreen(record.brandName, "brand-detail");
  appendPendingNotice(screen, record);

  const generic = dataStore.generics.find((entry) => entry.id === record.genericId);
  appendRecordLink(screen, "generic", generic, "Generic");
  if (record.verificationStatus === "verified") {
    appendTextField(screen, "Manufacturer", record.manufacturer);
  }

  const products = dataStore.products.filter((product) => product.brandId === record.id);
  const productSection = createElement("section", "detail-section");
  productSection.append(createElement("h3", "", "Products"));
  if (products.length === 0) {
    productSection.append(createElement("p", "", "No product records are available."));
  } else {
    const list = createElement("ul", "detail-list");
    for (const product of products) {
      const item = createElement("li", "");
      if (product.verificationStatus !== "verified") {
        item.textContent = "Product details pending review.";
      } else {
        const details = [product.form, product.strength, product.route]
          .filter((value) => typeof value === "string" && value.trim());
        item.textContent = details.join(" · ") || "Product details unavailable.";
      }
      list.append(item);
    }
    productSection.append(list);
  }
  screen.append(productSection);
  return screen;
}

function renderClassDetail(record) {
  const screen = createScreen(record.className, "class-detail");
  appendPendingNotice(screen, record);
  if (record.verificationStatus === "verified") {
    appendTextField(screen, "Description", record.description);
  }
  screen.append(createElement("h3", "", "Generics"));
  appendGenericLinks(screen, record.genericIds);
  return screen;
}

function renderConditionDetail(record) {
  const screen = createScreen(record.conditionName, "condition-detail");
  appendPendingNotice(screen, record);
  if (record.verificationStatus === "verified") {
    appendTextField(screen, "Description", record.description);
  }

  const firstLine = createElement("section", "detail-section");
  firstLine.append(createElement("h3", "", "First-line generics"));
  appendGenericLinks(firstLine, record.firstLineGenericIds);
  screen.append(firstLine);

  const alternatives = createElement("section", "detail-section");
  alternatives.append(createElement("h3", "", "Alternative generics"));
  appendGenericLinks(alternatives, record.alternativeGenericIds);
  screen.append(alternatives);
  return screen;
}

function renderMissingRecord(type, id) {
  const screen = createScreen("Record not found", "missing-record");
  screen.append(createElement("p", "", `No ${type} record was found for "${id}".`));
  const link = createElement("a", "text-link", "Back to Search");
  link.href = "#/search";
  screen.append(link);
  app.replaceChildren(screen);
  updateNavigation(navigationByType[type] ?? null);
}

function renderDetail(type, id, collection, renderRecord) {
  if (!ensureData()) return;
  const record = dataStore[collection].find((entry) => entry.id === id);
  if (!record) {
    renderMissingRecord(type, id);
    return;
  }
  app.replaceChildren(renderRecord(record));
  updateNavigation(navigationByType[type]);
}

function renderRouterNotFound() {
  const screen = createScreen("Page not found", "page-not-found");
  screen.append(createElement("p", "", "This page is not available."));
  const link = createElement("a", "text-link", "Back to Search");
  link.href = "#/search";
  screen.append(link);
  app.replaceChildren(screen);
  updateNavigation(null);
}

function renderDataRoute(handler) {
  if (!ensureData()) return;
  handler();
}

registerRoute("/search", () => renderDataRoute(renderSearchScreen));
registerRoute("/browse", () => {
  if (!ensureData()) return;
  app.replaceChildren(renderBrowseScreen(dataStore));
  updateNavigation("/browse");
});
registerRoute("/favourites", () => renderDataRoute(() => {
  renderSimpleScreen(
    "Favourites",
    "Favourites are not available in this data-only app shell.",
    "favourites",
    "/favourites",
  );
}));
registerRoute("/settings", () => renderDataRoute(() => {
  const screen = createScreen("Settings", "settings");
  screen.append(createElement("p", "", "Reference data version and review status."));
  appendTextField(screen, "Data version", dataStore.version.version);
  appendTextField(screen, "Review date", dataStore.version.reviewDate);
  app.replaceChildren(screen);
  updateNavigation("/settings");
}));
registerRoute("/generic/:id", ({ id }) =>
  renderDetail("generic", id, "generics", renderGenericDetail),
);
registerRoute("/brand/:id", ({ id }) =>
  renderDetail("brand", id, "brands", renderBrandDetail),
);
registerRoute("/class/:id", ({ id }) =>
  renderDetail("class", id, "classes", renderClassDetail),
);
registerRoute("/condition/:id", ({ id }) =>
  renderDetail("condition", id, "conditions", renderConditionDetail),
);

for (const button of navigationButtons) {
  button.addEventListener("click", () => navigate(button.dataset.route));
}
window.addEventListener("route:not-found", renderRouterNotFound);

async function initializeApp() {
  app.setAttribute("aria-busy", "true");
  renderLoading();
  try {
    dataStore = await loadData();
    searchIndex = buildSearchIndex(dataStore);
    dataVersion.textContent = `Data version: ${dataStore.version.version}`;
    reviewDate.textContent = `Review date: ${dataStore.version.reviewDate}`;
  } catch (error) {
    dataError = error;
  } finally {
    app.removeAttribute("aria-busy");
    start();
  }
}

void initializeOfflineSupport();
void initializeApp();
