# Task Review Report: Task 363 - Headless Colab CLI test and agent offload route

**Reviewed:** 2026-12-10
**reviewed_blob:** 5f101cd026f479882e489360da456998a81e48c3
**Review Depth:** Standard
**Task Status:** Planned
**Overall Assessment:** GOOD

---

## Executive Summary

The task is well grounded: every `run.sh`, `server-lib.sh`, `lockctl.sh` and `container.sh` anchor resolves, the `colab` CLI flags the plan uses all exist (`--config`, `ssh --proxy-mode`, `-s`, `-i`, `--gpu`, `--high-mem`, `stop -s`, `sessions`), and the card preflight passes. One real defect: the task document and the plan disagree on the SSH control-socket name, and the document's version is wrong.

**Critical Issues:** 0
**Important Issues:** 4
**Optional Improvements:** 4

**User Clarifications:** 2 questions asked and answered
**Implementation Readiness:** 8/10
**Recommendation:** NEEDS REVISION (small; document edits only)

---

## User Decisions & Clarifications

- **Output format:** comprehensive report.
- **Live Colab runs (Phase 0, Phase 4 acceptance):** the user runs them; the agent records the transcripts in the QA report. Impact: I-4 below.

---

## 1. Template Structure Compliance

**Status:** PASS (one Optional)

- Change Log present, sign-off not enabled, OKF `type: task` and `description` present.
- Card preflight: 3 card blocks resolve (Summary, Success Criteria, Breaking Changes).
- **[Optional] O-1:** `doc-links.js` reports the plan link on line 186 as `[untracked]`. The target exists; the finding clears when the plan file is committed with the task. Commit both together.

---

## 2. Technical Accuracy

**Status:** ACCURATE with one inconsistency

Verified against the tree:

| Claim | Result |
| --- | --- |
| `run.sh:36` default host, `:55` `--run` regex, `:148-154` unreachable exit, `:381` `--cpu-shares 128` | Correct |
| `run.sh:97-98` "40-60 minutes" | Correct (comment spans 96-99) |
| `server-lib.sh:19` `docker version`, `lockctl.sh:42` `docker ps`, `container.sh:13-25` lock hash | Correct |
| Sync block `run.sh:308-364` | Block runs 305-366 (comment lines above, `fi` below). Use 305-366. See O-2 |
| `colab` flags used by the plan | All present in `colab --help` |
| `test:remote` at `package.json:28`, `ci` at 24, `test` at 26 | Correct |

#### Important

- **[I-1] The ControlPath is `/tmp/cm-colab-%C` in four places, and `%C` collides across sessions.** Locations: Mermaid node (line 120), Important Clarifications (150), Phase 3 colab-lib bullet (244), Risk "Medium 1" mitigation (425). `%C` hashes local host, remote host, port and user, not the `ProxyCommand`. I ran `ssh -G` with two different `ProxyCommand`s (`--config a.json -s a`, `--config b.json -s b`) and the same `root@colab-runtime`: both print `controlpath /tmp/cm-colab-cffd80ec1ca82ae6f262fb67187033f394769a92`. Two parallel runs would share one master, and the second would run its suite on the first's VM. This is the exact "parallel isolation" criterion (SC Functional 5). The plan file (line 130) already uses a per-run `CTL_SOCKET="/tmp/cm-colab-$$-<session hash>"`, which is correct. **Fix:** replace `%C` with the per-run socket in the four places, and add a test case: two runs with different `--session` get different `ControlPath=` values in the recorded ssh argv.
- **[I-2] "Held by `tests/test-colab-runner.test.js`" for parallel isolation needs a named test.** Add the I-1 argv assertion as that test, so the criterion is held offline and not only by the live run.

#### Optional

- **[O-2]** Cite `run.sh:305-366` (task lines 71, 72, 98, 162, 212 say 307/308/322-364).
- **[O-3]** `rsync -e "$RSYNC_RSH"` splits on whitespace and understands quotes, not the backslashes `printf '%q'` writes. `ssh` takes the `ProxyCommand` through a shell, so `%q` is right there; rsync's `-e` string is not. A `--colab-config` path with a space would break the sync only. Pin one test with a spaced config path, or state "paths with spaces are refused (exit 2)".

