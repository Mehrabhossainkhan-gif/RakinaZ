const JSON_FILES = [
  ["generics", "generics.json"],
  ["brands", "brands.json"],
  ["products", "products.json"],
  ["classes", "classes.json"],
  ["conditions", "conditions.json"],
  ["monographs", "monographs.json"],
  ["regimens", "regimens.json"],
  ["renalRules", "renal-rules.json"],
  ["hepaticRules", "hepatic-rules.json"],
  ["interactions", "interactions.json"],
  ["sources", "sources.json"],
  ["version", "version.json"],
];

let cachedStorePromise;
let cachedStore;

export class DataFileError extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = "DataFileError";
  }
}

async function fetchJsonFile(fileName) {
  const filePath = `data/${fileName}`;
  let response;

  try {
    response = await fetch(new URL(`../${filePath}`, import.meta.url));
  } catch (error) {
    throw new DataFileError(`${filePath} could not be loaded: ${error.message}`, { cause: error });
  }

  if (!response.ok) {
    throw new DataFileError(`${filePath} could not be loaded (HTTP ${response.status}).`);
  }

  try {
    return await response.json();
  } catch (error) {
    throw new DataFileError(`${filePath} contains invalid JSON: ${error.message}`, { cause: error });
  }
}

function validateArrayFile(fileName, value) {
  const filePath = `data/${fileName}`;
  if (!Array.isArray(value)) {
    throw new DataFileError(`${filePath} must contain a JSON array.`);
  }

  const ids = new Set();
  for (const [index, record] of value.entries()) {
    if (record === null || typeof record !== "object" || Array.isArray(record)) {
      throw new DataFileError(`${filePath}[${index}] must be an object.`);
    }
    if (typeof record.id !== "string" || !record.id.trim()) {
      throw new DataFileError(`${filePath}[${index}].id must be a non-empty string.`);
    }
    if (ids.has(record.id)) {
      throw new DataFileError(`${filePath}[${index}].id duplicates "${record.id}".`);
    }
    ids.add(record.id);
  }
}

function validateVersionFile(version) {
  if (version === null || typeof version !== "object" || Array.isArray(version)) {
    throw new DataFileError("data/version.json must contain a JSON object.");
  }
  if (typeof version.version !== "string" || !version.version.trim()) {
    throw new DataFileError("data/version.json.version must be a non-empty string.");
  }
  if (typeof version.reviewDate !== "string") {
    throw new DataFileError("data/version.json.reviewDate must be a string.");
  }
}

function validateUniqueIdsAcrossCollections(store) {
  const ids = new Map();

  for (const [collection, records] of Object.entries(store)) {
    if (!Array.isArray(records)) continue;
    for (const record of records) {
      const previousCollection = ids.get(record.id);
      if (previousCollection) {
        throw new DataFileError(
          `data/${collection}.json contains duplicate id "${record.id}" also used in data/${previousCollection}.json.`,
        );
      }
      ids.set(record.id, collection);
    }
  }
}

async function fetchStore() {
  const entries = await Promise.all(
    JSON_FILES.map(async ([collection, fileName]) => [collection, await fetchJsonFile(fileName)]),
  );
  const store = Object.fromEntries(entries);

  for (const [collection, fileName] of JSON_FILES) {
    if (collection === "version") {
      validateVersionFile(store[collection]);
    } else {
      validateArrayFile(fileName, store[collection]);
    }
  }
  validateUniqueIdsAcrossCollections(store);

  for (const [collection] of JSON_FILES) {
    if (Array.isArray(store[collection])) Object.freeze(store[collection]);
  }

  cachedStore = Object.freeze(store);
  return cachedStore;
}

export function loadData() {
  if (!cachedStorePromise) cachedStorePromise = fetchStore();
  return cachedStorePromise;
}

export function getCachedData() {
  return cachedStore ?? null;
}
