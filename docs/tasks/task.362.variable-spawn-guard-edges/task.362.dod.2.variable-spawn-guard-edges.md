# Definition of Done Verification

**Story/Task:** task.362.variable-spawn-guard-edges
**Verification Started:** 2026-12-15T20:06Z

---

## Verification Results

_DoD results will be appended here in 4 consolidated sections after parallel agent completion._

---

## Step 1: QA Report Review ✅

**QA Report:** `task.362.qa.3.variable-spawn-guard-edges.md`
**Gate File:** `task.362.gate.3.variable-spawn-guard-edges.yml`
**Gate Status:** ✅ PASS — **Quality Score:** 100/100, `top_issues: []`
**PR review (5c):** `task.362.pr-review.2.variable-spawn-guard-edges.md` — ✅ APPROVE (two low doc findings, both fixed and carried into this acceptance commit)
**Context:** re-run after DoD run 1 (`task.362.dod.1.variable-spawn-guard-edges.md`) found gaps #4 and #8. Both were fixed in 2816987a5 and re-gated in QA cycle 3.
**Record criteria:** ok — 1 record criterion (#4), its record is in the committed qa.3 report (mutation table, lines 87-101).
**Re-run at head:** not-configured.

---

## Step 2: Core Acceptance Criteria & PR Review

**Overall AC Status:** ✅ PASS
**PR:** #1084 (source: branch) — OPEN
**PR diff:** source=merge-base base=ed587fd7aead head=b1e329418639 files=19 excluded=0
**PR Review Decision:** null (no review required). Satisfied by `task.362.pr-review.2.variable-spawn-guard-edges.md`, verdict APPROVE.
**Re-run scope:** scoped (prior-record) — 5 re-judged, 3 carried
**AC YAML:** extracted from the agent's transcript (12421 bytes, sha256 92941b9d…), verified

### Acceptance Criteria

#### #1: Interpolated template command with no bound flagged; bounded form not

**Status:** ✅ PASS

- Code evidence: `shared/resources/tests/git-output-bounded.test.mjs:461`
- Test evidence: `shared/resources/tests/git-output-bounded.test.mjs:1039`

#### #2: Second top-level object argument reads as unbounded and not exempt

**Status:** ✅ PASS

- Code evidence: `shared/resources/tests/git-output-bounded.test.mjs:713`
- Test evidence: `shared/resources/tests/git-output-bounded.test.mjs:1121`
- Note: met by the position reader that replaced the `objects.length > 1` rule in QA cycle 1 (T362-CR-1); see the superseded note under the Phase 2 step.

#### #3: Two card-summary calls carry literal maxBuffer; live-tree scan flags nothing

**Status:** ✅ PASS

- Code evidence: `shared/resources/tests/jira-sync-card-summary.test.mjs:945`
- Test evidence: `shared/resources/tests/git-output-bounded.test.mjs:1232`

#### #4: Each new or replaced calibration case red when reverted, recorded

**Status:** ✅ PASS (was ❌ in dod.1)

- Code evidence: `docs/tasks/task.362.variable-spawn-guard-edges/task.362.qa.3.variable-spawn-guard-edges.md:87`
- Test evidence: `NOT_APPLICABLE: process criterion`
- Note: all 16 re-check members map to a per-case `test()` and a qa.3 mutation row. The nested-template case (old line 1034) was removed with a recorded reason (test file :1016, qa.3:103): it could never go red.

#### #5: Every stdio case fails when ignoresStdio reverted to text match

**Status:** ✅ PASS (carried from the prior run)

- Code evidence: `docs/tasks/task.362.variable-spawn-guard-edges/task.362.qa.1.variable-spawn-guard-edges.md:97`

#### #6: bundle:check clean; prettier --check clean on two .mjs files

**Status:** ✅ PASS (carried from the prior run)

- Code evidence: `docs/tasks/task.362.variable-spawn-guard-edges/task.362.qa.1.variable-spawn-guard-edges.md:78`
- Test evidence: `.github/workflows/validate.yml:128`

#### #7: CHANGELOG [Unreleased] cites (task 362)

**Status:** ✅ PASS (carried from the prior run)

- Code evidence: `CHANGELOG.md:24`

#### #8: Guard header states what it covers and what it leaves out

**Status:** ✅ PASS (was ❌ in dod.1)

- Code evidence: `shared/resources/tests/git-output-bounded.test.mjs:33`
- Note: the NOT-covered note now names the backtick `git` argv shape `execFileSync(\`git\`, ["ls-files"])` (T362-CR-3).

### Advisory (not a gap)

- **#4**: The Risk Assessment still said the calibration included a nested case. **Fixed in this run.** The line now records why the case was dropped, and that T362-CR-4 (a fail-safe false red) is still open. criteria-drift: clean.
- **#5**: The stdio rows "exemption after variable options" and "exemption in a fourth argument" are mutation-proven only under the options-position revert (O1). No per-case record under the text-match revert exists. This is the same observation as dod.1.

### Documentation

- **Guard header updated for template literals, the options position and uncovered shapes**: ✅ PASS — `shared/resources/tests/git-output-bounded.test.mjs:29`

**Agent summary:** Scoped re-run: #1-#3 are re-cited after the per-case split. In #4, all 16 re-check members map to a per-case test and a qa.3 mutation row. #8's header now names the backtick git argv shape. #5-#7 are carried.

---

## Step 3: Security Review

**Story Type:** task
**Overall Security Status:** ✅ PASS (owner override recorded, see Probe Results)

### No hardcoded secrets introduced

**Status:** ✅ PASS
- Evidence: `shared/resources/tests/jira-sync-card-summary.test.mjs:945`

### No new unsafe patterns

**Status:** ✅ PASS
- Evidence: `shared/resources/tests/git-output-bounded.test.mjs:474`
- Note: every `.exec(` hit is `RegExp.prototype.exec`. The PR adds no process call.

### General Security

- **security TODOs/FIXMEs**: ✅ PASS
- **dependency risk**: ⚠️ NOT_APPLICABLE — package.json unchanged

### Probe Results

**Candidates executed:** 6 — **reproduced (engine):** 3

**Not observed by this run:** what a target does with an accepted value (a remote shell, a spawned process) is not observed; an accepted hostile case counts as reproduced, a refused one as held. A clean count describes what the runner could see, not what a target does with a value it accepted.

- `execSync(\`ls ${dir}/docs\`, { encoding: "utf8" });` — expected **refused (flagged)**, engine scored **accepted**
- `spawnSync(cmd, args, { encoding: "utf8" }, { maxBuffer: 1 << 28 });` — expected **refused (flagged)**, engine scored **accepted**
- `spawnSync(cmd, args, { encoding: "utf8" }, { stdio: "ignore" });` — expected **refused (flagged)**, engine scored **accepted**

**Owner override (approved by the owner before this run, and applied the same way as dod.1):** `unboundedVariableSpawns` returns an array of offenders. The engine's JS form scores any array as "accepted" and has no length-based scoring, so it reports every hostile case as reproduced whatever the scanner decides. A direct call at this head gives the correct verdicts. This is evidence for the override, labelled as such, and not a closure:

| Case | Direction | Offenders (direct call) |
| --- | --- | --- |
| t362-template-interp-unbounded | hostile | 1 (flagged ✅) |
| t362-template-interp-bounded | legitimate | 0 (clean ✅) |
| t362-second-object-bound | hostile | 1 (flagged ✅) |
| t362-second-object-stdio | hostile | 1 (flagged ✅) |
| t362-template-no-interp | legitimate | 0 (clean ✅) |
| t362-git-template-execsync | legitimate | 0 (clean ✅) |

Item 3a (spec check): every inline case carries a `spec_ref` (task lines 75/191/192, re-pointed after this run's doc edits shifted the lines). Each verdict matches its line, so no spec question is raised.

- Probe run by /finalise from the security agent's plan — 1 control(s), record `docs/tasks/task.362.variable-spawn-guard-edges/task.362.dod.2.security.run.json`. The plan was extracted from the agent's transcript (3294 bytes, sha256 d2d5d154…). The dod.1 plan was not reused because its cases file's `spec_ref` lines were stale.

### Recommendations for the owner

These are not security findings and do not count against the verdict above.

- **Spec challenge:** `execFileSync(\`git\`, ["ls-files"], { cwd });` — allowed by `task.362.variable-spawn-guard-edges.md:75`. A backtick-quoted `git` with no interpolation passes both scans, because `ARGV_CALL` reads only a quoted `"git"`. The header now admits the gap (T362-CR-3). The owner may want `ARGV_CALL` to accept a backtick `git` with no interpolation.

**Agent summary:** Hygiene checks pass for this test-only guard change. Boundary is true: `unboundedVariableSpawns` is an exported classifier whose non-empty result fails CI. The scanner code is byte-identical to dod.1's, and the engine scoring mismatch is the known one.

---

## Step 4: Compliance Review

**Overall Compliance Status:** ⚠️ NOT_APPLICABLE
**Applicable areas:** None — NOT_APPLICABLE

**Agent summary:** No compliance area applies. This is an internal test-suite refactor with no personal data, payments, UI or health data.

---

## Step 4b: Docs & Changelog

**Overall Docs Status:** ✅ PASS

### CHANGELOG.md updated

**Status:** ✅ PASS
- Evidence: `CHANGELOG.md:24`

### API/type-specific docs updated

**Status:** ✅ PASS
- Evidence: `shared/resources/tests/git-output-bounded.test.mjs:33`

### README / architecture docs updated

**Status:** ⚠️ NOT_APPLICABLE

**Agent summary:** The CHANGELOG entry is present (task 362). The guard's header notes are updated. No SKILL.md, catalog or README change was needed.

---

## Step 5: Acceptance Decision

**Decision:** ✅ ACCEPTED

**Summary:**

- QA Report: ✅ PASS (Quality Score: 100/100, gate 3, no open findings)
- Acceptance Criteria: ✅ 8/8 (5 re-judged, 3 carried; dod.1 gaps #4 and #8 closed)
- PR Review & Tests: ✅ pr-review.2 APPROVE (no host review required)
- CI reading 1: SUCCESS @ `b1e32941863938749fb57c4f6a0d9a57211799c7` (6 checks: test, validate, link-check, shellcheck, secret-scan, branch rule)
- Documentation: ✅ PASS
- Security Review: ✅ PASS (owner override for the engine's array-scoring artefact, direct-call evidence above)
- Compliance Review: ⚠️ NOT_APPLICABLE

**Outcome:** Task meets all Definition of Done criteria and is ready for acceptance.

---

## Verification Complete

**Final Status:** ✅ ACCEPTED
**Completion Time:** 2026-12-15T20:14Z
**Total Duration:** 8 minutes
**CI reading 1:** SUCCESS @ `b1e32941863938749fb57c4f6a0d9a57211799c7` (the acceptance decision — Step 6)
**CI reading 2:** taken on the acceptance commit after this file is committed and pushed; recorded on the PR canonical summary comment and in the implementation report (Step 7 publish boundary)

**Artifacts Generated:**

- ✅ Task document updated: `status: accepted`, the Change Log acceptance row, and the DoD section
- ✅ Sprint Review summary created
- The outward side-effects (the PR canonical comment, the tracker comment and close, the board move) fire **after** this file is committed and pushed (the Step 7 publish boundary). Their outcomes are recorded on the PR canonical comment and in the implementation report's Decisions Log, not here.

**Next Steps:**

- Task is ready for Sprint Review
- No further action required
