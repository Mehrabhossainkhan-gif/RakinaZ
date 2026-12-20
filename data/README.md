# Drug data schema

All data is bundled locally as JSON. Every collection file is a JSON array; `version.json` is the release metadata object. IDs are non-empty strings and must be unique across all collections.

## Review status and safe placeholders

Every record has `verificationStatus`, either `pending` or `verified`. New or unreviewed records must remain `pending`. A verified record must have a non-empty `reviewedBy` and a real `lastReviewed` date in `YYYY-MM-DD` form. Pending records use `null` for review metadata.

Pending records are not clinically usable. Do not add a regimen record until its source-supported maximum dose is known and the regimen has been clinically reviewed. Every regimen must include `maxSingleDose` or `maxDailyDose`; never invent a value to satisfy this requirement. Empty arrays mean that no reviewed entries have been added. `null` means a value is unknown or has not been reviewed, not zero, false, or a clinical default.

The paracetamol records are structural seed examples only. Their clinical content, brand details, products, prices, and source selection remain pending. No dose values or verified clinical claims have been supplied.
The Fever condition is a pending locator record with no associated generics; it is not a treatment recommendation.

## Collections

Every record includes a unique `id` and `verificationStatus`.

Text fields are strings; fields whose value is not yet known may be `null` while their record is pending. Clinical list fields and ID-reference lists are arrays of strings. `highAlert` is a boolean or `null`. Product prices, regimen dose/limit/age/weight fields, and renal band cutoffs are finite numbers or `null`; product `packSize` may be a string, number, or `null`. A renal band is an object containing `minCrCl` and `maxCrCl`, each a finite number or `null`. The `year` source field is a number or `null`. Record dates use `YYYY-MM-DD` strings when reviewed and `null` while pending; `version.json.reviewDate` is `pending` until the release is reviewed.

| File | Required fields |
| --- | --- |
| `generics.json` | `genericName`, `banglaName`, `drugClassId`, `highAlert`, `indications`, `contraindications`, `warnings`, `adverseEffects`, `pregnancy`, `lactation`, `monitoring`, `sourceIds`, `lastReviewed`, `reviewedBy`, `version` |
| `brands.json` | `brandName`, `manufacturer`, `genericId`, `therapeuticClassId`, `sourceIds` |
| `products.json` | `brandId`, `genericId`, `form`, `strength`, `route`, `packSize`, `priceBDT`, `sourceId` |
| `classes.json` | `className`, `description`, `genericIds` |
| `conditions.json` | `conditionName`, `description`, `firstLineGenericIds`, `alternativeGenericIds`, `sourceIds` |
| `monographs.json` | `genericId`, `overview`, `mechanism`, `indications`, `contraindications`, `warnings`, `adverseEffects`, `monitoring`, `interactions`, `dosageSummary`, `sourceIds`, `lastReviewed`, `reviewedBy` |
| `regimens.json` | `genericId`, `population`, `route`, `indication`, `doseBasis`, `doseValue`, `doseUnit`, `maxSingleDose`, `frequency`, `maxDosesPer24Hours`, `maxDailyDose`, `maxDailyBasis`, `minAgeMonths`, `maxAgeMonths`, `minWeightKg`, `maxWeightKg`, `duration`, `alerts`, `sourceId` |
| `renal-rules.json` | `genericId`, `method`, `bands`, `sourceId` |
| `hepatic-rules.json` | `genericId`, `method`, `childPughA`, `childPughB`, `childPughC`, `sourceId` |
| `interactions.json` | `drugA`, `drugB`, `severity`, `mechanism`, `management`, `sourceId` |
| `sources.json` | `title`, `publisher`, `year`, `url`, `accessedDate` |

`monographs.json` also has a unique record `id`; `genericId` identifies the generic the monograph describes. Review metadata may be added to any record. A verified record always needs a reviewer and review date.

## Relationships

- Each generic has exactly one `drugClassId`, referencing `classes.json`.
- Each brand has exactly one `genericId` and one `therapeuticClassId`.
- Brands contain no embedded products. Products are separate records in `products.json`.
- Each product references exactly one brand, one generic, and one source.
- Each regimen references exactly one generic and one source.
- Each monograph references exactly one generic.
- Condition and class generic ID arrays reference records in `generics.json`.
- Generic, brand, condition, and monograph `sourceIds` reference `sources.json`.
- Renal rules, hepatic rules, interactions, and products reference their source by `sourceId`.
- Interaction `drugA` and `drugB` values reference generic IDs.
- `monographs.json` interaction entries, when present, reference interaction IDs.

## Versioning and validation

`version.json` is an object containing the data `version`, `reviewDate`, and overall `verificationStatus`. Update the version when bundled data changes; do not mark it reviewed until the included records have been reviewed.

Run the dependency-free validator and tests from the repository root:

```sh
node js/validate-data.js
node --test
```

When adding a file under `data/`, add it to the precache list in `sw.js` so it is available offline.
