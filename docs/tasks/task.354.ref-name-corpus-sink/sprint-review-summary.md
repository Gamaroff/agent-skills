# Sprint Review Summary - A git-ref-name sink in the security-input corpus

**Story/Task ID:** task.354
**Completed Date:** 2026-12-06
**Pull Request:** [#1036](https://github.com/Gamaroff/agent-skills/pull/1036)

---

## Summary

The security-input corpus now has a `git-ref-name` sink, so a ref-name guard such as `isRefName` is probed against the right model. Before this, the `git-name` sink modelled file paths and read that guard as present-but-inert.

---

## What Was Delivered

### Acceptance Criteria Met

- [x] A frozen `git-ref-name` corpus with 17 hostile and 5 legitimate cases, in both directions
- [x] `isRefName` probed through the sink answers `engages` (22 executed, 0 reproduced)
- [x] Control A (git's own rules only) answers present-but-inert, and Control B (accept-all) answers absent
- [x] Every hostile case is reached by a source-line removal, and each removal reproduces exactly its cases
- [x] The corpus document, both security prompts and the boundary rule name the sink; the "not closed" line names no count
- [x] CHANGELOG cites `(task 354)`, bundles regenerated (`bundle:check` 0 problems), recorded probe run committed

### Key Features Implemented

- **`git-ref-name` sink**: cases that defeat a ref guard (leading dash, refspec colon, forced `+` refspec, `@{-1}`, `..`, `.lock`, whitespace, control characters) and legitimate names it must accept.
- **Proof tests**: five tests in `security-probe.test.mjs`, covering engagement at HEAD, case reach, exact reproduction per removal, and the two controls.
- **Pin test**: the `git-name` corpus is unchanged by the new sink.

---

## Technical Details

### Files Modified/Created

- `shared/resources/security-input-corpus.mjs` - the sink and its cases
- `shared/resources/security-input-corpus.md` - generated section and pointers
- `shared/resources/security-review-prompt.md`, `finalise-dod-security-prompt.md`, `probe-boundary-rule.md` - name the sink
- `shared/resources/tests/security-input-corpus.test.mjs`, `security-probe.test.mjs` - floors, pin test, proof tests
- `shared/resources/tests/fixtures/security-probe/ref-name-git-rules-only.mjs`, `ref-name-accept-all.mjs` - the two controls
- `CHANGELOG.md`, and the regenerated `skills/*/references/` copies

### Architecture/Design Decisions

Control A runs in a scratch repository with a previous checkout, because `git check-ref-format --branch '@{-1}'` is only valid there (found at review). The mutation table is measured, and each line is anchored to occur once.

### Dependencies

- **New Dependencies Added:** None
- **Breaking Changes:** None

---

## Testing & Quality Assurance

- **Tests:** `npm run ci` on the LAN server: 9588 pass, 0 fail, 3 skipped (the gitleaks lane, where the binary is absent)
- **QA Gate:** PASS, 100/100, one cycle
- **PR review:** APPROVE, 0 findings
- **Mutation proofs:** M1–M5 recorded; M1 measured through M5

---

## Security & Compliance

- **Security:** PASS. No new boundary shipped; the unchanged `isRefName` was probed through the new sink.
- **Compliance:** not applicable.

---

## Documentation

CHANGELOG, corpus document, both prompts, boundary rule.

---

## Known Limitations and Future Work

- M1 was not run as a separate deletion; the floor test went red under the M5 edit.
- Add a case here for any name that defeats a future ref guard.
