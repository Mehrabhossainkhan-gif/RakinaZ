import assert from "node:assert/strict";
import test from "node:test";
import { assertValidData, loadData, parseDataFile, validateData } from "../js/validate-data.js";

test("all bundled files parse and relationships validate", async () => {
  const data = await loadData();
  assert.doesNotThrow(() => assertValidData(data));
});

test("the paracetamol seed is explicitly pending", async () => {
  const data = await loadData();
  assert.equal(data.generics[0].genericName, "Paracetamol");
  assert.equal(data.generics[0].verificationStatus, "pending");
});

test("invalid JSON reports the source filename", () => {
  assert.throws(() => parseDataFile("{", "broken.json"), /broken\.json contains invalid JSON/);
});

test("duplicate IDs across collections are rejected", async () => {
  const data = structuredClone(await loadData());
  data.brands[0].id = data.generics[0].id;
  assert.match(validateData(data).join("\n"), /duplicates/);
});

test("missing required fields and unresolved foreign keys are rejected", async () => {
  const data = structuredClone(await loadData());
  delete data.generics[0].genericName;
  data.brands[0].genericId = "missing-generic";
  const errors = validateData(data).join("\n");
  assert.match(errors, /genericName/);
  assert.match(errors, /genericId must reference an existing record/);
});

test("verified records without a reviewer are rejected", async () => {
  const data = structuredClone(await loadData());
  data.generics[0].verificationStatus = "verified";
  data.generics[0].lastReviewed = "2025-01-01";
  data.generics[0].reviewedBy = null;
  assert.throws(() => assertValidData(data), /reviewedBy is required for verified records/);
});

test("verified releases require a reviewer and a review date", async () => {
  const data = structuredClone(await loadData());
  data.version.verificationStatus = "verified";
  data.version.reviewDate = "2025-01-01";
  assert.throws(() => assertValidData(data), /version\.json\.reviewedBy is required/);
});

test("pending regimens cannot contain dosing values", async () => {
  const data = structuredClone(await loadData());
  data.regimens[0].doseValue = 1;
  assert.match(validateData(data).join("\n"), /doseValue must be null while the regimen is pending/);
});
