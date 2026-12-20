import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

async function readProjectFile(path) {
  return readFile(new URL(`../${path}`, import.meta.url), "utf8");
}

function getListedFiles(source, constantName) {
  const match = source.match(new RegExp(`const ${constantName} = \\[(.*?)\\];`, "s"));
  assert.ok(match, `${constantName} must be defined`);
  return [...match[1].matchAll(/"([^"]+)"/g)].map((entry) => entry[1]);
}

test("app and manifest asset paths work from a GitHub Pages subdirectory", async () => {
  const [html, manifest] = await Promise.all([
    readProjectFile("index.html"),
    readProjectFile("manifest.json"),
  ]);
  const manifestData = JSON.parse(manifest);
  const assetReferences = [
    ...html.matchAll(/(?:src|href)="([^"]+)"/g),
  ].map((match) => match[1]);

  assert.ok(assetReferences.length > 0);
  assert.ok(assetReferences.every((path) => path.startsWith("./")));
  assert.equal(manifestData.scope, "./");
  assert.equal(manifestData.start_url, "./index.html");
  assert.ok(manifestData.icons.every((icon) => icon.src.startsWith("./")));
});

test("service-worker URL and scope resolve to the repository subdirectory", async () => {
  const offlineSource = await readProjectFile("js/offline.js");
  const workerSource = await readProjectFile("sw.js");
  const offlineModuleUrl = new URL("https://example.test/repository/js/offline.js");
  const workerUrl = new URL("../sw.js", offlineModuleUrl);
  const scopeUrl = new URL("../", offlineModuleUrl);

  assert.match(offlineSource, /new URL\("\.\.\/sw\.js", import\.meta\.url\)/);
  assert.match(offlineSource, /scope: scopeUrl\.pathname/);
  assert.match(workerSource, /new URL\("\.\/", self\.location\.href\)/);
  assert.equal(workerUrl.pathname, "/repository/sw.js");
  assert.equal(scopeUrl.pathname, "/repository/");
  assert.notEqual(scopeUrl.pathname, "/");
});

test("service worker precaches app shell, icons, and all bundled data", async () => {
  const workerSource = await readProjectFile("sw.js");
  const shellFiles = getListedFiles(workerSource, "SHELL_FILES");
  const dataFiles = getListedFiles(workerSource, "DATA_FILES");

  for (const file of [...shellFiles, ...dataFiles]) {
    assert.ok(file.startsWith("./"), `${file} must be relative`);
  }
  for (const file of [
    "./index.html",
    "./manifest.json",
    "./css/app.css",
    "./js/app.js",
    "./icons/icon-180.png",
    "./icons/icon-192.png",
    "./icons/icon-512.png",
    "./icons/icon-maskable-512.png",
  ]) {
    assert.ok(shellFiles.includes(file), `${file} must be in the shell cache`);
  }
  for (const file of [
    "./data/version.json",
    "./data/generics.json",
    "./data/brands.json",
    "./data/products.json",
    "./data/regimens.json",
  ]) {
    assert.ok(dataFiles.includes(file), `${file} must be in the data cache`);
  }
});

test("iPhone install metadata and Settings release metadata are present", async () => {
  const [html, appSource] = await Promise.all([
    readProjectFile("index.html"),
    readProjectFile("js/app.js"),
  ]);

  assert.match(html, /name="viewport"[^>]*viewport-fit=cover/);
  assert.match(html, /name="apple-mobile-web-app-capable" content="yes"/);
  assert.match(html, /apple-touch-icon" sizes="180x180"/);
  assert.match(appSource, /appendTextField\(screen, "Data version", dataStore\.version\.version\)/);
  assert.match(appSource, /appendTextField\(screen, "Review date", dataStore\.version\.reviewDate\)/);
});
