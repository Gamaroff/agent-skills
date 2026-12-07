# Definition of Done Verification

**Story/Task:** task.351.finalise-gaps-from-consumer-run
**Verification Started:** 2026-12-07T12:22Z

---

## Verification Results

**Preconditions (Step 0b):** ok — PR #1039 OPEN, gate PASS, PR review APPROVE.

---

## Step 1: QA Report Review ✅

**QA Report:** `task.351.qa.1.finalise-gaps-from-consumer-run.md`
**Gate File:** `task.351.gate.1.finalise-gaps-from-consumer-run.yml`
**Gate Status:** ✅ PASS — **Quality Score:** 100/100
**NFR (from QA):** security PASS (measured, 9 probes, 0 escaped), performance PASS (median ratio 1.046), reliability PASS, maintainability PASS
**Immediate Actions from QA:** none. **Future:** CR-1 (fetch base before the merge-commit lookup; task 357), CR-2 (`isJsEntry` helper)
**PR review (5c):** `task.351.pr-review.1.finalise-gaps-from-consumer-run.md` — APPROVE, 0 findings
**Record criteria preflight:** #5 `ok` (record confirmed in the QA report, line 80–100); #1, #12 `no-location` (test- and doc-graded criteria, no record needed)
**Re-run at head:** `not-configured`

---

## Step 2: Core Acceptance Criteria & PR Review

