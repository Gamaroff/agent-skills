# Task Review Report: Task 368 - Migrate the legacy colab ssh fence automatically

**Reviewed:** 2026-12-14
**reviewed_blob:** 83621b278f9eb89a9adfe7b77769aedbbd971fa6
**Review Depth:** Standard
**Task Status:** Planned
**Overall Assessment:** GOOD
> **Implementation Status**: ✅ 4 of 5 recommendations implemented — 2026-12-14 (tracker linkage left unlinked by choice)

---

## Executive Summary

The task is well scoped and its core claims hold. Running `ssh-config.sh --check` on a legacy-fenced fixture reproduces `unmanaged-host-conflict` (exit 2), and the legacy script is absent at `v0.75.1`. The plan misses two readers of the state vocabulary and two of the four places that carry the legacy-fence text, and a success criterion counts the wrong number of notes.

**Critical Issues:** 0
**Important Issues:** 3
**Optional Improvements:** 2

**User Clarifications:** 0 questions asked (pipeline run; no ambiguity needed the user)
**Implementation Readiness:** 8/10
**Recommendation:** READY TO IMPLEMENT (after the fixes below, applied in Step 8.5)

Independence note: the two pre-pass Explore agents were not dispatched. Architecture alignment and the codebase scan were done inline by the reviewer, so there is no independent read of this review.

---

## User Decisions & Clarifications

None. The review ran inside `develop-task`, which auto-answers Step 0 (comprehensive report), Step 8.5 (apply critical + important fixes) and Step 9 (promote).

---

## 1. Template Structure Compliance

**Status:** PASS

- Frontmatter has `type: task` and `description`. All 11 mandatory sections, Change Log and Progress Tracking are present. No placeholders. Sign-off is not enabled.
- Tracker linkage: no `github_issue`. **Important** gap, but no remote issue is created unprompted; the pipeline run is autonomous and no default authorises one. Logged: "Tracker sync skipped — run `/sync-github-task` later." Phase 0 already skipped issue signals for the same reason.
- Card preflight (`sync-jira-task.js --check-card`): 3 card blocks resolve, no findings. `doc-links.js`: 1 link resolves.

---

## 2. Technical Accuracy

**Status:** ACCURATE, with two gaps

Verified against the tree:

| Claim | Result |
| --- | --- |
| `BEGIN_LINE` at `ssh-config.sh:104`, `inspect_ssh_config_file` at 173, conflict state at 206, `strip_fence` at 218, `write_config` at 229, refusal arm at 272 | All anchors resolve |
| Legacy fence at `scripts/colab/ssh-config.sh:107-108` in `075ae33dd^` | Confirmed (`git show 075ae33dd^:scripts/colab/ssh-config.sh \| grep -n 'BEGIN\|END'`) |
| Legacy script absent at the last release | Confirmed: `git show v0.75.1:scripts/colab/ssh-config.sh` finds no file |
| A legacy block alone reads as `unmanaged-host-conflict` | Reproduced in a scratch dir: `--check` exits 2 with that state (control case) |
| Runner reaches the tests | `package.json` `test:suite` lists `skills/colab-workstation/tests/*.test.js` |

### Important

- **I-1 — `dev-up.sh` reads the `--check` state and does not know `legacy-fence`.** `dev-up.sh:398-404` runs `ssh-config.sh --check` and switches on the first word: `absent:* | outdated:*` prints the "first run: … --apply" connect line, `?*` prints "not set up: …". A `legacy-fence` result would fall into `?*` and print "not set up: legacy-fence: …", where the right output is the `--apply` hint. This is the other reader of the state vocabulary, and the plan names only `ssh-config.sh`. Fix: add `legacy-fence:*` to the `absent:* | outdated:*` arm, put `skills/colab-workstation/scripts/dev-up.sh` in the Files Summary, and add a test that `dev-up.sh`'s connect line gives the `--apply` hint for a legacy fence.
- **I-2 — The legacy-fence text sits in four places, the task names two.** `git grep -n "agent-skills colab-dev\|BEGIN agent-skills\|END agent-skills" -- ':!docs/tasks'` gives `CHANGELOG.md:18` (the Unreleased one-time-migration instruction), `docs/contributing/colab-remote-dev.md:21`, `docs/contributing/colab-remote-dev.md:131` (a troubleshooting row that names the legacy block as a cause of `unmanaged-host-conflict`) and `docs/runbooks/colab-development.md:59`. The task and plan edit lines 59 and 21 only. Left alone, `CHANGELOG.md:18` and `colab-remote-dev.md:131` keep telling the user to delete the block by hand. Fix: list all four, and rewrite them.

### Optional

- **O-1 — Success criterion "The two manual-delete notes are gone"** counts two. Reword to "no tracked line outside `docs/tasks/` tells the user to delete the legacy block by hand", and record the grep that defines it (check 20).
- **O-2 — `SKILL.md:120` row** (`unmanaged-host-conflict`) and `colab-development.md:222` do not mention the legacy fence; no edit needed, but the new state belongs in `SKILL.md`'s exit-code table beside it. The task says "state list"; there is a table, not a list.

---

## 3. Implementation Plan Completeness

**Status:** COMPLETE

Phase 1 steps are specific and in the right order: legacy counts, `malformed-markers` for unpaired or beside-new-fence, both fences stripped before the `Host <alias>` scan, `legacy-fence` set after the conflict check so a fenceless `Host` beside a legacy block still refuses, `--remove` early exit also testing the legacy begin. Phase 2 lists the control case. Atomic write is kept.

Walked through the plan's rules by hand: legacy + unmanaged `Host` with `--remove` removes the legacy block (state stays conflict, `remove:*` arm fires with `LEGACY_BEGIN` set); `--apply` and `--check` refuse. That matches the Testing Strategy row.

---

## 4. Consistency & Completeness

**Status:** CONSISTENT

- Released-shape diff (check 12): the task cites `v0.75.1` and the `075ae33dd^` shape. Both resolve. Legacy fence for another alias is left alone by design.
- Behaviour criteria each name a test in section 8. Mutation proof is stated.
- Runner reach (check 18): confirmed above.
- One new test is needed for I-1.

---

## 5. Risk & Rollback Assessment

**Status:** ADEQUATE. Rewriting `~/.ssh/config` is rated Medium with atomic write and a byte-for-byte comparison. The rollback plan is fine.

---

## Summary of Recommendations

### Must Fix (Critical) - 0

### Should Fix (Important) - 3

1. I-1: handle `legacy-fence` in `dev-up.sh` and test it.
2. I-2: edit all four doc sites, including `CHANGELOG.md:18` and `colab-remote-dev.md:131`.
3. Tracker linkage: no `github_issue`; left unlinked.

### Consider (Optional) - 2

1. O-1: reword the migration success criterion and record its grep.
2. O-2: name the `SKILL.md` exit-code table.

---

## Implementation Readiness Assessment

**Score:** 8/10

- Template Compliance: 9/10
- Technical Accuracy: 8/10
- Implementation Clarity: 8/10
- Consistency: 8/10
- Risk Management: 8/10

**Confidence Level for Successful Implementation:** High

**Recommendation:** ✅ **READY TO IMPLEMENT** once the Important fixes are in the document (applied in Step 8.5).

---

## Review Metadata

- **Reviewer:** Claude (review-task, inside develop-task)
- **Review Date:** 2026-12-14
- **Review Depth:** Standard
- **Task File:** docs/tasks/task.368.colab-ssh-config-legacy-fence-migration/task.368.colab-ssh-config-legacy-fence-migration.md
- **Architecture Docs Consulted:** none loaded; the work is shell-script maintenance in an existing skill
