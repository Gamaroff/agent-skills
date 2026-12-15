---
id: task.379
title: "Pipeline artifacts pass the remote link check"
type: task
description: "Stop CI's markdown-link-check failing on bare user@host and name@version text that a linkifier turns into mailto links, and make the QA loop read the PR's CI on the head it pushed before it leaves through 5c."
tags: [develop-task, finalise, observation, link-check, qa-loop]
category: refactoring
status: planned
priority: Medium
created: 2026-12-15
updated: 2026-12-15
assignee:
estimated_effort_hours: 16
github_issue: 1086
---

# Technical Task: Pipeline artifacts pass the remote link check

**Status:** Planned
**GitHub Issue**: [#1086](https://github.com/Gamaroff/agent-skills/issues/1086)

---

## 1. Overview

CI's `Docs link check` lane goes red when a pipeline artifact holds a bare `user@host` or `name@version` token, because markdown-link-check autolinks it as a `mailto:` link and reports it dead. No local check catches it, and the QA loop and its 5c exit gate can pass on the same head the lane is red on. This task removes the false red at its source (the checker's config) and makes the QA loop read the PR's CI on the head it pushed before it exits.

**Scope**: the link checker's config and a test that holds it; one CI read added to the shared QA-loop step document's 5c, with its verdict routing; the bundled copies those changes regenerate; and the trap entry.

**Key deliverables**:

1. `.github/markdown-link-check.json` ignores `mailto:` targets, so a bare `user@host` or `name@version` in any Markdown file no longer turns the lane red.
2. A test that fails when that ignore pattern is removed or stops matching the witnessed targets.
3. 5c reads the PR's CI on the pushed head after `/review-pr` returns, and a completed red on that head routes the loop back to 5b as an open finding.

**Expected outcome**: the mailto red cannot recur, and a red remote lane of any other kind is seen inside the QA loop, not first at `/finalise` CI reading 1.

---

## 2. Motivation

### Current Problems

