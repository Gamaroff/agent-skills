# Task Review Report: Task 370 - Probe closed name allow-lists with their own cases

**Reviewed:** 2026-12-14
**reviewed_blob:** 9de8ca24c578b7bb6a1c22911c64e7833dc93164
**Review Depth:** Standard
**Task Status:** Planned (at review start)
**Overall Assessment:** GOOD

> **Implementation Status**: ✅ All 5 important recommendations and 3 optional ones implemented — 2026-12-14

---

## Executive Summary

The task's problem statement is accurate. Both of the plan's probe commands were run, and each returned the verdict the task predicts. The plan had five Important gaps in Phase 2. It named a reader that does not read run records, put the reason detail in a function that cannot see the case source, left a second cases-file hash unreconciled with the existing one, did not say whether the case source is part of a control's key, and had a performance criterion that no test or measurement can hold. All five are fixed in the task document.

**Critical Issues:** 0 🚨
**Important Issues:** 5 ⚠️
**Optional Improvements:** 3 💡

**User Clarifications:** 0 questions asked. The run is in the develop-task pipeline (autonomous); three design decisions were taken with the recommended option and are recorded below.
**Implementation Readiness:** 8/10
**Recommendation:** READY TO IMPLEMENT

---

## User Decisions & Clarifications

The review ran inside `/develop-task` (Step 2), so no question was put to the user. Each decision below took the recommended option and is marked as an autonomous default.

### Question Point 1: Structure & Scope

None. The structure is complete, and the scope is already narrow and explicit.

### Question Point 2: Technical & Implementation

**D1: Is `cases_source` part of a control's record key (`controlKey`, `security-probe.mjs:5023`)?**
- **Decision (autonomous, recommended)**: No. The key stays sink + entry (+ name or argv skeleton). A corpus run and a cases-file run of the same control, written to one record, are one control. The later run replaces the earlier, and its `cases_source` shows which ran.
- **Impact**: No entry-file name changes, and no existing record is re-keyed. The QA-versus-DoD disagreement the task targets spans two records, so the key does not need the source to show it.

**D2: Where is the reason detail produced and stored?**
- **Decision (autonomous, recommended)**: `computeVerdict` (`security-probe.mjs:1805`) stays unchanged. It receives only case results and cannot know the case source. `runProbeSpec` (or the CLI, which knows the source) sets `result.reasonDetail` when the verdict is `unverifiable`, the reason is `rejects-every-input` and the source kind is `corpus`. `toRecordEntry` writes it as `reason_detail` (null otherwise).
- **Impact**: The Success Criteria and Phase 2 now name the field and the function.

**D3: What path does `cases_source.path` record?**
- **Decision (autonomous, recommended)**: The path relative to the probe's `repoRoot` when the file is inside it, else the path as given. Tests write cases files under a temporary directory, outside the repository.
- **Impact**: Phase 2 states the rule.

### Question Point 3: Completeness & Safety

None. Pre-pass C found nothing implemented (`implementation_status: not-implemented`).

---

## 1. Template Structure Compliance

**Status:** PASS

- All 11 numbered sections are present, plus Progress Tracking, References and Notes. No placeholders remain.
- OKF frontmatter: `type: task`, `description` and `tags` are present.
- Tracker: `github_issue: 1076` exists (OPEN), and the body link `[#1076](…/issues/1076)` matches. The board Priority self-heal ran: P2.
- Card preflight (`sync-jira-task.js --check-card`): 3 card blocks resolve. As information: Success Criteria omits 5 and Breaking Changes omits 3 behind a "+N more" link.
- Change Log: present. Sign-off: not enabled in `skills-config.yaml`, so it is not checked.
- `doc-links.js`: 1 relative link resolves.

## 2. Technical Accuracy

**Status:** ISSUES FOUND (no hallucinations)
**Hallucinations Detected:** 0

Pre-pass B: `alignment: aligned`, `axes_checked`: What this repo produces, SKILL.md authoring, Cross-skill resources, File naming, Plan files, Validation before commit, Do not (`prepass-axes.js` source: `architecture`). It raised one low finding, carried as O3.

