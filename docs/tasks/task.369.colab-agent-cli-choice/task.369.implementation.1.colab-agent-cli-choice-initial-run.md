# Implementation Report: Let colab-workstation install a choice of agent CLIs

**Task**: `task.369.colab-agent-cli-choice.md`
**Run Number**: 1
**Started**: 2026-12-14 13:03
**Status**: Completed
**Report format**: 2

---

## Summary

Replace the agy-only `--install-agy` path in colab-workstation with an agent table (agy, claude, codex) chosen by `--agent` or `colab.agents`, and have the skill ask which to install when none is configured.

---

## Pipeline Configuration

| Setting             | Value                                                                      |
| ------------------- | -------------------------------------------------------------------------- |
| Feature branch base | feature/task.369.colab-agent-cli-choice                                    |
| PR target           | develop                                                                    |
| qa-planning gate    | skipped (auto)                                                             |
| Task risk level     | Medium                                                                     |
| Pipeline mode       | standard                                                                   |
| Always-load files   | 3 files — docs/architecture/concepts/coding-standards.md, docs/architecture/concepts/tech-stack.md, docs/architecture/concepts/source-tree.md |
| Tracker Issue       | #1074 (GitHub)                                                             |
| Board status        | In Progress ✅                                                             |

---

## Pipeline Progress

| Step                       | Status     | Required Artifacts                                                     | Notes | Subagent summary ref | Completed (UTC) |
| -------------------------- | ---------- | ---------------------------------------------------------------------- | ----- | -------------------- | --------------- |
| 1. create-branch           | ✅ Done    | Branch `feature/task.{id}.*` exists in git                             | Existing authoring branch at `221f3cd7d`; pushed with upstream | —                    | 2026-12-14T13:04Z |
| 2. review-task             | ✅ Done    | `task.{id}.review.{N}.{name}.md` exists (or skip logged)               | Skipped — already reviewed (review.1) | —                    | 2026-12-14T13:04Z |
| 3. develop                 | ✅ Done    | Task status == `Ready for Review`                                      | Inline from plan; 12 files, 13 tests; gate: 2 pre-existing unrelated failures | `.summaries/step-3-test-triage-1.json` | 2026-12-14T13:41Z |
| 4. create-pr               | ✅ Done    | PR URL; issue comment posted                                           | PR #1075: https://github.com/Gamaroff/agent-skills/pull/1075 | —                    | 2026-12-14T13:42Z |
| 5–6. qa-task / qa-fix loop | ✅ Done | `task.{id}.qa.{N}.*.md`; `task.{id}.gate.{N}.*.yml`; `**PR Review**` row on the highest `### QA Cycle {N}` holds `APPROVE`, or `CONCERNS` with no open coverage finding (Step 5c); PR comment posted | 6 gates (1 granted); gate 6 PASS 95; 5c APPROVE | —                    | 2026-12-14T18:20Z |
| 7. finalise                | ✅ Done    | `task.{id}.dod.{N}.*.md`; task `status: accepted`                      | ACCEPTED; 8 low probe over-blocks deferred to task.370; CI 2 SUCCESS @ 8c4a173 | —                    | 2026-12-14T19:55Z |
| 8. commit-changes          | ✅ Done    | All artifacts committed and pushed                                     | Report-only commit | —                    | 2026-12-14T19:57Z |

> The `Subagent summary ref` column points to the JSON artifact described in `references/subagent-summary-artifact.md`. Use `—` for steps that don't dispatch a subagent or for in-flight pipelines started before this column existed.
>
> `Completed (UTC)` is the moment the step's row went `✅` — `date -u +%Y-%m-%dT%H:%MZ` — written once by the Step Transition Protocol and never overwritten on resume (task.201). Leave it empty for a step that has not finished.

---

## Decisions Log

### Pipeline Startup — 2026-12-14

