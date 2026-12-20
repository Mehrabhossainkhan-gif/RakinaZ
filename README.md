# Clinical Drug Reference

An offline-first clinical drug reference Progressive Web App (PWA) designed for iPhone. It provides access to locally bundled reference data; it is not a prescribing system and does not replace clinical judgement.

## Safety and privacy

**This app does not replace clinical judgement, institutional guidance, or consultation of current authoritative sources.** Verify information against an appropriate, current source before making a clinical decision. Never invent or infer doses, interactions, contraindications, or safety claims. Unreviewed records must remain marked as pending.

All drug data is bundled as local JSON. The app has no backend, API calls, analytics, tracking, external fonts, CDNs, or third-party scripts. Keep asset paths relative so it works from a GitHub Pages repository subdirectory. Patient-specific inputs, including age, sex, weight, and clinical details, must remain session-only and must never be saved, logged, or synced.

## Local development

Use a current Node.js release. From the repository root, start a static server with Python:

```sh
python3 -m http.server 8000
```

Open `http://localhost:8000` in a browser. Serving the files over HTTP is required to exercise the service worker; opening `index.html` directly as a `file:` URL will not test offline support. No runtime package installation is required.

## Testing

Run the complete test suite and the data validator from the repository root:

```sh
node --test
node js/validate-data.js
```

Tests check JSON parsing, data schemas and references, review requirements, regimen maximum-dose requirements, and PWA/offline deployment paths. Add focused unit tests for every dosing rule, including missing-input cases that must block a calculation rather than silently defaulting a value.

## Icon generation

Icons are generated from `icons/icon.svg` with the development dependency `sharp`. Install the locked development dependencies and generate the Apple and PWA icons with:

```sh
npm ci
npm run icons
```

Generation writes `icons/icon-180.png`, `icons/icon-192.png`, `icons/icon-512.png`, and `icons/icon-maskable-512.png`.

## Test offline use and iPhone installation

1. Serve the app over HTTPS or localhost and open it while online. Wait until the status reads **Offline ready** so the app shell and data have been cached.
2. In a browser's developer tools, enable offline/network-disabled mode and reload. Confirm the app and bundled records still open.
3. On iPhone, open the deployed HTTPS site in Safari, use **Share → Add to Home Screen**, then launch the installed app once while online and wait for **Offline ready**.
4. Enable Airplane Mode and reopen the Home Screen app. Confirm it starts and its local reference data remains available.

The automated offline tests verify relative URLs, subdirectory-safe service-worker scope, the precache list, and iOS install metadata. The iPhone Safari installation and Airplane Mode steps are manual device checks.

## Add and verify a drug

1. Find an authoritative, current reference and add it to `data/sources.json` with a unique `id` and the correct publication details. Do not treat a placeholder source as evidence.
2. Add the generic in `data/generics.json`. Give it a unique ID, reference an existing class with `drugClassId`, include `verificationStatus` and `lastReviewed`, and list its supporting source IDs. Keep new or unreviewed content `pending`; do not add unverified clinical claims.
3. Add a brand in `data/brands.json` only when its generic and brand details have been checked. Its `genericId` must match an existing generic. Add each separate product in `data/products.json`, referencing an existing brand, generic, and source.
4. Add a regimen only when its dosing details and maximum dose are supported by the cited source and have been reviewed. Every regimen needs a valid `sourceId` and at least one of `maxSingleDose` or `maxDailyDose`, plus `reviewedBy` and a valid `lastReviewed` date. Do not create a pending regimen placeholder or fill unknown clinical fields with guesses.
5. Add or update relevant monographs, interactions, renal/hepatic rules, or conditions only when supported by sources. Ensure all references point to existing record IDs.
6. Have an appropriately qualified reviewer verify the new clinical record. Only then change it to `verified`, provide `reviewedBy` and `lastReviewed`, and confirm the source supports every populated clinical value.
7. Run `node js/validate-data.js` and `node --test`. Update `data/version.json` when the bundled data changes; keep `reviewDate` and overall verification status pending until the release data has been reviewed. `buildDate` records the build date and is not a clinical review date.

## Data review conventions

Every generic must include `verificationStatus` and `lastReviewed`. A record marked verified must have a non-empty `reviewedBy` and a valid `YYYY-MM-DD` review date. Every regimen must reference a source and specify a maximum single or daily dose; only add reviewed regimens. The validator checks that brands and products point to existing generics/brands and that regimens specify a maximum dose. Pending records remain explicitly unreviewed.

## GitHub Pages deployment

The workflow in `.github/workflows/deploy.yml` runs `node --test` and deploys the static repository root to GitHub Pages on every push to `main`. It can also be started manually with **Actions → Deploy to GitHub Pages → Run workflow**.

In the repository's **Settings → Pages**, select **GitHub Actions** as the build and deployment source. No deployment secrets or tokens need to be added. After the workflow succeeds, use the Pages URL shown in the deployment job; repository sites may be hosted beneath a path such as `/repository/`, which is why app, manifest, and service-worker paths are relative.
