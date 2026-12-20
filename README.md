# Clinical Drug Reference

An offline-first clinical drug reference Progressive Web App (PWA) designed for iPhone. The project is intended to provide a quick reference to locally bundled drug information; it is not a prescribing system and does not replace clinician review or judgement.

## Offline-first design

All drug data is stored in local JSON files, and the application is designed to work fully offline after its first load. It has no backend, API calls, analytics, tracking, or third-party scripts. Keep application paths relative so the project can also be hosted under a GitHub Pages subdirectory.

Clinical inputs—including age, sex, weight, and other patient-specific information—must remain in the current session only. Never persist, log, or sync them. Do not add external fonts, CDNs, or runtime dependencies.

## Safety disclaimer

**This reference does not replace clinical judgement, institutional guidance, or consultation of current authoritative sources.** Verify all information against an appropriate, current source before making a clinical decision. Never infer or invent doses, interactions, contraindications, or safety claims. Records that have not been reviewed must be clearly marked as pending.

## Local development

Use a current Node.js release. From the project directory, start the static development server with:

```sh
npm run serve
```

Open the local URL printed by the server in a browser. The `serve` script uses `npx serve .`; it may need network access the first time if `serve` is not already available locally. This is a development convenience, not an application runtime dependency. Do not use clinical data or patient identifiers while developing or testing.

## Icon generation

The app icons are generated from `icons/icon.svg` using the `sharp` development dependency. After installing project dependencies, run:

```sh
npm run icons
```

This creates the 180×180 Apple touch icon and the 192×192, 512×512, and maskable 512×512 PWA icons in `icons/`.

## Testing

Run the test suite with Node's built-in test runner:

```sh
npm test
```

Add focused unit tests for every dosing rule. Validate bundled JSON before the application uses it, and include tests for missing required inputs so calculations are blocked rather than silently defaulted.

## Data review workflow

1. Keep drug records in bundled local JSON; do not fetch reference data at runtime.
2. Verify each generic against an authoritative source. Include `verificationStatus` and `lastReviewed` on every generic record.
3. Give every regimen a `sourceId` that points to its supporting source. Never add unsupported doses, interactions, contraindications, or safety statements.
4. Mark new or otherwise unreviewed records as `pending`. Do not present them as verified.
5. Re-review records against their sources before changing their status, and update the review date and displayed data version with each reviewed data release.
6. Have an appropriately qualified clinician review clinical changes before release. Keep all patient-specific inputs session-only throughout the review and testing process.

The UI must display the data version and review date, and keep the clinical-judgement disclaimer visible. Any release should also be checked for offline operation and tested for installation through Safari's **Add to Home Screen** flow on iPhone.