- Feature branch base: feature/task.369.colab-agent-cli-choice — source: asked; the branch already holds the task, plan and review docs (one commit ahead of develop, unpushed)
- PR target branch: develop — source: asked
- Mode: standard — source: detector (computed inline, no Agent 3 dispatch: risk_level Medium → risk_ok false; 5 phases; multi-file scope)
- Skips: none — source: none
- qa-planning gate: skipped (auto — no prompt)
- Phase 0 run inline (no subagent fan-out): document resolved directly at `docs/tasks/task.369.colab-agent-cli-choice/`; tracker GitHub issue #1074
- Previous-run check: branch exists (authoring branch), no PR, no implementation report, no lock or halt snapshot → fresh start
- Always-load files resolved: 3 files — docs/architecture/concepts/coding-standards.md, docs/architecture/concepts/tech-stack.md, docs/architecture/concepts/source-tree.md
- Questions asked: Q1 (branch base) → feature/task.369.colab-agent-cli-choice; Q2 (PR target) → develop

### Step 1 — create-branch

- The feature branch already existed (authoring branch, checked out, contains origin/develop); /create-branch's "branch already exists → switch to it" path, the user's Q1 answer naming it. Pushed with `-u` to origin.
- Implementation report stashed before and restored after.
- Lock written at current_step 2 with the resolved answers.
- Tracker comment (work-started): posted. GitHub board: work-started → transitioned (In Progress). Priority default block not run (ensure-task-github-issue sets the board Priority at creation; not re-checked this run).

### Step 2 — review-task

- review-task skipped — task status is `Ready for Development` and review report exists at `task.369.review.1.colab-agent-cli-choice.md`
- Reviewed document committed: already-committed (`221f3cd7d`, stamp `3239c411`)
- Skip notice posted to #1074 (stage review): posted

### Step 3 — develop

