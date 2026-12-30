# Task Review Report: Task 384 - test:remote survives dropped connections and host load

**Reviewed:** 2026-12-29
**reviewed_blob:** 35d904fab19569b933d6f89058414a5f8dd7a669
**Review Depth:** Standard
**Task Status:** Planned (at review start)
**Overall Assessment:** GOOD

---

## Executive Summary

The task is well specified and its claims about the current code hold. The plan's code did not: its
watchdog would have killed every run at once, and the observation block would have logged only the
first cleared red. All 2 critical and 8 important findings are fixed in the task and plan.

**Critical Issues:** 2 (fixed)
**Important Issues:** 8 (fixed)
**Optional Improvements:** 3 (fixed)

**User Clarifications:** 0 (autonomous run)
**Implementation Readiness:** 6/10 as reviewed, 9/10 after fixes
**Recommendation:** READY TO IMPLEMENT

> **Implementation Status**: ✅ All 13 recommendations implemented — 2026-12-29

---

## User Decisions & Clarifications

None asked. The review ran inside `develop-task`, which auto-applies critical and important fixes.

---

## 1. Template Structure Compliance

**Status:** PASS

- All 11 numbered sections are present. Sign-off is not configured.
- Change Log present and current.
- Card preflight exit 0: all 3 card blocks resolve.
- `doc-links.js` passes for the task and the plan.
- Issue [#1090](https://github.com/Gamaroff/agent-skills/issues/1090) is open and its title matches.

---

## 2. Technical Accuracy

**Status:** ISSUES FOUND, fixed
**Hallucinations Detected:** 0

Pre-pass: architecture alignment `aligned` (axes: Libraries, Patterns, Contracts, Security;
`prepass-axes.js` source `architecture`). Codebase scan: `not-implemented`. The one alignment finding
(finalise edit omits `generate-catalog`) is dismissed: `generate_catalog.py` builds the catalog from
`SKILL.md` frontmatter, which this task does not change.

### Critical

**C1. The planned watchdog reads `/dev/null`, so it kills every run at once.**
Plan Phase 2, `remote-run.sh`. A non-interactive shell gives a background subshell `/dev/null` as
stdin, so `read` gets end of file immediately and `docker kill` runs.

```
$ (echo beat; sleep 1) | bash -c '( read -r -t 3 v && echo "read: $v" || echo "EOF at once" ) & wait'
EOF at once
```

Fix: `exec 3<&0` before the subshell, and `read -u 3`. Measured: it then reads `beat`.

**C2. A second cleared red is never logged.**
Plan Phase 5. `observation-log.js write` answers `possible-duplicate` and writes nothing when an open
entry's title overlaps. Two titles that differ only in the test file overlap at 0.46:

```
write "CI red cleared by one re-run: shared/resources/tests/push-policy.test.mjs" -> ok, id 1
write "CI red cleared by one re-run: tests/test-remote-runner.test.js"            -> possible-duplicate
```

The criterion "writes exactly one observation naming the failing test file" cannot be met then. Fix:
on `possible-duplicate`, after the block has found no entry naming this file, re-run with
`--not-duplicate-of` the candidate ids, and record any other non-`ok` reason.

### Important

**I1. The heartbeat pipeline delays every run by up to 30 s.** A shell waits for every element of a
pipeline, and the writer only notices ssh has gone at its next `echo`. Measured with a 5 s interval
and a reader that exits after 1 s: 5.0 s. This breaks the 5 s performance criterion and would add 30 s
to each stub test that reaches the container run. Fix: feed ssh from a process substitution and kill
the writer when ssh returns. Measured: 1.0 s, output captured or not, no orphan process.

**I2. The watchdog prints before it kills.** With the client stopped, sshd stops draining, and a write
to a full pipe blocks, so `docker kill` would never run. Measured: an `echo` into a full pipe blocked
until `timeout` ended it (status 124). Fix: kill first, print after.

**I3. Moving `docker run` into `remote-run.sh` breaks the runner suite, and the plan names one test.**
The stub `ssh` matches `*container.sh*` (`tests/test-remote-runner.test.js:61`), and the assertions near
lines 152, 283–373, 525–567, 791 and 846 pin that string, the docker flags and `timeout -k 30s Nm`.
With the new remote command the stub falls through to `exit 0`, so status and SIGINT cases would stop
exercising anything. Fix: listed as updates in the plan.

**I4. The Phase 5 test cannot use a temp workspace.** The resolver refuses any path under `/tmp`, so
the planned positive case would write nothing. A missing directory is not "no workspace" either: the
engine creates it on write. Fix: use a scratch root in the main checkout, as
`shared/resources/tests/observation-log.test.mjs:81` does, and test the refusal with a `/tmp` path.

**I5. The Phase 4 load command kills its own loop.** `( …; kill 0 ) &` in a script signals the whole
process group. Run in its own session, the calling shell died before its next line. Fix: record the
`yes` PIDs and kill them from an `EXIT` trap.

**I6. `reclaim` can report success with the container still there.** The planned op discards the
status of `docker rm -f`, drops the lock and prints "reclaimed: container and lock". Fix: confirm the
container is absent; else keep the lock and exit 21. A test covers it.

**I7. Phase 5 handles one test file.** The re-run arm takes `{failed-files}`, one path per line. Fix:
loop over them.

**I8. `TEST_REMOTE_HEARTBEAT_S` is not bounded below.** A value at or below the 30 s send interval
kills healthy runs. Fix: refuse a value under 60 (usage error).

### Optional

- **O1. Line anchors drifted** after PR #1104: SEC-1 is at `ci-tree-equivalence.test.mjs:3616`, SEC-1b
  at `:3659`; "Accept only on a green second attempt" is at `skills/finalise/SKILL.md:1784`.
- **O2. The host comparison cannot use a bare `hostname -s`.** The owner string is sanitised with `tr`,
  which turns the trailing newline into `-` (`tachyon-`). Compare sanitised forms.
- **O3. The `kill -STOP` pattern also stops the local `timeout` and other worktrees' runs.** Anchor it:
  `'^ssh .*agent-skills-test-<key>'`.

---

## 3. Implementation Plan Completeness

**Status:** COMPLETE after the fixes above. Every phase names its files, changes and tests. After
Phase 5, run the `finalise-*` suites as well: 20 or more test files read `skills/finalise/SKILL.md`.

---

## 4. Consistency & Completeness

**Status:** CONSISTENT. Success criteria map to phases; each names where its measurement is recorded
(the QA report).

---

## 5. Risk & Rollback Assessment

**Status:** ADEQUATE. Phases are separate commits. The watchdog risk (killing a healthy run) is real
and is now covered by the heartbeats-continue test and the lower bound.

---

## Summary of Recommendations

Fixed in this review: C1, C2, I1–I8, O1–O3.

---

## Implementation Readiness Assessment

**Score:** 9/10 after fixes

- Template Compliance: 10/10
- Technical Accuracy: 9/10
- Implementation Clarity: 9/10
- Consistency: 9/10
- Risk Management: 9/10

**Confidence Level for Successful Implementation:** Medium. The live measurements on .249 are still
to be made.

**Recommendation:** ✅ READY TO IMPLEMENT

---

## Review Metadata

- **Reviewer:** review-task, inside develop-task Step 2
- **Pre-pass:** two Explore agents (architecture, codebase)
- **Commands run:** local, read-only or in scratch directories; nothing was run on the LAN server
