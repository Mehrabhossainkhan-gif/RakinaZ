const BROWSE_CATEGORIES = [
  { collection: "brands", label: "Brands A-Z", nameField: "brandName", type: "brand" },
  { collection: "generics", label: "Generics A-Z", nameField: "genericName", type: "generic" },
  { collection: "classes", label: "Classes", nameField: "className", type: "class" },
  { collection: "conditions", label: "Conditions", nameField: "conditionName", type: "condition" },
];

const COLLATOR = new Intl.Collator(undefined, { sensitivity: "base", numeric: true });

function createElement(tagName, className, text) {
  const element = document.createElement(tagName);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function createCategory({ collection, label, nameField, type }, records) {
  const section = createElement("section", "browse-category");
  const heading = createElement("h3", "", label);
  const list = createElement("ul", "record-list");

  const sortedRecords = [...records].sort((left, right) =>
    COLLATOR.compare(left[nameField] ?? "", right[nameField] ?? "") ||
    left.id.localeCompare(right.id),
  );

  if (sortedRecords.length === 0) {
    list.append(createElement("li", "empty-list", "No records available."));
  } else {
    for (const record of sortedRecords) {
      const item = createElement("li", "record-list-item");
      const link = createElement("a", "record-link");
      link.href = `#/${type}/${encodeURIComponent(record.id)}`;
      link.textContent = record[nameField] ?? record.id;
      item.append(link);

      if (record.verificationStatus === "pending") {
        item.append(createElement("span", "pending-label", "Pending review"));
      }
      list.append(item);
    }
  }

  section.append(heading, list);
  return section;
}

export function renderBrowseScreen(data) {
  const screen = createElement("section", "screen browse-screen");
  screen.setAttribute("aria-labelledby", "browse-title");
  screen.append(createElement("h2", "", "Browse"));

  const categories = createElement("div", "browse-categories");
  for (const category of BROWSE_CATEGORIES) {
    categories.append(createCategory(category, data[category.collection]));
  }
  screen.append(categories);
  return screen;
}
