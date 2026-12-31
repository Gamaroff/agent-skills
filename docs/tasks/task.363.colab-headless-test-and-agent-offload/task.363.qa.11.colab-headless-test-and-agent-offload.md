# QA Report: Task 363 - Headless Colab CLI test and agent offload route (test:colab)

**Task**: [Link to task document](./task.363.colab-headless-test-and-agent-offload.md)
**Gate File**: [task.363.gate.11.colab-headless-test-and-agent-offload.yml](./task.363.gate.11.colab-headless-test-and-agent-offload.yml)
**QA Engineer**: QA Engineer
**Review Date**: 2026-12-11
**Gate Status**: PASS

---

## Executive Summary

The second PR review asked for one thing no test could give: proof on live Colab that the runner stops its VM by endpoint. That run was made and passed. The four wording findings of gate 10 are fixed. No script and no test changed since gate 9.

**Overall Assessment**: PASS
**Deployment Recommendation**: CONDITIONAL on green CI on the final commit

---

## Re-Review Context

| Finding | Status | Evidence |
| --- | --- | --- |
| PC-1 of PR review 2 (stop by endpoint never shown live) | ✅ FIXED | Live run 5, below |
| PC-2 and PC-3 of PR review 2 (wording) | ✅ FIXED | Commit `b8e3f89d8` |
| T363-C10-1 to T363-C10-4 (wording) | ✅ FIXED | Commit `b8e3f89d8`: task document sections 5 and 7, `CHANGELOG.md`, `testing-remote.md` |
| T363-C9-1, T363-C9-2 | Carried | Known limits, in `## Deferred Work` |

No bug report is open.

---

## New Findings This Cycle

None that stays open. The scope was the ten documents and QA records changed since gate 10, checked against the scripts, both runner test files, both testing guides and git history. The reviewer raised two low points about the task document as committed. The commit that holds this report closes both; see Code Review.

---

## Testing Scope

### Prerequisites Verified

- [x] Task document exists, status `ready-for-review`, all plan boxes ticked
- [x] Tests passing on the LAN server (this tree) and on CI (`fefa1e4e9`, the pushed head)
- [x] Breaking changes: no flag or exit code; two changes to what `test:remote` sends are named in section 5
- [x] PR #1061 open to `develop`

### Review Methodology

Direct tools, plus one read-only subagent for the diff review. This is the last cycle in the budget.

- Diff review: code review, told to check each changed claim against its source, because every file in the scope is a document or a QA record. Reviewer time: 70 s (`duration_ms` 70454).
- Re-review scope: files changed since gate 10 (head 30d707561477; 10 files) — default
- Safety re-probe: not triggered.
- CI on b8e3f89d8a5b: head mismatch (PR head fefa1e4e9888). The fix commit is not pushed yet. All five checks passed on `fefa1e4e9`, `test` included.
- Step 4b: not applicable — no runnable prose in the change set.
- Traceability: the task has no Success Criteria table; criteria are mapped below.

---

## Implementation Verification

All six phases PASS, as in [QA report 9](./task.363.qa.9.colab-headless-test-and-agent-offload.md). `git diff 2a102882f HEAD -- scripts tests package.json` is empty.

---

## Success Criteria Verification

Criteria 1 to 17 PASS on the evidence in QA report 9, which judged the same scripts and tests, and on the timing in [QA report 10](./task.363.qa.10.colab-headless-test-and-agent-offload.md) for criterion 9. New evidence:

### Live run 5: the VM is stopped by its endpoint

`npm run test:colab -- --run validate:all`, made with the owner's go-ahead from a clean tree at `fefa1e4e9`, which has the same scripts as this head. 16:58:03Z to 17:00:56Z, exit 0, 129 skills passed, 0 failed. The only stop the runner sent was `colab stop -s` with the VM's endpoint. Colab listed no active session before the run, 3 s after it, and again at 17:01:04Z. The record is in the implementation report, "Acceptance Runs", run 5.

It covers a plain run. A lost session, a replacement VM, the VM lock and an interrupt were tested without Colab only, and the run used `validate:all`, not `ci:fast`.

### Criterion 12: the checks

`ci:fast` on the LAN server on the tree committed as this head: 9804 tests, 9801 pass, 0 fail, 3 skipped. `lint:shell` and `lint:secrets` exit 0.

criteria-drift: drift (base: reviewed-blob). Criterion #8 reworded, approved by the owner. Changelog: cites (task 363).

---

## Breaking Changes Validation

Unchanged since gate 10, with the wording corrected. No flag, argument or exit code changes. `npm run test:remote` stops when git cannot list the ignored files, and no longer sends the files of an untracked clone, a worktree or a submodule, or any nested `.git`.

---

## Issues Found

**Total Issues**: HIGH: 0, MEDIUM: 0, LOW: 0 open.

---

## NFR Assessment

### Performance — PASS

The warm bootstrap skip is far under its target. `ci:fast` used about 23 of its 30 minutes on Colab, so that margin is thin.

### Reliability — PASS

No script changed since gate 9. The stop by endpoint now has live evidence.

### Security — PASS

- **Evidence**: measured
- **Probes executed**: 50 (run record: `task.363.qa.11.security.run.json`), escaped: 0
- The argument guards hold.

### Maintainability — PASS

ShellCheck and the secret scan are clean.

---

## Code Review

**Boundary**: true (criteria signal: "refused", "is refused"). The `--run` and `--session` guards were probed through `run.sh` itself: 28 and 22 executions under bash and zsh, all as required.

**Correctness bugs (2)**. Both anchors were checked: ok. Both are about records that QA and the pipeline write with the gate, so neither enters `top_issues[]`.

- [low/high] task document line 589: the QA results section still described gate 10. This cycle replaced the section.
- [low/medium] task document line 560: the committed implementation report had no record of run 5. The record was written but not committed, because the pipeline keeps that report for the gate's commit. It is in the same commit as this report.

**Cleanups**: none.

**Mutations**: none this cycle; no test or script changed.

---

## Regression Testing

The fast gate ran through `npm run test:remote` itself, and passed.

---

## Final Assessment

**Gate Status**: PASS
**Rationale**: no open finding, and the one gap in the live evidence is closed.
**Quality Score**: 100/100
**Deployment Recommendation**: CONDITIONAL on green CI on the final commit
**Next Steps**: the PR review, then the final check, which reads CI.
