# Project rules

## Hard constraints
- No backend, no API calls, no analytics, no tracking.
- No patient identifiers. Age, sex, weight, and clinical inputs are session-only and must never be saved, logged, or synced.
- All drug data must be bundled as local JSON files.
- The app must work fully offline after the first load.
- Do not add runtime dependencies, external fonts, CDNs, or third-party scripts.
- Use semantic HTML, modern CSS, and ES modules.
- All paths must be relative so the app works from a GitHub Pages subdirectory.

## Clinical safety
- Never invent drug doses, interactions, contraindications, or safety claims.
- Every regimen must reference a sourceId.
- Every generic must include verificationStatus and lastReviewed.
- Block calculations when required inputs are missing.
- Never silently default weight, age, renal function, or liver status.
- Show the data version and review date in the UI.
- Show a persistent disclaimer that the app does not replace clinical judgement.
- Mark every unreviewed record as pending.

## Code style
- Small functions with clear names.
- No inline event handlers.
- Validate JSON before use.
- Write unit tests for every dosing rule.
- Prefer dependency-free solutions.
- Use Node's built-in test runner with node --test.

## Accessibility
- Minimum 44px touch targets.
- Visible focus states.
- Sufficient colour contrast.
- Support light and dark mode.

## iOS requirements
- Use viewport-fit=cover and safe-area padding.
- Include apple-mobile-web-app-capable meta tags.
- Include a 180x180 apple-touch-icon.
- Test installation through Safari Add to Home Screen.
