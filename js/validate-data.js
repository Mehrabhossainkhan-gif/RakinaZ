import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const DATA_FILES = {
  generics: "generics.json",
  brands: "brands.json",
  products: "products.json",
  classes: "classes.json",
  conditions: "conditions.json",
  monographs: "monographs.json",
  regimens: "regimens.json",
  renalRules: "renal-rules.json",
  hepaticRules: "hepatic-rules.json",
  interactions: "interactions.json",
  sources: "sources.json",
  version: "version.json",
};

const REQUIRED_FIELDS = {
  generics: [
    "id", "genericName", "banglaName", "drugClassId", "highAlert", "indications",
    "contraindications", "warnings", "adverseEffects", "pregnancy", "lactation",
    "monitoring", "sourceIds", "verificationStatus", "lastReviewed", "reviewedBy", "version",
  ],
  brands: [
    "id", "brandName", "manufacturer", "genericId", "therapeuticClassId", "sourceIds",
    "verificationStatus",
  ],
  products: [
    "id", "brandId", "genericId", "form", "strength", "route", "packSize", "priceBDT",
    "sourceId",
  ],
  classes: ["id", "className", "description", "genericIds"],
  conditions: [
    "id", "conditionName", "description", "firstLineGenericIds", "alternativeGenericIds",
    "sourceIds",
  ],
  monographs: [
    "id", "genericId", "overview", "mechanism", "indications", "contraindications",
    "warnings", "adverseEffects", "monitoring", "interactions", "dosageSummary", "sourceIds",
    "verificationStatus", "lastReviewed",
  ],
  regimens: [
    "id", "genericId", "population", "route", "indication", "doseBasis", "doseValue",
    "doseUnit", "maxSingleDose", "frequency", "maxDosesPer24Hours", "maxDailyDose",
    "maxDailyBasis", "minAgeMonths", "maxAgeMonths", "minWeightKg", "maxWeightKg",
    "duration", "alerts", "sourceId", "verificationStatus",
  ],
  renalRules: ["id", "genericId", "method", "bands", "action", "note", "dialysisNote", "sourceId"],
  hepaticRules: [
    "id", "genericId", "method", "childPughA", "childPughB", "childPughC", "sourceId",
  ],
  interactions: ["id", "drugA", "drugB", "severity", "mechanism", "management", "sourceId"],
  sources: ["id", "title", "publisher", "year", "url", "accessedDate"],
};

const COLLECTION_NAMES = Object.keys(REQUIRED_FIELDS);
const ARRAY_FIELDS = {
  generics: ["indications", "contraindications", "warnings", "adverseEffects", "monitoring", "sourceIds"],
  brands: ["sourceIds"],
  classes: ["genericIds"],
  conditions: ["firstLineGenericIds", "alternativeGenericIds", "sourceIds"],
  monographs: [
    "indications", "contraindications", "warnings", "adverseEffects", "monitoring",
    "interactions", "sourceIds",
  ],
  regimens: ["alerts"],
  renalRules: ["bands"],
};
const STRING_FIELDS = {
  generics: ["genericName", "banglaName", "drugClassId", "version"],
  brands: ["brandName", "genericId", "therapeuticClassId"],
  products: ["brandId", "genericId", "sourceId"],
  classes: ["className", "description"],
  conditions: ["conditionName", "description"],
  monographs: ["genericId"],
  regimens: ["genericId", "population", "sourceId"],
  renalRules: ["genericId", "method", "sourceId"],
  hepaticRules: ["genericId", "method", "sourceId"],
  interactions: ["drugA", "drugB", "sourceId"],
  sources: ["title"],
};
const NULLABLE_STRING_FIELDS = {
  brands: ["manufacturer"],
  products: ["form", "strength", "route"],
  monographs: ["overview", "mechanism", "dosageSummary"],
  regimens: [
    "route", "indication", "doseBasis", "doseUnit", "frequency", "maxDailyBasis", "duration",
  ],
  renalRules: ["action", "note", "dialysisNote"],
  hepaticRules: ["childPughA", "childPughB", "childPughC"],
  interactions: ["severity", "mechanism", "management"],
  sources: ["publisher", "url", "accessedDate"],
};
const NUMBER_OR_NULL_FIELDS = {
  products: ["priceBDT"],
  regimens: [
    "doseValue", "maxSingleDose", "maxDosesPer24Hours", "maxDailyDose", "minAgeMonths",
    "maxAgeMonths", "minWeightKg", "maxWeightKg",
  ],
  sources: ["year"],
};
const STRING_NUMBER_OR_NULL_FIELDS = {
  products: ["packSize"],
};
const STRING_ARRAY_FIELDS = {
  generics: ["indications", "contraindications", "warnings", "adverseEffects", "monitoring", "sourceIds"],
  brands: ["sourceIds"],
  classes: ["genericIds"],
  conditions: ["firstLineGenericIds", "alternativeGenericIds", "sourceIds"],
  monographs: [
    "indications", "contraindications", "warnings", "adverseEffects", "monitoring",
    "interactions", "sourceIds",
  ],
  regimens: ["alerts"],
};
const REGIMEN_DOSE_FIELDS = [
  "doseBasis", "doseValue", "doseUnit", "maxSingleDose", "frequency",
  "maxDosesPer24Hours", "maxDailyDose", "maxDailyBasis", "minAgeMonths",
  "maxAgeMonths", "minWeightKg", "maxWeightKg", "duration",
];

