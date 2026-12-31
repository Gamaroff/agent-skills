---
id: task.381
title: "The QA loop escalates designs and owner-only entries"
type: task
description: "The develop-task / develop-story QA loop halts for the owner when a gate's only open entries are owner-only or when one mechanism draws HIGH findings on two consecutive gates, offers the loop-limit residual acceptance only where its writer accepts the gate, and makes sure each cycle's qa-gate tracker comment was posted."
tags: [develop-task, develop-story, qa-loop, observation]
category: other
status: accepted
priority: Medium
created: 2026-12-15
updated: 2026-12-31
completed_date: 2026-12-31
assignee:
estimated_effort_hours: 16
github_issue: 1096
pr_number: 1118
---

# The QA loop escalates designs and owner-only entries

**Status:** Accepted
**Review**: ✅ All review recommendations from `task.381.review.1.qa-loop-escalates-designs-and-owner-only-entries.md` implemented 2026-12-30
**GitHub Issue**: [#1096](https://github.com/Gamaroff/agent-skills/issues/1096)

---

## 1. Overview

The QA loop shared by `develop-task` and `develop-story` (`shared/resources/develop-pipeline-step-5-6-qa-loop.md`) spends cycles on decisions only the owner can make, offers an escalation option its own writer refuses, and relies on memory to post one tracker comment per cycle. This task adds an **owner-decision halt** with two triggers (an owner-only queue, and two consecutive HIGH strikes on one mechanism), gates the "Accept the residual" offer on the writer's own verdict, and adds a post-if-missing call for each cycle's `qa-gate-{N}` tracker comment.

**Scope**: the step-5-6 QA loop document, the resume contract, the Phase 0b blocks of both `develop-*` SKILL.md files, three engines (`qa-diminishing-returns.js`, `repeat-subject.mjs`, `accept-qa-residual.js`), the criteria-drift entry rule in `qa-task` / `qa-story`, and their tests and bundled copies.

**Key deliverables**:

1. An owner-decision halt before 5b: a gate whose every open entry is owner-only halts for the owner, and a HIGH repeat subject on two consecutive gates halts for a design decision (keep, replace or waive).
2. "Accept the residual" offered only when `accept-qa-residual.js --check` says the writer would accept the gate; a FAIL gate's owner is told the choices that exist.
3. A post-if-missing `qa-gate-{N}` tracker comment after every gate the loop reads.

---

## 2. Motivation

### Current Problems

1. **One mechanism is patched past the point where the design is the problem (obs #228, #206).** On task.348, QA failed the Change Log heading-anchor selection three times on GitHub slug edge cases before the owner approved a 1-based table number, which passed; the run took 7 gates and two budget extensions. On task.322, `red-first.js tap` drew one more TAP stream shape per gate from gate 4 to gate 8; the third-strike rule fired at gate 6, the replacement opened three new shapes at gate 7, and the budget ran out. Measured with the HIGH-file listing in § 3: task.348 gates 2, 3, 4 and 6 are FAIL with every HIGH on `shared/resources/roadmap-tick.js`; task.322 gates 4–8 are FAIL with every HIGH on `shared/resources/red-first.js`.
2. **An owner-only gate is sent to qa-fix (obs #253).** On task.371, entry T371-QA-1 (a criterion reworded at develop with no approver, `suggested_owner: po`) stayed open on gates 1–3. Gate 3's only open entry was T371-QA-1, and the loop still ran 5b to reach the no-code-change HALT. On resume, `advance-pipeline-lock.sh --restore` rebuilt the lock at `qa_phase: 5b`, though the owner's fix needed a gate to read it, and the phase was moved to 5a by hand.
3. **The loop-limit HALT offers a route its writer refuses (obs #209).** HALT option 2, "Accept the residual (loop limit only)", does not say that `accept-qa-residual.sh` refuses a FAIL gate. On task.322 the agent offered it at gate 7 and agreed to apply it again at gate 8; both gates were FAIL, so the route could not be taken at either.
4. **Nothing makes sure each cycle's gate comment was posted (obs #200).** On task.331 the `qa-gate-2` tracker comment was never posted in cycle 2 and was noticed in cycle 3. The step-5-6 doc says the QA skill posts it and the orchestrator posts nothing, so a skipped post is invisible.

### Benefits of the change

1. **A design decision reaches the owner at the second strike, not after the budget.** Both observed runs would have stopped at the second consecutive HIGH gate on one file (task.348 gate 3, task.322 gate 5) instead of after 7 or 8 gates.
2. **No full QA + qa-fix cycle is spent to reach a halt the gate already implied.** An owner-only queue halts at 5a, and the resume re-enters at 5a so a gate reads the owner's change.
3. **Every offered escalation option is one the run can take.** The offer is gated on the writer's own plan, so the offer and the refusal come from one reading of the gate.
4. **A missing gate comment is caught in the cycle that missed it.** The tracker engine is idempotent by stage marker, so the post-if-missing call is safe on every cycle.

---

## 3. Technical Background

### Current Architecture

Every name below was grepped on `develop` at `7a6a97d2b`; each carries its `path:line` and the identifier, so a stale line number can still be found. At review (`789468a97`, 2026-12-30) the anchors into the step-5-6 document had moved down by 19 to 26 lines and those into `qa-task`, `qa-story` and `qa-fix` had moved too: find each by its identifier, never by its number.

**Outcome branching and its record.**

- `shared/resources/develop-pipeline-step-5-6-qa-loop.md:399` (`### Outcome branching (shared)`) routes each gate. `FAIL`, or `CONCERNS` with an open entry, runs the Convergence check and then the route classifier, and goes to 5b when neither fires (`:442`, `` `FAIL`, or `CONCERNS` with an **open entry** ``). The same road serves a `PASS` or inactive `WAIVED` gate with open entries (`:448`, `**Any other gate — read by its queue.**`).
- The budget test is the last resolution before 5b (`:466`, `**The budget test — the last resolution before 5b.**`).
- The cycle entry's `**Action**` row has a closed value set (`:429-430`, `` The row's value set is exactly `{Proceeding to 5c ``…). It is pinned by `evals/shared/tests/pr-review-loop-parity.test.mjs:535`.
- The resume table gives an `**Action**` that begins `Escalating —` precedence over every PR Review value. It is pinned by `pr-review-loop-parity.test.mjs:2057`, and the row is in `shared/resources/develop-pipeline-resume-contract.md:591`. A `Running qa-fix` entry whose gate head is an ancestor of `HEAD`, with nothing outside the work item's directory changed, re-enters at **5b** (`develop-pipeline-resume-contract.md:590`, `One exception: when the **Action** reads Running qa-fix`). An owner's criterion edit is inside the work item's directory, so this exception fires after an owner-only halt today.
- The no-code-change HALT sits at `develop-pipeline-step-5-6-qa-loop.md:1275` (`0. **Check for actual changes**`). It halts after qa-fix has run.

**Strike rules.**

- Third-strike rule: `develop-pipeline-step-5-6-qa-loop.md:981` (`#### Third-strike rule — replace, do not patch again`), with `high_files()` at `:1009` comparing three gates with `comm -12` at `:1028`. The move menu is delete, replace or waive. The **fixer** chooses; the owner is not asked.
- Pre-strike shape: `:1043` (`**A recognisable pre-strike shape**`). It applies from cycle 2 only when every HIGH of the last two cycles sits in **one file this pipeline created**, and it offers the third-strike menu to the fixer. Neither `roadmap-tick.js` (task.348) nor `red-first.js` (task.322) is a helper, fixture or scratch script, so the shape did not fit either run.
- Narrowing-residue offer: `:1084` (`#### Narrowing-residue offer`). It is HIGH-0 only and advisory to the fixer.
- `qa-fix` Step 2.6 trigger (b): `skills/qa-fix/SKILL.md:623` (`### Step 2.6`). It calls `repeat-subject.mjs` (`shared/resources/repeat-subject.mjs:78`, `export function repeatSubjects`) and fires at the second consecutive gate naming one subject that the previous fix changed. It reads every severity and offers moves to the fixer. Its "Consolidate the contract" row already says a deny-list over a parser's input becomes an allow-list with no carve-outs (`skills/qa-fix/SKILL.md:661`, obs #276).
- `repeat-subject.mjs`'s `gateFiles()` (`:48`) reads `file:` and `status:` per entry. It does not read `severity:`.

**Owner and drift fields.**

- The gate schema's `suggested_owner: dev|sm|po` is at `skills/qa-task/SKILL.md:1413`. The convention is stated at `skills/qa-story/SKILL.md:2239` (`### Suggested Owner Convention`: `po` is a business decision and `sm` is requirements clarification).
- The criteria-drift MEDIUM line becomes a `top_issues[]` entry at `skills/qa-task/SKILL.md:1157` and `skills/qa-story/SKILL.md:1691` (`Each MEDIUM line is a top_issues[] entry`). Neither says which `suggested_owner` that entry carries. Task.371 gate 1 used `po` by judgement (`docs/tasks/task.371.task-370-probe-follow-ups/task.371.gate.1.task-370-probe-follow-ups.yml:16`).
- `qa-diminishing-returns.js` `readTopIssues` (`:174`) keys on `KEY_RE` (`:239-240`: `id|severity|file|category|status`). It does **not** read `suggested_owner`. Probe: on task.371 gate 3 it returns `[{"id":"T371-QA-1","status":"open"}]` with no owner field (`command node -e` over `readTopIssues`, run 2026-12-15).

**Residual acceptance.**

- HALT option 2 reads `Accept the residual (loop limit only)` at `develop-pipeline-step-5-6-qa-loop.md:2263` (story) and `:2288` (task). The note at `:2312` says the writer `refuses a FAIL gate`, but the option text does not, and the offer is not gated.
- The Phase 0b offer is in `skills/develop-task/SKILL.md:340` and `skills/develop-story/SKILL.md:354` (`**Accept the residual** (halt_reason matches loop-limit only`), and in `develop-pipeline-resume-contract.md:719` (`3b. **Offer the acceptance — loop limit only`). All three key on `halt_reason` only.
- The writer: `shared/resources/accept-qa-residual.js:281` (`planGateEditRaw`) returns `fail-gate` for a `FAIL` token (`:289-292`) and accepts `PASS`, `CONCERNS` and `WAIVED`. It has no read-only mode. Every refusal is decided before the first write (header, `:42`).

**Per-cycle gate comment.**

- `develop-pipeline-step-5-6-qa-loop.md:558` (`**The per-cycle gate comment is posted by the QA skill itself**`): the orchestrator posts nothing. The QA skills' call is `skills/qa-task/SKILL.md:2171` and `skills/qa-story/SKILL.md:2709` (`--stage "qa-gate-${QA_CYCLE}"`, slots `verdict`, `blocking_count`, `open_count`; collector: `call-sites.js --engine tracker-comment`).
- `tracker-comment.js` returns `already` when the stage marker exists (`shared/resources/tracker-comment.js:893`), and never posts over `unverifiable` (`:37`).
- The QA skills' **PR** comment carries no marker, and that is deliberate (`skills/qa-task/SKILL.md`, `**This comment is per-cycle and deliberately not idempotent.**`).

### Measurement (obs #117)

The strike sequences in § 2 come from this command, run 2026-12-15 on `7a6a97d2b`. It lists each gate's verdict and the `file:` of its HIGH entries:

```bash
for t in 348 322; do for g in $(ls docs/tasks/task.$t.*/task.$t.gate.*.yml | sort -t. -k4 -n); do
  echo "$(basename $g | cut -d. -f3-4) $(grep -m1 '^gate:' $g) $(awk '/^top_issues:/{t=1;next} t&&/^[^ #-]/{t=0} t' $g \
    | grep -E 'severity|file:' | paste - - | grep -i high | sed -E 's/.*file: *//' | sort -u | tr '\n' ' ')"; done; done
```

The test fixtures, not this prose, hold the outcome.

### Target Architecture

**One owner-decision halt with two triggers**, evaluated in Outcome branching **after** the Convergence check and the route classifier, and **before** the budget test. It is a resolution of the two arms that road to 5b, not a new arm, so the five-arm exhaustiveness held by `pr-review-loop-parity.test.mjs` is unchanged. It runs only on a 5a entry. A 5c `REQUEST CHANGES` re-entry skips it, as the narrowing offer does.

1. **Owner-only queue (obs #253).** New pure function `classifyOwnerOnly(gateContent)` in `qa-diminishing-returns.js`. It returns `owner-only` when (a) at least one entry is open, (b) every open entry's `suggested_owner` is `po` or `sm`, and (c) no `nfr_validation.*.status` reads other than PASS (via `readNfrStatuses`, `:342`). Otherwise it returns `has-dev-entry`, `no-open-entry`, `nfr-not-pass` or `gate-unreadable`. It never throws. A missing `suggested_owner` counts as `dev`. On `owner-only`: write `**Action**: Halting — owner decision required`, run `set-qa-phase.sh 5a`, commit gate N and QA report N, then `--halt --reason owner-decision`. The resume table's new row re-enters at **5a**. Phase 0b refuses that re-entry (re-surfacing the halt) when nothing changed since the halt. The base is **the commit that last wrote gate N**, not the gate's `head:`: the halt itself commits gate N, QA report N and the task document's QA section after `head:`, so a comparison from `head:` never reads "unchanged" (task.371 gate 3: `git diff --stat 2396728a dbd5a6bc` lists those three files). So the halt commits everything the cycle wrote in the work item's directory, the implementation report included, and the refusal compares the **working tree** (an uncommitted owner edit counts) against that commit, the report excluded: `G=$(git log -1 --format=%H -- "$GATE_N"); git diff --quiet "$G" -- . ':(exclude){doc-directory}/*.implementation.*'`. Exit 0 refuses, exit 1 re-enters, and an empty `G` or any other exit is "could not look": surface it and do not re-enter. An untracked new file is not seen; the halt message says to commit the change.
2. **Design decision (obs #206, #228).** `repeat-subject.mjs` gains `--severity high`, which filters both gates' entries to `severity: high` before the subject comparison (the default is unchanged, so `qa-fix` Step 2.6 reads as before). From cycle 2, run it over gate N, gate N-1 and cycle N-1's qa-fix commit. Those commits are looked up on this branch and by this work item's own subject, anchored at both ends (`git log -E --grep="^fix\(task\.{id}\): qa-fix cycle {N-1}( |$)" origin/{base}..HEAD`, `fix(story.{P}.{E}.{S})` for a story): a bare `qa-fix cycle {N-1}` also matches another work item's commit, cycle 1 matches cycle 10, and a subject may end at the number. No commit found is "could not look". A non-empty `subjects` list halts **unless** the subject is already on its third strike (the third-strike rule then governs) or the report's Decisions Log already holds `Design decision: {file}` from an earlier owner answer. On a halt, write `**Action**: Halting — design decision required`, an Issues Log entry naming the mechanism (from the two `finding:` texts), the edge case each gate found, and a simpler alternative, then `--halt --reason design-decision` at `qa_phase: 5b`. On resume, Phase 0b asks the owner **keep** (patch allowed, and the third-strike rule still binds), **replace** with the named alternative, or **waive**. It logs `Design decision: {file} — {keep|replace|waive} by {owner}` and re-enters at **5b**, passing the chosen move's text to qa-fix as `Approved option: {text, verbatim}`, the form the loop already uses for a named option (task.375; qa-fix Step 2a). For **replace**, the text says the named mechanism may not be patched. The pre-strike paragraph at `:1043` is **replaced** by this trigger: its input (HIGH in one file on two cycles, with the fix touching it) is a subset of the new trigger's. Its "pipeline-created file → delete or replace" advice becomes the escalation entry's recommended answer for such a file.
3. **At the budget.** When `N == QA_MAX_CYCLES`, the budget test fires first, as today. The loop-limit escalation entry then names any owner-only entries and any HIGH repeat subject under a new `**Owner decisions pending**` line. This keeps every loop-limit decision the tests hold.

**Residual acceptance (obs #209).** `accept-qa-residual.js` gains `--check`: it runs the same plan (`planGateEdit` and `planReportEdit`) and writes nothing. It prints `acceptable` (exit 0), `already` (exit 0) or the refusal the real call would print (exit 1). Phase 0b runs it and offers "Accept the residual" only on exit 0. HALT option 2's text says the option applies to a non-FAIL gate (CONCERNS, or PASS with open entries). It also says a FAIL gate's owner chooses between a grant (option 4), fixing by hand (option 1), or leaving the PR open behind a follow-up task.

**Gate comment (obs #200).** Immediately after 5a reads gate N, the loop runs one `tracker-comment.js --stage "qa-gate-${N}"` call. The body is rebuilt from the gate in the shape of `qa-task` Step 13b (`QA {verdict} ({quality_score}/100) — PR #{n}: {url}`), with the same three slots. `already` is the expected outcome. `posted` means the QA skill missed it: log it in the Issues Log. `unverifiable` and other reasons are logged and never block. The `:558` paragraph is rewritten.

### Resume states the new rules must hold in

| State on resume | Expected |
| --- | --- |
| `owner-decision` halt, nothing changed since the halt commit | Refused, halt re-surfaced, nothing restored |
| `owner-decision` halt, owner's change committed | Re-enter at 5a as cycle N+1 |
| `owner-decision` halt, owner's change uncommitted (tracked file) | Re-enter at 5a as cycle N+1 |
| `owner-decision` halt, gate N never committed | "Could not look": surfaced, not re-entered |
| `design-decision` halt, no answer yet in the Decisions Log | Ask keep / replace / waive; re-enter at 5b on gate N |
| `design-decision` halt, answer already logged for that file | No second prompt; re-enter at 5b with the logged move |
| A later gate, subject with a logged `Design decision: {file}` | No halt for that file |
| Report behind the gates (a gate with no `### QA Cycle` entry) | The existing back-fill runs first; the halt's `halt_reason` still decides the arm |
| In-place continuation after a compaction, no halt | Unchanged: the lock is kept and neither rule runs |

### Important Clarifications

- **Where the seeded remedies were narrowed to keep decisions the tests hold (obs #156).**
  - *Action value set* (`pr-review-loop-parity.test.mjs:535`): the remedy needs a value for a halt that is neither a loop limit nor a stall. The set is **extended** by two `Halting —` values. The test's regex changes with it, and that is a held decision this task overrides, named here.
  - *`Escalating —` precedence* (`:2057`): kept. A parallel `Halting —` precedence sentence is added, and the test gains one assertion for it.
  - *Loop-limit escalation*: kept. The owner-decision triggers run only below the budget (Target Architecture item 3).
  - *Route classifier and Convergence check*: kept. The new triggers run after both, so a gate the Diminishing-returns exit or the Cosmetic-residue exit hands to 5c still goes there.
  - *task.121's "orchestrator posts nothing"* (`transition-protocol-parity.test.mjs:729-735`, a comment, not an assertion): the race it guarded against was two writers posting **at the same moment** for one marker. The new call runs after the QA skill returns, so the skill's post wins and the loop's call reads `already`. The test's `REQUIRED` list is unchanged.
- **Obs #209's "CONCERNS-only" is corrected.** The writer accepts `PASS`, `CONCERNS` and `WAIVED` gates and refuses only `FAIL` (`accept-qa-residual.js:289-297`). The option text says "a non-FAIL gate".
- **The QA skills' PR comment is not ensured.** It carries no marker, by design, so a post-if-missing call would double-post. Only the tracker-issue comment is ensured.
- **Dropped as already shipped (obs #206).** `red-first.js` now clears `NODE_TEST_CONTEXT` and resists `NODE_OPTIONS=--test-only` (`shared/resources/tests/red-first.test.mjs:1173`, `a caller's NODE_OPTIONS=--test-only does not reach the block's runs`). "Second finding → allow-list with no carve-outs" is `qa-fix` Step 2.6 trigger (b) (task.297) plus the allow-list rule at `skills/qa-fix/SKILL.md:661` (obs #276). This task carries only the part not shipped: escalating to the **owner** at the second strike.

---

## 4. Scope

### In Scope

✅ Owner-only halt: `classifyOwnerOnly`, `readTopIssues` reading `suggested_owner`, Outcome branching wiring, the resume row, Phase 0b re-entry at 5a, and `suggested_owner: po` stated for criteria-drift entries in `qa-task` and `qa-story`.
✅ Design-decision halt: `repeat-subject.mjs --severity high`, the wiring, the escalation entry, Phase 0b's keep / replace / waive prompt, and the pre-strike paragraph replaced.
✅ `accept-qa-residual.js --check` (and the `.sh` pass-through), gating of the Phase 0b offer, and the HALT option 2 text in both templates.
✅ The post-if-missing `qa-gate-{N}` tracker comment, and the `:558` paragraph rewritten.
✅ Tests, CHANGELOG, `npm run bundle`, and `npm run generate-catalog` if a description changes.

### Out of Scope

❌ `develop-bug`'s verify loop (`skills/develop-bug/references/develop-bug-step-5-6-verify-loop.md`): it has no owner-only entries or third-strike rule. It can be a follow-up.
❌ Ensuring the QA skills' PR comment, which carries no marker (see § 3).
❌ Changing `red-first.js` or `qa-fix` Step 2.6. Both already carry obs #206's mechanical parts.
❌ Asking the owner mid-run with a prompt instead of halting. Pipelines run unattended under `develop-next`, so the owner decision is a HALT plus a Phase 0b prompt (open question 1 in Notes).

---

## 5. Breaking Changes

None to an API. The pipeline changes behaviour in these places that a consumer may notice:

1. **A run that used to loop now halts.** An owner-only gate, or a second consecutive HIGH gate on one file the fix touched, now halts below the budget. *Migration*: on resume, answer the Phase 0b prompt. A run that wants the old behaviour answers "keep", which allows the patch, and the third-strike rule still applies.
2. **Two new `**Action**` values and two new `halt_reason` values** (`owner-decision`, `design-decision`). *Migration*: readers of the Action row (the resume table, `accept-qa-residual.js` `planReportEdit`) must treat them as "left the loop, not escalated". A report written before this task carries none of them, so nothing back-fills.
3. **"Accept the residual" disappears from Phase 0b on a FAIL gate.** *Migration*: none. The route always failed there with `fail-gate`.
4. **A gate's flow-style `nfr_validation` entry is now read.** The Diminishing-returns exit also refuses on a flow-style status other than PASS, and on a block it cannot read. *Migration*: none.

---

## 6. Implementation Plan

> Detailed implementation guide: [task.381.plan.qa-loop-escalates-designs-and-owner-only-entries.md](task.381.plan.qa-loop-escalates-designs-and-owner-only-entries.md)

### Phase 1: Residual acceptance offered only where it is accepted (obs #209) — Low risk

- [x] `accept-qa-residual.js`: add a `check` option to `acceptResidual` that returns `acceptable` (or `already`) after both plans pass, before any `writeAtomic`. Add a CLI `--check` that makes `--approved-by` and `--reason` optional.
- [x] `accept-qa-residual.sh`: pass `--check` through. Under `--check` it writes no lock.
- [x] Phase 0b in `skills/develop-task/SKILL.md`, `skills/develop-story/SKILL.md` and resume contract step 3b: run `--check` first, and offer "Accept the residual" only on exit 0. On `fail-gate`, say why, and list the FAIL choices.
- [x] HALT option 2 in both templates (`develop-pipeline-step-5-6-qa-loop.md:2263`, `:2288`): "(loop limit, non-FAIL gate only)", plus one line naming a FAIL gate's choices.

### Phase 2: Owner-only queue halts at 5a (obs #253) — Medium risk

- [x] `qa-diminishing-returns.js`: `KEY_RE` and the entry shape read `suggested_owner` (case-insensitive). Add `classifyOwnerOnly(gateContent)` with the five reasons listed in § 3, and export it.
- [x] `qa-task` Step 5 and `qa-story` (the criteria-drift paragraph): the drift entry carries `suggested_owner: po`.
- [x] Outcome branching: an owner-decision block after the route classifier and before the budget test (only when `N < QA_MAX_CYCLES`, and only on a 5a entry). On `owner-only`: write the Action and PR Review rows, run `set-qa-phase.sh 5a`, commit gate and report (path 2's shape), push held, `--halt --reason owner-decision`, and print the HALT message listing each entry's `suggested_action`.
- [x] Add the Action value `Halting — owner decision required` to the closed set at `:429-430`.
- [x] Resume contract: a `Halting —` precedence sentence and a row for each new value. Phase 0b re-entry for `owner-decision` at 5a, refused while the working tree matches the commit that last wrote gate N, the implementation report excluded (§ 3, item 1). The refusal is a fenced block in the resume contract that a test extracts and runs.

### Phase 3: Two strikes on one mechanism halt for a design decision (obs #206, #228) — Medium risk

- [x] `repeat-subject.mjs`: `gateFiles(text, { openOnly, severity })` reads `severity:`. `repeatSubjects` and the CLI take `--severity high`. The default is unchanged.
- [x] Owner-decision block, design trigger: cycle ≥ 2, run `repeat-subject.mjs --severity high --fix-commit <cycle N-1 qa-fix commit>`, and skip subjects on a third strike or with a logged `Design decision: {file}`. A non-zero exit is logged as "could not look", never read as no subjects.
- [x] On a halt: an Issues Log entry (mechanism, edge case per gate, simpler alternative), the Action `Halting — design decision required`, and `--halt --reason design-decision` at `qa_phase: 5b`.
- [x] Phase 0b: keep / replace / waive prompt, the Decisions Log line, re-entry at 5b, and the move's text passed to qa-fix as `Approved option:`.
- [x] Replace the pre-strike paragraph (`:1043`) with a pointer to the design trigger, keeping its pipeline-created-file advice as the recommended answer.
- [x] Loop-limit templates: add a `**Owner decisions pending**` line (owner-only entries and HIGH repeat subjects, or "none").

### Phase 4: Post-if-missing qa-gate comment (obs #200) — Low risk

- [x] After 5a reads gate N, when `TRACKER_ISSUE` is set: write the body with the file tool to `.claude/state/qa-gate-ensure-body.md`, read `open_count` via `gate-open-count.js` and `blocking_count` from the gate, and make one `tracker-comment.js --stage "qa-gate-${N}"` call with `verdict`, `blocking_count` and `open_count`. Branch on `reason` (`already`, `posted`, `unverifiable`, other).
- [x] Rewrite `:558-566` to say the skill posts and the loop makes sure, and why that is not task.121's race.

### Phase 5: Tests, bundle and docs — Low risk

- [x] Unit tests for each engine change, a wiring test for the step-doc blocks, and parity-test updates (see § 8).
- [x] `npm run bundle` (it brings `repeat-subject.mjs` and `gate-open-count.js` into `develop-task` and `develop-story`), `npm run bundle:check`, and the CHANGELOG entry.
- [x] Doc sweep: grep for every restatement of HALT option 2, the pre-strike shape and "orchestrator posts nothing" (`git grep -n 'pre-strike\|loop limit only\|posts nothing to the tracker'`) and update each one, or name it as out of scope.

---

## 7. Files Summary

### Files to Modify (Core Implementation)

1. `shared/resources/develop-pipeline-step-5-6-qa-loop.md`: owner-decision block, Action set, pre-strike paragraph, HALT option 2, `**Owner decisions pending**`, the gate-comment block and the `:558` paragraph
2. `shared/resources/develop-pipeline-resume-contract.md`: precedence sentence, two resume rows, step 3b `--check`, and re-entry for the two halt reasons
3. `skills/develop-task/SKILL.md` and `skills/develop-story/SKILL.md`: Phase 0b blocks
4. `shared/resources/qa-diminishing-returns.js`: `suggested_owner` and `classifyOwnerOnly`
5. `shared/resources/repeat-subject.mjs`: `--severity`
6. `shared/resources/accept-qa-residual.js` and `shared/resources/accept-qa-residual.sh`: `--check`
7. `skills/qa-task/SKILL.md` and `skills/qa-story/SKILL.md`: `suggested_owner: po` on criteria-drift entries
    - New (added in QA): `shared/resources/owner-change-since-gate.sh`, the resume refusal as a script

### Files to Modify (Tests)

8. `shared/resources/tests/qa-diminishing-returns.test.mjs`, plus new fixtures under `shared/resources/tests/fixtures/qa-diminishing-returns/` (`owner-only-t371-gate-3.yml`, `owner-mixed-t371-gate-2.yml`, `owner-missing.yml`, `owner-nfr-fail.yml`)
9. `evals/shared/tests/repeat-subject.test.mjs`
10. `shared/resources/tests/accept-qa-residual.test.mjs` and `shared/resources/accept-qa-residual.test.sh`
11. `evals/shared/tests/pr-review-loop-parity.test.mjs` (`:535` value set, plus the `Halting —` precedence)
12. New: `evals/shared/tests/qa-owner-decision-wiring.test.mjs`
13. Already-covering guards that must stay green: `shared/resources/tests/comment-slot-coverage.test.mjs` and `tests/mutation-call-site-coverage.test.js` (they collect the new `tracker-comment.js` site automatically)

### Files to Modify (Dependencies)

14. None. Generated: `skills/{develop-task,develop-story,qa-fix,qa-task,qa-story,finalise}/references/*` via `npm run bundle`.

### Files to Modify (Documentation)

15. `CHANGELOG.md`
    - New (added after DoD run 1): `docs/runbooks/qa-flow.md` and the `develop-task` and `develop-story` READMEs show the two halts; `repeat-subject.mjs` also reads a one-line `{…}` gate entry, and stays self-contained

### Files to Delete

None.

---

## 8. Testing Strategy

### Unit Tests

- `classifyOwnerOnly`: task.371 gate 3 → `owner-only`; task.371 gate 2 (T371-QA-1 `po` plus T371-QA-3 `dev`) → `has-dev-entry`; an entry with no `suggested_owner` → `has-dev-entry`; `po`-only with an `nfr_validation` CONCERNS → `nfr-not-pass`; every entry closed → `no-open-entry`; non-string input → `gate-unreadable` (no throw). Control: an `sm`-only queue → `owner-only` (open question 2).
- `repeat-subject.mjs --severity high`: task.348 gates 2→3 with a fix commit touching `roadmap-tick.js` → `["shared/resources/roadmap-tick.js"]`; the same pair without `--severity` → unchanged from today's output; a pair where the previous HIGH is now MEDIUM → `[]`; a HIGH pair whose fix did not touch the file → `[]` (condition 3, the control).
- `accept-qa-residual.js --check`: a FAIL gate → `fail-gate`, exit 1, no byte changed (hash before and after); a CONCERNS gate with open entries → `acceptable`, exit 0, no byte changed; a gate already accepted → `already`.
- Command: `node --test shared/resources/tests/qa-diminishing-returns.test.mjs evals/shared/tests/repeat-subject.test.mjs shared/resources/tests/accept-qa-residual.test.mjs && bash shared/resources/accept-qa-residual.test.sh`

### Integration Tests

- `qa-owner-decision-wiring.test.mjs` runs the step doc's owner-decision block over fixture gates in a temp directory (removed in `t.after`). Owner-only → halt branch selected and `qa_phase` 5a written. Mixed → falls through to the budget test. Design trigger on task.348 gates 2–3 → halt with `qa_phase` 5b. Same gates with `Design decision: shared/resources/roadmap-tick.js` in the report → no halt. A broken `repeat-subject.mjs` → "could not look", never a silent no-halt.
- The same wiring test extracts and runs the resume contract's two new fenced blocks: the owner-decision refusal (in a temp git repository: unchanged → refused; committed change → re-enter; uncommitted change → re-enter; gate never committed → could not look) and the `--check` gate on the "Accept the residual" offer (FAIL gate → not offered; CONCERNS gate → offered). The design-trigger case includes another work item's `qa-fix cycle` commit newer than this one's, as the control. The owner-only and design cases also assert the lock's `qa_max_cycles` is unchanged, and the gate-comment case asserts exactly one `tracker-comment.js` call.
- Restore keeps the phase the halt wrote: `advance-pipeline-lock.test.sh:436` already shows `--restore` keeps a snapshot's `qa_phase`. Add one case with `halt_reason: owner-decision` and `qa_phase: 5a`.
- The gate-comment block: with a stub `tracker-comment.js` answering `already`, `posted` and `unverifiable`, each branch logs its line and none exits non-zero.

### Performance Tests

- Not applicable. The new checks are one engine call each per cycle.

### Consumer Tests

- Run `npm run test:remote` (the full `ci:fast`). The parity suites (`pr-review-loop-parity`, `transition-protocol-parity`, `comment-slot-coverage`, `qa-loop-lock-fields-parity`) are the consumers of the changed prose.
- **Mutation list.** Remove the owner-only block → the wiring test's owner-only case goes red. Drop `suggested_owner` from `KEY_RE` → the `classifyOwnerOnly` task.371 gate 3 case goes red. Make `--severity` a no-op → the MEDIUM-pair case goes red. Let `--check` call `writeAtomic` → the hash case goes red. Remove the gate-comment block → `comment-slot-coverage`'s floor or the wiring test goes red.

---

## 9. Success Criteria

### Functional

- [ ] `classifyOwnerOnly` returns `owner-only` for task.371 gate 3 and `has-dev-entry` for task.371 gate 2 (Phase 2 states the branch; fixtures copied from `docs/tasks/task.371.*`)
- [ ] A gate whose every open entry is owner-only, below the budget, halts before 5b with `**Action**: Halting — owner decision required` and `qa_phase: 5a`, and qa-fix is not invoked (Phase 2; wiring test)
- [ ] A resume after an owner-decision halt re-enters at 5a, and refuses (re-surfacing the halt) when nothing outside the implementation report changed since the commit that last wrote gate N (Phase 2; wiring test)
- [ ] `repeat-subject.mjs --severity high` returns `["shared/resources/roadmap-tick.js"]` for task.348 gates 2→3 with a fix commit touching it, and its output without `--severity` is unchanged for every existing test case (Phase 3)
- [ ] A second consecutive HIGH gate on one file the fix touched, below the budget and not on a third strike, halts with `**Action**: Halting — design decision required`. An Issues Log entry names the mechanism and a simpler alternative, and a logged `Design decision: {file}` suppresses a second halt for that file (Phase 3)
- [ ] `accept-qa-residual.js --check` returns `fail-gate` (exit 1) on a FAIL gate and `acceptable` (exit 0) on a CONCERNS gate with open entries, and changes no byte in either case (Phase 1)
- [ ] Phase 0b offers "Accept the residual" only when `--check` exits 0, and HALT option 2 in both templates names the non-FAIL condition and a FAIL gate's choices (Phase 1)
- [ ] After each gate 5a reads, the loop makes one `tracker-comment.js --stage "qa-gate-${N}"` call with `verdict`, `blocking_count` and `open_count`, and a `posted` answer is logged in the Issues Log (Phase 4)

### Performance

- [ ] No new network call except the one `tracker-comment.js` call per cycle, which reads the marker and posts only when it is missing (wiring test: exactly one stub call)
- [ ] No change to the loop's cycle budget: neither halt consumes a cycle (wiring test: `qa_max_cycles` unchanged)

### Code Quality

- [ ] `npm run test:remote` passes (the `ci:fast` route, including `bundle:check`)
- [ ] Each mutation in § 8's list turns its named test red, with the mutation and test recorded in the QA report
- [ ] `npm run validate -- <dir>` passes for each of `skills/develop-task/`, `skills/develop-story/`, `skills/qa-task/` and `skills/qa-story/` (it takes one directory per run), with the four results recorded in the QA report
- [ ] `npm run lint:shell` passes (`accept-qa-residual.sh` is edited, and `ci:fast` does not run ShellCheck), with the result recorded in the QA report

### Migration

- [ ] CHANGELOG entry names the two new halts, the two new `halt_reason` values and `--check`
- [ ] Every restatement found by the § 6 Phase 5 doc-sweep grep is updated or named as out of scope in the QA report

---

## 10. Risk Assessment

### High Risk Areas

1. **The design trigger halts runs that patching would have finished.**
   - Probability: Medium. Impact: Medium (one owner interaction per false halt).
   - Mitigation: three conditions must all hold (HIGH on both gates, same file, the fix touched it). The owner's "keep" answer is logged and suppresses a second halt for that file. task.117-shaped loops (MEDIUM narrowing at HIGH 0) cannot fire it.
   - Rollback: revert Phase 3 alone. Phases 1, 2 and 4 do not depend on it.

### Medium Risk Areas

1. **Parity tests pin the Action set and the precedence sentence.** Extending them is a decision change. Mitigation: § 3 names both, and the tests change in the same commit.
2. **The owner-only rule keys on a field the QA skills fill by judgement.** Mitigation: Phase 2 makes `po` mandatory for criteria-drift entries, and a missing owner counts as `dev`, so a misfiled entry loops as today and never halts wrongly.
3. **The resume reads a new `halt_reason`.** Mitigation: both values fall into the resume contract's "any other halt_reason → `--restore` here" bullet (`develop-pipeline-resume-contract.md:228`), and the wiring test pins the 5a and 5b phases.

### Low Risk Areas

1. **The post-if-missing comment double-posts.** It cannot: the engine reads its own marker and answers `already`, and the PR comment is not touched.
2. **`--check` drifts from the real call.** It cannot: both run one plan function, so there is one reading of the gate (obs #134).

---

## 11. Rollback Plan

### Immediate Rollback (< 1 hour)

- **Triggers**: an owner-decision halt fires on a gate with a `dev` entry, a resume after one re-enters at the wrong phase, or the gate-comment call posts a second comment.
- **Steps**: (1) `git revert` the task's merge commit on `develop`. (2) `npm run bundle`. (3) Delete any `last-halt.json` carrying `owner-decision` or `design-decision`, and resume those runs with `set-qa-phase.sh` by hand.
- **Validation**: `npm run test:remote` green. `git grep -n 'Halting —' shared/resources` returns nothing.

### Partial Rollback (1-2 hours)

- **When to use**: only the design trigger misfires. Revert Phase 3's commits (the `repeat-subject.mjs` flag may stay, since its default is unchanged) and restore the pre-strike paragraph from `7a6a97d2b`.

### Forward Fix (< 4 hours)

- **When to use**: a wording defect in a HALT message or Phase 0b prompt. Fix in place. No state migration is needed.

### Rollback Triggers

- **Critical**: a halt that loses the lock (no snapshot), or a resume that re-runs `/finalise` over an ungated head.
- **Non-critical**: a misworded option, or a missing Issues Log line. Fix forward.

---

## QA Testing Results

**QA Status**: PASS
**QA Engineer**: QA Engineer
**Testing Date**: 2026-12-31
**Quality Score**: 100/100
**Gate Decision**: PASS

### QA Report
- **Full Report**: [task.381.qa.7.qa-loop-escalates-designs-and-owner-only-entries.md](./task.381.qa.7.qa-loop-escalates-designs-and-owner-only-entries.md)
- **Gate File**: [task.381.gate.7.qa-loop-escalates-designs-and-owner-only-entries.yml](./task.381.gate.7.qa-loop-escalates-designs-and-owner-only-entries.yml)

### Test Coverage Summary
- **Tests Executed**: 10,273 pass, 0 fail, 3 skipped
- **Phases Verified**: 5/5
- **Critical Issues**: 0
- **NFR Status**: Security: PASS, Performance: PASS, Reliability: PASS, Maintainability: PASS

### Key Findings
Both gate 6 findings are fixed. Two low limits of the `--severity` filter are carried as deferred work.

## Definition of Done - Gaps Identified

**Run 1, historical.** The three gaps below were fixed in `6c40f7729`, and QA cycles 6 and 7 ran after that fix. The status and next steps in this section are as run 1 wrote them.

**Status:** IN PROGRESS. QA gate 5 PASS (100/100) and PR review APPROVE; `/finalise` found three gaps, all low.

### Missing Criteria:

- ⚠️ `docs/runbooks/qa-flow.md`, "How the loop ends", counts five exits and omits the owner-decision and design-decision halts.
- ⚠️ The `develop-task` and `develop-story` README flowcharts and resume diagrams do not show the two halts or their `halt_reason` values.
- ⚠️ `repeat-subject.mjs --severity high` returns no subject for gate entries written as one-line `{…}` mappings, so the design halt does not fire on them.

### Next Steps:

- [ ] Add both halts to the runbook and the two READMEs.
- [ ] Read one-line entries in `gateFiles` with a test, or record the owner's deferral of case `flow-style-entries` in `deferrals.json`.
- [ ] Resume: the fix is outside `docs/`, so it re-enters QA at 5a before `/finalise`.

**Estimated Effort:** Small.

**Detailed Verification Log:** See `task.381.dod.1.qa-loop-escalates-designs-and-owner-only-entries.md`.

## Definition of Done - PASSED ✅

**Status:** ACCEPTED

- **QA:** gate 7 PASS (100/100), `task.381.qa.7.qa-loop-escalates-designs-and-owner-only-entries.md`; PR review 3 APPROVE
- **Acceptance criteria:** 16/16
- **Tests:** 10,274 pass, 0 fail, 3 skipped on the LAN server; CI green on `997b1081d`
- **Security:** PASS. Three low cases in the gate reader were found and fixed during finalise (`997b1081d`); 86 probes, 0 reproduced
- **Documentation:** CHANGELOG, QA loop document, runbook and both READMEs
- **Compliance:** not applicable

**Task marked as ACCEPTED on:** 2026-12-31. **Detailed Verification Log:** `task.381.dod.2.qa-loop-escalates-designs-and-owner-only-entries.md`.
<!-- change-log-start -->
## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-12-15 | 1.0     | Initial draft — cut from observations #200, #206, #209, #228, #253 | create-task |
| 2026-12-30 | 1.1     | Review passed (8/10): resume refusal re-based on the gate's commit, fix-commit lookup scoped, `Approved option:` form, resume states, test and lint criteria | review-task |
| 2026-12-30 |         | Status → ready-for-development | review-task |
| 2026-12-30 |         | Implemented: owner-decision and design-decision halts, `--severity`, `--check`, gate-comment check. Status → ready-for-review | develop |
| 2026-12-30 |         | QA gate CONCERNS (90/100) — 2 findings | qa-task |
| 2026-12-30 |         | QA findings fixed, 1 iteration: halt commits once; resume check extracted to `owner-change-since-gate.sh` | qa-fix |
| 2026-12-30 |         | QA gate CONCERNS (85/100) — 3 findings | qa-task |
| 2026-12-30 |         | QA findings fixed, 1 iteration: flow-style NFR statuses read; a logged design decision goes with every 5b entry; the design-check warning names its cause | qa-fix |
| 2026-12-30 |         | QA gate CONCERNS (90/100) — 2 findings | qa-task |
| 2026-12-30 |         | QA findings fixed, 1 iteration: the 5b step takes the design move from the logged line; a nested flow map is not an NFR entry | qa-fix |
| 2026-12-30 |         | QA gate PASS (100/100) — 0 findings | qa-task |
| 2026-12-30 |         | QA findings fixed, 1 iteration (PR review): restore case for an owner-decision halt; body status and files list aligned | qa-fix |
| 2026-12-30 |         | QA gate PASS (100/100) — 0 findings, cycle 5 | qa-task |
| 2026-12-30 |  | DoD incomplete — 3 gaps identified | finalise |
| 2026-12-31 |  | DoD run 1 gaps closed (`6c40f7729`): runbook and README diagrams, one-line gate entries | develop-task |
| 2026-12-31 |  | QA gate CONCERNS (90/100) — 2 findings, cycle 6 | qa-task |
| 2026-12-31 |  | QA findings fixed, 1 iteration (cycle 6): `repeat-subject.mjs` is self-contained again and keeps unquoted paths whole | qa-fix |
| 2026-12-31 |  | QA gate PASS (100/100) — 2 low findings carried to Deferred Work, cycle 7 | qa-task |
| 2026-12-31 | 1.2 | DoD passed — accepted (PR #1118) | finalise |
<!-- change-log-end -->

## Progress Tracking

### Phase 1: Residual acceptance offered only where it is accepted

- [x] Complete

### Phase 2: Owner-only queue halts at 5a

- [x] Complete

### Phase 3: Two strikes on one mechanism halt for a design decision

- [x] Complete

### Phase 4: Post-if-missing qa-gate comment

- [x] Complete

### Phase 5: Tests, bundle and docs

- [x] Complete

---

## Implementation Summary

**Completion Date**: 2026-12-30

All five phases are in. Six points differ from the plan:

- **Waive** stamps the one gate entry `status: waived` and leaves the gate token alone; when nothing is left open the run re-enters at 5a, not 5b, because there is nothing to fix (pre-PR review).
- The fix-commit lookup is an anchored regex, not the plan's `-F` string with a trailing space, which misses a subject that ends at the cycle number (§ 3, item 2).
- § 7 names four fixtures. Two are files (`owner-only-t371-gate-3.yml`, `owner-mixed-t371-gate-2.yml`); the missing-owner and NFR cases are inline in the unit tests.
- `package.json` gained the new wiring test in `test:docs:suite`, because it reads gate files under `docs/`.
- The resume refusal is a script, `shared/resources/owner-change-since-gate.sh`, not an inline block in the resume contract, so a probe can run it (QA cycle 1).
- An `owner-decision` or `design-decision` halt defers the lock restore until the owner's answer is checked, not the restore-here rule § 10 names.

## Testing Results

| Check | Result |
| --- | --- |
| `npm run test:remote -- --run ci` (every lane, after the pre-PR review fixes) | 10,262 tests: 10,259 pass, 0 fail, 3 skipped; `eval:all`, `validate:all`, `check:generated`, `bundle:check`, ShellCheck clean. An earlier `ci:fast` run had 2 failures, both in the new test file, since fixed |
| `npm run lint:secrets` | clean (run locally; the LAN container has no gitleaks) |
| `bash shared/resources/accept-qa-residual.test.sh` | 12 passed, 0 failed |
| `npm run bundle:check` | 130 skills, 0 problems |
| `npm run lint:shell` | clean |
| `npm run validate` | pass: `develop-task`, `develop-story`, `qa-task`, `qa-story` |

**Mutations**, each red then reverted:

| Mutation | Red test |
| --- | --- |
| Owner-only branch removed | `owner-only queue: the loop halts for the owner` |
| `suggested_owner` dropped from `KEY_RE` | `classifyOwnerOnly: task.371 gate 3 is owner-only, gate 2 is not` |
| `--severity` made a no-op | `--severity high: a HIGH that was MEDIUM on either gate is not two strikes` |
| `--check` writes | `--check: a CONCERNS gate with open entries → acceptable, no byte changed` |
| Logged `Design decision` ignored | `control: a logged Design decision for the file suppresses the second halt` |
| Fix-commit grep unscoped | `a cycle-10 fix commit is not cycle 1's` |
| Gate comment posted under `qa-gate` without the cycle | the three `gate comment: one call` cases |
| Refusal compares `HEAD`, not the working tree | `resume: an uncommitted owner change re-enters` |
| Refusal counts the implementation report | `resume: nothing changed since the halt is refused` |
| Acceptance offered without the check | `acceptance is offered on a CONCERNS gate and not on a FAIL gate` |

## Deferred Work

- `develop-bug`'s verify loop (out of scope, § 4).
- `qa-fix` Step 2.6 finds the previous fix commit with an unscoped grep (observation #292).
- The three open questions in Notes.
- **T381-CR-701** (LOW) — carried to gate 7 `recommendations.future` (route 2b, cycle 7): with `--severity`, a `#` comment on a severity line drops the severity.
- **T381-CR-702** (LOW) — **fixed** in `997b1081d` (DoD run 2): a deeper `- ` line starts no entry, so a list nested in an entry no longer splits `file` from `severity`.

---

## References

- Observation #200 — QA loop does not ensure the previous cycle's qa-gate comment was posted
- Observation #206 — A reader that infers which tests exist from runner output keeps missing one more shape
- Observation #209 — Loop-limit escalation offered a residual acceptance that refuses FAIL gates
- Observation #228 — QA loop should escalate a design after two strikes on one mechanism
- Observation #253 — QA loop sends an owner-only gate entry (criteria drift) through qa-fix instead of halting for the owner
- Observation review 2026-12-15, group T9 (`skill-observations/reviews/2026-12-15-review.md`)
- Implementation plan: [task.381.plan.qa-loop-escalates-designs-and-owner-only-entries.md](task.381.plan.qa-loop-escalates-designs-and-owner-only-entries.md)

## Notes

**Open questions for the author** (written as the author's best guess in the criteria). The 2026-12-30 review ran unattended and kept all three as written; the owner can still change them before merge:

1. **Halt vs. ask.** Obs #228 says "ask the owner". This task halts and asks at Phase 0b, so unattended `develop-next` runs stop cleanly instead of blocking on a prompt. Is a halt right for interactive runs too?
2. **Which owners are owner-only.** This task counts `po` and `sm` (anything that is not `dev`). Obs #253 names only `po`. Should `sm` loop through qa-fix instead?
3. **Design trigger scope.** It fires on any file. The old pre-strike shape fired only on pipeline-created files. Is a halt on deliverable files (as in task.348 and task.322) wanted, or only the fixer-side offer there?

QA artifacts will land in this directory: `task.381.qa.{N}.qa-loop-escalates-designs-and-owner-only-entries.md`, `task.381.gate.{N}.qa-loop-escalates-designs-and-owner-only-entries.yml` and any `task.381.bug.{N}.{name}.md`.
