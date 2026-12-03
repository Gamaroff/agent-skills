# Sprint Review Summary - CI skip guard: task 324 residuals and is_docs under zsh

**Story/Task ID:** task.339
**Completed Date:** 2026-12-03
**Completed By:** develop-task pipeline (develop-next, autonomous)
**Pull Request:** [#1009](https://github.com/Gamaroff/agent-skills/pull/1009)

---

## Summary

This task closes the items task 324 left open in the docs-only CI skip. The wiring guard now states its runner assumption. It gives an accurate message for a key that is not the exact variable name, and it applies any-case key matching only in `env:` maps. `is_docs` now gives bash's answers under zsh in both classifier templates.

---

## What Was Delivered

### Acceptance Criteria Met

- [x] `DOCS_PATTERNS-x` is refused with a message that does not tell the user to write it in upper case.
- [x] A `with:` input `docs_patterns` passes; `MY_DOCS_PATTERNS` and `docs_patterns_x` pass.
- [x] `LIMITS` and the runbook state the Linux/macOS runner assumption.
- [x] Under zsh, `is_docs` gives bash's answer for every classifier row and the 8 deferred cases, in both templates.
- [x] The two `is_docs` bodies are still identical.
- [x] Every mutation is recorded in the QA report with the test it turned red (5 of 5).
- [x] The task 324 `is_docs` probe re-run shows 0 overblocked and 0 reproduced on both entries.
- [x] The PR head's `Test` and `ShellCheck` CI jobs pass.
- [x] `CHANGELOG.md` `[Unreleased]` cites (task 339).

### Key Features Implemented

- **env:-only any-case matching**: the guard's key walk tracks the parent key. A lower-case pattern name is refused only inside an `env:` map, where the runner reads names without case.
- **Accurate refusal message**: a key that is named like the variable but is not the exact name gets a `NOT_THE_NAME` message instead of the upper-case advice.
- **zsh-safe `is_docs`**: `[ -z "${ZSH_VERSION:-}" ] || emulate -L sh` is the first line of the function, in both templates. It is local to the function and a no-op under bash.

---

## Technical Details

### Files Modified/Created

- `docs/examples/ci/github-actions/check-ci-skip.mjs` - the `LIMITS` entry, the `walk(n, parentKey)` env:-only rule and the `NOT_THE_NAME` message
- `docs/examples/ci/github-actions/classify-changes.sh` and `docs/examples/ci/bitbucket-pipelines/classify-changes.sh` - the zsh guard in `is_docs`
- `docs/examples/ci/github-actions/check-ci-skip.test.js` - 5 guard tests
- `docs/examples/ci/*/classify-changes.test.js` - 1 zsh test per template
- `docs/runbooks/ci-docs-only-skip.md` - the runner-assumption sentence
- `CHANGELOG.md` - the (task 339) entry

### Architecture/Design Decisions

The task uses a function-local `emulate -L sh` rather than a file-level `emulate sh`, so it stays out of a caller that sources the file. A test pins that the caller's zsh options are unchanged.

### Dependencies

- **New Dependencies Added:** None
- **Breaking Changes:** None

---

## Testing & Quality Assurance

### Test Coverage

- **Unit Tests:** 7 new tests (5 guard, 1 zsh per template); the three suites pass 174/174
- **Mutation proof:** 5 of 5 mutations turned their named test red
- **Probes:** QA ran 75 probe cases and /finalise ran 81: 0 reproduced, 0 escaped

### Code Review

- **Reviewers:** QA diff review (Explore subagent) and `/review-pr` (conformance lens)
- **Approval Status:** ✅ APPROVE (the host requires no reviews)
- **Review Comments Addressed:** 2 of 2 (PC-1 and PC-2, doc-only)

---

## Security & Compliance

✅ **Security Review Completed** — no secrets, no unsafe patterns, no dependency changes. The boundary held across 81 probe cases.

Compliance: not applicable (internal CI tooling).

---

## Documentation

- Runbook `docs/runbooks/ci-docs-only-skip.md` updated
- CHANGELOG entry under `[Unreleased]`

---

## Known Limitations / Future Work

- The guard's rules 4 and 5 assume a Linux or macOS runner. This is now stated, not enforced.

**DoD Verification:** `task.339.dod.1.ci-skip-guard-residuals-and-zsh.md`