export function parseDataFile(contents, filename) {
  try {
    return JSON.parse(contents);
  } catch (error) {
    throw new SyntaxError(`${filename} contains invalid JSON: ${error.message}`, { cause: error });
  }
}

export async function loadData(dataDirectory = new URL("../data/", import.meta.url)) {
  const data = {};

  for (const [collection, filename] of Object.entries(DATA_FILES)) {
    const filePath = typeof dataDirectory === "string"
      ? resolve(dataDirectory, filename)
      : new URL(filename, dataDirectory);
    const contents = await readFile(filePath, "utf8");
    data[collection] = parseDataFile(contents, filename);
  }

  return data;
}

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isValidDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

function addMissingFieldErrors(record, requiredFields, path, errors) {
  for (const field of requiredFields) {
    if (!Object.hasOwn(record, field)) {
      errors.push(`${path} is missing required field "${field}".`);
    }
  }
}

function checkReference(record, field, targetIds, path, errors) {
  const value = record[field];
  if (typeof value !== "string" || !targetIds.has(value)) {
    errors.push(`${path}.${field} must reference an existing record.`);
  }
}

function checkReferenceArray(record, field, targetIds, path, errors) {
  const values = record[field];
  if (!Array.isArray(values)) return;
  for (const [index, value] of values.entries()) {
    if (typeof value !== "string" || !targetIds.has(value)) {
      errors.push(`${path}.${field}[${index}] must reference an existing record.`);
    }
  }
}

function checkVersion(version, errors) {
  if (!isRecord(version)) {
    errors.push("version.json must contain a JSON object.");
    return;
  }

  for (const field of ["version", "reviewDate", "verificationStatus"]) {
    if (!Object.hasOwn(version, field)) {
      errors.push(`version.json is missing required field "${field}".`);
    }
  }
  if (typeof version.version !== "string" || !version.version.trim()) {
    errors.push("version.json.version must be a non-empty string.");
  }
  if (typeof version.reviewDate !== "string") {
    errors.push("version.json.reviewDate must be a string.");
  }
  if (!["pending", "verified"].includes(version.verificationStatus)) {
    errors.push('version.json.verificationStatus must be "pending" or "verified".');
  }
  if (version.verificationStatus === "verified") {
    if (typeof version.reviewedBy !== "string" || !version.reviewedBy.trim()) {
      errors.push("version.json.reviewedBy is required for a verified release.");
    }
    if (!isValidDate(version.reviewDate)) {
      errors.push("version.json.reviewDate must be a valid YYYY-MM-DD date for a verified release.");
    }
  }
}