- Plan file found: docs/tasks/task.369.colab-agent-cli-choice/task.369.plan.colab-agent-cli-choice.md — included as implementation context
- Pre-develop surface map: 5 core files (inline fallback, no Explore dispatch — the plan names every file and line): bootstrap.sh, resolve-colab-config.sh, dev-up.sh, SKILL.md, colab-workstation.test.js; plus 6 doc files and skills-config.yaml from the task's § 7. Independence loss recorded: the map was made by the implementer.
- Step 3 inline — /develop not invoked: the plan names every hunk and the surface map was recorded; the Task Completion Checklist items are discharged below.
- Deviation: no `npm prefix -g` fallback for codex (binary must be on PATH or in /root/.local/bin; else die naming it).
- Deviation: dev-up checks names right after argument parsing, before token/preflight/ssh.
- Test isolation: bootstrap tests hide host `agy`/`claude`/`codex` from PATH (this laptop has `/usr/bin/claude` and `/usr/bin/codex`, which made cases 1 and 5 skip the stub installer on the first run).
- Tests: 13 new cases; colab-workstation.test.js 32/32, with tests/test-colab-workstation.test.js 73/73; also CI=true. 10 mutations + the second-layer case each red, all restored (list in the task's Implementation Summary).
- shellcheck -S warning clean; quick_validate pass; bundle + bundle:check pass (130 skills, 0 problems); catalog unchanged (description truncated there).
- Fast gate iter 1 (npm run test:remote): red on prettier for the test file only; formatted, re-run.
- Fast gate iter 1 re-run: TEST_EXIT=1, triage 0 real / 0 flaky / 2 unrelated (`.summaries/step-3-test-triage-1.json`). Both in `tests/test-colab-runner.test.js` hard-code the `agent-skills` checkout basename; the container's checkout is `/work`. Reproduced on origin/develop from a worktree named `work` (2/2 fail), so pre-existing and not caused by this change. Proceeding.
- Task status → Ready for Review; Change Log row written (inline path); CHANGELOG cites (task 369).

### Step 4 — create-pr

- SCOPE_PATHS: docs/tasks/task.369.colab-agent-cli-choice, CHANGELOG.md, docs/architecture/concepts, docs/contributing, docs/reference, docs/runbooks, skills/colab-workstation(/scripts, /tests), skills-config.yaml. Pre-flight: no untracked files held. Report links: 0 relative, ok.
- Commit 7b20dc466 pushed; leak check: none.
- PR created: https://github.com/Gamaroff/agent-skills/pull/1075 (base develop, Closes #1074)
- in-review comment on #1074: posted. GitHub board: in-review → stage-disabled.
- Post-PR state check: PR #1075 state = OPEN (direct `gh pr view`, no poller dispatch). errors = 0.

### Steps 5–6 — QA loop

- GitHub board: QA-start re-assert → stage-disabled.
- Traceability mapper: 14 criteria mapped (`.summaries/step-5-traceability-mapper.json`); record criteria: 1 (criterion 12, QA report).
- QA cycle 1: gate CONCERNS 80/100, 3 reproduced findings (CR-1, CR-2 medium; CR-3 low). Boundary probe on `bootstrap.sh --agent`: 78 executed, 0 escaped. Criterion 12's mutation record deferred to cycle 2 (the fixes change the resolver the mutations target).
- Convergence check: cycle 1, no trip. Route classifier: continue (not-a-pass-gate). Budget 1 < 5 → 5b.
- QA Cycle 1 — changes-requested: stage-disabled.
- Convergence check: cycle 2, no trip (fewer than three readings). Route classifier: not run (it applies from cycle 3). Budget 2 < 5 → 5b.
- QA Cycle 2 — changes-requested: stage-disabled.
- Narrowing residue — every MEDIUM on gates 1 and 2 names skills/colab-workstation/scripts/resolve-colab-config.sh (T369-CR-1, T369-CR-2, T369-QA2-CR-1, T369-QA2-CR-2); HIGH 0 on both. This is an OFFER to qa-fix Step 2.6, not a route and not an escalation.
- CI at 748659109: the `test` job's first run failed in `apt-get update` (403 from packages.microsoft.com). Re-run of the failed job (run 49307424266): success.
- qa-fix cycle 2: fix_cycle 2 (caller-supplied). PR review selector: `none` (5c not yet run). Step 2.6: both triggers hold (the pipeline offer, and repeat-subject.mjs `subjects: [resolve-colab-config.sh]` against 748659109). Move: consolidate (one allow-list for the agent keys, one `colab:` block scan).
- QA cycle 3: gate CONCERNS 80/100, 2 medium findings (CR-1 reproduced; DRIFT-1 from criteria-drift.js). Convergence check: HIGH [0,0,0], no trip. Route classifier: continue (not-a-pass-gate). Budget 3 < 5 → 5b.
- QA Cycle 3 — changes-requested: stage-disabled.
- QA loop re-entry: 1 extra cycle granted (owner: "Go ahead"); 0 cycle(s) run outside the loop back-filled from disk. `grant-qa-cycles.sh` → qa_max_cycles=6, reenter_at=5b, convergence_from_cycle=6.

### Step 7 — finalise

- DoD `task.369.dod.1.colab-agent-cli-choice.md`: ACCEPTED. AC 15/15, docs PASS, compliance not applicable.
- Security probe: 136 executed, 0 escaped. 8 low over-blocks: the shared shell-exec corpus fed to the closed `--agent` name allow-list. Owner decision ("Defer to task.370"): `deferrals.json`, approved by Lorien Gamaroff. Base corpus ids were deferred because `finalise-deferral-match.js` refuses the `@bash`/`@zsh` suffix (observation #212, recurrence noted).
- CI reading 1: SUCCESS @ 8ef91a7b7f9c (6 checks). CI reading 2: SUCCESS @ 8c4a173ae19f (6 checks, 270 s).
- Acceptance commit 8c4a173 pushed. The 5c review report and `deferrals.json` were carried in it. Registry row ticked. Canonical PR comment posted, issue #1074 commented and closed. Board already Done.
- Follow-up: task.370 (the corpus vs closed allow-lists) is not yet created.

---

## Issues Log

_Problems encountered and how they were resolved or escalated._

- Step 3: `npm run test:remote` is red on develop itself — two tests in `tests/test-colab-runner.test.js` (`:1295`, `:1660`) assume the checkout directory is named `agent-skills`; the remote container checks out to `/work`. Not caused by this task; needs its own bug. **Resolved** in QA cycle 4 (aa7fcba): the tests now derive the slug.
- QA cycle 5: loop limit reached with gate 5 CONCERNS (two MEDIUM criterion-wording findings). Escalation entry: `### QA Loop Limit Reached — 2026-12-14` under QA Iteration History.

---

## QA Iteration History

_Track each QA review/fix cycle._

### QA Cycle 1 — 2026-12-14

**Gate Result**: CONCERNS
**Issues Found**: 3 — T369-CR-1 (medium: resolver shape refusal blocks dev-down), T369-CR-2 (medium: awk tier misses a same-indent YAML list), T369-CR-3 (low: dev-up substring name check)
**HIGH findings**: 0
**MEDIUM findings**: 2
**Traceability**: mapped
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 1 of 5)

#### qa-fix (5b)

- fix_cycle: not supplied — derived from the gate (cycle 1). Findings read inline from gate 1 (three, no truncation); no PR review report exists yet.
- T369-CR-1: the resolver records a bad agent setting (`COLAB_AGENTS_SOURCE=invalid`, `COLAB_AGENTS_ERROR`) instead of exiting; `dev-up.sh` alone refuses it, before any ssh call. A name list separated by spaces is a new recorded shape.
- T369-CR-2: `_colab_agents_block_list` finds a same-indent block list under a direct child `agents:` of `colab:`, on both tiers; a nested-map `agents:` is left alone.
- T369-CR-3: `dev-up.sh` compares names by exact equality.
- Tests: case 8 and case 11 share seven bad shapes; case 6 adds three space-joined values; case 8 adds three must-leave-alone shapes. Colab tests 73/73 under `CI=true`; shellcheck clean; bundle:check 0 problems. Five mutations red then restored (see the task's Implementation Summary).
- Importer audit: only `dev-up.sh` reads `COLAB_AGENTS*`; `dev-down.sh`, `run.sh`, `ssh-config.sh` and `as-colabrunner.sh` source the resolver and read none of the agent variables, so `invalid` with empty `COLAB_AGENTS` changes nothing for them. Nothing evals the `--print` output.
- Probe: population command, phrases `colab.agents` and `installAgy` → `skills/colab-workstation/SKILL.md` — updated. Population 1. Outside the command: `docs/reference/configuration.md`, `CHANGELOG.md`, the task document — updated.
- Decision: `dev-up.sh` refuses a bad agent setting even when `--agent` would replace it (fail closed; the config is fixed, not masked).

### QA Cycle 2 — 2026-12-14

**Gate Result**: CONCERNS
**Issues Found**: 3 — T369-QA2-CR-1 (medium: a non-boolean `installAgy` still stops dev-down), T369-QA2-CR-2 (medium: on awk, an anchor anywhere makes dev-up refuse), T369-QA2-DOC-1 (low: stale § 3 text and criterion evidence)
**HIGH findings**: 0
**MEDIUM findings**: 2
**Traceability**: skipped (not re-run — cycle 2)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 2 of 5)

- Refute pass over the whole branch diff (20 files). Both reviewer findings were reproduced with controls. CR-1 is in scope although identical on base (the task made `installAgy` an agent key); CR-2 is new (base rc 0).
- Criterion 12 is met: QA ran 12 mutations in scratch worktrees and all 12 were `covered`. Probe: 84 executed, 0 escaped. Colab tests 73/73 under `CI=true`.
- CI: the `test` job failed in `apt-get update` (403 from packages.microsoft.com) before any repository code ran. The failed job was re-run; the second read was pending.

#### qa-fix (5b)

- fix_cycle: 2 (caller-supplied). Findings read inline from gate 2 (three, no truncation); PR review selector `none`.
- Narrowing residue: `resolve-colab-config.sh` (pipeline offer; repeat subject also holds). Move: consolidate. Both agent keys are read by one allow-list (`none` or names of `[A-Za-z0-9._-]` separated by commas; `installAgy` true or false), and one `colab:` block scan (`_colab_child_state`) replaces the block-list helper. Everything else is recorded as `invalid`.
- T369-QA2-CR-1: a non-boolean `installAgy` is recorded, not exited on. T369-QA2-CR-2: the awk tier's `__UNSUPPORTED__` refuses only where an agent key is present or could be merged in. T369-QA2-DOC-1: § 3, line 144 and the criterion evidence updated.
- Tests: `installAgy: maybe` moved from the exit-2 table to REFUSED_AGENT_SHAPES; trailing-comma and bad-character rows; case 8b covers anchors and merge keys per tier. Colab + test-colab-runner suites 95/95 under `CI=true`. `npm run test:remote` 9926/9931, with the same 2 pre-existing `test-colab-runner.test.js:1286`/`:1646` failures. shellcheck, bundle:check and prettier clean.
- Mutations, each red then restored: installAgy exits (cases 8, 11); file-wide refusal (8b); `unscannable` dropped (8b); name allow-list off (8). Cycle 1's m4 (strict reader) and m12 (block-list check) re-run: still red.
- Probe: phrases `separates names with commas`, `installAgy must be true or false`, `both set`, `cannot parse safely` → `skills/colab-workstation/SKILL.md` updated; outside the command, `configuration.md`, `CHANGELOG.md` and the task document were updated. Population 1 + 3.
- Fix commit 16f273d, pushed. PR comment posted; tracker comment `qa-fix-2`: posted.

### QA Cycle 3 — 2026-12-14

**Gate Result**: CONCERNS
**Issues Found**: 2 — T369-QA3-CR-1 (medium: a list-valued `installAgy` reads as absent, so the both-keys refusal is skipped), T369-QA3-DRIFT-1 (medium: criterion 4 edited after review without an approver)
**HIGH findings**: 0
**MEDIUM findings**: 2
**Traceability**: skipped (not re-run — cycle 3)
**PR Review**: not reached — gate did not exit the loop
**Loop exit**: n/a — this exit not taken
**Action**: Running qa-fix (cycle 3 of 5)

- Re-review scoped to files changed since gate 2 (head 748659109ae7; 10 files); `SAFETY_REPROBE=false`. All three gate-2 findings fixed.
- CR-1 reproduced with `--print` on both tiers, with controls (`maybe` → invalid, `true` → legacy). On origin/develop a list `installAgy` is also ignored, but the both-keys refusal it now skips is new in this branch and the cycle-2 allow-list names the class, so it is in scope.
- DRIFT-1: `criteria-drift.js` reports criterion #4 reworded, not approved. The case-11 citation that gate 2's DOC-1 suggested was written into the criterion line.
- Probe re-run at this head: 84 executed, 0 escaped. Colab tests 95/95 under `CI=true`. CI on 16f273d: pending.

#### qa-fix (5b)

- fix_cycle: 3 (caller-supplied). Findings read inline from gate 3 (two, no truncation); PR review selector `none`.
- Narrowing residue: `resolve-colab-config.sh` (repeat subject: `repeat-subject.mjs` names it and the task document). Move: consolidate. One reader, `_colab_agent_key`, serves both agent keys (strict read; list or map → `__LIST__`; an empty value asks `_colab_child_state`), so the two keys can no longer differ in strictness.
- T369-QA3-CR-1: a list or map `installAgy` is recorded as "must be true or false, not a YAML list or map" on both tiers; `agents:` plus a list `installAgy` is now `invalid`. T369-QA3-DRIFT-1: criterion 4 restored to "(cases 6, 8, 9)"; `criteria-drift.js` reads `clean`.
- Tests: five shapes added to REFUSED_AGENT_SHAPES (flow list, block list at two indents, map, agents plus list), run by cases 8 and 11 on both tiers. Colab + test-colab-runner suites 95/95 under `CI=true`. `npm run test:remote` 9926/9931, the same 2 pre-existing `test-colab-runner.test.js` failures as cycle 2 and nothing new. shellcheck, bundle:check and prettier clean.
- Mutation, red then restored (`cmp` byte-identical): `installAgy` read with the lenient reader again → cases 8 and 11 red.
- Probe: phrase `installAgy must be true or false` → `skills/colab-workstation/SKILL.md` updated. Outside the command, `configuration.md` and `CHANGELOG.md` already say "true or false" and were left unchanged. Population 1.
- Fix commit b8fb924, pushed (push-policy: push, code changed). PR comment posted; tracker comment `qa-fix-3`: posted.

### QA Cycle 4 — 2026-12-14

**Gate Result**: PASS
**Issues Found**: 2 — T369-QA4-CR-1 (low: a flow map in an agent key gets a different error text on each tier), T369-QA4-CR-2 (low: a duplicated `agents:` key with dashes at the key indent is read on awk while python exits 2)
**HIGH findings**: 0
**MEDIUM findings**: 0
**Traceability**: skipped (not re-run — cycle 4)
**PR Review**: CONCERNS — task.369.pr-review.1.colab-agent-cli-choice.md; 1 open coverage finding (PC-1), so the REQUEST CHANGES arm returns to 5b (cycle 4 of 5)
**Loop exit**: Cosmetic-residue exit taken — PASS gate at cycle 4 with HIGH 0 for cycles 3 and 4; all 2 open findings are LOW and are carried to the gate's recommendations.future by id (T369-QA4-CR-1, T369-QA4-CR-2). This is a CLEAN exit, not a stall: nothing is blocked and nothing is being accepted over; a full qa-fix cycle for cosmetic findings is what this route exists to avoid.
**Action**: Proceeding to 5c (PR conformance review)

- Re-review scoped to files changed since gate 3 (head 16f273d884ce; 8 files); `SAFETY_REPROBE=false`. Both gate-3 findings fixed; criteria drift `clean`.
- Diff reviewer (Explore, 86512 ms) returned 2 bugs, 0 cleanups; anchors `ok`. QA reproduced both on both tiers, with controls (flow lists agree across tiers; indented-dash duplicates are refused on awk). Neither exists on origin/develop.
- Mutation, red then restored (`cmp` identical): `_colab_agent_key`'s empty branch stops asking `_colab_child_state` → case 8 red (32/33). Covered.
- Probe re-run at this head: 84 executed, 0 escaped (`task.369.qa.4.security.run.json`). Colab suites 95/95 under `CI=true`; validate, shellcheck `-x` clean. CI on b8fb924: green.
- Route classifier: `cosmetic-residue`. The two LOWs were moved to gate 4 `recommendations.future` (closed in `top_issues[]` with `resolution: carried to recommendations.future (route 2b)`) and recorded under the task's `## Deferred Work`. 5b not run.
- PR comment posted; tracker comment `qa-gate-4`: posted.
- 5c (`/review-pr --effort medium --comment --no-code`, conformance lens 47020 ms): CONCERNS. PC-1 coverage (low): the `npm run test:remote` criterion was unmet. PC-2 consistency (medium): `pr_number` missing. PC-3 consistency (low): the bundle:check criterion was unticked despite QA 2's evidence. Anchors all `ok`. `OPEN_COVERAGE=1`, so the run returned to 5b.
- 5b qa-fix (review-driven, fix_cycle 4): PC-1 closed the gap, not the criterion. `tests/test-colab-runner.test.js` now derives the project slug with the runner's own `_colab_sanitize_slug` rather than spelling `agent-skills`. The original file failed 2/2 in a checkout named `work`; the fixed one passes 62/62 there and here. `CI=true npm run test:remote` → exit 0, 9931 tests, 0 failed, 3 skipped. Criterion ticked with that evidence. PC-2: `pr_number: 1075` added. PC-3: criterion ticked, citing QA 2 criterion 12. This also resolves gate 4's `recommendations.future` item for the pre-existing test-colab-runner failures.

**Fixes Applied**: PR review 1 PC-1..PC-3 — colab-runner tests derive the project slug; two criteria ticked with evidence; `pr_number: 1075`
**Commit**: `aa7fcba67`

- Push: `push-policy.sh --site qa-review-fix` → `defer` (this cycle's push was used before 5c); the next cycle's push carries aa7fcba67.
- PR comment posted (issuecomment-7708534019); tracker comment `qa-fix-4`: posted.

### QA Cycle 5 — 2026-12-14

**Gate Result**: CONCERNS
**Issues Found**: 2 — T369-QA5-DRIFT-9 (medium: criterion 9 reworded without approval), T369-QA5-DRIFT-12 (medium: criterion 12 reworded without approval)
**HIGH findings**: 0
**MEDIUM findings**: 2
**Traceability**: skipped (not re-run — cycle 5)
**PR Review**: not reached — gate did not exit the loop
**Action**: Escalating — loop limit reached

- Re-review scoped to files changed since gate 4 (head b8fb92400d0b; 7 files; one code file); `SAFETY_REPROBE=false`. PR review 1 PC-1 and PC-2 fixed; PC-3 partial.
- Diff reviewer (Explore, 55958 ms) returned 0 bugs, 1 low cleanup (T369-QA5-CR-1, advisory); anchors `ok`.
- Mutation, in a worktree named `work`, red then restored (`cmp` identical): both colab-runner sites back to the literal `agent-skills` → both named tests red (0/2; baseline 2/2). Covered.
- criteria-drift (base `reviewed-blob`): #9 and #12 `reworded`, `approved: false`. Cycle 4 wrote its evidence inside the criterion sentence; the engine reads only a continuation line as `appended`. Two MEDIUM findings.
- Evidence at this head: `CI=true npm run test:remote` 9931 tests, 0 failed (from cycle 4, same head); bundle:check 130/0; validate clean; probe 84/84, 0 escaped (`task.369.qa.5.security.run.json`). CI read: head mismatch (aa7fcba not pushed yet).
- Route classifier: `continue` (not-a-pass-gate). Convergence check: HIGH 0 throughout, no trip. Budget test: N == 5 == QA_MAX_CYCLES → loop limit.
- PR comment posted (issuecomment-7708741104); tracker comment `qa-gate-5`: posted.

---

### QA Loop Limit Reached — 2026-12-14

The pipeline ran 5 qa-task gates and 4 qa-fix cycles without a clean PASS; the last gate's findings are unfixed.

**Final gate status**: CONCERNS
**HIGH findings per cycle**: 0, 0, 0, 0, 0 — flat at zero from cycle 1 onward
**Remaining issues** (from final gate file):
- T369-QA5-DRIFT-9 — criterion 9 reworded after review without an approver; the evidence note sits inside the criterion sentence (medium, `docs/tasks/task.369.colab-agent-cli-choice/task.369.colab-agent-cli-choice.md`)
- T369-QA5-DRIFT-12 — criterion 12, the same defect (medium, same file)

**What was attempted per cycle**:
- Cycle 1: gate 1 findings fixed (qa-fix cycle 1, 7486591)
- Cycle 2: gate 2 findings fixed (qa-fix cycle 2, 16f273d)
- Cycle 3: both gate-3 findings fixed — both agent keys read by one reader; criterion 4 back to its reviewed text (b8fb924)
- Cycle 4: gate 4 PASS took the cosmetic-residue exit to 5c; 5c returned CONCERNS with an open coverage finding, so the review-driven fix ran: colab-runner tests derive the slug, `pr_number` added, criteria 9 and 12 ticked with inline evidence (aa7fcba)
- Cycle 5: gate CONCERNS — the inline evidence reads as an unapproved rewording of criteria 9 and 12

**Likely root cause**: cycle 4's fix wrote the evidence note on the same line as the criterion. criteria-drift reads only a continuation line as `appended`; a same-line addition is `reworded`. The code is clean and the suite is green at this head.

**Third-strike files**: none (no HIGH finding in gates 3, 4 or 5)

**Recommended next steps**:
1. Grant 1 more cycle (`Resume the QA loop with 1 more cycles`). The fix restores both criterion lines to their reviewed wording and moves each evidence note onto an indented continuation line; criteria-drift then reads `appended`, and gate 6 answers `relaxes: false`.
2. Or, as owner, add `approved by <name>` to both criteria, then re-run `/qa-task`.
3. Not recommended: accepting the residual. Finalise's acceptance-criteria agent fails an unapproved criterion edit, so the same finding would return as a Step 7 DoD gap.

**Resolution**: the owner granted 1 more cycle ("Go ahead"). `grant-qa-cycles.sh` → qa_max_cycles=6, reenter_at=5b.

- 5b qa-fix (fix_cycle 5, gate 5): both findings fixed. The criteria are back to their reviewed wording, with evidence on indented continuation lines. criteria-drift now reads #9 and #12 as `appended`. Findings read from gate 5 directly; no ingester subagent was dispatched, since this session wrote gate 5 and its two entries were already known.
- **Fixes Applied**: T369-QA5-DRIFT-9, T369-QA5-DRIFT-12
- **Commit**: `f6496f94c`. Push: `push-policy.sh --site qa-cycle` → `defer` (documentation only).
- PR comment posted (issuecomment-7709236076); tracker comment `qa-fix-5`: posted.

---

### QA Cycle 6 — 2026-12-14

**Gate Result**: PASS
**Issues Found**: 0
**HIGH findings**: 0
**MEDIUM findings**: 0
**Traceability**: skipped (not re-run — cycle 6)
**PR Review**: APPROVE — `task.369.pr-review.2.colab-agent-cli-choice.md` (conformance lens only, 22803 ms, 0 findings; PR comment updated in place)
**Action**: Proceeding to 5c

- Re-review scoped to files changed since gate 5 (head aa7fcba67442; 6 files, all under the task directory; no code moved). `SAFETY_REPROBE=false`.
- Docs-only claim check (Explore, 20209 ms): 0 findings. It read the task document's diff since aa7fcba (63 lines).
- criteria-drift: #9 and #12 `appended`, `relaxes: false` (evidence notes; criterion lines byte-identical to the reviewed text).
- Probe re-run at this head: 84/84, 0 escaped (`task.369.qa.6.security.run.json`). boundary_signals `[]`. bundle:check 130/0. qa-read-back: clean.
- Gate 6 PASS (95/100), no open findings, four advisory future items carried (including the live-VM check).

---

## Completion

**Finished**: 2026-12-14T19:57Z
**Final Status**: Completed
**Branch**: feature/task.369.colab-agent-cli-choice
**PR**: https://github.com/Gamaroff/agent-skills/pull/1075
**QA Iterations**: 6 (5 budgeted + 1 owner-granted)
**DoD Summary**: `task.369.dod.1.colab-agent-cli-choice.md`
**Tracker debt**: none

**Completion Summary**: Implemented an agent table in colab-workstation (agy, claude, codex), chosen with `--agent` or `colab.agents`, with the old agy keys kept as aliases and a multi-select question when nothing is configured. QA took 6 cycles. The loop hit its limit at cycle 5 over two criterion-wording findings, and the owner granted one more cycle, which ended PASS 95. Notable decisions: names are validated locally against `bootstrap.sh --list-agents`; claude gets no auto-approve alias because it refuses skip-permissions as root; 8 low security-probe over-blocks were deferred to task.370. The live-VM check was not run.
