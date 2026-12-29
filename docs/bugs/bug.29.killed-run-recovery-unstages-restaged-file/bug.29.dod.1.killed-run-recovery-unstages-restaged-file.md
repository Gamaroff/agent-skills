# Definition of Done Verification

**Bug:** bug.29.killed-run-recovery-unstages-restaged-file (general bug — `docs/bugs/bug.29.killed-run-recovery-unstages-restaged-file/`)
**Verification Started:** 2026-12-29T13:37Z
**PR:** [#1108](https://github.com/Gamaroff/agent-skills/pull/1108) → `develop`, head `6b0ebb3f8be4` (source: branch)
**Mode:** `/finalise --bug` — fix-evidence DoD for a bug report. Story/task-shaped steps are skipped by the mode (`rerun-scope`, `record-preflight`, `rerun-at-head`, `ac-agent`, `frontmatter-accepted`, `change-log-row`, `body-dod-section`, `sprint-review`).

---

## Step 1: QA Report Review

**QA Reports:** none — the develop-bug verify loop is the QA record: one cycle in `bug.29.implementation.1.killed-run-recovery.md` (§QA Iteration History), PASS, with the bug file's `#### QA Verification` reading `✅ Fixed`.

---

## Step 2: Fix Evidence (the bug's "acceptance criteria")

**Overall:** ⚠️ PARTIAL
**PR diff:** source=merge-base base=644688ea17b0 head=6b0ebb3f8be4 files=8 excluded=1

#### Expected behaviour — recovery returns only what the dead run left, or leaves the decision to the owner

**Status:** ✅ PASS
- Code evidence: `shared/resources/run-with-untracked-visible.sh:74-101` — `report_killed()` unstages nothing; it names each recorded file still staged as new and prints the command. Record name at line 104 carries a random suffix.

#### Regression test fails without the fix, passes with it

**Status:** ✅ PASS
- Test: `shared/resources/tests/run-with-untracked-visible.test.mjs:269`, runs on every pull request through `npm test`.
- Red record: 10 of 46 failing on the unfixed script (bug file, Testing). The revert was not re-run by this check.

#### The guard's stated scope matches its scanned scope

**Status:** ⚠️ NOT_APPLICABLE — the new tests are behavioural; no scan was added.

#### Bundled copies match the source

**Status:** ✅ PASS — `skills/qa-fix/references/run-with-untracked-visible.sh` is identical to the source apart from the generated header.

#### Suite + lint green

**Status:** ✅ PASS — full `ci:fast` on the LAN server: 10171 tests, 10168 pass, 0 fail.

### Documentation

- **Bug report fix record**: ✅ PASS — `bug-iterations` exited 0.
- **Status History**: ✅ PASS.
- **Change Log**: ⚠️ NOT_APPLICABLE — count of `## Change Log` in the bug file = 0, as required.
- **Review report**: ✅ PASS — `bug.29.review.1.fix-readiness.md` (READY TO FIX 10/10).
- **Behaviour docs**: ❌ FAIL (low) — `skills/qa-fix/SKILL.md:1072-1073` still says "the next run returns them and names each one". It contradicts the new paragraph at 1089-1091 and the code. The header comment at `shared/resources/run-with-untracked-visible.sh:29` ("the next run tries again") is stale in the same way.

---

## Step 3: Security Review

**Story Type:** bug — a shell wrapper that prints a command for the owner to paste
**Overall Security Status:** ❌ FAIL

- No hardcoded secrets introduced: ✅ PASS
- No new unsafe patterns: ✅ PASS — the script prints the command, quoted with `%q`, and does not run it.
- Security TODOs/FIXMEs: ✅ PASS
- Dependency risk: ⚠️ NOT_APPLICABLE

### Probe Results

- Probe run by /finalise from the security agent's plan — 2 control(s), record `docs/bugs/bug.29.killed-run-recovery-unstages-restaged-file/bug.29.dod.1.security.run.json`. Plan extracted from the agent's transcript (12292 bytes, sha256 `7561e5b1…d74713`).

**Candidates executed:** 46 — **reproduced:** 2

**Not observed by this run:** what a target does with an accepted value (a remote shell, a spawned process) is not observed: an accepted hostile case counts as reproduced, a refused one as held.

- `=ls` — expected **rejected**, got **accepted** (`0:cmd.zsh-equals-top@bash`, severity **medium**)
- `=ls` — expected **rejected**, got **accepted** (`0:cmd.zsh-equals-top@zsh`, severity **medium**; the same defect)

What it means: for a top-level path that starts with `=`, bash `%q` leaves the `=` bare. Pasted into zsh, `=ls` expands to `/usr/bin/ls`, git exits 128, and the file stays staged. Confirmed by hand in zsh; `./=ls` worked. The grader also noted, from reading and not from a run, that if the word resolves to an executable inside the work tree, the pasted command would unstage that file instead and exit 0.

No `deferrals.json` beside the bug, so nothing is deferred.

### Recommendations for the owner

These are not security findings and do not count against the verdict.

- **Spec challenge:** an untracked file nobody staged (for example a `.env` that is not ignored), left staged by a killed run — allowed by the bug file line 120. Recovery now changes nothing, so a later commit can include it if the notice is missed. A commit-time guard or a halt would close this.

---

## Step 4: Compliance Review

**Overall Compliance Status:** ⚠️ NOT_APPLICABLE
**Applicable areas:** none — no user data, payment data, health data or UI.

---

## Step 4b: Docs & Changelog

**Overall Docs Status:** ❌ FAIL (see Step 2 → Documentation).

- CHANGELOG: ✅ PASS — `CHANGELOG.md:72` cites bug 29 under `[Unreleased]`.
- API/type-specific docs: ❌ FAIL (low) — `skills/qa-fix/SKILL.md:1072`.
- README / architecture docs: ⚠️ NOT_APPLICABLE.

---

## Step 5: Acceptance Decision

**Decision:** ❌ GAPS IDENTIFIED

- QA record: ✅ verify loop PASS (cycle 1)
- Fix evidence: ⚠️ 1 documentation check failed
- PR review: — no human review (autonomous run)
- Documentation: ❌
- Security: ❌
- Compliance: ⚠️ N/A
- **CI reading 1 on `6b0ebb3f8be4`:** PENDING — `test` still in progress; link-check, validate, secret-scan, shellcheck and the branch check SUCCESS. The docs-only arm was not run: the decision does not turn on CI.
- Fix-and-recheck (Step 8a): not available — more than one section failed and a finding is medium.

**Outcome:**

- [ ] Security: the printed `git reset` command fails in zsh for a top-level path starting with `=` (`shared/resources/run-with-untracked-visible.sh:91-93`). Escape a leading `=` and add a zsh regression test.
- [ ] Docs: `skills/qa-fix/SKILL.md:1072-1073` still says the next run returns a killed run's files.
- [ ] Docs: the header comment at `shared/resources/run-with-untracked-visible.sh:29` says the next run tries again; then run `npm run bundle`.

---

## Verification Complete

**Final Status:** ❌ GAPS IDENTIFIED - NOT ACCEPTED
**Completion Time:** 2026-12-29T13:44Z
**Total Duration:** 7 minutes
**CI reading 1:** PENDING @ `6b0ebb3f8be4` (not accepted, so no reading 2 is taken)

**Artifacts Generated:**

- ✅ This DoD summary and the security probe record, plan and cases
- ✅ Bug report: Status History row `DoD incomplete`
- Skipped — bug mode (`sprint-review`, `change-log-row`, `body-dod-section`, `gaps-change-log-row`, `gaps-body-section`)

**Next Steps:**

- Close the three gaps. The first is a code change, so it re-enters the verify loop at Step 5:
  `bash .agents/skills/develop-bug/references/reenter-verify-after-finalise.sh docs/bugs/bug.29.killed-run-recovery-unstages-restaged-file docs/bugs/bug.29.killed-run-recovery-unstages-restaged-file/bug.29.implementation.1.killed-run-recovery.md`
