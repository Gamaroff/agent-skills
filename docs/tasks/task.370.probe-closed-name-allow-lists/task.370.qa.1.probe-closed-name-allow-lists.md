# QA Report: Task 370 - Probe closed name allow-lists with their own cases

**Task**: [task.370.probe-closed-name-allow-lists.md](./task.370.probe-closed-name-allow-lists.md)
**Gate File**: [task.370.gate.1.probe-closed-name-allow-lists.yml](./task.370.gate.1.probe-closed-name-allow-lists.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-14
**Testing Completed**: 2026-12-14
**Gate Status**: PASS

---

## Executive Summary

First QA review of PR #1077 at head `85672525a`. All three phases are delivered, all nine success criteria are met with evidence, and both mutation proofs named in § 8 go red. The diff review found one low-severity, high-confidence bug (T370-CR-1), which QA reproduced. It is recorded in `top_issues` and does not change the gate.

**Overall Assessment**: PASS
**Deployment Recommendation**: APPROVED

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists and complete (status `ready-for-review`)
- [x] All implementation phases completed (13/13 plan boxes)
- [x] Tests passing
- [x] Breaking changes documented (none)
- [x] Code on feature branch with open PR (#1077)

### Testing Approach

- [x] Automated Testing (unit, integration via the probe CLI)
- [x] Regression Testing
- [x] Security Review
- [x] Code Review

### Review Methodology

Direct tools. The task has 3 phases and is low risk (probe metadata and prose). One read-only Explore subagent ran the diff code review.

- Diff review: code review (the change set includes `security-probe.mjs`). It ran on the authored diff (`origin/develop...HEAD`, 9 files). Bundled `skills/*/references/` copies were left out because `bundle:check` shows they match their sources, and so were the task's own records. Dispatched 2026-12-14T21:16:08Z; returned in 61759 ms (`duration_ms`).
- Traceability: the matrix from the pipeline's mapper (`.summaries/qa-traceability-matrix.md`).
- CI on 85672525a1dd: pending (`qa-ci-read.sh`, one read, no poll).
- Step 4b: changed prose files have 0 changed fenced blocks (`qa-execute-snippets.mjs --diff-base <merge-base>` over both SKILL.md files and the three `shared/resources/*.md`), so there was nothing to execute.
- Record criteria: `finalise-record-preflight.js check` listed none.

---

## Implementation Verification

| Phase | Status | Test Result | Notes |
| ----- | ------ | ----------- | ----- |
| Phase 1: Rule and citations | PASS | Verified | §3.3 added at `probe-boundary-rule.md:156`; the old line-117 paragraph is now a pointer; citations at `finalise-dod-security-prompt.md:171`, `security-review-prompt.md:112`, `qa-task/SKILL.md:742`, `qa-story/SKILL.md:1254` |
| Phase 2: Record the case source | PASS | Verified | `casesSourceFor` / `withCasesSource` / `toRecordEntry` fields; 5 tests; T370-CR-1 (low) found here |
| Phase 3: Fixture and probe runs | PASS | Verified | `tests/fixtures/probe/agent-names.cases.json` (46 cases); bundle, CHANGELOG, validate, catalog |

**Overall Phase Completion**: 3/3 phases passed

---

## Success Criteria Verification

| # | Criterion | Evidence | Status |
| - | --------- | -------- | ------ |
| SC1 | Rule stated once; four sites cite it by fragment, no copy | Population probe `git grep -i -e 'exact-host allow-list' -e 'closed allow-list' -e 'fixed set of values'` (authored files): the three-bullet rule appears only at `probe-boundary-rule.md:156-189`. Each citation is one pointer sentence. The fragment `#33-a-closed-allow-list-needs-its-own-cases` resolves (`doc-links.test.mjs` 33/33 after commit) | PASS |
| SC2 | Each control carries `cases_source` (corpus / cases-file shapes) | Tests "cases source: a corpus run…", "cases source: a cases-file run…", "record entry: cases_source…"; code `security-probe.mjs` `casesSourceFor`, `toRecordEntry` | PASS |
| SC3 | `bootstrap.sh --agent` engages with the fixture; stock corpus reads `unverifiable` with `reason_detail` naming the rule; one test asserts both | Test "closed allow-list: bootstrap.sh --agent engages under its own cases file, and the stock shell-exec corpus reads rejects-every-input with the rule named (task 370)" | PASS |
| SC4 | QA skills place the cases file beside the run record as `<stem>.qa.<N>.security.cases.json`, never under `.claude/state/` | Read: `skills/qa-task/SKILL.md:745-747`, `skills/qa-story/SKILL.md:1257-1259` | PASS |
| SC5 | Test file passes; both § 8 mutation proofs go red; recorded here | 5/5 green; proofs in § Code Review below | PASS |
| SC6 | `npm run bundle:check` passes | `bundle freshness: 130 skill(s) checked, 0 problems` | PASS |
| SC7 | `CI=true npm run test:remote` passes | LAN `ci:fast` with `CI=true` at `4b594256a`: TEST_EXIT=0. HEAD `85672525a` adds only the implementation report, with no code change | PASS |
| SC8 | CHANGELOG entry under `[Unreleased]` citing task 370 | `changelog-cites.sh task.370` → `cites (task 370)` | PASS |
| SC9 | Old entries without the new keys load through `readRecord`, asserted by a test | Test "record entry: … a legacy entry without them still reads" | PASS |

Criteria drift: `criteria-drift.js` → `clean` (base: reviewed-blob).

---

## Breaking Changes Validation

None. The run record gains two keys, and `readRecord` / `validControl` ignore unknown keys. No verdict, reason or `controlKey` changes. Assessment: PASS.

---

## Issues Found

### HIGH Severity Issues (0)

### MEDIUM Severity Issues (0)

### LOW Severity Issues (1)

**T370-CR-1: repo-relative path missed for a `..name` directory.** `casesSourceFor` (`shared/resources/security-probe.mjs:5118`) decides containment with `rel.startsWith("..")`. A cases file inside the repository under a directory named `..cases/` therefore keeps its absolute path. The fix is to use the `isWithin` helper that `resolveEntry` already uses. Origin: code-review, reproduced by QA. This is new code, so it is not pre-existing.

**Total Issues**: HIGH: 0, MEDIUM: 0, LOW: 1

---

## NFR Assessment

### Performance — PASS
The task sets no performance bound. The sha256 is taken over bytes already read once.

### Reliability — PASS
Legacy records load through `readRecord`, and a test covers it. Verdicts are unchanged.

### Security — PASS

- **Status**: PASS
- **Evidence**: reasoned
- **Probes executed**: 0
- `boundary: false`. The criteria classifier returns `["never"]` from SC4, which describes where QA writes a file, not an input gate. The diff adds no accept/reject predicate. `casesSourceFor` returns null for an unknown sink, and no action depends on that. `withCasesSource` selects message text and never changes the verdict. No new input reaches a shell or path sink.

### Maintainability — PASS
The rule lives in one place. The bundle is in sync, and `npm run validate -- skills/qa-task/` and `skills/qa-story/` both pass.

---

## Code Review

**Correctness bugs (1):**
- [low/high] `shared/resources/security-probe.mjs:5118`: a bare `startsWith("..")` treats an in-repo `..name/` directory as outside the repo, so `cases_source.path` is not made relative → use `isWithin(resolve(repoRoot), resolve(casesFile))` and add a test. Promoted to gate `top_issues` as **T370-CR-1** (`code_review_blocking=true`).

Reproduction (QA, by execution against `85672525a`):

```text
casesSourceFor({casesFile: <root>/..cases/x.security.cases.json, repoRoot: <root>}).path
  → /home/gamaroff/Development/agent-skills/..cases/x.security.cases.json   (bug: absolute)
control <root>/tests/x.security.cases.json → tests/x.security.cases.json     (correct)
control /tmp/x.security.cases.json         → /tmp/x.security.cases.json      (correct)
```

Anchor check: `finding-anchors.js` → `ok`.

**Cleanups (0)**

**Mutation proofs** (snapshot with `cp`, edit, run, restore, then `cmp`. Baseline 5/5 green after each.)

```text
mutation-proven: drop cases_source from toRecordEntry → "record entry: cases_source and reason_detail are recorded…" and "closed allow-list: bootstrap.sh --agent engages…" went red (3 pass / 2 fail) → covered
mutation-proven: set reason_detail on every rejects-every-input (drop the source kind === "corpus" term in withCasesSource) → "reason detail: only a corpus-driven rejects-every-input names the closed-allow-list rule…" went red (4 pass / 1 fail) → covered
```

---

## Regression Testing

| Area | Result |
| ---- | ------ |
| Full `ci:fast` suite (LAN, `CI=true`) at `4b594256a` | PASS (TEST_EXIT=0) |
| `doc-links.test.mjs` (fragment anchors) | PASS 33/33 |
| `security-probe-plan.mjs` reuse | Unaffected: it reads `cases_sha256` from the plan, not the record |

---

## Test Artifacts

### Files Reviewed
`shared/resources/security-probe.mjs`, `shared/resources/tests/security-probe.test.mjs`, `shared/resources/probe-boundary-rule.md`, `shared/resources/finalise-dod-security-prompt.md`, `shared/resources/security-review-prompt.md`, `skills/qa-task/SKILL.md`, `skills/qa-story/SKILL.md`, `tests/fixtures/probe/agent-names.cases.json`, `CHANGELOG.md`

### Test Commands Executed
```bash
command node --test --test-name-pattern='cases source|reason detail|record entry: cases_source|closed allow-list' shared/resources/tests/security-probe.test.mjs
command node --test shared/resources/tests/doc-links.test.mjs
npm run -s validate -- skills/qa-task/
npm run -s validate -- skills/qa-story/
npm run -s bundle:check
CI=true npm run test:remote
command node .agents/skills/qa-task/references/probe-boundary-signals.mjs --doc docs/tasks/task.370.probe-closed-name-allow-lists/task.370.probe-closed-name-allow-lists.md --json
command node .agents/skills/qa-task/references/criteria-drift.js --doc docs/tasks/task.370.probe-closed-name-allow-lists/task.370.probe-closed-name-allow-lists.md --base-from-review develop --json
bash .agents/skills/qa-task/references/changelog-cites.sh task.370
bash .agents/skills/qa-task/references/qa-ci-read.sh --vcs github --pr 1077
```

### Coverage Report
Not measured: the repository has no coverage tool. Each changed function is covered by a named test, and both mutation proofs are `covered`.

---

## Recommendations

### Immediate Actions (Blocking)
None.

### Short-term Actions (Non-Blocking)
1. Fix T370-CR-1 (low): switch to `isWithin` containment and add a `..name` test.

---

## Final Assessment

**Gate Status**: PASS
**Rationale**: All criteria are met with evidence, and the mutation proofs are covered. One low finding stays open, and deterministic rules 1–5 give PASS.
**Quality Score**: 100/100

**Deployment Recommendation**: APPROVED

---

**QA Report**: co-located at `task.370.qa.1.probe-closed-name-allow-lists.md`
**Gate File**: co-located at `task.370.gate.1.probe-closed-name-allow-lists.yml`
**Next Steps**: Step 5c PR conformance review. Address T370-CR-1 in the loop or before finalise.
