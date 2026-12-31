# Sprint Review Summary - Task 326's waived residual is closed

**Story/Task ID:** task.347
**Completed Date:** 2026-12-07
**Completed By:** Claude (develop-task pipeline, via develop-next)
**Pull Request:** [#1040](https://github.com/Gamaroff/agent-skills/pull/1040)

---

## Summary

A `skills-config.yaml` document-marker row that carries content (`--- {pipeline: …}`) used to read silently as the ci and pipeline defaults. It is now refused on the ci, pipeline and finalise paths. The unconfirmed `1. <!-- c` criteria-scan finding was classified and filed as bug.24.

---

## What Was Delivered

### Acceptance Criteria Met

- [x] #1 Every ❌ row of the T326-CR-701 table is refused (exit 2, `UsageError`), for `---` and `...`
- [x] #2 Bare `---`, bare `...` and `--- # comment` before a block mapping read as before
- [x] #3 The `1. <!-- c` finding was closed with a decision and a re-run probe table (bug.24)
- [x] #4 Every new test was red before its change, and the red runs are recorded in the QA reports
- [x] #5 Reverting the new pattern turns a named test red
- [x] #6 `npm test` passes under `CI=true`, and `npm run bundle` leaves no diff (CI green @ `44440cdf15b8`)
- [x] #7 The corpus comparison with `develop` shows no changed answer (1374 files, 0 changed)
- [x] #8 CHANGELOG `[Unreleased]` cites task 347 and names the refused spelling and the migration
- [x] #9 `docs/reference/configuration.md` lists the document-marker row with content

### Key Features Implemented

- **Allow-list of root properties on a `---` row**: `--- !!map` and `--- &root` are still read. Any other content on the marker row is refused. Allowed properties are dropped before the indent reference, so a file indented whole under a marker reads correctly.
- **Refusal on all three paths**: `parseConfig`, `parsePipelineConfig` and `parseRerunList` agree.

---

## Technical Details

### Files Modified/Created

- `shared/resources/ci-tree-equivalence.js` - document-marker row grammar (allow-list) and refusal
- `shared/resources/tests/ci-tree-equivalence.test.mjs`, `push-policy.test.mjs`, `finalise-rerun-at-head.test.mjs` - refused and control cases on each path
- `skills/*/references/ci-tree-equivalence.js` - 8 regenerated bundled copies
- `CHANGELOG.md`, `docs/reference/configuration.md` - Breaking (narrow) entry and refused-row list
- `docs/bugs/bug.24…`, `docs/bugs/bug.25…`, `docs/bugs/bug-registry.md` - two pre-existing findings filed

### Architecture/Design Decisions

QA cycles 1–3 each found a new edge in the marker grammar. Cycle 3 replaced the token grammar with an allow-list of root properties, which narrowed the contract instead of patching it again.

### Dependencies

- **New Dependencies Added:** None
- **Breaking Changes:** Narrow. `--- {…}` (content on the marker row) is now refused. Migration: put the content on its own lines under a bare `---`.

---

## Testing & Quality Assurance

### Test Coverage

- **Tests:** refused and control cases on the ci, pipeline and finalise paths; mutation-proven (qa.1, qa.4)
- **CI:** all 6 checks green on `44440cdf15b8`

### Code Review

- **Reviewers:** QA code review (4 cycles), `/review-pr` 5c (`task.347.pr-review.1`)
- **Approval Status:** ✅ APPROVE (5c); no host review required
- **Review Comments Addressed:** all (T347-CR-101, 201–203, 301–304)

---

## Security & Compliance

### Security Review

✅ **Security Review Completed**

- [x] 108 boundary probes across 3 parsers: 0 reproduced, 0 escapes
- [x] No secrets, no unsafe patterns, no new dependencies

### Compliance Review

Not applicable (internal config parsing; no personal, payment, UI or health data).

---

## Documentation

- [x] CHANGELOG `[Unreleased]`
- [x] `docs/reference/configuration.md:473`

---

## Known Limitations & Future Work

- bug.25: mid-file document indentation (pre-existing, filed)
- Repeated root properties, and the `significantLines`/`writtenKeys` drop asymmetry (gate.4 `recommendations.future`)

---

## Metrics

- **Lines Changed (PR):** +2503 / -32 across 38 files (mostly QA and DoD records); engine +31/-4

---

**Status:** ✅ **ACCEPTED**

_This task has been verified against the Definition of Done and is ready for Sprint Review presentation._
