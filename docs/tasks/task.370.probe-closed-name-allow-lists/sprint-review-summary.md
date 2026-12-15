# Sprint Review Summary - Probe closed name allow-lists with their own cases

**Story/Task ID:** task.370
**Completed Date:** 2026-12-14
**Completed By:** Lorien Gamaroff (develop-task pipeline)
**Pull Request:** [#1077](https://github.com/Gamaroff/agent-skills/pull/1077)

---

## Summary

The security probe no longer reports a working closed name allow-list as "rejects every input". The rule that such a control needs its own cases is now written once, QA keeps its cases file where `/finalise` can read it, and every run record says where each control's cases came from.

---

## What Was Delivered

### Acceptance Criteria Met

- [x] #1 — `probe-boundary-rule.md` §3.3 states the closed-allow-list rule once; both security prompts and both QA skills cite it by fragment
- [x] #2 — each run-record control carries `cases_source` (`corpus` or `cases-file` with path, sha256 and count)
- [x] #3 — `bootstrap.sh --agent` engages with `agent-names.cases.json`; under the stock corpus it reads `unverifiable` and names the rule in `reason_detail`
- [x] #4 — the QA skills put the cases file beside the run record as `<stem>.qa.<N>.security.cases.json`
- [x] #5 — `security-probe.test.mjs` passes; both mutation proofs recorded in QA 1
- [x] #6 — `npm run bundle:check` passes
- [x] #7 — CI green on the PR head (`bb94fec827c3`)
- [x] #8 — CHANGELOG entry under `[Unreleased]` cites task 370
- [x] #9 — older run records without the new fields still load

### Key Features Implemented

- **Closed allow-list rule (§3.3)**: one statement covering name tables, enums and exact-host lists, with the url-authority case as a worked example.
- **`cases_source` and `reason_detail`**: additive run-record fields that show which cases a control ran and why a `rejects-every-input` verdict may be a corpus mismatch.
- **Committed QA cases**: QA writes its cases file beside its run record, never under `.claude/state/`.

---

## Technical Details

### Files Modified/Created

- `shared/resources/security-probe.mjs` — `casesSourceFor`, `withCasesSource`, `CLOSED_ALLOW_LIST_RULE`; `toRecordEntry` writes the two new fields
- `shared/resources/tests/security-probe.test.mjs` — tests for the new fields, the closed-allow-list case and legacy records
- `tests/fixtures/probe/agent-names.cases.json` — cases for the `--agent` name table
- `shared/resources/probe-boundary-rule.md`, `finalise-dod-security-prompt.md`, `security-review-prompt.md`, `skills/qa-task/SKILL.md`, `skills/qa-story/SKILL.md` — the rule and its citations
- `CHANGELOG.md` — entry; bundled `references/` copies refreshed

### Architecture/Design Decisions

`cases_source` is kept out of `controlKey`, so existing records keep their identity. The cases-file path is always derived from the resolved file: repo-relative inside the repository, absolute outside it.

### Dependencies

- **New Dependencies Added:** None
- **Breaking Changes:** None (fields are additive; old records load unchanged)

---

## Testing & Quality Assurance

- **Unit Tests:** 7 task-370 tests in `shared/resources/tests/security-probe.test.mjs`
- **Full suite:** LAN fast gate 9933 pass / 0 fail at `47afdeaa6`; PR CI green at `bb94fec827c3`
- **QA:** 3 cycles — CONCERNS, CONCERNS (90), PASS (100); 5c PR review APPROVE

---

## Security & Compliance

✅ Security: no secrets, no unsafe patterns; not a boundary (recorded decision).
✅ Compliance: not applicable (internal tooling).

---

## Known Limitations & Future Work

- T370-CR-4 (low): under a symlinked repository root, an in-repo cases file is recorded with an absolute path.
- T370-CR-5 (low): §3.3 does not say that `executed` counts (case, shell) runs.

---

**Status:** ✅ **ACCEPTED**

_This task has been verified against the Definition of Done and is ready for Sprint Review presentation._
