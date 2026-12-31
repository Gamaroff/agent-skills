# Definition of Done Verification

**Bug:** bug.27.lockctl-mkdir-not-atomic (general bug — `docs/bugs/bug.27.lockctl-mkdir-not-atomic`)
**Verification Started:** 2026-12-11T09:47Z
**PR:** [#1063](https://github.com/Gamaroff/agent-skills/pull/1063) → `develop`, head `d2da90aa33c3`
**Mode:** `/finalise --bug` — fix-evidence DoD for a bug report. A bug has no acceptance criteria, carries no Change Log (`document-change-log.md` §Exclusions), and closes through its own lifecycle in `develop-bug` Step 7 Part B; the story/task-shaped steps are skipped by the mode, not by judgement (see the skip table in `SKILL.md` § "What bug mode runs and skips"). Every check below was verified against disk in this run, not inherited.

---

## Step 1: QA Report Review

**QA Reports:** none — a bug directory carries no gate file; the develop-bug verify loop is the QA record: 8 cycles in the implementation report (`bug.27.implementation.1.lockctl-mkdir-not-atomic.md` §QA Iteration History), FAIL on cycles 1 to 6, stopped for the user's decision on 7, PASS on 8, with the bug file's `#### QA Verification` on the last iteration reading `✅ Fixed`. Cycles 6 to 8 are past the loop's limit of 5; the user approved each one.

**Not independently reviewed:** the fixes made after cycle 7 (CR7-1 to CR7-5) had the full suite and mutation checks but no code review, by the user's decision.

---

## Step 2: Fix Evidence (the bug's "acceptance criteria")

**Overall:** ✅ PASS
**PR:** #1063 (source: branch)
**PR diff:** source=merge-base base=bf0b7abcd22a head=d2da90aa33c3 files=13 excluded=10

#### Expected behaviour — "of N simultaneous `lockctl.sh take` calls for one run directory, exactly one exits 0 and the rest exit 10."

**Status:** ✅ PASS
- Code evidence: `scripts/remote-test/lockctl.sh:99` — only the process whose `ln` creates the `owner` file exits 0; the others exit 10 at line 100. `mkdir -p` at line 97 no longer decides who holds the lock.
- Test evidence: `tests/test-remote-runner.test.js:1224` — a stand-in `mkdir` that always succeeds, so the test does not depend on the host's `mkdir`. The second take must exit 10, and an eight-way race must give one 0 and seven 10s. It runs on every pull request through `npm test` (`.github/workflows/test.yml`).
- Executed evidence: the fast gate below includes both race tests, and the probe run in Step 3 covers a held lock with a `mkdir` that always succeeds.

#### Regression test fails without the fix, passes with it

**Status:** ✅ PASS
- `bug.27.lockctl-mkdir-not-atomic.md:144` records every new or adjusted test red before its change, except the no-temporary-file guard; line 145 lists the mutations, and line 392 covers iteration 8. This is a written record: the revert was not repeated in this pass.

#### The guard's stated scope matches its scanned scope

**Status:** ⚠️ NOT_APPLICABLE
- The change adds no test that scans a set of repository files.

#### Bundled copies match the source

**Status:** ✅ PASS
- `npm run bundle:check`: 129 skills checked, 0 problems.

#### Suite + lint green

**Status:** ✅ PASS
- `ci:fast` on the LAN server, with `CI=true`, on the code in `d2da90aa3`: 9,777 tests, 9,774 passed, 0 failed, 3 skipped.

### Documentation

- **Bug report fix record**: ✅ PASS — all 8 iterations carry an investigation and a fix record; the last has its QA Verification. The Resolution Summary is written at close, in Part B.
- **Status History**: ✅ PASS — every transition recorded.
- **Change Log**: ⚠️ NOT_APPLICABLE — bug reports carry `## Status History`, never a Change Log (`document-change-log.md` §Exclusions); count of `## Change Log` in the bug file = 0. ✅ as required.
- **Review report**: ✅ PASS — `bug.27.review.1.lockctl-mkdir-not-atomic.md` (READY TO FIX 9/10). The reviewer also wrote the bug report, so that review was not independent.
- **Implementation report**: ✅ PASS — `bug.27.implementation.1.lockctl-mkdir-not-atomic.md`; Pipeline Progress through Step 5–6, with verify-cycle entries.
- **Behaviour docs**: ✅ PASS — `docs/contributing/testing-remote.md:43`; the kernel wording is corrected in `develop-pipeline-hooks.md`, `develop-pipeline-pause.md` and `develop-pipeline-on-precompact.sh`.

### Advisory (not a gap)

- `docs/contributing/testing-remote.md:45` still says "A live run's lock is never removed". That is slightly stronger than the remaining window the bug report discloses (Step 3).
- `docs/contributing/testing-remote.md` does not say that `--prune-images` also refuses when one lock cannot be read (exit 40). It fails closed.

---

## Step 3: Security Review

**Story Type:** bug — two shell scripts that take, release and remove a run lock on the LAN test server
**Overall Security Status:** ✅ PASS

- **No secrets in version control**: ✅ PASS — `scripts/remote-test/run.sh:246`. The lock token is host, process id and time; it marks an owner and is not a credential.
- **TLS configured**: ⚠️ NOT_APPLICABLE — no TLS or certificate configuration changed.
- **Logs don't contain PII**: ✅ PASS — `scripts/remote-test/lockctl.sh:94`.
- **Arguments validated before any write or delete**: ✅ PASS — `scripts/remote-test/lockctl.sh:81`.
- **Security TODOs/FIXMEs**: ✅ PASS — none.
- **Dependency risk**: ⚠️ NOT_APPLICABLE — `package.json` is not in the diff.

### Probe Results

`boundary: true`
**Candidates executed:** 78 — **reproduced:** 0 — **escapes:** 0 — **refusals:** 0
**Not observed by this run:** what a target does with an accepted value (a remote shell, a spawned process) is not observed: an accepted hostile case counts as reproduced, a refused one as held. A clean count describes what the runner could see, not what a target does with a value it accepted.

✅ **The boundary held** — every candidate returned its expected verdict.

- Probe run by /finalise from the security agent's plan — 6 controls, record `bug.27.dod.1.security.run.json`
- Plan extracted from the agent's transcript (16,030 bytes, sha256 `a2ae0f52b993510efc601c7a4ced33d1e02454e6e22991c7bab0d50315615026`, reply `text`)
- Not covered by the probe, and covered by tests instead: the simultaneous-take race, a live lock with a readable owner file, and a token that does not match a readable owner file (`tests/test-remote-runner.test.js:1205`, `:1224`, `:1443`, `:1461`). `run.sh` was not probed, because its accepting path opens `ssh` to the LAN server.

### Recommendations for the owner

These are not security findings, and they do not count against the verdict above. Each is an input the work item's specification allows, which may be a risk.

- **Spec challenge:** `unlock`, when the lock changes hands between the last read of the owner file and its removal — allowed by `bug.27.lockctl-mkdir-not-atomic.md:195`. The remaining window is a few commands long and can still remove a live run's lock.

---

## Step 4: Compliance Review

**Overall Compliance Status:** ⚠️ NOT_APPLICABLE
**Applicable areas:** none — no user data, no UI, no persistence, no third-party service

---

## Step 4b: Docs & Changelog

**Overall Docs Status:** ✅ PASS (see Step 2 → Documentation). `CHANGELOG.md:9` — the entry under `## [Unreleased]` cites bug 27 and matches the code; the bug registry row flips to `closed` in Part B.

---

## Step 5: Acceptance Decision

**Decision:** ✅ ACCEPTED

- QA record: ✅ verify loop PASS (cycle 8; 5 in the loop's limit, 3 more approved by the user)
- Fix evidence: ✅ 4/4 applicable checks
- PR review: — no human review (the merge gate is the CI rollup on the PR head)
- Documentation: ✅
- Security: ✅
- Compliance: ⚠️ N/A
- **CI rollup on `d2da90aa33c3`:** SUCCESS over 6 distinct checks — `test`, `validate`, `link-check`, `secret-scan`, `shellcheck` and `PR into main comes from an allowed branch`, all SUCCESS
- Registry stage (7.4): bug 27's row `already` reads `ready-for-qa`, `already-staged`

**Outcome:** the fix meets every applicable Definition of Done criterion on a CI-green head. Accepted. One gap is known and disclosed: the `unlock` window under Recommendations for the owner.

---

## Verification Complete

**Final Status:** ✅ ACCEPTED
**Completion Time:** 2026-12-11T09:53Z
**CI reading 1:** SUCCESS @ `d2da90aa33c3be9aa534ed4edd57d6306f62c10d` (the acceptance decision — Step 6)
**CI reading 2:** taken on the acceptance commit after this file is committed and pushed; recorded on the PR canonical summary comment and in the implementation report (Step 7 publish boundary)

**Artifacts Generated:**

- ✅ This DoD summary (committed and pushed at 6a)
- ✅ Bug report: Status History row `DoD verified — bug.27.dod.1.lockctl-mkdir-not-atomic.md` (6a); Resolution Summary + `status: closed` are written by develop-bug Step 7 Part B, after this skill returns
- Outward side-effects — the PR canonical comment, the tracker comment and close, the board move — fire **after** this file is committed and pushed (Step 7 publish boundary); their outcomes are recorded on the PR canonical comment and in the implementation report, not here
- — Sprint Review summary: not generated — a bug fix is reported through its Resolution Summary and the registry, not a sprint-review artifact (bug mode skip)
- — Change Log row: not written — forbidden for a bug report (bug mode skip)
- — Task registry tick: `not-a-task` (a bug run; the bug registry / parent Bug Reports table is written in Part B)

**Next Steps:**

- develop-bug Step 7 Part B: Resolution Summary, `status: closed`, final Status History row, parent linkage / registry row