export function validateData(data) {
  const errors = [];
  if (!isRecord(data)) return ["Data bundle must be an object."];

  checkVersion(data.version, errors);

  for (const collection of COLLECTION_NAMES) {
    if (!Array.isArray(data[collection])) {
      errors.push(`${DATA_FILES[collection]} must contain a JSON array.`);
    }
  }

  const records = [];
  const idsByCollection = {};
  const allIds = new Map();

  for (const collection of COLLECTION_NAMES) {
    const collectionRecords = Array.isArray(data[collection]) ? data[collection] : [];
    idsByCollection[collection] = new Set();

    for (const [index, record] of collectionRecords.entries()) {
      const path = `${DATA_FILES[collection]}[${index}]`;
      if (!isRecord(record)) {
        errors.push(`${path} must be an object.`);
        continue;
      }

      records.push({ collection, record, path });
      addMissingFieldErrors(record, REQUIRED_FIELDS[collection], path, errors);

      if (typeof record.id !== "string" || !record.id.trim()) {
        errors.push(`${path}.id must be a non-empty string.`);
      } else {
        if (allIds.has(record.id)) {
          errors.push(`${path}.id duplicates ${allIds.get(record.id)}.`);
        } else {
          allIds.set(record.id, path);
        }
        idsByCollection[collection].add(record.id);
      }

      for (const field of ARRAY_FIELDS[collection] ?? []) {
        if (!Array.isArray(record[field])) {
          errors.push(`${path}.${field} must be an array.`);
        }
      }
      for (const field of STRING_FIELDS[collection] ?? []) {
        if (typeof record[field] !== "string" || !record[field].trim()) {
          errors.push(`${path}.${field} must be a non-empty string.`);
        }
      }
      for (const field of NULLABLE_STRING_FIELDS[collection] ?? []) {
        if (record[field] !== null && (typeof record[field] !== "string" || !record[field].trim())) {
          errors.push(`${path}.${field} must be a non-empty string or null.`);
        }
      }
      for (const field of NUMBER_OR_NULL_FIELDS[collection] ?? []) {
        if (record[field] !== null && (typeof record[field] !== "number" || !Number.isFinite(record[field]))) {
          errors.push(`${path}.${field} must be a finite number or null.`);
        }
      }
      for (const field of STRING_NUMBER_OR_NULL_FIELDS[collection] ?? []) {
        if (
          record[field] !== null &&
          typeof record[field] !== "string" &&
          (typeof record[field] !== "number" || !Number.isFinite(record[field]))
        ) {
          errors.push(`${path}.${field} must be a string, finite number, or null.`);
        }
      }
      for (const field of STRING_ARRAY_FIELDS[collection] ?? []) {
        if (Array.isArray(record[field]) && record[field].some((value) => typeof value !== "string")) {
          errors.push(`${path}.${field} must contain only strings.`);
        }
      }

      if (!["pending", "verified"].includes(record.verificationStatus)) {
        errors.push(`${path}.verificationStatus must be "pending" or "verified".`);
      } else if (record.verificationStatus === "verified") {
        if (typeof record.reviewedBy !== "string" || !record.reviewedBy.trim()) {
          errors.push(`${path}.reviewedBy is required for verified records.`);
        }
        if (!isValidDate(record.lastReviewed)) {
          errors.push(`${path}.lastReviewed must be a valid YYYY-MM-DD date for verified records.`);
        }
      } else {
        if (record.reviewedBy != null && record.reviewedBy !== "") {
          errors.push(`${path}.reviewedBy must be empty while verificationStatus is pending.`);
        }
        if (record.lastReviewed != null && record.lastReviewed !== "") {
          errors.push(`${path}.lastReviewed must be empty while verificationStatus is pending.`);
        }
      }
    }
  }

  const genericIds = idsByCollection.generics;
  const brandIds = idsByCollection.brands;
  const classIds = idsByCollection.classes;
  const sourceIds = idsByCollection.sources;
  const interactionIds = idsByCollection.interactions;

  for (const { collection, record, path } of records) {
    if (collection === "generics") {
      checkReference(record, "drugClassId", classIds, path, errors);
      checkReferenceArray(record, "sourceIds", sourceIds, path, errors);
      if (record.highAlert !== null && typeof record.highAlert !== "boolean") {
        errors.push(`${path}.highAlert must be a boolean or null.`);
      }
    }

    if (collection === "brands") {
      if (Object.hasOwn(record, "products")) {
        errors.push(`${path} must not embed products; use products.json.`);
      }
      checkReference(record, "genericId", genericIds, path, errors);
      checkReference(record, "therapeuticClassId", classIds, path, errors);
      checkReferenceArray(record, "sourceIds", sourceIds, path, errors);
    }

    if (collection === "products") {
      checkReference(record, "brandId", brandIds, path, errors);
      checkReference(record, "genericId", genericIds, path, errors);
      checkReference(record, "sourceId", sourceIds, path, errors);
      if (record.priceBDT !== null && typeof record.priceBDT !== "number") {
        errors.push(`${path}.priceBDT must be a number or null.`);
      }
    }

    if (collection === "classes") {
      checkReferenceArray(record, "genericIds", genericIds, path, errors);
    }

    if (collection === "conditions") {
      checkReferenceArray(record, "firstLineGenericIds", genericIds, path, errors);
      checkReferenceArray(record, "alternativeGenericIds", genericIds, path, errors);
      checkReferenceArray(record, "sourceIds", sourceIds, path, errors);
    }

    if (collection === "monographs") {
      checkReference(record, "genericId", genericIds, path, errors);
      checkReferenceArray(record, "sourceIds", sourceIds, path, errors);
      checkReferenceArray(record, "interactions", interactionIds, path, errors);
    }

    if (collection === "regimens") {
      checkReference(record, "genericId", genericIds, path, errors);
      checkReference(record, "sourceId", sourceIds, path, errors);
      if (!["adult", "paediatric", "neonatal", "geriatric", "other"].includes(record.population)) {
        errors.push(`${path}.population is not a supported population value.`);
      }
      if (record.verificationStatus === "pending") {
        for (const field of REGIMEN_DOSE_FIELDS) {
          if (record[field] != null) {
            errors.push(`${path}.${field} must be null while the regimen is pending.`);
          }
        }
      }
    }

    if (collection === "renalRules" || collection === "hepaticRules") {
      checkReference(record, "genericId", genericIds, path, errors);
      checkReference(record, "sourceId", sourceIds, path, errors);
    }

    if (collection === "renalRules" && Array.isArray(record.bands)) {
      for (const [index, band] of record.bands.entries()) {
        const bandPath = `${path}.bands[${index}]`;
        if (!isRecord(band)) {
          errors.push(`${bandPath} must be an object.`);
          continue;
        }
        for (const field of ["minCrCl", "maxCrCl"]) {
          if (!Object.hasOwn(band, field)) {
            errors.push(`${bandPath} is missing required field "${field}".`);
          } else if (band[field] !== null && typeof band[field] !== "number") {
            errors.push(`${bandPath}.${field} must be a number or null.`);
          }
        }
      }
    }

    if (collection === "interactions") {
      checkReference(record, "drugA", genericIds, path, errors);
      checkReference(record, "drugB", genericIds, path, errors);
      checkReference(record, "sourceId", sourceIds, path, errors);
    }
  }

  return errors;
}

export function assertValidData(data) {
  const errors = validateData(data);
  if (errors.length > 0) {
    throw new Error(`Data validation failed:\n- ${errors.join("\n- ")}`);
  }
}

async function validateFiles() {
  const data = await loadData();
  assertValidData(data);
  console.log("All local drug data files are valid.");
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    await validateFiles();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