1. **A bare `user@host` or `name@version` fails CI's link check (obs #199, #236).** markdown-link-check@3 autolinks such text as `mailto:` and reports status 400. Measured here on 3.15.0 with the repository config: `ci@192.168.1.249` and `yaml@2.9.0` in prose each print `[✖] mailto:… → Status: 400` and the run exits 1. The same tokens inside backticks are not linked.
2. **It keeps recurring, despite a written trap.** `docs/contributing/traps.md:323` (*A bare host-at-address string in Markdown becomes a `mailto:` link*) has told authors to backtick the string since task.296. The same red has since cost QA cycles on task.317 (`task.317.qa.1…md:111`), task.327 (`task.327.gate.1…yml:28`), task.331 (obs #199) and task.347 (obs #236, #237). A rule that relies on every author, every time, does not hold.
3. **No local check sees it.** `shared/resources/doc-links.js` checks relative links only: its header says `mailto:`, absolute URLs and protocol-relative targets are not relative links (`doc-links.js:69`), and `NOT_RELATIVE_RE` (`doc-links.js:99`) excludes every scheme. A bare `user@host` is not a link in the source at all, so `doc-links.js` exits 0 on the probe file above (`ok doc-links: 0 relative link(s)`).
4. **`/finalise` Step 8a cannot fix it in place (obs #236).** The 8a docs-link clause (`skills/finalise/SKILL.md:3750`, *The engine (`references/doc-links.js` …) reproduces the red*) admits a link-check red only when `doc-links.js` reproduces it. It cannot reproduce a mailto red, so task.347 took the full DoD gaps halt for a one-character docs fix.
5. **The QA loop exits on a head whose remote lane is red (obs #237).** On task.347 the `Docs link check` lane was red on three consecutive heads while gate 4 read PASS and 5c returned APPROVE. The red surfaced at `/finalise` CI reading 1.

### Benefits of the Fix

- The mailto class of link-check red ends for every author, with no rule for anyone to remember.
- The trap entry becomes history rather than an instruction, and the 8a gap for this class closes without widening 8a.
- A red remote lane of any kind is found by the loop, which still has `/qa-fix`, rather than by `/finalise`, which can only halt.

---

## 3. Technical Background

### Current Architecture

**Link checking.** `.github/workflows/docs-link-check.yml` runs on PRs that change `docs/**/*.md`, the root Markdown files, `examples/**/*.md`, `.github/markdown-link-check.json`, the workflow itself or `shared/resources/doc-links.js` (its `on.pull_request.paths`). Over the changed Markdown files it runs two steps: `markdown-link-check@3 --config .github/markdown-link-check.json` (step *Check links in changed files*) and `node shared/resources/doc-links.js --file` (step *Check anchors and tracked-tree links*, added by task 231). The config's `ignorePatterns` list holds four entries (docs.claude.com, the repository's own GitHub URL, and http/https localhost) and no `mailto:` entry (`.github/markdown-link-check.json:2-7`).

**What markdown-link-check does with mailto.** Measured, not recalled: in a scratch install of markdown-link-check 3.15.0, a probe file holding `ci@192.168.1.249`, `yaml@2.9.0` and `someone@example.com` in prose reported the first two `[✖] … Status: 400` and the third `[✓]`, exit 1. The verdict is a syntax check on the address, never a reachability check. With `{ "pattern": "^mailto:" }` appended to a copy of the config, the same file printed all three as `[/]` (ignored) and exited 0.

**Live mailto links.** `git grep -n -i 'mailto:' -- '*.md' ':!docs/tasks/**'` finds only `CHANGELOG.md:8685` (prose about link resolution) and the trap entry. No live document carries a real `mailto:` link, so ignoring the scheme loses no check anyone relies on.

**CI reads inside the QA loop.** `shared/resources/qa-ci-read.sh` (task.238, obs #45) reads a PR's check rollup once, without waiting. `/qa-task` and `/qa-story` call it just before composing the gate (`skills/qa-task/SKILL.md:1375`, `skills/qa-story/SKILL.md:2081`). It maps a result only when the PR head equals local `HEAD`, and emits `CI_STATE=` (`FAILURE | PENDING | CANCELLED | NONE | SUCCESS | HEAD_MISMATCH | UNKNOWN`) and, on FAILURE, one `CI_FINDING` line per red check, tagged `top_issue` (red on the head, not on the base) or `pre-existing`.

**Why that read misses this red.** The read judges the head QA reviewed, before the cycle's own gate and QA report are committed. On a route to 5c, the loop then commits them and pushes once (`push-policy.sh --site qa-pre-5c`, `develop-pipeline-step-5-6-qa-loop.md:482` and the push table at `:1195`). That push is the head a red artifact first reaches CI on, and nothing reads CI on it before the loop exits. 5c asserts the trail is on `origin` (`#### Assert the trail is on the branch`, `:1593`) and invokes `/review-pr --no-code` (`#### Invoke the review`, `:1620`). Its `#### Verdict branching` (`:1660`) routes on the verdict and on `OPEN_COVERAGE` only. `/review-pr` fetches `statusCheckRollup` among its PR fields (`skills/review-pr/SKILL.md:392`) but no verdict rule reads it.

**Observation claim narrowed.** Obs #237 says neither the QA loop nor 5c read the remote rollup. On develop at `7a6a97d2b` the QA skills do read it, at gate composition (task.238). The gap is narrower: no read follows the `qa-pre-5c` push. This task fills that gap and does not add a second read at gate composition.

**Measured latency of the state read** (obs #111). `gh run list --workflow "Docs link check" --limit 10` gave durations of 15 to 30 s. `gh run list --workflow test.yml --limit 6` gave 598 to 940 s. A read taken after `/review-pr` returns (a subagent dispatch measured in minutes) finds the link-check lane completed. The `test` lane is usually still `PENDING` there, and that is the expected outcome, not a failure.

### Target Architecture

- **Config**: `.github/markdown-link-check.json` gains `{ "pattern": "^mailto:" }` in `ignorePatterns`. The workflow is unchanged.
- **Guard**: a new `tests/markdown-link-check-config.test.js` reads the config and applies each `ignorePatterns` entry the way markdown-link-check does (`new RegExp(pattern).test(link)`). It asserts that `mailto:ci@192.168.1.249` and `mailto:yaml@2.9.0` are ignored and that an ordinary `https://` URL is not. The config is otherwise exercised only by CI, so the test is what turns red when the entry goes.
- **5c CI read**: a new `#### Read the PR's CI on the pushed head (after the review)` subsection between `#### Invoke the review` and `#### Verdict branching` runs `qa-ci-read.sh` once on the head the `qa-pre-5c` push sent. `#### Verdict branching` gains one rule ahead of the verdict table. A `CI_FINDING` `top_issue` line takes the **REQUEST CHANGES** arm whatever the verdict, with the CI finding as `/qa-fix`'s input and the same cycle accounting and `N == QA_MAX_CYCLES` escalation. A `pre-existing` line is recorded and routes nothing. Every other `CI_STATE` records `CI_SUMMARY` on the cycle's entry and decides nothing. The **Review failed** arm still takes precedence: a HALT is never overridden by a CI reading.
- **Second mechanism, stated.** The new read sits **beside** the gate-composition read in `/qa-task` and `/qa-story`, and does not replace it. That read judges the head QA reviewed; this one judges the head the loop pushed for 5c. `/finalise` CI reading 1 stays the authority on the acceptance head. The new read only moves a red it would find earlier, to where `/qa-fix` is still live.

### Important Clarifications

- **The 8a clause is not widened.** With `mailto:` ignored, the reds obs #236 names no longer occur, so 8a has nothing of this class to license. Widening 8a's reproduction instrument to markdown-link-check itself would cover other markdown-link-check-only reds (a dead external URL in a QA report), but that needs a network install at `/finalise` and a second output format for `finalise-fix-and-recheck.mjs`'s `✖ <file>:<line>` reader. It is out of scope (see § 4) and listed as an open question.
- **No report-writing rule is added (obs #199's first remedy).** A rule telling authors to backtick `user@host` is the trap entry that already exists and has not held. The config change removes the hazard for every author at once.
- **develop-bug has no 5c.** Its verify-and-fix loop does not use the shared step-5-6 document, so the 5c change reaches `develop-task` and `develop-story` only.

---

## 4. Scope

### In Scope

- ✅ `.github/markdown-link-check.json`: the `^mailto:` ignore pattern.
- ✅ `tests/markdown-link-check-config.test.js`: the config guard.
- ✅ `shared/resources/develop-pipeline-step-5-6-qa-loop.md` § 5c: the CI read and its verdict rule.
- ✅ The bundled copies `npm run bundle` regenerates from that file, including `qa-ci-read.sh` into `skills/develop-task/references/` and `skills/develop-story/references/`.
- ✅ `docs/contributing/traps.md:323`: record that the config now ignores the scheme, so the entry stops instructing.

### Out of Scope

- ❌ Widening `/finalise` 8a's reproduction instrument to markdown-link-check (obs #236's main remedy). The config change removes the class 8a missed. Other markdown-link-check-only reds are a separate decision (see the open question under Notes).
- ❌ A `doc-links.js` or `report-lint.js` check for bare `\S+@\S+` tokens (obs #199's and #236's alternatives). With the scheme ignored, nothing would fail on them.
- ❌ Changing `qa-ci-read.sh`, its bucketing, or the gate-composition read in `/qa-task` and `/qa-story`.
- ❌ Waiting or polling for CI inside 5c. The read is one read, as task.238 decided.
- ❌ `develop-bug`'s verify loop, which has no 5c.

---

## 5. Breaking Changes

**None — API stable.** Ignoring `mailto:` makes the link check accept more, never less. The 5c rule adds one route, to an arm (REQUEST CHANGES) that already exists, with its accounting unchanged. A run that is green on the pushed head behaves exactly as today.

---

## 6. Implementation Plan

> Detailed implementation guide: [task.379.plan.pipeline-artifacts-pass-the-remote-link-check.md](task.379.plan.pipeline-artifacts-pass-the-remote-link-check.md)

### Phase 1: The link checker ignores mailto

**Risk Level**: Low

**Files**: `.github/markdown-link-check.json`, `tests/markdown-link-check-config.test.js` (new), `docs/contributing/traps.md`

**Changes**:

- [ ] Write the config guard first and run it: it must fail on today's config (no entry matches `mailto:`).
- [ ] Add `{ "pattern": "^mailto:" }` to `ignorePatterns` and re-run the guard green.
- [ ] Run markdown-link-check 3.15 in a scratch prefix over a probe file holding a bare `ci@192.168.1.249` and `yaml@2.9.0`, once with the old config (exit 1) and once with the new (exit 0). Record both commands and results in the QA report.
- [ ] Update the trap entry at `docs/contributing/traps.md:323` to say the checker now ignores `mailto:` (this task), keeping the history.

**Dependencies**: none.

### Phase 2: 5c reads CI on the pushed head

**Risk Level**: Medium

**Files**: `shared/resources/develop-pipeline-step-5-6-qa-loop.md`, the bundled copies under `skills/develop-task/references/` and `skills/develop-story/references/`

**Changes**:

- [ ] Add `#### Read the PR's CI on the pushed head (after the review)` between `#### Invoke the review` and `#### Verdict branching`: one `qa-ci-read.sh --vcs "$VCS" --pr {PR}` call with its output written to `.claude/state/5c-ci-read.txt`, and the reason the read comes after the review (the measured lane durations in § 3).
- [ ] Add the CI rule to `#### Verdict branching`, ahead of the table: a `CI_FINDING` `top_issue` line takes the REQUEST CHANGES arm whatever the verdict, Review failed HALTs first, `pre-existing` is recorded only, and every other state records `CI_SUMMARY` and decides nothing.
- [ ] Add the CI finding to the `/qa-fix` invocation this arm makes, so the fixer receives it as a finding with its check name and URL.
- [ ] State in the section that this read sits beside the gate-composition read, and why.
- [ ] Run `npm run bundle` and confirm `qa-ci-read.sh` (and anything it needs) lands in both develop skills' `references/`, then `npm run bundle:check` clean.

**Dependencies**: none on Phase 1. Either can ship first.

### Phase 3: Tests that hold the 5c rule

**Risk Level**: Medium

**Files**: a new `shared/resources/tests/qa-loop-5c-ci-read.test.mjs`

**Changes**:

- [ ] Extract the new subsection's fenced block from the shared document and run it under bash in a scratch repository with `gh` stubbed, once per rollup shape: a completed red `link-check` on the head with green base, the same red on base too, `PENDING`, and a head mismatch. Assert the `CI_STATE` and `CI_FINDING` lines it writes.
- [ ] Assert the verdict rule reads the file the block writes (same path, bound in the same document), so the read and the rule cannot drift apart.
- [ ] Mutation-prove: delete the CI rule and confirm a test goes red; delete the read block and confirm a test goes red.

**Dependencies**: Phase 2.

---

## 7. Files Summary

### Files to Modify (Core Implementation)

1. `.github/markdown-link-check.json` — add the `^mailto:` ignore pattern.
2. `shared/resources/develop-pipeline-step-5-6-qa-loop.md` — the 5c CI read and its verdict rule.

### Files to Modify (Tests)

3. `tests/markdown-link-check-config.test.js` (new) — the config guard. Runs under the existing `'tests/*.test.js'` glob in `package.json` `test:suite`.
4. `shared/resources/tests/qa-loop-5c-ci-read.test.mjs` (new) — executes the 5c read block. Runs under `'shared/resources/tests/*.test.mjs'`.

### Files to Modify (Generated)

5. `skills/develop-task/references/develop-pipeline-step-5-6-qa-loop.md`, `skills/develop-story/references/develop-pipeline-step-5-6-qa-loop.md` — regenerated by `npm run bundle`.
6. `skills/develop-task/references/qa-ci-read.sh`, `skills/develop-story/references/qa-ci-read.sh` — new bundled copies.

### Files to Modify (Documentation)

7. `docs/contributing/traps.md` — the mailto trap entry.
8. `CHANGELOG.md` — one entry.

---

## 8. Testing Strategy

### Unit Tests

**Scope**: the config guard and the 5c read block.

**Actions**:

- The config guard reads the real `.github/markdown-link-check.json`, so a test fixture cannot stand in for it. It asserts the two witnessed mailto targets are ignored and that `https://example.org/page` is not, so a pattern that ignores everything fails.
- The 5c test extracts the block from the shared source, not a copy, and runs it with `gh` stubbed on `PATH`. Every temp directory it creates is removed in a `finally` or `t.after` (`scripts/test-tmpdir.mjs` rejects a new leaking prefix).

**Command**: `node --test tests/markdown-link-check-config.test.js shared/resources/tests/qa-loop-5c-ci-read.test.mjs`, then the full suite through `npm run test:remote`.

### Integration Tests

**Scope**: the real CI lane.

**Actions**: the PR for this task changes `.github/markdown-link-check.json`, which is in `docs-link-check.yml`'s `on.pull_request.paths`, so the lane runs on it. Its green run on the PR head is the end-to-end proof of Phase 1.

### Performance Tests

Not applicable. The 5c read is one `gh pr view` plus, on a red, one `gh run list` per red check, the same cost as the gate-composition read.

### Consumer Tests

The bundled `references/` copies must match their source (`npm run bundle:check`). A consumer install gets the 5c change through `develop-task` and `develop-story`.

---

## 9. Success Criteria

### Functional

- [ ] markdown-link-check 3.15 with the repository config exits 0 on a probe file holding bare `ci@192.168.1.249` and `yaml@2.9.0`, and exits 1 on the same file with the pre-task config. Both runs are recorded in the QA report.
- [ ] `tests/markdown-link-check-config.test.js` passes on the new config and fails with the `^mailto:` entry removed.
- [ ] Given a stubbed rollup whose `link-check` lane is completed red on the head and green on the base, the 5c read block writes `CI_STATE=FAILURE` and a `CI_FINDING` `top_issue` line. This is `qa-ci-read.sh`'s existing FAILURE branch, unchanged.
- [ ] The verdict rule Phase 2 adds routes that `top_issue` line to the REQUEST CHANGES arm on an APPROVE verdict, and the test fails when the rule is deleted.
- [ ] A `PENDING` rollup and a `HEAD_MISMATCH` rollup route nothing, and the cycle's entry records `CI_SUMMARY`.

### Performance

- [ ] The 5c read makes no wait or poll: the block holds one `qa-ci-read.sh` call and no loop.
- [ ] No new CI job or workflow is added.

### Code Quality

- [ ] `npm run bundle:check` passes, and `qa-ci-read.sh` is present in both develop skills' `references/`.
- [ ] `npm run validate -- skills/develop-task/` and `npm run validate -- skills/develop-story/` pass.
- [ ] Both new tests are mutation-proven: each named mutation in § 6 turns a test red, recorded in the QA report.
- [ ] The full suite passes under `CI=true` through `npm run test:remote`.

### Migration

- [ ] `docs/contributing/traps.md` no longer tells authors to backtick host-at-address strings as the fix, and says why.
- [ ] `CHANGELOG.md` has one entry naming both changes.

---

## 10. Risk Assessment

### High Risk Areas

None.

### Medium Risk Areas

1. **The CI rule sends a run back to 5b on a red it cannot fix.**
   - Risk: a flaky lane red on the head and green on the base reads `top_issue`, and `/qa-fix` has nothing to change.
   - Probability: Low. Impact: one wasted cycle.
   - Mitigation: the same mapping already governs the gate-composition read, and `qa-fix`'s no-code-change HALT ends a cycle with nothing to fix. The CI finding carries its URL, so the fixer can see a flake.
   - Rollback: revert Phase 2 alone.
2. **The bundler does not reach `qa-ci-read.sh` from the develop skills.**
   - Risk: the block names a script that is not installed in `develop-task`'s `references/`.
   - Probability: Medium. Impact: 5c HALTs on a missing file in a consumer.
   - Mitigation: Phase 2's last step checks both copies exist after `npm run bundle`. The rules for which spelling the bundler follows are in `skills/create-skill/SKILL.md` § *Cite or depend*.

### Low Risk Areas

1. **A real mailto link stops being syntax-checked.** No live document carries one (§ 3), and the check was never a reachability test.
2. **The read finds `test` still pending.** Expected, per the measured durations. It decides nothing, and `/finalise` still reads CI on the acceptance head.

---

## 11. Rollback Plan

### Immediate Rollback (< 1 hour)

**Triggers**: the link-check lane goes red on develop after merge for a reason the ignore pattern caused, or 5c HALTs on a missing `qa-ci-read.sh`.

**Steps**:

1. Revert the merge commit on develop.
2. Re-run `npm run bundle:check` to confirm the copies match.

**Validation**: the link-check and `test` lanes are green on the revert.

### Partial Rollback (1-2 hours)

**When to use**: only one phase misbehaves. Phase 1 (config and its test) and Phases 2–3 (5c) touch no common file except `CHANGELOG.md`, so either can be reverted alone.

### Forward Fix (< 4 hours)

**When to use**: the 5c rule routes a state it should not. Fix the rule and add the shape to the Phase 3 test.

### Rollback Triggers

- **Critical**: 5c HALTs on every run; the link-check lane fails on a file it passed before.
- **Non-critical**: a flaky lane costs one extra cycle. Fix forward.

---

## Change Log

<!-- change-log-start -->

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2026-12-15 | 1.0 | Initial draft — cut from observations #199, #236, #237 | create-task |

<!-- change-log-end -->

---

## Progress Tracking

- [ ] Phase 1: The link checker ignores mailto
- [ ] Phase 2: 5c reads CI on the pushed head
- [ ] Phase 3: Tests that hold the 5c rule

---

## References

- Observation #199 — user@host in a pipeline artifact autolinks to a dead mailto and turns CI link-check red
- Observation #236 — finalise 8a docs-link clause cannot license a markdown-link-check-only red (mailto autolink)
- Observation #237 — QA loop and 5c pass while the PR's remote link-check lane is red on the same head
- Task 231 (doc-links.js added to the link-check workflow), task 238 (`qa-ci-read.sh`), task 319 (`push-policy.sh` and the `qa-pre-5c` site).

---

## Notes

- QA report: `task.379.qa.{N}.pipeline-artifacts-pass-the-remote-link-check.md`; bugs: `task.379.bug.{N}.{name}.md`; gate: `task.379.gate.{N}.pipeline-artifacts-pass-the-remote-link-check.yml`, all in this directory.
- **Open question for the author**: should `/finalise` 8a also accept a markdown-link-check reproduction, for reds other than mailto (a dead external URL in a co-located artifact)? This task leaves 8a alone because the config change removes the class obs #236 recorded.
- **Open question for the author**: the 5c read is placed after `/review-pr` returns, not straight after the `qa-pre-5c` push as obs #237 proposed, because the link-check lane takes 15 to 30 s and a read straight after the push would almost always read `PENDING`. The cost is that a red found there sends an APPROVE back to 5b and the next exit runs 5c again.
