# Sprint Review Summary - Commit the reviewed document with its review report at the end of Step 2

**Story/Task ID:** task.352
**Completed Date:** 2026-12-05
**Completed By:** Claude (develop-task pipeline)
**Pull Request:** [#1030](https://github.com/Gamaroff/agent-skills/pull/1030)

---

## Summary

The develop pipelines now commit the task or story document together with its review report at the end of Step 2. The `reviewed_blob` stamp therefore names a blob that exists in every clone, so the criteria-drift check works outside the clone that ran the review (observation #193).

---

## What Was Delivered

### Acceptance Criteria Met

- [x] In a fresh clone, the drift check answers `reviewed-blob` and `clean` after Step 2 and Step 3 (test and control in `criteria-drift.test.mjs`)
- [x] The engine returns each reason in its table and stages only the document and its report
- [x] A document edited after its stamp is not committed (`stale-stamp`)
- [x] The Step 2 call, extracted from the shipped document and run in a temp repo, commits
- [x] Performance: not applicable, no bound to meet
- [x] Every mutation turns its named test red, recorded in the QA reports
- [x] `validate`, `ci:fast`, `lint:shell` and `bundle:check` pass (CI reading 1 SUCCESS)
- [x] The CHANGELOG `[Unreleased]` entry cites (task 352)

### Key Features Implemented

- **`commit-reviewed-doc.sh`**: commits only the document and the newest review report, only while the document still hashes to the stamp, and checks that `HEAD:<document>` is the stamped blob. Every outcome exits 0 and reports a reason.
- **Step 2 section "Commit the Reviewed Document"**: calls the engine from both develop pipelines, and refuses an unsubstituted placeholder in the document, report or engine path.
- **Portable by design**: the engine runs no `jq`, passes values to `node` on stdin (so output beyond 128 KB arrives whole) and handles dash-leading paths and `CDPATH`.

---

## Technical Details

### Files Modified/Created

- `shared/resources/commit-reviewed-doc.sh` - the engine
- `shared/resources/develop-pipeline-step-2-review.md` - the new Step 2 section
- `shared/resources/tests/commit-reviewed-doc.test.mjs` - 33 engine cases, bash and zsh
- `shared/resources/tests/criteria-drift.test.mjs` - the fresh-clone test and its control
- `skills/develop-task/references/`, `skills/develop-story/references/` - bundled copies
- `CHANGELOG.md` - the Fixed entry

### Architecture/Design Decisions

After a repeat finding on the engine in two QA cycles, the structural move was to consolidate: remove `jq` and move values to `node` on stdin, rather than patch each symptom.

### Dependencies

- **New Dependencies Added:** none
- **Breaking Changes:** none

---

## Testing & Quality Assurance

### Test Coverage

- **Unit Tests:** 54 targeted tests (33 engine, 21 criteria-drift); fast gate 9569 passed, 0 failed, 3 skipped
- **Test Coverage:** every reason in the engine's table, containment, bash and zsh

### Code Review

- **Reviewers:** QA code review in each of 4 cycles; Step 5c conformance review
- **Approval Status:** ✅ APPROVE
- **Review Comments Addressed:** all blocking findings fixed; two low findings carried

---

## Security & Compliance

### Security Review

✅ **Security Review Completed**

- [x] No secrets, no `eval`/`exec`, no network calls
- [x] Paths reach git behind `--`; values reach `node` on stdin
- [x] Stale-stamp guard probed: 4 candidates executed, 0 reproduced

### Compliance Review

⚠️ Not applicable: internal developer tooling with no personal data, payments or UI.

---

## Known Limitations and Future Work

- **T352-QA-9 (low):** a `node` that prints its object and then exits non-zero would add a second, degraded JSON line (reproduced with a stub only).
- **T352-QA-10 (low):** the Step 2 block's engine path is relative to the working directory, so another directory exits 127 with no JSON.
- Non-UTF-8 bytes in a path or hook output become U+FFFD in the JSON detail (best-effort).

**Detailed Verification Log:** `task.352.dod.1.commit-reviewed-document-at-step-2.md`
