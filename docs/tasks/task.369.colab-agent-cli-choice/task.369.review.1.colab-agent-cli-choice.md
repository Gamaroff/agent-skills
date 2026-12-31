# Task Review Report: Task 369 - Let colab-workstation install a choice of agent CLIs

**Reviewed:** 2026-12-14
**reviewed_blob:** 3239c4110d625e9eed4660f4a824a8b8cf4e2c68
**Review Depth:** Standard
**Task Status:** planned
**Overall Assessment:** GOOD

> **Implementation Status**: ✅ All 6 recommendations implemented — 2026-12-14

---

## Executive Summary

The task is well grounded: every cited line anchor resolves, the reader-tier claim reproduces, and the plan already replaces `install_agy_cli` rather than adding a second installer. Two design gaps were settled with the owner: agent-name validation moves out of the shared resolver so `colab:down` cannot be blocked by a typo, and the `SKILL.md` criterion becomes a documentation criterion held by a test.

**Critical Issues:** 0 🚨
**Important Issues:** 4 ⚠️
**Optional Improvements:** 3 💡

**User Clarifications:** 2 questions asked and answered
**Implementation Readiness:** 8/10 before fixes, 9/10 after
**Recommendation:** READY TO IMPLEMENT (after the applied fixes)

---

## User Decisions & Clarifications

**Q1: Where should agent-name validation live?** `resolve-colab-config.sh` is sourced by `dev-up.sh`, `dev-down.sh`, `run.sh`, `ssh-config.sh` and `as-colabrunner.sh` (`git grep -n 'resolve-colab-config'`). Validating names there would make `colab:down` exit 2 on a typo in `colab.agents` and leave the VM running.
- **User Decision**: dev-up only.
- **Impact**: the resolver refuses only the shape (a list, both keys set) and exports the raw names. `dev-up.sh` validates names against `bootstrap.sh --list-agents`. New test: `dev-down.sh` still runs with an unknown agent name in config.

**Q2: How is the `SKILL.md` question criterion held?** It describes agent behaviour no per-PR test can run, so `/finalise` would fail it.
- **User Decision**: documentation criterion plus a test.
- **Impact**: the criterion now names the file and what it says; a test asserts the step cites `--list-agents` and `COLAB_AGENTS_SOURCE`, and that no line of the step lists agent names as options.

---

## Decisions Log

```
Branch setup:
  - Started on: develop
  - Now on:     feature/task.369.colab-agent-cli-choice
  - Base:       develop
  - Epic branch:N/A
  - Auto-skip:  false
```

---

## 1. Template Structure Compliance

**Status:** PASS

- All 11 numbered sections, Change Log, Progress Tracking and References present. No placeholders.
- OKF frontmatter: `type: task`, `description`, `tags` present.
- Sign-off: not enabled in `skills-config.yaml`; not checked.
- Change Log: present and current for `planned`.
- Tracker: `github_issue: 1074` exists (OPEN), body link matches.
- Card preflight (`sync-jira-task.js --check-card`): exit 0; 3 blocks resolve. `+N more`: Summary 4, Success Criteria 9, Breaking Changes 3 (information, not a defect).
- `doc-links.js`: 3 relative links resolve.

---

## 2. Technical Accuracy

**Status:** ACCURATE
**Hallucinations Detected:** 0

Pre-pass B: `alignment: drift` (all four findings low), `axes_checked`: What this repo produces, SKILL.md authoring, Cross-skill resources, Validation before commit, Plan files, Registries, Do not; `prepass-axes.js` source `architecture`. No medium/high finding.
Pre-pass C: `implementation_status: not-implemented`.

Verified:
- **Line anchors.** `resolve-colab-config.sh:141`, `:152-163`; `dev-up.sh:42`, `:132-133`, `:291`; `bootstrap.sh:29`, `:98`, `:122`, `:149`, `:280-325`; `read-config.sh:725`, `:799`; `skills-config.yaml:85` all hold what the document says.
- **Check 11, reader tiers (run).** `read_nested_config_key_strict colab agents` against scratch configs:

  | config | python | awk |
  | --- | --- | --- |
  | `agents: [claude, agy]` | `__MAP__` | `[claude, agy]` |
  | block list | `__MAP__` | `__MAP__` |
  | `agents: claude,agy` | `claude,agy` | `claude,agy` |
  | `agents: none` | `none` | `none` |

  The document's claim holds: refusing `__MAP__` and a leading `[` covers both tiers.