---

## 3. Implementation Plan Completeness

**Status:** COMPLETE

- Phases 0-5 name files, changes, risk and dependencies. Phase 2 says `bootstrap.sh` runs "over SSH stdin or from the synced tree"; the plan runs it over stdin before the sync (diagram agrees). **[Optional] O-4:** say "over SSH stdin" in Phase 2.
- Checks run with results:
  - **Check 15 (removed literal):** the plan moves the sync block, not a message. `tests/test-remote-runner.test.js` asserts behaviour through the real runner (lines 417-454, 603-635), with the real `rsync` for the linked-worktree case, and `evals/shared/tests/repeat-subject.test.mjs:131` names `run.sh` only as a path fixture. No literal pin found.
  - **Check 18 (runner reach):** `tests/test-colab-runner.test.js` matches the `'tests/*.test.js'` glob in `test:suite`. Reached.
  - **Check 25 (class enumerators):** `scripts/lint-shell.sh` takes every tracked `*.sh` and checks a 200-file ceiling; `tests/shell-suite-guard.test.js` covers `*.test.sh` only. No new table row needed. `shellcheck.yml` is not path-filtered (check 8 clear).
  - **Check 26 (banned names):** the plan's literals (`ci@192.168.1.249`, `colabrunner`, `root@colab-runtime`) do not match the guard; the host literal is already in tracked docs.
  - **Check 28 (temp dirs):** `t.after` removal is specified.
  - **Check 31 (plan's own command):** the `colab` commands move VMs and spend compute units, with no dry run. Left unrun: `unrun — no safe form`. Phase 0 is where they get run, by the user (decision above).

---

## 4. Consistency & Completeness

**Status:** CONSISTENT apart from I-1

#### Important

- **[I-3] Mutation SC names three mutations but Testing Strategy says "100% branch coverage ... verified by 3 manual fault-injection mutations".** Three mutations do not verify 100% branch coverage and nothing measures it. Drop the "100% branch coverage" target; keep the three named mutations (they are held by named tests).
- **[I-4] Live-run criteria need the user-run flow stated.** Per the user's decision, Phase 0 and Phase 4 live acceptance are run by the user and recorded by the agent. Say so in Phases 0 and 4 and in Notes, so `/develop-task` pauses there instead of looping on missing Colab credentials. The criteria already name the QA report "Acceptance runs" section as the record, which is the right place.

#### Optional

- Effort 16h is within the rubric range; no split needed (6 phases, one concern).

---

## 5. Risk & Rollback Assessment

**Status:** ADEQUATE

- Orphaned VM risk has trap, timeouts and a `colab stop --all` rollback. Good.
- Rollback plan covers phases 1-5.

---

## Summary of Recommendations

### Must Fix (Critical) - 0

### Should Fix (Important) - 4

1. I-1: per-run ControlPath in the four places.
2. I-2: name the offline test for parallel isolation.
3. I-3: drop "100% branch coverage".
4. I-4: state the user-run live-acceptance flow.

### Consider (Optional) - 4

O-1 commit plan with task; O-2 anchor range 305-366; O-3 spaced-path handling for `rsync -e`; O-4 "over SSH stdin" in Phase 2.

---

## Implementation Readiness Assessment

**Score:** 8/10

- Template Compliance: 9/10
- Technical Accuracy: 7/10
- Implementation Clarity: 9/10
- Consistency: 7/10
- Risk Management: 9/10

**Confidence Level:** High

**Recommendation:** NEEDS REVISION, then READY. All four fixes are edits to this document.

---

## Review Metadata

- **Reviewer:** review-task (agent)
- **Review Date:** 2026-12-10
- **Task File:** docs/tasks/task.363.colab-headless-test-and-agent-offload/task.363.colab-headless-test-and-agent-offload.md
- **Pre-pass agents B and C:** not dispatched; I did the architecture and codebase checks in-line, so there was no independent review.
