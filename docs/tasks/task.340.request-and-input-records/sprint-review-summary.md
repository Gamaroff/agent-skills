# Sprint Review Summary - doc-id reads request and input records

**Story/Task ID:** task.340
**Completed Date:** 2026-12-03
**Completed By:** develop-task pipeline
**Pull Request:** [#1008](https://github.com/Gamaroff/agent-skills/pull/1008)

---

## Summary

`request` and `input` are now artifact words in doc-id. A question register or a filed source document beside a PRD, epic, story or task is read as an artifact, and is no longer reported as a badly named document. `finalise` never edits either record.

---

## What Was Delivered

### Acceptance Criteria Met

- [x] Every row of the § 8 table holds in a test (doc-id, finalise-fix-and-recheck and migrate-doc-numbering suites)
- [x] `isCoLocatedArtifact` refuses both records, along with bug records
- [x] Performance: not applicable (no bound is claimed)
- [x] Every § 8 mutation is recorded in the QA report with the test it turned red
- [x] `npm run test:remote` and `npm run bundle:check` pass (graded from PR CI: SUCCESS)
- [x] The naming standard lists both records
- [x] CHANGELOG `[Unreleased]` names both words, and says `finalise` does not edit them

### Key Features Implemented

- **Artifact vocabulary**: `ARTIFACTS` in `shared/resources/doc-id.js` gains `request` and `input`.
- **Finalise admission**: `isCoLocatedArtifact` refuses a request, input or bug record by its parsed kind. The record word may stand only as the canonical trailing slug of an admitted kind (QA CR-1, CR2-1, CR2-2).
- **Tracker reconcile**: `workItemDocFor` skips both records.

---

## Technical Details

### Files Modified/Created

- `shared/resources/doc-id.js`: two artifact words (bundled copies regenerated)
- `shared/resources/finalise-fix-and-recheck.mjs`: the record exclusion in `isCoLocatedArtifact`
- `skills/tracker-reconcile/scripts/tracker-reconcile.js`: `workItemDocFor` exclusion
- `shared/resources/tests/doc-id.test.mjs`, `finalise-fix-and-recheck.test.mjs`, `migrate-doc-numbering.test.mjs`: new cases
- `docs/standards/file-naming.md`, `CHANGELOG.md`: documentation

### Architecture/Design Decisions

The exclusion keys on the artifact kind doc-id parses, never on the word appearing anywhere in the name. That keeps a QA report whose slug is `input` admitted, and still refuses a record word in any other segment.

### Dependencies

- **New Dependencies Added:** None
- **Breaking Changes:** None

---

## Testing & Quality Assurance

### Test Coverage

- **Unit Tests:** cases across 3 suites; importing suites 409/409 at QA cycle 3
- **Mutation proofs:** four § 8 mutations, plus one proof for each QA fix
- **QA:** 3 cycles; final gate PASS 95/100

### Code Review

- **Reviewers:** QA code reviewer (3 cycles); `/review-pr` conformance lens
- **Approval Status:** ✅ APPROVE (`task.340.pr-review.1.request-and-input-records.md`)
- **Review Comments Addressed:** all (PC-1 fixed)

---

## Security & Compliance

### Security Review

✅ **Security Review Completed**: 20 probes on `isWorkItemDocument` and `doc-id.js#parse`, 0 reproduced (`task.340.dod.1.security.run.json`).

### Compliance Review

Not applicable: this is internal tooling and handles no personal, payment or health data.

---

## Documentation

- [x] `docs/standards/file-naming.md` lists request and input records at every level
- [x] CHANGELOG `[Unreleased]` entry

---

## Demo Notes

### How to Verify

1. `command node shared/resources/doc-id.js parse prd.6.request.1.vendor-questions.md --json` reports `"ok": true` with artifact `request`, canonical.
2. `node --test shared/resources/tests/finalise-fix-and-recheck.test.mjs` passes, including the task.340 cases.

---

## Future Work

- N1: guard the slug slice in `isCoLocatedArtifact` when doc-id returns a null slug.
- CR-2: read the hand-kept artifact lists (`finalise-preconditions.js`, the work-item-artifact-naming test, the review-pr filter) from doc-id `ARTIFACTS`.