**Line anchors checked:** `probe-boundary-rule.md:117` (the url-authority paragraph, exact), `finalise-dod-security-prompt.md` step 2 at 157 and the sink list at 159–161 (the task's 161 is close), the "When the corpus does not fit" paragraph at 181 (the task says 183, drifted by 2), `security-probe.mjs:1836` (exact), `toRecordEntry` at 5100 (exact), `skills/qa-task/SKILL.md:739` (the probe step's shell-argv region, 711–787).

**Check 31 (the plan's own commands), run once against a sandboxed probe with the fake `gh`:**

- Stock corpus: `security-probe.mjs --sink shell-exec --entry 'shell-argv:skills/colab-workstation/scripts/bootstrap.sh' --argv '["--agent","{input}","--list-agents"]' --fake-gh tests/fixtures/fake-gh --json` returned `unverifiable` / `rejects-every-input`, executed 62, over-blocked 8, reproduced 0. This matches the task's account of the task.369 DoD.
- QA's cases (`.claude/state/agent-cases-2.json`, 39 hostile and 3 legitimate: `agy`, `claude`, `codex`): `engages` / `hostile-rejected-legitimate-accepted`, executed 84. The Phase 3 fixture can be derived from this file.

**Check 10 (outcome reachability):** both stated verdicts come from today's `computeVerdict` branches on the stated inputs. No planned branch is needed.

### Important

- **I1 (check 21, reader named wrong): `security-probe-plan.mjs reuse` does not read run records.** `reusePlan` (`security-probe-plan.mjs:620`) reads the prior **plan** JSON and checks each `cases_file` against its recorded `cases_sha256`. The only record reader is `readRecord` (`security-probe.mjs:5214`). Its `validControl` checks counts, verdict and `ran_at` and ignores unknown keys. `security-probe-plan.mjs` (line 316, the `probes_executed` count) and `--emit-block` call it. **Fixed**: § 8 Unit/Consumer tests, the Risk mitigation and the Migration criterion now name `readRecord`.
- **I2 (check 10, the plan cannot be built as written): the reason detail is put in `computeVerdict`.** That function takes only `caseResults` and cannot tell a corpus run from a cases-file run. **Fixed** per D2: the detail is set where the source is known, and recorded as `reason_detail`.
- **I3 (check 6, same-class mechanism): a cases-file hash already exists.** `security-probe-plan.mjs` stores `cases_sha256` per plan entry via `resolveCasesFile` (line 187). The plan added a second hash without naming it. **Fixed**: Phase 2 names it, says the new hash **sits beside** it (the engine's `--cases-file` may be any path, such as `tests/fixtures/probe/`, while `resolveCasesFile` is confined to the work-item directory), and requires the same algorithm and encoding (sha256, lowercase hex, over the bytes the engine parsed) so a reader can compare a record with its plan.
- **I4 (design gap): `cases_source` and the record key.** Without a stated decision, a developer could add the source to `controlKey` and re-key every existing record. **Fixed** per D1, in Important Clarifications.
- **I5 (obs #206, non-functional criterion held by nothing):** "No change to probe run time beyond hashing one cases file (no measured bound)" states no bound, and no test holds it. Finalise would fail it. **Fixed**: replaced with an explicit not-applicable line.

### Optional

- **O1 (check 15, removed-literal sweep, recorded):** the literal `exact-host allow-list` appears in `shared/resources/probe-boundary-rule.md:117`, its two bundled copies (`skills/qa-task/references/`, `skills/qa-story/references/`, regenerated by `npm run bundle`) and one test **name** (`security-probe.test.mjs:1530`, a behavioural test that runs the predicate, not a text pin). Tests that pin `probe-boundary-rule.md` by pattern (`probes-executed-population.test.mjs`: `/self-reported/`, `/against a script that says it refuses/`; `security-probe-eslint.test.mjs`: the forms list) match text outside the replaced paragraph. Search: `git grep -n -i 'exact-host allow-list'` and `git grep -ln 'probe-boundary-rule' -- '*.test.*' 'tests/**' 'evals/**'`. Added to Phase 1.
- **O2 (D3):** `cases_source.path` for a file outside the repository root. **Fixed** in Phase 2.
- **O3 (pre-pass B):** two `SKILL.md` files change, so run `python skills/create-skill/scripts/quick_validate.py` on `qa-task` and `qa-story` and `npm run generate-catalog`. Added to Phase 3.

## 3. Implementation Plan Completeness

**Status:** COMPLETE after the fixes

- Three phases, each with files, risk and dependencies. Phase 2's gaps are I2–I4 above.
- `estimated_effort_hours: 8` is in line with the rubric (4 functional criteria, 3 phases, medium risk on one phase).
- Check 18: the new tests land in `shared/resources/tests/security-probe.test.mjs`, which the runner already reaches.
- Check 25: no test enumerates `tests/fixtures/probe/`. The fixture adds no class member that a test reacts to.
- Check 26: the fixture literals (`agy`, `claude`, `codex` and look-alikes) do not match `tests/no-consumer-names.test.js`'s `CONSUMER_NAMES`.
- Check 28: the plan says temporary directories go through the shared helper and are removed in `t.after`.
- `CASES_FILE_NAME` (`security-probe-plan.mjs:175`, `/\.security\.cases(\.[0-9]+)?\.json$/`) accepts `<stem>.qa.<N>.security.cases.json`, so QA's file name is reusable by a later plan.

## 4. Consistency & Completeness

**Status:** CONSISTENT after the fixes

- Every success criterion now names its record or test. The mutation proofs are recorded in the QA report, the rule text is a documentation criterion, and `cases_source` and `reason_detail` are held by unit tests.
- Control case: the cases-file run is the correct instance, and the stock corpus is the case that the rule must leave `unverifiable`. Both are planned as tests.
- The integration test runs `bootstrap.sh` under bash, the shell CI provides. zsh is used only where present.

## 5. Risk & Rollback Assessment

**Status:** ADEQUATE

- The record is additive (`validControl` ignores unknown keys), and no verdict branch changes. Medium on Phase 2 is the right rating.
- The rule's "licence to skip the corpus" risk is mitigated by requiring the corpus's hostile inputs in the cases file. `cases_source.count` makes a thin file visible.
- The rollback covers each phase.

---

## Summary of Recommendations

### Must Fix (Critical) - 0 issues

None.

### Should Fix (Important) - 5 issues (all applied)

1. Name `readRecord` as the record reader, not `reuse` (I1).
2. Produce the reason detail where the case source is known, and record it as `reason_detail` (I2).
3. Name the existing `cases_sha256` hash, and match its algorithm and encoding (I3).
4. State that `cases_source` is not part of `controlKey` (I4).
5. Replace the unbounded performance criterion with a not-applicable line (I5).

### Consider (Optional) - 3 items (all applied)

1. Record the removed-literal sweep (O1).
2. Define `cases_source.path` for a file outside the repository (O2).
3. Validate both `SKILL.md` files and regenerate the catalog (O3).

---

## Implementation Readiness Assessment

**Score:** 8/10

**Scoring Breakdown:**

- Template Compliance: 10/10
- Technical Accuracy: 7/10
- Implementation Clarity: 8/10
- Consistency: 8/10
- Risk Management: 9/10

**Confidence Level for Successful Implementation:** High

**Recommendation:** ✅ **READY TO IMPLEMENT**

**Justification:** There are no Critical issues, both predicted verdicts were reproduced by running the plan's own commands, and the five Important gaps were design statements, now written into the task.

---

## Next Steps

Task is ready for implementation. The developer should:

1. Follow the implementation plan phase by phase
2. Check off the progress tracking checkboxes
3. Run tests after each phase
4. Refer to the rollback plan if issues arise

---

## Review Metadata

- **Reviewer:** review-task (Claude, inside the develop-task pipeline)
- **Review Date:** 2026-12-14
- **Review Depth:** Standard
- **Task File:** docs/tasks/task.370.probe-closed-name-allow-lists/task.370.probe-closed-name-allow-lists.md
- **Architecture Docs Consulted:** via pre-pass B (docs/architecture/concepts/)
- **Review Duration:** not measured