**Overall AC Status:** ❌ FAIL (merged `PARTIAL`: 9 PASS, 1 FAIL, 2 DEFERRED-CI)
**PR Status:** OPEN (PR #1039, source: branch)
**PR diff:** source=merge-base base=b9eed308eb52 head=ad69619d7921 files=32 excluded=29
**PR Review Decision:** null — no review required; satisfied by the Step 5c report `task.351.pr-review.1.finalise-gaps-from-consumer-run.md` (APPROVE)
**Re-run scope:** full (no-prior-record) — 12 re-judged, 0 carried
**AC YAML:** extracted from the agent's transcript (verified, sha256 `6ff4e564b6ee`)
**CI-state criteria:** #7, #8 → DEFERRED-CI (CI reading 1: PENDING @ `ad69619d7921`, the `test` lane in progress) — AC_OVERALL re-folded: PARTIAL

### Acceptance Criteria

- **#1** ✅ PASS — bounded git reads past 1 MiB: `shared/resources/finalise-rerun-scope.js:264`; test `shared/resources/tests/git-output-bounded.test.mjs:83`, `:124`, guard `:280`
- **#2** ✅ PASS — compliance deferral reads Deferred, never PASS: `skills/finalise/SKILL.md:1076`; test `shared/resources/tests/finalise-deferral-match-compliance.test.mjs:126`
- **#3** ✅ PASS — no false overblock on a `string | null` predicate: `shared/resources/security-probe.mjs:523`; test `shared/resources/tests/security-probe.test.mjs:4664`
- **#4** ✅ PASS — `/finalise` on Bitbucket without `gh`: `skills/finalise/SKILL.md:232`; test `evals/shared/tests/finalise-preconditions.test.mjs:519`
- **#5** ✅ PASS — median per-pair ratio 1.046 ≤ 1.10, measured at `8650ed0a0` (tree-equivalent to head); QA report line 99
- **#6** ✅ PASS — no curl on GitHub: `evals/shared/tests/finalise-preconditions.test.mjs:556`
- **#7** ⏳ DEFERRED-CI — `npm test` / `ci:fast`: graded from CI (`test` lane pending at this reading)
- **#8** ⏳ DEFERRED-CI — `bundle --check`: graded from CI (`validate` lane)
- **#9** ❌ FAIL (medium) — "Every new test is mutation-proved": of 22 new `test()` cases plus 5 `pr-read.test.sh` §8b checks, only the criteria-drift >1 MiB case, the `--refusal non-null` empty-string case and the finalise-diff merged-Bitbucket group have a committed mutation record naming the test that went red. About 17 have no recorded mutant, or a recorded revert that does not name its red test (security-probe `:4664`, `:4687`, `:4701`, `:4750`, `:4794`, `:4809`, `:4826`; finalise-diff `:351`, `:382`, `:406`, `:430`; finalise-preconditions `:556`; finalise-6c-head-read 6c Bitbucket, GitHub and failed-read cases, Step 3a cases; `pr-read.test.sh` §8b)
- **#10** ✅ PASS — no consumer action beyond `--update`: `docs/reference/configuration.md:305`; `security-probe.test.mjs:4750`
- **#11** ✅ PASS — CHANGELOG `[Unreleased]` entries for all four phases: `CHANGELOG.md:9`, `:18`, `:80`, `:87`
- **#12** ✅ PASS — deferral key documented: `docs/reference/configuration.md:305`

### Advisory (not a gap)

None.

### Documentation

- **finalise SKILL.md updated where behaviour changed**: ✅ PASS — `skills/finalise/SKILL.md:232`
- **Configuration reference documents the compliance deferral key**: ✅ PASS — `docs/reference/configuration.md:305`
- **Probe flags documented**: ✅ PASS — `shared/resources/security-probe.mjs:98`

**Agent summary:** 10 of 12 graded: 9 PASS, 1 FAIL (#9, medium). #7 and #8 wait on CI.

---

## Step 3: Security Review

**Story Type:** task
**Overall Security Status:** ✅ PASS

### No hardcoded secrets introduced

**Status:** ✅ PASS
- Evidence: `shared/resources/pr-read.sh:66` (credentials stay in `BB_CURL_AUTH`)

### No new unsafe patterns

**Status:** ✅ PASS
- Evidence: `shared/resources/finalise-diff.sh:115`, `:177` (quoted prefix match on the forge head)

### Inferred domain: probe-engine adapter + forge read

**Status:** ✅ PASS
- Evidence: `shared/resources/security-probe.mjs:508`, `:524` (`__proto__` kept an own key; `""` counts as a refusal under `non-null`)

### General Security

- **security TODOs/FIXMEs**: ✅ PASS
- **dependency risk**: ⚠️ NOT_APPLICABLE — `package.json` unchanged

### Probe Results

**Candidates executed:** 9 — **reproduced:** 0

**Not observed by this run:** what a target does with an accepted value (a remote shell, a spawned process) is not observed: an accepted hostile case counts as reproduced, a refused one as held. A clean count describes what the runner could see, not what a target does with a value it accepted.

✅ **The boundary held** — every candidate returned its expected verdict.

- Probe run by /finalise from the security agent's plan — 1 control (`payload-key` sink, `payload-key-control.mjs#offendingKey`, `--refusal non-null --input-shape object-key`), record `task.351.dod.1.security.run.json`. Plan extracted from the agent's transcript (223 bytes, sha256 `989c1667e88a`, reply `text`).
- The finalise-diff.sh merge-commit arm is not probed: no committed fake-forge fixture models its state; its fail-closed claim rests on `shared/resources/tests/finalise-diff.test.mjs:293-430`.

**Agent summary:** Boundary is Phase 3's verdict-direction and argument-shape adapter; re-probed and held. No secrets, unsafe exec, security TODOs or dependency changes.

---

## Step 4: Compliance Review

**Overall Compliance Status:** ⚠️ NOT_APPLICABLE
**Applicable areas:** None — NOT_APPLICABLE

**Agent summary:** Internal skill tooling only; no personal data, payments, UI or PHI.

---

## Step 4b: Docs & Changelog

**Overall Docs Status:** ✅ PASS

### CHANGELOG.md updated

**Status:** ✅ PASS
- Evidence: `CHANGELOG.md:9` (phase 3), `:18` (phase 4), `:80` (phase 1), `:87` (phase 2)

### API/type-specific docs updated

**Status:** ✅ PASS
- Evidence: `shared/resources/probe-boundary-rule.md:109`, `shared/resources/security-input-corpus.md:425`, `docs/reference/configuration.md:305`

### README / architecture docs updated

**Status:** ⚠️ NOT_APPLICABLE

**Agent summary:** CHANGELOG cites all four phases; flags, sink and deferral key documented.

---

## Step 5: Acceptance Decision

**Decision:** ❌ NOT ACCEPTED - GAPS IDENTIFIED

**Summary:**

- QA Report: ✅ PASS (Quality Score: 100/100)
- Acceptance Criteria: ❌ 9/12 PASS, 1 FAIL (#9), 2 DEFERRED-CI (#7, #8)
- PR Review & Tests: ✅ 5c review APPROVE (no host review required)
- Documentation: ✅ PASS
- Security Review: ✅ PASS (probe boundary held, 9 executed)
- Compliance Review: ⚠️ NOT_APPLICABLE
- CI reading 1: PENDING @ `ad69619d7921ebc16216d963c35d68a5e8a1f858` (`test` in progress; link-check, secret-scan, shellcheck, validate SUCCESS)

**Blocking Issues:**

1. #9 (medium): about 17 new tests have no committed mutation record naming the test that went red. Fix-and-recheck (Step 8a) does not apply: the finding is medium, not low.

**Not blocking, pending:** #7 and #8 are graded from CI on the next run.

**Outcome:** Task does NOT meet Definition of Done. Mutation-prove each listed test (a mutant per test, the red test named) and record it in a committed artifact; a test that will not go red is a test defect and re-enters QA.

---

## Verification Complete

**Final Status:** ❌ GAPS IDENTIFIED - NOT ACCEPTED

**Completion Time:** 2026-12-07T12:29Z
**Total Duration:** 7 minutes

**Blocking Issues Summary:**

1. #9: about 17 new tests lack a committed per-test mutation record

**Estimated Effort to Close Gaps:** Medium (1-2 hours): one mutant per test, red test named, recorded

**Artifacts Generated:**

- ✅ Gap report added to task document
- ✅ PR comment posted

**Next Steps:**

- Mutation-prove each test listed under #9 and record the red test by name
- A gap closed by changing code re-enters QA before this verification re-runs; a recording-only fix re-runs it directly
- Re-run /finalise: the next run carries the 9 passes and re-judges #9, #7 and #8
