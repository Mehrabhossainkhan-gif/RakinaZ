const ENTITY_CONFIGS = [
  {
    collection: "brands",
    type: "brand",
    group: "Brands",
    getNames: (record) => [record.brandName],
  },
  {
    collection: "generics",
    type: "generic",
    group: "Generics",
    getNames: (record) => [record.genericName, record.banglaName],
  },
  {
    collection: "classes",
    type: "class",
    group: "Classes",
    getNames: (record) => [record.className],
  },
  {
    collection: "conditions",
    type: "condition",
    group: "Conditions",
    getNames: (record) => [record.conditionName],
  },
];

const COLLATOR = new Intl.Collator(undefined, { sensitivity: "base", numeric: true });

export function normalizeSearchText(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

export function buildSearchIndex(data) {
  return ENTITY_CONFIGS.flatMap(({ collection, type, group, getNames }) =>
    data[collection].map((record) => {
      const names = getNames(record).filter((name) => typeof name === "string" && name.trim());
      return {
        id: record.id,
        type,
        group,
        name: names[0] ?? record.id,
        names,
        normalizedNames: names.map(normalizeSearchText),
        route: `/${type}/${encodeURIComponent(record.id)}`,
        record,
      };
    }),
  );
}

export function rankSearchEntry(entry, query) {
  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) return Number.POSITIVE_INFINITY;

  let bestRank = Number.POSITIVE_INFINITY;
  for (const name of entry.normalizedNames) {
    if (name === normalizedQuery) {
      bestRank = Math.min(bestRank, 0);
    } else if (name.startsWith(normalizedQuery)) {
      bestRank = Math.min(bestRank, 1);
    } else if (name.split(/\s+/).some((word) => word.startsWith(normalizedQuery))) {
      bestRank = Math.min(bestRank, 2);
    } else if (name.includes(normalizedQuery)) {
      bestRank = Math.min(bestRank, 3);
    }
  }
  return bestRank;
}

export function searchEntries(index, query) {
  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) return [];

  return index
    .map((entry) => ({ ...entry, rank: rankSearchEntry(entry, normalizedQuery) }))
    .filter((entry) => Number.isFinite(entry.rank))
    .sort((left, right) =>
      left.rank - right.rank ||
      COLLATOR.compare(left.name, right.name) ||
      left.type.localeCompare(right.type) ||
      left.id.localeCompare(right.id),
    );
}

export function debounce(callback, delay = 150) {
  let timeoutId;

  const debounced = (...args) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => callback(...args), delay);
  };

  debounced.cancel = () => clearTimeout(timeoutId);
  return debounced;
}
