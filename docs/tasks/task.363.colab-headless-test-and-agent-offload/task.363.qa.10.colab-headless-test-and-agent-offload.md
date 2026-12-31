# QA Report: Task 363 - Headless Colab CLI test and agent offload route (test:colab)

**Task**: [Link to task document](./task.363.colab-headless-test-and-agent-offload.md)
**Gate File**: [task.363.gate.10.colab-headless-test-and-agent-offload.yml](./task.363.gate.10.colab-headless-test-and-agent-offload.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-11
**Gate Status**: PASS

---

## Executive Summary

The PR review sent the work back with five findings about the documents. All five are answered. No script and no test changed since gate 9, so its evidence stands. The new wording has four low faults of its own.

**Overall Assessment**: PASS
**Deployment Recommendation**: CONDITIONAL on green CI on the final commit

---

## Re-Review Context

| Finding | Status | Evidence |
| --- | --- | --- |
| PC-1 (the warm bootstrap was not timed) | ✅ FIXED | Criterion 9 below |
| PC-2 (the live runs predate the delivered runner) | ✅ FIXED | The summary says what the live runs cover |
| PC-3 (35 tests, the file has 62) | ✅ FIXED | Summary and PR body |
| PC-4 (`test:remote` called unchanged) | ✅ FIXED | Sections 5 and 7 and the PR body; two details are wrong, see C10-1 and C10-2 |
| PC-5 (changelog) | ✅ FIXED | `CHANGELOG.md`; one sentence is too broad, see C10-3 |
| T363-C9-1, T363-C9-2 | Carried | Known limits, in `## Deferred Work` |

No bug report is open.

---

## New Findings This Cycle

- **[low]** task document, section 5 — "it sent the tree with every ignored file in it" is not true of `.env`, `.secrets/` and `node_modules/` → say that they were always left out (T363-C10-1)
- **[low]** task document, section 5 — the changes came in QA cycles 2 to 4, not 2 and 3 → correct it (T363-C10-2)
- **[low]** `CHANGELOG.md:49` — some nested repositories are still sent → limit the sentence (T363-C10-3)
- **[low]** `docs/contributing/testing-remote.md:52` — the new paragraph repeats step 2 → remove it (T363-C10-4)

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists, status `ready-for-review`, all plan boxes ticked
- [x] Tests passing on the LAN server and on CI (CI on `f4cb5dcbe`, the pushed head)
- [x] Breaking changes: no flag or exit code; two changes to what `test:remote` sends are named in section 5
- [x] PR #1061 open to `develop`

### Review Methodology

Direct tools, plus one read-only subagent for the diff review. This is the last cycle in the budget.

- Diff review: code review, told to check each changed claim against its source, because every file in the scope is a document or a QA record. Reviewer time: 60 s (`duration_ms` 60061).
- Re-review scope: files changed since gate 9 (head 2a102882f4b0; 12 files) — default
- Safety re-probe: not triggered.
- CI on 30d707561477: head mismatch (PR head f4cb5dcbe28b). The fix commit is not pushed yet. All five checks passed on `f4cb5dcbe`, `test` included.
- Step 4b: not applicable — no runnable prose in the change set.
- Traceability: the task has no Success Criteria table; criteria are mapped below.

---

## Implementation Verification

All six phases PASS, as in [QA report 9](./task.363.qa.9.colab-headless-test-and-agent-offload.md). `git diff 2a102882f HEAD -- scripts tests package.json` is empty.

---

## Success Criteria Verification

Criteria 1 to 17 PASS on the evidence in QA report 9, which judged the same scripts and tests. Its acceptance runs, and their limits, are in its section "Acceptance runs". New evidence for two of them:

### Criterion 9: warm session, the bootstrap alone

`scripts/colab/bootstrap.sh` was fed on stdin to `bash -s` as root, as `run.sh` does it, in a throwaway container of the LAN server's test image:

```text
cold rc=0 ms=1872
warm1 rc=0 ms=17 | phase: bootstrap skipped (stamp valid)
warm2 rc=0 ms=16 | phase: bootstrap skipped (stamp valid)
warm3 rc=0 ms=17 | phase: bootstrap skipped (stamp valid)
warm4 rc=0 ms=18 | phase: bootstrap skipped (stamp valid)
warm5 rc=0 ms=23 | phase: bootstrap skipped (stamp valid)
no-stamp rc=0 ms=577 | phase: bootstrap
```

The target is under 2 s. The last line is the control: without the stamp, the full run happens. This times the script alone. It was not timed on a Colab VM, and no live run was made on this head.

### Criterion 12: the checks

`ci:fast` on the LAN server on the tree committed as this head: 9804 tests, 9801 pass, 0 fail, 3 skipped. `lint:shell` and `lint:secrets` exit 0.

criteria-drift: drift (base: reviewed-blob). Criterion #8 reworded, approved by the owner. Changelog: cites (task 363).

---

## Breaking Changes Validation

No flag, argument or exit code changes. `npm run test:remote` stops when git cannot list the ignored files, and no longer sends the files of an untracked clone, a worktree or a submodule, or any nested `.git`. The task, the changelog, the guide and the PR body say so.

---

## Issues Found

**Total Issues**: HIGH: 0, MEDIUM: 0, LOW: 4. The four are listed above. All are wording, and all came with the cycle 9 fixes.

---

## NFR Assessment

### Performance — PASS

The warm bootstrap skip is far under its target. `ci:fast` used about 23 of its 30 minutes on Colab, so that margin is thin.

### Reliability — PASS

No script changed since gate 9.

### Security — PASS

- **Evidence**: measured
- **Probes executed**: 50 (run record: `task.363.qa.10.security.run.json`), escaped: 0
- The argument guards hold.

### Maintainability — PASS

ShellCheck and the secret scan are clean.

---

## Code Review

**Boundary**: true (criteria signal: "refused", "is refused"). The `--run` and `--session` guards were probed through `run.sh` itself: 28 and 22 executions under bash and zsh, all as required.

**Correctness bugs (3)**. All anchors were checked: ok. QA confirmed each one in git.

- [low/high] task document line 205 → T363-C10-1. `origin/develop:scripts/remote-test/run.sh:336` excludes the three paths by name.
- [low/high] task document line 203 → T363-C10-2. Commit `2f73a63cc` (cycle 4) changed `--exclude=/.git` to `--exclude=.git`.
- [low/high] `CHANGELOG.md:49` → T363-C10-3. `testing-colab.md` line 59 lists what is still sent.

T363-C10-4 is QA's own finding.

**Cleanups**: none.

**Mutations**: none this cycle; no test or script changed.

---

## Regression Testing

The fast gate ran through `npm run test:remote` itself, and passed.

---

## Final Assessment

**Gate Status**: PASS
**Rationale**: no high and no medium finding; four low findings about wording, carried by id.
**Quality Score**: 100/100. The low findings do not lower it.
**Deployment Recommendation**: CONDITIONAL on green CI on the final commit
**Next Steps**: the PR review, then the final check, which reads CI.
