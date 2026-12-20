import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import { assertValidData, loadData, validateData } from "../js/validate-data.js";

const repositoryRoot = new URL("../", import.meta.url);

async function findJsonFiles(directoryUrl, relativePath = "") {
  const directoryPath = new URL(relativePath, directoryUrl);
  const entries = await readdir(directoryPath, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    if (entry.isDirectory() && [".git", "node_modules"].includes(entry.name)) continue;
    const entryPath = join(relativePath, entry.name);
    if (entry.isDirectory()) {
      files.push(...await findJsonFiles(directoryUrl, entryPath));
    } else if (entry.isFile() && entry.name.endsWith(".json")) {
      files.push(entryPath);
    }
  }

  return files;
}

test("every repository JSON file parses", async () => {
  const files = await findJsonFiles(repositoryRoot);

  assert.ok(files.length > 0, "expected to discover JSON files");
  for (const file of files) {
    const contents = await readFile(new URL(file, repositoryRoot), "utf8");
    assert.doesNotThrow(() => JSON.parse(contents), `${file} must contain valid JSON`);
  }
});

test("bundled drug data satisfies its schema and relationships", async () => {
  const data = await loadData();
  assert.doesNotThrow(() => assertValidData(data));
});

test("release metadata is version 0.1.0 with the current build date", async () => {
  const data = await loadData();

  assert.equal(data.version.version, "0.1.0");
  assert.equal(data.version.buildDate, "2026-12-20");
});

test("regimens require a sourceId", async () => {
  const data = structuredClone(await loadData());
  data.regimens.push({
    id: "test-regimen",
    genericId: data.generics[0].id,
    population: "adult",
    sourceId: null,
    maxDailyDose: 1,
  });
  delete data.regimens[0].sourceId;

  assert.match(validateData(data).join("\n"), /regimens\.json\[0\].*sourceId/);
});

test("generics require verificationStatus and lastReviewed", async () => {
  const data = structuredClone(await loadData());
  delete data.generics[0].verificationStatus;
  delete data.generics[0].lastReviewed;
  const errors = validateData(data).join("\n");

  assert.match(errors, /generics\.json\[0\].*verificationStatus/);
  assert.match(errors, /generics\.json\[0\].*lastReviewed/);
});

test("brands and products must reference existing generics and brands", async () => {
  const data = structuredClone(await loadData());
  data.brands[0].genericId = "missing-generic";
  data.products[0].brandId = "missing-brand";
  data.products[0].genericId = "missing-generic";
  const errors = validateData(data).join("\n");

  assert.match(errors, /brands\.json\[0\]\.genericId must reference an existing record/);
  assert.match(errors, /products\.json\[0\]\.brandId must reference an existing record/);
  assert.match(errors, /products\.json\[0\]\.genericId must reference an existing record/);
});

test("verified records require a reviewer", async () => {
  const data = structuredClone(await loadData());
  data.brands[0].verificationStatus = "verified";
  data.brands[0].lastReviewed = "2026-12-20";

  assert.match(validateData(data).join("\n"), /brands\.json\[0\]\.reviewedBy is required/);
});

test("every regimen requires a maximum single or daily dose", async () => {
  const data = structuredClone(await loadData());
  data.regimens.push({
    id: "test-regimen",
    genericId: data.generics[0].id,
    population: "adult",
    sourceId: data.sources[0].id,
    verificationStatus: "pending",
    lastReviewed: null,
    reviewedBy: null,
    maxSingleDose: null,
    maxDailyDose: null,
  });

  assert.match(validateData(data).join("\n"), /must include maxSingleDose or maxDailyDose/);
});
