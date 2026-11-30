# Sprint Review Summary - The CI skip template can exclude paths, and a guard holds its wiring

**Story/Task ID:** task.324
**Completed Date:** 2026-11-30
**Completed By:** Lorien Gamaroff (pipeline: /develop-next → /develop-task)
**Pull Request:** [#979](https://github.com/Gamaroff/agent-skills/pull/979)

---

## Summary

The docs-only CI skip templates now take a `CODE_PATTERNS` list of paths that always count as code. Scripts and test files are on it by default. An optional guard, `check-ci-skip.mjs`, fails a workflow whose skip wiring would let untested code merge.

---

## What Was Delivered

### Acceptance Criteria Met

- [x] Every row of the two § 8 tables holds in a test (classifier rows in both templates; 17 guard rows)
- [x] `--self-test` exits 0, and 1 with any rule disabled
- [x] `is_docs` is identical in both templates
- [x] The guard imports only Node built-ins
- [x] No performance bound claimed (not applicable)
- [x] Every § 8 mutation recorded with the test it turned red
- [x] PR head `Test` and `ShellCheck` pass; `test:remote` recorded
- [x] No added line names a consumer; the scan is recorded
- [x] CHANGELOG names the new default and the setting that restores the old behaviour
- [x] The runbook states what the reader search cannot see

### Key Features Implemented

- **`CODE_PATTERNS` exclusions**: in the GitHub Actions and Bitbucket Pipelines `classify-changes.sh` templates, checked before `DOCS_PATTERNS`.
- **Wiring guard `check-ci-skip.mjs`**: five rules. A heavy job must be gated on the classifier; no feature-branch push trigger; results read; pattern variables only in `env:`; no skip pattern over a file a test reads.
- **Runbook section**: "What the guard promises", which states the narrowed claim (honest wiring mistakes, not concealment).

---

## Technical Details

### Files Modified/Created

- `docs/examples/ci/github-actions/classify-changes.sh`, `docs/examples/ci/bitbucket-pipelines/classify-changes.sh`: `CODE_PATTERNS`
- `docs/examples/ci/github-actions/check-ci-skip.mjs`: new guard
- `docs/examples/ci/github-actions/*.test.js`, `docs/examples/ci/bitbucket-pipelines/classify-changes.test.js`: tests
- `docs/examples/ci/github-actions/changes-job.yml`, `docs/examples/ci/bitbucket-pipelines/bitbucket-pipelines.yml`: snippets
- `docs/runbooks/ci-docs-only-skip.md`, `CHANGELOG.md`: documentation

### Architecture/Design Decisions

The guard claims to catch honest wiring mistakes only. Cycles 6-8 showed that a static reader cannot keep up with an author deliberately hiding a change from it. So the claim was narrowed, and `LIMITS` lists what is out of scope.

### Dependencies

- **New Dependencies Added:** None
- **Breaking Changes:** Scripts and test files no longer count as docs by default. `CODE_PATTERNS=""` restores the old behaviour (CHANGELOG).

---

## Testing & Quality Assurance

### Test Coverage

- **Unit Tests:** 77 guard tests, plus classifier rows in both templates
- **Full suite:** 9,273 tests via `test:remote`

### Code Review

- **Reviewers:** /review-pr (pr-review.2: APPROVE, 0 findings); 10 QA gates
- **Approval Status:** ✅ Approved (the repository requires no human review)
- **Review Comments Addressed:** All

---

## Security & Compliance

### Security Review

✅ **Security Review Completed**

- [x] No secrets; `spawnSync` with argv arrays only
- [x] 75 probe cases, 0 escapes
- [x] 8 low-severity zsh `is_docs` cases (fail-safe, pre-existing on develop) deferred to task.339 by the owner

### Compliance Review

Not applicable: CI template tooling, no personal, payment, UI or health data.

---

## Documentation

### Updated Documentation

- [x] `docs/runbooks/ci-docs-only-skip.md`
- [x] `CHANGELOG.md` `[Unreleased]`

---

## Demo Notes

### How to Verify

1. `command node docs/examples/ci/github-actions/check-ci-skip.mjs --self-test` → exit 0.
2. Point it at a workflow whose heavy job is not gated on the classifier → exit 1, naming the job.
3. `bash -c 'source docs/examples/ci/github-actions/classify-changes.sh; is_docs scripts/README.md || echo code'` → `code`.

---

## Impact & Value

### Technical Impact

A docs-only skip can no longer skip a change to a script or a test, and a consumer can check their wiring before relying on the skip.

---

## Known Limitations & Future Work

### Current Limitations

- Rules 4 and 5 assume a Linux or macOS runner (TASK-324-QA-27).
- `is_docs` reads every path as code under zsh. This fails safe.

### Suggested Follow-Up Stories

- task.339: QA-27..29 and `is_docs` under zsh

---

## Metrics

- **Lines of Code Changed:** +5,484 / −51 (40 files, including pipeline records)
- **QA cycles:** 10

---

**Status:** ✅ **ACCEPTED**

_This task has been verified against the Definition of Done and is ready for Sprint Review presentation._
