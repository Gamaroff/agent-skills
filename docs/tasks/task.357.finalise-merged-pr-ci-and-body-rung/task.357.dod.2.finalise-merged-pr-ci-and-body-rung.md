# Definition of Done Verification

**Story/Task:** task.357.finalise-merged-pr-ci-and-body-rung
**Verification Started:** 2026-12-08T13:06Z

> Run 2. Run 1 (`task.357.dod.1.…`) accepted on a head whose CI reading 2 failed: four test files hit `spawnSync git ENOBUFS` once `git ls-files` passed 1 MiB (bug 26). Bug 26's fix merged to develop as #1047 (`37284c5ad`). The branch was rebased onto it, which resolved one conflict in `evals/shared/tests/finalise-6c-head-read.test.mjs` by bounding the helper. This run judges the rebased head `b77f70953f84` afresh. Run 1's prior head is no longer an ancestor, so the re-run scope is `full`.

---

## Verification Results

_DoD results are appended below in 4 consolidated sections, written after the four agents completed._

---

## Step 2: Core Acceptance Criteria & PR Review

**Overall AC Status:** ✅ PASS
**PR Status:** OPEN (PR #1045)
**PR diff:** source=merge-base base=37284c5ada79 head=b77f70953f84 files=36 excluded=12
**PR Review Decision:** null (the repository requires no review)
**Re-run scope:** full (head-not-ancestor) — 6 re-judged, 0 carried
**AC YAML:** extracted from the agent's transcript (verified)

### Acceptance Criteria

#### #1: The body rung confirms the item's own merged PR when its merge commit is an ancestor of HEAD

**Status:** ✅ PASS

- Code evidence: `shared/resources/resolve-pr-number.sh:173`
- Test evidence: `shared/resources/tests/resolve-pr-number.test.mjs:252`
- Note: The merged arm (lines 173-195) accepts a PR only when all of these hold:
  - the state is MERGED;
  - the head branch is the item's own (`feature/<stem>` or `bugfix/<stem>`);
  - the merge commit is hash-shaped and resolves locally;
  - `git merge-base --is-ancestor` passes.
  
  Tests at lines 252, 263 and 274 cover a 40-character hash, a 12-character Bitbucket hash and a bug branch.

#### #2: The body rung refuses another item's merged PR, an unresolvable merge commit and an unreadable state

**Status:** ✅ PASS

- Code evidence: `shared/resources/resolve-pr-number.sh:186`
- Test evidence: `shared/resources/tests/resolve-pr-number.test.mjs:339`
- Note: The parametrised "body, merged: refused" cases cover:
  - another item's branch;
  - a merge commit that is not in the clone, or no merge commit at all;
  - six ref shapes that are not hashes;
  - CLOSED, DECLINED and an unreadable state;
  - an open PR on another branch.
  
  Every case asserts exit 1 and no source, under both shells.

#### #3: A story or task on a base branch takes the docs-branch route and never commits to the base

**Status:** ✅ PASS

- Code evidence: `skills/finalise/SKILL.md:2330`
- Test evidence: `shared/resources/tests/finalise-post-merge-bug-route.test.mjs:227`
- Note: The test runs the real 6a block for a task and for a story. It asserts the docs branch, the commit on it and that `origin/develop` is unchanged.

#### #4: On a merged PR, 6c reads the merge commit's CI on both forges and records the acceptance commit as not gated; NONE and FAILURE HALT

**Status:** ✅ PASS

- Code evidence: `skills/finalise/SKILL.md:2491`
- Test evidence: `evals/shared/tests/finalise-6c-head-read.test.mjs:253`
- Note: Poll merged mode is tested on GitHub (`finalise-ci-poll.test.mjs:431`) and Bitbucket (`:312`). NONE and FAILURE on the merge commit are pinned at `:330` and `:447`.

#### #5: On an open PR, 6c and the poll behave as before

**Status:** ✅ PASS

- Code evidence: `skills/finalise/SKILL.md:2560`
- Test evidence: `evals/shared/tests/finalise-6c-head-read.test.mjs:323`
- Note: The PR-head check, reading 1's floor and the docs-only engine are kept. The existing poll and head-check cases stay in the per-PR `npm test` lane.

#### #6: The bug-mode fix-evidence prompt runs no `gh pr view` and reads the caller's PR state and review decision

**Status:** ✅ PASS

- Code evidence: `shared/resources/finalise-dod-fix-evidence-prompt.md:47`
- Test evidence: `shared/resources/tests/finalise-dod-pr-state-inputs.test.mjs:35`

Every test citation runs on every pull request: `npm test` runs in `.github/workflows/test.yml`, which has no paths filter.

### Advisory (not a gap)

- **#4**: The criterion carries an appended evidence note that nobody has approved, and `criteria-drift.js` reports it as `appended`. It is judged an evidence note, not a relaxation. The note also says that no executed test drives the 6c merged arm to a HALT on NONE or FAILURE. The HALT is the decision table in SKILL.md, and the tests pin only the poll's result lines. Owner approval of the note would close this. It is the same advisory as run 1.
- **#4**: The PR canonical comment's HEAD_DESC override on a merged PR is not covered by a test. Only the shared wording of the reader and Step 7 is tested.

### Documentation

- **finalise SKILL.md updated (6a docs route for every kind, 6c merged arm, Step 3b bug dispatch)**: ✅ PASS — `skills/finalise/SKILL.md:2322`
- **CHANGELOG [Unreleased] entries for task 357**: ✅ PASS — `CHANGELOG.md:54`

**Agent summary:** All 6 success criteria are traced to code and to tests that run on every PR. #4 carries an unapproved appended evidence note, judged not to relax the criterion. PR #1045 is OPEN with no review decision.

> **Earlier reviews predate the rebase.** QA gate 3 (PASS, 100/100) and `task.357.pr-review.1.…` (APPROVE) reviewed the diff before the rebase. The rebase added develop's changes. Its one conflict resolution added `maxBuffer` to the helper in `evals/shared/tests/finalise-6c-head-read.test.mjs`. This run re-judged every criterion on the rebased head.

---

## Step 3: Security Review

**Story Type:** task
**Overall Security Status:** ✅ PASS

### No hardcoded secrets introduced (task/infrastructure)

**Status:** ✅ PASS
- Evidence: `shared/resources/finalise-ci-poll.sh:158`
- Note: The added lines contain no credential literals. The Bitbucket merge-commit status read uses the credential `pr_read` resolves.

### No new unsafe patterns (eval/exec/shell.run)

**Status:** ✅ PASS
- Evidence: `shared/resources/finalise-ci-poll.sh:105`
- Note: The commit reaches the URL and the `gh` argument only after a whole-value check for 7-40 lowercase hex characters (lines 37-42). The resolver checks the hash shape before `git rev-parse`.

### TLS configured (infrastructure)

**Status:** ✅ PASS
- Evidence: `shared/resources/pr-read.sh:66`

### Logs don't contain PII (infrastructure)

**Status:** ⚠️ NOT_APPLICABLE
- No citation found
- Note: The new messages print only PR numbers, branch names and commit hashes.

### General Security

- **security TODOs/FIXMEs**: ✅ PASS
- **dependency risk**: ⚠️ NOT_APPLICABLE — `package.json` is unchanged

### Probe Results

**Plan:** extracted from the agent's transcript (4,461 bytes, sha256 `779cfc48abdf…`, reply `text`). The plan targets `shell-fn:shared/resources/pr-read.sh#pr_read_merge_commit_ok` with 15 cases: 12 hostile and 3 legitimate. dod.1's plan would also have been reusable (`reusable`), but this run's plan corrects three `spec_ref`s, so it was run fresh.
**Record:** `task.357.dod.2.security.run.json`; cases `task.357.dod.2.security.cases.json`; plan `task.357.dod.2.security.plan.json`

**Candidates executed:** 30 — **reproduced:** 0

✅ **The boundary held** — every candidate returned its expected verdict. Escapes: 0. Refusals: none.

**Not probed:** the `finalise-ci-poll.sh --commit` guard. It has the same 7-40 lowercase-hex shape, but a single-input probe cannot test it fairly: the script also exits 2 when `EXPECTED_HEAD` differs from `--commit`. Its unit tests cover it (six refused shapes, mutation-proven).

**Agent summary:** The boundary rule fired on criteria vocabulary ("never") and a self-declared refusal ("refuses"). The new predicate `pr_read_merge_commit_ok` was probed in the `shell-fn:` form. The checklist found no secrets, unsafe patterns, security TODOs or dependency changes.

---

## Step 4: Compliance Review

**Overall Compliance Status:** ⚠️ NOT_APPLICABLE
**Applicable areas:** None — NOT_APPLICABLE

### GDPR: Data minimization

**Status:** ⚠️ NOT_APPLICABLE
- No citation found
- Note: Internal tooling only. No data collection, accounts or PII fields.

### PCI-DSS: No raw card data stored

**Status:** ⚠️ NOT_APPLICABLE
- No citation found

### WCAG: ARIA labels

**Status:** ⚠️ NOT_APPLICABLE
- No citation found
- Note: No UI changes.

### HIPAA: PHI fields encrypted

**Status:** ⚠️ NOT_APPLICABLE
- No citation found

**Agent summary:** No compliance area applies. This is an internal change to /finalise and its CI-poll and PR-resolver scripts.

---

## Step 4b: Docs & Changelog

**Overall Docs Status:** ✅ PASS

### CHANGELOG.md updated

**Status:** ✅ PASS
- Evidence: `CHANGELOG.md:9`
- Note: There is an Added entry at lines 9-20 and a Changed entry at lines 54-59. Both cite (task 357).

### API/type-specific docs updated

**Status:** ✅ PASS
- Evidence: `skills/finalise/SKILL.md:2603`
- Note: The SKILL.md hunks change the body only, so the skill catalog needs no regeneration. The fix-evidence prompt takes `<PR_STATE>` and `<PR_REVIEW_DECISION>`. The bundled copies are updated.

### README / architecture docs updated

**Status:** ⚠️ NOT_APPLICABLE
- No citation found
- Note: The change is internal /finalise step behaviour. It adds no public API, configuration or CLI change.

**Agent summary:** The CHANGELOG has the task 357 entries, and the finalise SKILL.md and the fix-evidence prompt document the merged-PR arms. README is not applicable.

---

## Step 5: Acceptance Decision

**Decision:** ✅ ACCEPTED

- Acceptance criteria: ✅ 6/6. Re-run scope full (head-not-ancestor); the AC record `task.357.dod.2.ac.json` is verified.
- Tests & PR: the review decision is `null` (the repository requires none). This is satisfied by `task.357.pr-review.1.finalise-merged-pr-ci-and-body-rung.md`, verdict APPROVE, which reviewed the pre-rebase diff.
- QA gate: ✅ PASS (`task.357.gate.3.…`, 100/100), also pre-rebase.
- Docs ✅ · Security ✅ (probe: 30 executed, 0 reproduced) · Compliance ⚠️ N/A
- **CI rollup on `b77f70953f84`:** PR-into-main branch policy, link-check, secret-scan, shellcheck, test and validate are all SUCCESS. Rollup `SUCCESS` over 6 checks. The tree's `git ls-files` output is over 1 MiB (1,049,078 bytes), so this run also exercises bug 26's fix.

---

## Verification Complete

**Final Status:** ✅ ACCEPTED
**Completion Time:** 2026-12-08T13:13Z
**Total Duration:** 7 minutes
**CI reading 1:** SUCCESS @ `b77f70953f84` (the acceptance decision — Step 6)
**CI reading 2:** taken on the acceptance commit after this file is committed and pushed; recorded on the PR canonical summary comment and in the implementation report (Step 7 publish boundary)

**Artifacts Generated:**

- ✅ Task document: a run-2 DoD section was added, and run 1's section is retitled as historical
- ✅ Change Log row 1.4 (finalise)
- ✅ Task registry: `already` (the row was ticked in run 1)
- ✅ Sprint Review summary updated with a run-2 note
- ✅ Security probe record `task.357.dod.2.security.run.json`, plus its cases and plan files
- Outward side-effects (the PR canonical comment, the tracker comment and close, the board move) fire **after** this file is committed and pushed (Step 7 publish boundary). Their outcomes are recorded on the PR canonical comment and in the implementation report.

**Next Steps:**

- The task is ready to merge (develop-next).
