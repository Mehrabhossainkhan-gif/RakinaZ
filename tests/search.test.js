import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  buildSearchIndex,
  debounce,
  normalizeSearchText,
  searchEntries,
} from "../js/search.js";

const DATA_COLLECTIONS = ["brands", "generics", "classes", "conditions"];

async function loadSearchData() {
  const data = {};
  await Promise.all(DATA_COLLECTIONS.map(async (collection) => {
    const contents = await readFile(new URL(`../data/${collection}.json`, import.meta.url), "utf8");
    data[collection] = JSON.parse(contents);
  }));
  return data;
}

test("normalizes case, whitespace, and Latin diacritics", () => {
  assert.equal(normalizeSearchText("  PÁRACETAMOL   tablet "), "paracetamol tablet");
});

test("search finds the pending brand, generic, and condition seeds", async () => {
  const index = buildSearchIndex(await loadSearchData());

  assert.equal(searchEntries(index, "napa")[0].type, "brand");
  assert.equal(searchEntries(index, "paracetamol")[0].type, "generic");
  assert.equal(searchEntries(index, "fever")[0].type, "condition");
});

test("results include the route matching each entity type", async () => {
  const index = buildSearchIndex(await loadSearchData());

  assert.equal(searchEntries(index, "napa")[0].route, "/brand/napa");
  assert.equal(searchEntries(index, "paracetamol")[0].route, "/generic/paracetamol");
  assert.equal(searchEntries(index, "fever")[0].route, "/condition/fever");
});

test("exact, prefix, word-prefix, and substring matches rank in order", () => {
  const index = buildSearchIndex({
    brands: [
      { id: "substring", brandName: "Xnapa" },
      { id: "word-prefix", brandName: "Brand Napa" },
      { id: "prefix", brandName: "Napa Forte" },
      { id: "exact", brandName: "Napa" },
    ],
    generics: [],
    classes: [],
    conditions: [],
  });

  assert.deepEqual(
    searchEntries(index, "napa").map((entry) => [entry.id, entry.rank]),
    [["exact", 0], ["prefix", 1], ["word-prefix", 2], ["substring", 3]],
  );
});

test("search handles 1,000 records and empty queries", () => {
  const data = {
    brands: [],
    generics: Array.from({ length: 1_000 }, (_, index) => ({
      id: `generic-${index}`,
      genericName: index === 999 ? "Target Medicine" : `Medicine ${index}`,
    })),
    classes: [],
    conditions: [],
  };
  const index = buildSearchIndex(data);

  assert.equal(searchEntries(index, "target")[0].id, "generic-999");
  assert.deepEqual(searchEntries(index, "   "), []);
});

test("debounces input until 150ms have elapsed", async () => {
  const values = [];
  const update = debounce((value) => values.push(value));

  update("na");
  update("napa");
  await new Promise((resolve) => setTimeout(resolve, 170));

  assert.deepEqual(values, ["napa"]);
});