- **Check 31.** `npm view @openai/codex bin --json` → `{"codex": "bin/codex.js"}`: binary name `codex` confirmed. The `curl … | bash` installers were left unrun: no safe form (Optional).
- **Check 15, removed literals.** `git grep -nE 'install_agy_cli|installAgy|install-agy|INSTALL_AGY|agyd|bootstrap-agy|phase: agy|agy: ready' -- '*.test.*' 'tests/**' 'evals/**'`: hits in `skills/colab-workstation/tests/colab-workstation.test.js` (lines 129, 152, 178, 217, 669-844, 856-940) and **`tests/test-colab-workstation.test.js:195`** (`installAgy: false` fixture), which the task did not name.

### Important

1. **Agent-name validation in the shared resolver (Q1).** Fixed per decision: validation moves to `dev-up.sh`.
2. **Unnamed test file (check 15).** `tests/test-colab-workstation.test.js:195` writes `installAgy: false`. It keeps working (legacy, no `agents`), but the task must name it. Fixed: added to Files Summary and Phase 4.

### Optional

1. **`docs/runbooks/README.md:42`** mentions `agy` and is not in Files Summary. The plan's Phase 5 grep would find it; added to Files Summary.
2. **Installers unrun (check 31)**: `unrun — no safe form`; the live-VM integration test covers them.

---

## 3. Implementation Plan Completeness

**Status:** COMPLETE

- Phases are specific, with files, dependencies and risk. The plan file gives the table shape, arg parsing and precedence.
- Effort: `estimated_effort_hours: 8` — within 2x of the rubric for 5 phases, ~14 criteria, Medium risk. No finding.
- **Optional:** case 7's "a name added only to the table is accepted with no other edit" did not say how. Fixed: run `dev-up.sh` against a copy of the scripts directory whose `bootstrap.sh` has an extra row.

---

## 4. Consistency & Completeness

**Status:** ISSUES FOUND (fixed)

### Important

1. **`SKILL.md` criterion has no test (Q2).** Fixed per decision.
2. **Performance criterion pointed at the wrong test.** "No new network call when nothing is configured" cited case 8, which only reads config. Fixed: held by case 9's unset form (ssh log carries no `--agent`, the hint line is printed).
3. **Case 10 wording.** The plan changes the bootstrap argv from `--install-agy` to `--agent agy`, so the `:940` assertion will change. Fixed: case 10 now says so.

---

## 5. Risk & Rollback Assessment

**Status:** ADEQUATE

Risks, mitigations and rollback triggers cover the agy warm-VM regression, installer drift and name enumeration. Q1 removes a further risk (a blocked `colab:down`); it is now recorded in the Risk Assessment.

---

## Summary of Recommendations

### Should Fix (Important) - 4 issues

1. Validate agent names in `dev-up.sh` only; add a `dev-down.sh` test (Q1).
2. Name `tests/test-colab-workstation.test.js` in Files Summary.
3. Reword the `SKILL.md` criterion and add its test (Q2).
4. Point the performance criterion at case 9's unset form; restate case 10.

### Consider (Optional) - 3 items

1. Add `docs/runbooks/README.md` to Files Summary.
2. State case 7's method.
3. Installers unrun — no safe form.

---

## Implementation Readiness Assessment

**Score:** 9/10 (after fixes)

- Template Compliance: 10/10
- Technical Accuracy: 9/10
- Implementation Clarity: 9/10
- Consistency: 8/10
- Risk Management: 9/10

**Confidence Level for Successful Implementation:** High

**Recommendation:** ✅ READY TO IMPLEMENT

**Justification:** No critical issues. The four Important findings were applied to the task document with the owner's decisions.

---

## Review Metadata

- **Reviewer:** review-task (Claude)
- **Review Date:** 2026-12-14
- **Review Depth:** Standard
- **Task File:** `docs/tasks/task.369.colab-agent-cli-choice/task.369.colab-agent-cli-choice.md`
- **Architecture Docs Consulted:** `docs/architecture/concepts/tech-stack.md`, `docs/architecture/concepts/coding-standards.md` (via pre-pass B)
