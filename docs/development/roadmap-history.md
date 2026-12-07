# Roadmap History

Completed phases from [`project-completion-roadmap.md`](./project-completion-roadmap.md), archived
at phase close so the live roadmap shows only what is still in play.

**Phases 1 through 28 are archived here.**

**These rows still satisfy `deps:`.** A `deps:` entry naming a row that appears in no current phase
means _already shipped_, not a dangling reference — this file is where to resolve it.

Rows are preserved verbatim, including their `touches:` tags and acceptance annotations. The
delivery narrative for each item — what was found on the way, what was waived, what was deferred —
lives in the roadmap's own append-only Change Log, which is not duplicated here.

---

## PHASE 1 — tracker workflow: consumer-owned status ladder

A hand-authored `tracker-workflow.yaml` in the consumer repo declares the project's statuses **in
order** and maps each pipeline moment to one of them. Order is rank (a resumed run cannot drag a
card backwards) and order is the walk path (a gate column needs no graph authored).

Ordered so risk front-loads into the reversible parts: T36 is a pure deletion of generated text;
T37–T39 were inert until T40 wired the first live behaviour change. **As of T40 the GitHub path
is live** — a consumer's `tracker-workflow.yaml` now drives their board.

**The series is complete as of T41.** All eight moments have a call site, the file is scaffolded on
install without ever overwriting one, `--check` fails CI on drift, and all three develop pipelines
signal the same moments. Both moments T41 added remain **off by default** — absent from the built-in
`pipeline:` map — so a consumer who upgrades and changes nothing sees no new card movement.

### Independent fix

- [x] **T36** Stop `setup-consumer.sh` generating a narrowing `jira.statusMap` · deps: none · touches: setup-consumer!, docs-config~ · /develop-task docs/tasks/task.36.setup-consumer-statusmap-fix/task.36.setup-consumer-statusmap-fix.md

### Engine

- [x] **T37** `tracker-workflow.yaml` config engine + promoted YAML parser · deps: none · touches: workflow-engine!, docs-config~ · /develop-task docs/tasks/task.37.tracker-workflow-config-engine/task.37.tracker-workflow-config-engine.md

### Per-tracker execution ‖ (dependency-independent once T37 lands)

- [x] **T38** Jira: walk the status ladder + last-rung terminal restriction · deps: T37 · touches: jira-sync!, workflow-engine~, docs-config~ · /develop-task docs/tasks/task.38.jira-ladder-walking/task.38.jira-ladder-walking.md
- [x] **T39** `gh-stage.js` — GitHub Projects board engine · deps: T37 · touches: gh-stage!, workflow-engine~, docs-config~ · /develop-task docs/tasks/task.39.github-board-stage-engine/task.39.github-board-stage-engine.md

### Wiring — first live behaviour change

- [x] **T40** Replace the five inline GitHub GraphQL board blocks with `gh-stage.js` calls · deps: T39 · touches: pipeline-steps!, bundles!, gh-stage~ · /develop-task docs/tasks/task.40.github-pipeline-step-wiring/task.40.github-pipeline-step-wiring.md

### Capstone

- [x] **T41** New pipeline moments, workflow-file scaffolding, `--check`, `develop-bug` parity · deps: T38, T40 · touches: orchestrators!, pipeline-steps!, setup-consumer!, bundles!, docs-config~ · /develop-task docs/tasks/task.41.pipeline-moments-and-scaffolding/task.41.pipeline-moments-and-scaffolding.md

---

## PHASE 2 — document history: one canonical section across PRD / epic / story / task

<!-- Heading names in this phase deliberately avoid the words "change log", "deferred",
     "human-gated" and "housekeeping": select-next.mjs excludes any section whose heading
     matches EXCLUDED_HEADING_RE, and a matching heading drops its rows silently, with no
     lint warning. A `## PHASE …` heading is exempt (the phase branch resets the flag), but
     `###` sub-headings are not. -->


Stakeholders want a readable history of changes on the work-item documents. A Change Log already
exists in four incompatible shapes, on two of the four document types, written by nine skills that
disagree — plus a placement bug that inserts a duplicate block above the Epic Goal. This is a
consolidation. Series rationale: `.agents/plans/document-change-log-series.md`.

Strictly sequential — each row depends on the one above it. T42 ships back-compat wrappers so no
caller changes until T45 removes them.

> **Dogfooding note.** T43–T45 modify skills this pipeline runs on itself: T43 the `create-task` /
> `review-task` templates, T44 `review-task`'s grading (invoked at Step 2 of every later run), T45
> the `develop-pipeline-step-*` docs and the `sync-jira-*` scripts. Each task's changes take effect
> for the next task's run — which is why T45 is gated below.

### Foundation

- [x] **T42** Canonical Change Log spec + shared engine extracted from `jira-sync.js` · deps: none · touches: jira-sync!, change-log!, docs-config~, bundles~ · /develop-task docs/tasks/task.42.change-log-spec-and-engine/task.42.change-log-spec-and-engine.md

### Emit

- [x] **T43** Templates and `create-*` skills emit the canonical section · deps: T42 · touches: templates!, bundles~ · /develop-task docs/tasks/task.43.change-log-templates-and-creation/task.43.change-log-templates-and-creation.md

### Record and grade

- [x] **T44** `review-*` / `edit-*` skills log their document mutations · deps: T43 · touches: review-skills!, bundles~ · /develop-task docs/tasks/task.44.change-log-review-and-edit/task.44.change-log-review-and-edit.md

### Capstone — operator gate

- [x] **T45** Pipeline, QA, finalise, and tracker sync write the Change Log · deps: T44 · touches: pipeline-steps!, jira-sync!, bundles! · gate cleared 2026-08-12 — T44's `change-log.enforcement: advisory` default was verified against a pre-T43 document (`task.22`): check 4b graded its non-canonical Change Log **Important, not Critical**, verdict **GO** at 9/10, so this row's own Step 2 review did not HALT on the new check · ✅ **accepted + merged** ([PR #213](https://github.com/Gamaroff/agent-skills/pull/213), QA PASS 95/100 after 1 fix cycle) — the run also closed a pre-existing T42 engine defect that silently dropped Change Log rows it could not parse · /develop-task docs/tasks/task.45.change-log-pipeline-and-sync/task.45.change-log-pipeline-and-sync.md

---

## PHASE 3 — loop-supervisor: fresh-context sequential loop runner

Design: [`.agents/plans/loop-supervisor.md`](../../.agents/plans/loop-supervisor.md). T62 is the only
unit that has to exist — it delivers a usable runner with log files alone. T63 and T64 both depend on
it and are independent of each other, but they hard-conflict on `run-loop.mjs`, so `--batch` will
correctly take only one of them at a time.

- [x] **T62** Run each loop iteration in a fresh Claude process, and classify the outcome from the filesystem · deps: none · touches: loop-supervisor!, docs-config~ · /develop-task docs/tasks/task.62.loop-supervisor-runner/task.62.loop-supervisor-runner.md
- [x] **T63** Make an unattended run watchable from a second terminal, and audible when it stops · deps: T62 · touches: loop-supervisor!, docs-config~ · /develop-task docs/tasks/task.63.loop-supervisor-status-views/task.63.loop-supervisor-status-views.md ✅ **accepted + merged** ([PR #277](https://github.com/Gamaroff/agent-skills/pull/277), QA PASS 100/100)
- [x] **T64** Publish the supervisor run over HTTP, and write the operator documentation that makes an overnight run repeatable · deps: T62 · touches: loop-supervisor!, orchestrators~, docs-config~ · /develop-task docs/tasks/task.64.loop-supervisor-dashboard-and-docs/task.64.loop-supervisor-dashboard-and-docs.md ✅ **accepted + merged** ([PR #278](https://github.com/Gamaroff/agent-skills/pull/278), QA PASS 100/100)


---

## Where the narrative lives

Each row above has a corresponding entry in the **Change Log** of
[`project-completion-roadmap.md`](./project-completion-roadmap.md), recording what shipped, what was
found on the way, and what was left open. That log is append-only and is deliberately **not** moved
here — a document's own history stays with the document.

Per-item detail sits in the task directories under [`docs/tasks/`](../tasks/), each with its review,
QA, gate, DoD and implementation-report artifacts.

---

## PHASE 4 — maintenance backlog (retired)

A **standing** phase rather than a planned sequence: it held whatever was currently outstanding so
that `/develop-next` always had a frontier. Its ordering rule was that a known-broken thing outranks
intended work.

**It is retired, not merely emptied.** Its own preamble named T65 as the reason it existed — and T65
removes the need for it, because selection now falls through to `docs/bugs/bug-registry.md` and
`docs/tasks/task-registry.md` directly. A filed bug or task is visible to the loop without anyone
hand-writing a row here, which is the transcription step this phase *was*. Leaving it standing would
also have suppressed the new fallback outright: roadmap precedence is absolute, so while this phase
held any actionable row the registries could never be reached.

T65's row was archived **unticked** because it was in flight when the phase was retired — the archival
is part of T65's own delivery, so ticking it then would have attested to a merge that had not happened.
It merged as PR #281 on 2026-08-29 and is **now ticked**, with the acceptance recorded in the roadmap
Change Log as promised. Nothing depends on it, so no `deps:` resolution was ever affected.

- [x] **B2** `npm test` runs `node --test` unbounded, so spawn-heavy suites breach their timeouts and the suite fails for environmental reasons · deps: none · touches: test-harness! · /develop-bug docs/bugs/bug.2.unbounded-test-concurrency/bug.2.unbounded-test-concurrency.md
- [x] **T65** Derive the selection frontier from the registries, so an outstanding bug or task cannot be invisible to `/develop-next` · deps: none · touches: orchestrators!, docs-config~ · /develop-task docs/tasks/task.65.registry-aware-selection/task.65.registry-aware-selection.md

---

## PHASE 5 — Current frontier (closed 2026-09-12)

An **override** phase, not a planned sequence: it restated the registry fallback's own order
explicitly so the sequence lived in one place. Every row is ticked; the phase was fully delivered
between 2026-08-25 and 2026-09-09 and archived on 2026-09-12. Nothing now sits in a phase — the
registries are the whole frontier, which is the designed terminal state of the roadmap, not a gap.

- [x] **T67** Make QA execute a prose skill, not only read it · deps: none · touches: pipeline-steps!, qa-skills!, test-harness~ · /develop-task docs/tasks/task.67.execute-the-skill-qa-gate/task.67.execute-the-skill-qa-gate.md — ✅ **accepted + merged** ([PR #289](https://github.com/Gamaroff/agent-skills/pull/289), QA PASS 90/100)
- [x] **B3** Three CLIs truncate piped stdout at ~64KB by exiting before the write drains · deps: none · touches: selection!, test-harness! · /develop-bug docs/bugs/bug.3.stdout-truncation-on-exit/bug.3.stdout-truncation-on-exit.md — ✅ **accepted + merged** ([PR #290](https://github.com/Gamaroff/agent-skills/pull/290), DoD 9/9 PASS)
- [x] **T75** Make the pipeline quality gate run what CI runs · deps: none · touches: orchestrators!, pipeline-steps!, test-harness!, bundles~ · /develop-task docs/tasks/task.75.quality-gate-matches-ci/task.75.quality-gate-matches-ci.md — ✅ **accepted + merged** ([PR #291](https://github.com/Gamaroff/agent-skills/pull/291), QA PASS 100/100)
- [x] **B4** Snippet engine silently no-ops when invoked through a symlinked path · deps: none · touches: qa-skills!, test-harness! · /develop-bug docs/bugs/bug.4.snippet-engine-symlink-noop/bug.4.snippet-engine-symlink-noop.md — ✅ **accepted + merged** ([PR #292](https://github.com/Gamaroff/agent-skills/pull/292), DoD PASS, CI 4/4)
- [x] **B5** access-config parity JS probe records a timeout as a real answer · deps: none · touches: test-harness! · /develop-bug docs/bugs/bug.5.access-parity-js-probe-conflates-timeout/bug.5.access-parity-js-probe-conflates-timeout.md — ✅ **accepted + merged** ([PR #293](https://github.com/Gamaroff/agent-skills/pull/293), DoD 6/6 PASS, CI 4/4)
- [x] **T68** `/review-code` branches on TRACKER where it should branch on VCS · deps: none · touches: review-skills!, test-harness~ · /develop-task docs/tasks/task.68.review-code-vcs-branch/task.68.review-code-vcs-branch.md — ✅ **accepted + merged** ([PR #294](https://github.com/Gamaroff/agent-skills/pull/294), DoD 6/6 PASS, QA PASS 100/100, CI 4/4)
- [x] **T69** Give `/qa-story` and `/qa-task` a Bitbucket PR-comment path · deps: none · touches: qa-skills!, test-harness~ · /develop-task docs/tasks/task.69.qa-bitbucket-pr-comment/task.69.qa-bitbucket-pr-comment.md — ✅ **accepted + merged** ([PR #295](https://github.com/Gamaroff/agent-skills/pull/295), DoD PASS, QA PASS 100/100, CI 4/4)
- [x] **T72** Pin the bug-axis divergence exactly instead of asserting it loosely · deps: none · touches: selection! · /develop-task docs/tasks/task.72.pin-bug-axis-divergence/task.72.pin-bug-axis-divergence.md — ✅ **accepted + merged** ([PR #296](https://github.com/Gamaroff/agent-skills/pull/296), QA PASS 100/100)
- [x] **T73** Make the DoD security check execute candidate inputs, not grep for them · deps: none · touches: finalise!, bundles~ · /develop-task docs/tasks/task.73.dod-security-probe-not-grep/task.73.dod-security-probe-not-grep.md — ✅ **accepted + merged** ([PR #297](https://github.com/Gamaroff/agent-skills/pull/297), DoD PASS, QA PASS 95/100, CI 4/4) — found 12 open classifier routes on its first run → `bug.6`
- [x] **T74** A security re-review must re-probe, not re-read · deps: none · touches: qa-skills!, bundles~ · /develop-task docs/tasks/task.74.security-re-review-reprobes/task.74.security-re-review-reprobes.md — ✅ **accepted + merged** ([PR #299](https://github.com/Gamaroff/agent-skills/pull/299), DoD PASS, QA PASS 100/100, CI 4/4) — probe mode 12/0 at the DoD gate; found a red-CI dead link and a third stale copy of the scoping rule
- [x] **B9** The registry frontier ignores the `Depends on` column, so it can nominate work whose prerequisite is unbuilt · deps: none · touches: selection!, test-harness~, docs-pipeline~ · /develop-bug docs/bugs/bug.9.registry-frontier-ignores-depends-on/bug.9.registry-frontier-ignores-depends-on.md — ✅ **accepted + merged** ([PR #303](https://github.com/Gamaroff/agent-skills/pull/303))
- [x] **T76** State what a mutation proof does not tell you · deps: none · touches: mutation-proving!, bundles~ · /develop-task docs/tasks/task.76.mutation-proof-limits/task.76.mutation-proof-limits.md — ✅ **accepted + merged** ([PR #304](https://github.com/Gamaroff/agent-skills/pull/304), DoD PASS, QA PASS 100/100, CI 4/4) — review caught the task describing a 96-line/four-shape file that had already grown to 140/five, and stopped a bare "9 proofs held" going into the one document that forbids overclaiming
- [x] **T70** Build the inline PR comment primitive, on GitHub and Bitbucket · deps: none · touches: review-skills!, test-harness~ · /develop-task docs/tasks/task.70.inline-pr-comments/task.70.inline-pr-comments.md — ✅ **accepted + merged** ([PR #308](https://github.com/Gamaroff/agent-skills/pull/308), QA PASS 92/100)
- [x] **T77** Run the PR conformance review before a work item is finalised · deps: none · touches: pipeline-steps!, review-skills!, docs-pipeline!, test-harness~, bundles~ · /develop-task docs/tasks/task.77.review-pr-in-pipeline/task.77.review-pr-in-pipeline.md
- [x] **T89** Lint for prose-matching assertions that claim a relationship but test only co-occurrence · deps: none · touches: test-harness! · /develop-task docs/tasks/task.89.relationship-assertion-lint/task.89.relationship-assertion-lint.md — ✅ **accepted + merged** ([PR #312](https://github.com/Gamaroff/agent-skills/pull/312), DoD PASS, QA PASS 100/100 over 2 cycles, CI 4/4) — found **6 live instances of its own bug class** on its first run
- [x] **T90** `advance-pipeline-lock.sh` reports success for an advance that did not happen · deps: none · touches: pipeline-lock!, bundles! · /develop-task docs/tasks/task.90.pipeline-lock-silent-success/task.90.pipeline-lock-silent-success.md — ✅ **accepted + merged** ([PR #313](https://github.com/Gamaroff/agent-skills/pull/313), DoD PASS, QA PASS 100/100 over 2 cycles, CI 4/4) — QA found a **28 MB corrupted artifact this run had already pushed**, and no gate in the repo could see it
- [x] **T78** Give `develop-bug`'s fix cycle the same fast gate as the other pipelines · deps: none · touches: pipeline-steps!, test-harness~, bundles~ · /develop-task docs/tasks/task.78.develop-bug-fast-gate/task.78.develop-bug-fast-gate.md — ✅ **accepted + merged** ([PR #314](https://github.com/Gamaroff/agent-skills/pull/314), QA PASS 100/100)
- [x] **T83** Skip installing tracker-specific skills the consumer's platform can never fire · deps: none · touches: setup-consumer!, test-harness~, docs-pipeline~ · /develop-task docs/tasks/task.83.platform-aware-skill-exclusion/task.83.platform-aware-skill-exclusion.md — ✅ **accepted + merged** ([PR #315](https://github.com/Gamaroff/agent-skills/pull/315), DoD PASS, QA PASS 95/100 over 3 cycles, CI 3/3) — QA found the filter **inverted** for quoted config, then found the follow-on defect in its own fix
- [x] **T84** Skill install profiles with dependency closure · deps: T83 · touches: setup-consumer!, test-harness~, docs-config~, docs-pipeline~ · /develop-task docs/tasks/task.84.skill-install-profiles/task.84.skill-install-profiles.md — ✅ **accepted + merged** ([PR #318](https://github.com/Gamaroff/agent-skills/pull/318), DoD PASS, QA PASS 95/100 over 4 cycles + /review-pr, CI 4/4) — a consumer now picks `minimal` (5) / `pipeline` (36) / `full` (109); measured **−60%** of the description budget for `pipeline` (35,425 → 14,281 bytes), the tier that is paid on every request before the agent reads an instruction. **The specified design did not work and was replaced mid-implementation.** §3 said to derive the call graph by scraping `/slash-command` tokens from prose; built, measured, and it collapsed `minimal` (5 seeds) and `pipeline` (26 seeds) to the SAME ~34 of 120 skills — a feature that does nothing while reporting success. Prose carries no edge direction: `review-code/SKILL.md:180` literally reads "`/develop-story` and `/develop-task` do **not** call `/review-code`", which the scrape read as two edges. Replaced with a declared `invokes:` frontmatter key on 20 skills; absent key = no edges, the safe default. **27 defects across 4 passes, and every pass found the previous pass's fixes defective** — 11 → 5 → 5 → 10, same author throughout. Four reachable configs silently installed EVERY skill (a typo'd include, an exclude emptying the profile, a comment after `skills:`, a `$`-prefixed profile). The worst was a bare `X=$(cmd)` assignment that aborts the wizard under errexit **introduced in the same commit as a comment warning against it**, invisible to its own test because that test ran under `set +e`. `parseInvokes` needed four fixes before being restructured and given an exhaustive 20-shape matrix rather than patched shape-by-shape. **Two lessons worth carrying.** (1) Tests asserting on SOURCE TEXT caught **0 of 27** defects and twice gave false confidence about the exact line one sat on; one asserted on a code comment, which cannot fail. (2) **Recording a check as unrunnable is a claim** — `shellcheck` was written off across three gates as "not installed, no lane"; docker was available all along and this roadmap's own T83 entry documents it being run that way, and when finally run it found a new SC2155 in this very change. The real `--update` was likewise called impractical, then run non-dry against a full 120-skill install: 120 → 120, nothing pruned, confirming the tracker/profile keep paths by execution. **Residual, deliberate**: `install_skills` still has no behavioural CI coverage — the `--update` proof is manual. Extracting the per-skill decision into a testable helper touches the only code that can delete a consumer's skills and belongs in its own task; `gate.4` records maintainability as CONCERNS for it. Merge authorised by maintainer instruction; no review was recorded on the PR and the DoD says so rather than ticking that box
- [x] **T91** Reconcile install-time and run-time tracker resolution · deps: T83 · touches: setup-consumer!, platform-detection!, test-harness~, docs-config~ · /develop-task docs/tasks/task.91.reconcile-tracker-resolution/task.91.reconcile-tracker-resolution.md — ✅ **accepted + merged** ([PR #320](https://github.com/Gamaroff/agent-skills/pull/320), DoD PASS, QA PASS 95/100 over 4 gates + /review-pr, CI 4/4) — `setup-consumer.sh` no longer re-implements tracker resolution, it **delegates** to `resolve-platform.sh` in a subshell and its local awk parser is deleted; parity is structural rather than maintained by hand. **A and B, not A or B**: the task framed three exclusive options, but they fix different rows — the `bitbucket` and TAB cases are config-*parsing* divergences (A), while the `.env` case is a *source* divergence A cannot fix, because delegating wholesale would delete the installer's `.env` probe and collapse into the rejected Option C. So `resolve-platform.sh` learned to read `.env` (below env, below config) and delegation then *preserves* the probe. ⚠️ **Behaviour change**: no `tracker:` key + a `JIRA_URL` in `.env` now resolves `jira` at run time; opt out with an explicit `tracker: github`. No wizard-generated config can reach it — the wizard has written a `tracker:` key since T83. **21 findings over 4 gates, and the first two cycles shipped fixes that NO TEST EXECUTED.** Cycle 1's fix for the empty-`TRACKER` case was *unreachable* — `printf "%s\n%s"` loses its trailing newline to command substitution, so both halves of the split returned `"0"` and the installer resolved the literal string **`"0"`** as a tracker, matching no classification list and leaving the filter silently inert. The suite stayed green at 2441 tests throughout. **The gap was in the FIXTURE, not the code**: `makeFixtureTarball` shipped no resolver, so every install test resolved through this repo's own checkout and the `release` origin — the copy a real consumer installs with — was exercised by nothing. **`/review-pr` then found two the QA loop had not**: the PR did not contain the PASS evidence it was being judged on (gate.4, qa.3, qa.4 untracked — anyone opening it read `FAIL 70/100`), and `platform-detection.md`, the file §7 designates the source of truth and requires to change *first*, was two commits behind the resolver it governs, asserting a `^JIRA_URL=.+` pattern neither side used any more — baked into all 38 bundled copies. Four QA cycles chased the installer's error contract exhaustively and never re-read the canonical spec against the code. **The lesson**: a green suite was never evidence here — every one of the 21 findings came from running the code against a hostile input, and a fix no test executes is a claim, not a guarantee. Tests 40 → 61 in the parity file, plus 8 new cases in the runtime resolver's own suite (which §8 named as the regression net and which nothing had extended). **Residual, deliberate**: `tracker-access.test.sh` still never asserts `TRACKER` stays `github` for its own fixtures, and `_config_skills_profile` remains a hand-rolled awk YAML parser — the same mirror-the-reader pattern this task removed for `tracker:`, and the obvious next task
- [x] **T92** Add a shellcheck CI lane for the repo's shell scripts · deps: none · touches: ci-workflows!, shell-scripts!, platform-detection~, setup-consumer~ · /develop-task docs/tasks/task.92.shellcheck-ci-lane/task.92.shellcheck-ci-lane.md — ✅ **accepted + merged** ([PR #322](https://github.com/Gamaroff/agent-skills/pull/322), DoD PASS, QA PASS 96/100 over 3 cycles + /review-pr, CI 5/5) — shell was the least-gated language here: `npm run ci` runs `prettier --check` over everything and `node --test` over the suite, and **nine of those suites *are* shell scripts executed by bash**, yet nothing statically analysed shell. T83 proved the cost — a `shellcheck scripts/setup-consumer.sh` criterion rode three QA cycles, a gate and a DoD with no step able to evaluate it, and was settled by hand with a container. Gate is `--severity=warning` over the **56 tracked source** scripts, ShellCheck **pinned to v0.11.0** and printed. All 26 pre-existing warnings resolved: **9 by a real fix, 17 by a disable with a stated reason**; zero bare suppressions remain. **The task's own recommended home would not have worked, and would have looked like it had.** §6 said put the job in `validate.yml`; that workflow is path-filtered to `skills/**` and `shared/resources/**`, which excludes `scripts/setup-consumer.sh`, `scripts/release.sh` and `.agents/scripts/backfill-story-issues.sh` — all three carrying a warning, the first being *the script that motivated the task*. A lane there would never have fired for the change that caused it to be written and would have reported green while structurally unable to fail. `test.yml` is unfiltered but guarded by `ci-gate-parity.test.mjs`, which asserts set equality with the `npm run ci` composite — so a separate one-job workflow, no path filter, ~15s. **Every one of the five findings was in code this task itself introduced**; the inherited tree was clean at `error`. The sharpest was a guard added *while fixing the SC2010* that reported a failure and then **continued**, into the exact `sed`-reads-STDIN hang its own comment claimed to prevent — `return` at the top level of an executed script is illegal, and the `2>/dev/null || true` after it swallowed both the error and the status. It is the **task.90 shape, reproduced inside the task built to catch that shape**. Unreachable in practice, so the suite stayed green throughout and would have stayed green forever; found by mutation-proving the guard, not by running the tests. Three more were numbers true once and silently not any more — **11/15 where the split is 9/17** (counting *assignments quoted*, not *findings resolved*), **"five workflows" where there are six**, and a sources-only comment still claiming **"725 vs 81"** when this very change made it 515 vs 55. Two of the 26 were **not false positives at all**: the SC2211 backticks sat inside a *double-quoted* `assert_rc` message, so bash was executing `? access` and silently stripping the emphasis. **A green suite was never evidence on this task.** ⚠️ **Independent review never ran** — three Explore subagents (the QA cycle-2 refute pass and both Step 5c lenses) hung, returned nothing, ignored wrap-up requests and were killed, one after ~40 minutes; finalise's four DoD agents were skipped on that evidence and verified in-line. Self-review found four of five findings, but the mechanism meant to catch what self-review misses was never exercised, and the DoD records that as a partial rather than ticking the box. **A human read of the 28-file reviewable surface is the outstanding mitigation** — the other 137 files are generated and isolated in `d383fa90`. That subagent failure is itself worth a task
- [x] **B6** Ten more fail-open routes past the snippet classifier, plus two over-refusals · deps: none · touches: qa-skills!, test-harness!, bundles~ · /develop-bug docs/bugs/bug.6.snippet-classifier-ten-more-fail-open-routes/bug.6.snippet-classifier-ten-more-fail-open-routes.md — ✅ **accepted + merged** ([PR #323](https://github.com/Gamaroff/agent-skills/pull/323), DoD 10/10 PASS, CI 5/5) — two verify cycles; the fix's own first cut opened two NEW fail-open routes that the 13-input corpus passed clean
- [x] **B10** sed's `w` write flag is only caught when a space follows it, leaving seven glued forms fail-open · deps: none · touches: qa-skills!, test-harness! · /develop-bug docs/bugs/bug.10.sed-w-glued-filename/bug.10.sed-w-glued-filename.md — ✅ **accepted + merged** ([PR #325](https://github.com/Gamaroff/agent-skills/pull/325), 93 tests, 25-input probe: 0 fail-open, 0 over-refusal) — B6's own fix left the rule demanding a space after `w`; no regex closes this, so the sed script is now **walked by position** rather than matched, and fixing the seven reported routes surfaced eight more — two of them holes in this fix's own first cut
- [x] **B8** A bug status outside the lifecycle is silently invisible to selection · deps: none · touches: selection!, test-harness!, docs-pipeline~ · /develop-bug docs/bugs/bug.8.bug-status-outside-lifecycle-is-invisible/bug.8.bug-status-outside-lifecycle-is-invisible.md — ✅ **accepted + merged** ([PR #327](https://github.com/Gamaroff/agent-skills/pull/327), DoD PASS, CI 5/5, 13 tests mutation-proved 6 ways) — the lifecycle existed only in prose, so `registryFrontier` could only ask "is this selectable?" and gave `closed` and `open` the same sentence; the guard that *did* check it (`review-bug`) sat **downstream of the selection a misfiled bug never reaches**
- [x] **T97** Step 2 has no recovery path when `review-task` Step 9 does not promote · deps: none · touches: pipeline-steps!, bundles~ · /develop-task docs/tasks/task.97.develop-task-review-gate-already-reviewed/task.97.develop-task-review-gate-already-reviewed.md — ✅ **accepted + merged** ([PR #350](https://github.com/Gamaroff/agent-skills/pull/350), DoD PASS, QA PASS 95/100 over 3 cycles + /review-pr, CI 5/5) — Step 2's skip decision now keys on **evidence of review** (a current report) rather than on status, so a card left at `planned` by a blocking gate is no longer permanently unstartable. **The halt it replaces was correct**; what was wrong is that its only intuitive remedy — re-running the review — is provably a no-op, because whatever withheld the promotion fires again identically. **Phase 1's binary question had a third answer**: the HALT is *conditionally* reachable, via `sign-off.enforcement: blocking` and `change-log.enforcement: blocking`, and unreachable under stock defaults — which is why the consumer who reported it *predicted* it from reading the tables rather than hitting it, and why their diagnosis (two contradictory tables) does not survive measurement. **The substance of this run was not the fix but what the fix kept getting wrong.** The freshness rule was defeatable **seven** ways before it held — HTML comment, 4-space indent, nested fence, date on the following line, a comment that closed its own fence, a phantom fence from an inline code span, and comment removal shifting the indent bound — **every one toward `fresh`**, which is precisely the over-correction §10 named as *worse* than the halt being removed. Cycle 2's refute pass found the sharpest: **two of cycle 1's own fixes cancelled each other out**, comment-stripping running inside fences and its output re-tested as a delimiter. **The full suite was green at every one of those moments** — the starting net was zero, because the only test touching this file asserted that the substrings `review` and `skip` appear somewhere in it and would have passed with both decision tables deleted. Freshness derives from document *content* (frontmatter `updated:` vs the report's body `**Reviewed:**`), never mtime, which is the checkout time in a fresh clone; the divergence from the pipeline's own mtime-based plan-freshness rule is now **stated** rather than left for a reader to trip over. **Three §9 criteria were ticked before they were true** and were corrected rather than accepted — the resume-contract divergence note was genuinely absent while the module's header pointed at it, the fresh-clone criterion described an experiment nobody performed, and the develop-story guarantee was three manual reads; the last is now a test. 68 tests from a standing start, 21 mutations proved red, `/develop-story` byte-identical throughout. **Five string-replacement edits silently no-op'd during the run** — prettier had reformatted their targets — four of them mutations reporting a false "still green", and one dropping a test the author believed existed; the reviewing agent hit the same failure mode and caught it only because the disclosure warned it to assert the needle first. ⚠️ **Found in passing, out of scope**: Step 4's staging scope silently excludes every repo-root file (`dirname` `.`), while `/develop` *requires* a CHANGELOG update for behaviour changes — Step 3 mandates the edit and Step 4 declines to stage it; and `develop-bug` still carries the presence-only Step 2 gate in its own step-2 document

---

## PHASE 6 — task.141 follow-ups (opened 2026-09-23, closed 2026-10-06)

An **override**: without it the registry fallback selects bug.16, then task.126, 130, 131 … before
reaching these. T144 first, so T143's own DoD can execute probes against the `--env` guard it
tightens; the two are otherwise independent (task registry § Notes). **Tick each row `[x]` the
moment its task is accepted** — a phase row is matched on its checkbox, not the document.

- [x] **T144** security-probe: a `cli:` entry form, so a multi-flag Node CLI's boundary is executed instead of declared unverifiable · deps: none · touches: finalise~, qa-skills~, bundles~, test-harness~ · /develop-task docs/tasks/task.144.probe-engine-cli-entry-form/task.144.probe-engine-cli-entry-form.md — ✅ **accepted + merged** ([PR #471](https://github.com/Gamaroff/agent-skills/pull/471), DoD PASS, QA PASS 100/100 over 6 cycles + /review-pr, CI 5/5) — `security-probe.mjs --entry cli:<path> --argv '<JSON array>'` runs a Node CLI in the engine's sandbox with one whole-element `{input}` per case and scores exit status; a crash is `errored`, a `--argv` shape error exits 2 with no record, and a `cli:` control's record identity is its `--name`. Follow-up: 5c CR-1 (a named probe declined before its `--argv` is parsed is keyed without its name)
- [x] **T143** qa-next: `uat-status.mjs` owns the run state file, so its contract is held by tests instead of prose · deps: none · touches: bundles~ · /develop-task docs/tasks/task.143.qa-next-state-file-owned-by-the-tool/task.143.qa-next-state-file-owned-by-the-tool.md — ✅ **accepted + merged** ([PR #475](https://github.com/Gamaroff/agent-skills/pull/475), DoD accepted on the operator's decision, QA CONCERNS 90/100 over 7 cycles (5 + 2 granted), **no /review-pr**, CI 5/5) — `uat-status.mjs --state-init/--state-get/--state-set/--state-clear` with one exported `STATE_FIELDS` schema; SKILL.md Steps 0–6 name a command for every state read and write; a v0.51.0 state resumes with its missing fields derived, and `priorRuns` is flagged `unverifiable` from `executed` on. Follow-ups: whitespace/control-character `--env` labels (pre-existing), `--state-set` lock ownership, surfacing a stray v0.51.0 half-written run file
- [x] **T145** review-task: trace a criterion's stated outcome through the function that decides it · deps: none · touches: review-skills~, create-task~, test-harness~ · /develop-task docs/tasks/task.145.review-outcome-reachability-check/task.145.review-outcome-reachability-check.md — ✅ **accepted + merged** ([PR #485](https://github.com/Gamaroff/agent-skills/pull/485), DoD accepted, QA CONCERNS 90/100 over 6 cycles (5 + 1 granted), /review-pr CONCERNS, CI 5/5) — review-task check 10, create-task 3.5, review-story check 7 and review-bug Step 3 walk a criterion's stated input through the named function as the plan leaves it; an outcome no current or planned branch returns is Important. review-bug routes an already-returned Expected outcome to STALE only when the pre-pass does not say `reproduces: likely`. Follow-up: CR-4 (pattern-line check numbers hard-coded in the test)
- [x] **T146** qa-fix: a fix to an identity rule must prove both directions — should-merge and should-not-merge · deps: none · touches: qa-skills~, test-harness~ · /develop-task docs/tasks/task.146.identity-rule-fix-probe/task.146.identity-rule-fix-probe.md — ✅ **accepted + merged** ([PR #488](https://github.com/Gamaroff/agent-skills/pull/488), DoD accepted, QA PASS 100/100 over 4 cycles, /review-pr CONCERNS, CI 5/5) — qa-fix Step 3.5 gains an identity-rule table (should merge / should not merge / which direction did the last fix move?) whose pairs are drawn from real call sites. The cycle-2 REFUTE PASS directive in qa-task and qa-story carries an Identity rules paragraph outside the four-transition list, and the shared reviewer contract names the pair. `tests/identity-rule-probe.test.js` holds the table, the placement and the byte-parity of the two directives. Follow-ups: CR-1/CR-2 (the placement test does not catch an indented continuation; one assertion is redundant)

## PHASE 7 — 2026-09-24 observation review (issues #477–#484; closed 2026-10-06)

Eight tasks cut from the observation backlog by the 2026-09-24 review. Each task document names the
observations it carries; the observations are parked on their task and close when it merges. The
order is by cost to the pipeline: T147 first, because its #171 fix (stage the cycle's gate and QA
report before the fast gate) spends one of two bounded gate attempts on every QA cycle until it
lands. T147 and T148 both edit `develop-pipeline-step-5-6-qa-loop.md`, and T148, T149, T152 edit
QA-skill sections that task.146 also touches, so the second merger rebases (all tags are soft).

- [x] **T147** develop pipeline: five steps that fail or overreach on correct input · deps: none · touches: pipeline-steps~, orchestrators~, bundles~, test-harness~ · /develop-task docs/tasks/task.147.develop-pipeline-step-mechanics/task.147.develop-pipeline-step-mechanics.md — ✅ **accepted + merged** ([PR #489](https://github.com/Gamaroff/agent-skills/pull/489), DoD accepted, QA PASS 100/100 over 6 cycles (5 + 1 of 2 granted after a loop-limit halt), /review-pr APPROVE, CI 5/5). Five develop-pipeline step fixes (obs #141, #142, #162, #171, #173), each held by an executed-prose test: the Step 4 leak check reads `diff-tree`; Step 8 check 3 accepts both Final Status forms; merges drop `--delete-branch` on a dirty tree; §5b stages the gate before the fast gate; the Step 3 inline route has a precondition. `/commit-changes --scope` now stages inside its scope only (behaviour change). `verify-push-state.sh` gains `--scope`, gated by check 3's own `path_under` predicate. Follow-ups: CR-1 (guard-retry held-path collision), CR-2 (scope-gate scan cost), obs #184, #189, #190
- [x] **T148** qa-fix and the QA loop: offer a structural move before another prose patch · deps: none · touches: pipeline-steps~, bundles~, test-harness~ · /develop-task docs/tasks/task.148.structural-move-before-prose-patch/task.148.structural-move-before-prose-patch.md — ✅ **accepted + merged** ([PR #492](https://github.com/Gamaroff/agent-skills/pull/492), DoD accepted, QA PASS 100/100 over 3 cycles, /review-pr CONCERNS (advisory), CI 5/5). qa-fix Step 2.6 offers a structural move (consolidate the contract / scope the claim) before another patch; the QA loop's `classifyNarrowingResidue` detects the HIGH-0 narrowing shape (fires on task.143 at cycles 2, 3, 6) and hands it to the fixer as an offer, not a route; qa-fix Step 3.5's documentation probe reaches every executed document from any cwd and leaves a `Probe:` record (obs #167, #172, #174, #177)
- [x] **T149** QA evidence integrity: qa-task/qa-story claims that no check reads back · deps: none · touches: qa-skills~, bundles~, test-harness~ · /develop-task docs/tasks/task.149.qa-evidence-integrity/task.149.qa-evidence-integrity.md — ✅ **accepted + merged** ([PR #493](https://github.com/Gamaroff/agent-skills/pull/493), DoD accepted on run 2, QA PASS 100/100 over 8 cycles (5 + 3 of 4 granted after a loop-limit halt), /review-pr CONCERNS (advisory), CI 5/5). Four QA claims now each have a check that runs. `qa-execute-snippets --copy-as` seeds a path-addressed directory and is contained: fresh paths only, no symlinks, no merge. An unexported predicate is exported and probed. QA runs the validation commands the standards name. `qa-read-back.js` reads a document's links and `updated:` back after QA edits it, and finds the cycle's gate through the new `qa-cycle.sh --path` (obs #143, #156, #163, #164). Follow-ups: 5c CR-1 (the read-back should require links to *this* cycle's gate and report), moving the QA skills' `find -name` gate lookups to `--path`, and security-probe's bare `..` containment (pre-existing); obs #195, #196
- [x] **T152** finalise: bug-mode gaps path and co-located artifacts in 8a and link guard · deps: none · touches: finalise~, qa-skills~, bundles~, test-harness~ · /develop-task docs/tasks/task.152.finalise-gaps-path-and-artifact-links/task.152.finalise-gaps-path-and-artifact-links.md — ✅ **accepted + merged** ([PR #495](https://github.com/Gamaroff/agent-skills/pull/495), DoD accepted, QA PASS 100/100 over 4 cycles, /review-pr CONCERNS (advisory), CI 5/5). `/finalise` bug mode now covers Step 8 (the gaps path) through one `fill-verification-complete.sh` helper that owns the Verification Complete fill and the gap count; `status-history.js` gains the `--json` reason contract; Step 8a, the fix-and-recheck evaluator and the doc-links corpus guard admit co-located pipeline artifacts through one exported set (`isCoLocatedArtifact`), and qa-task, qa-story and review-pr link-check the reports they write (obs #148, #155). Follow-ups: walk docs/bugs artifacts, derive the writer-site population, one finalise engine-path convention, an 8.3 re-run guard; obs #198, #199, #200
- [x] **T151** review-task: stack-neutral pre-pass, executed invariants, released-shape diff · deps: none · touches: review-skills~, bundles~, test-harness~ · /develop-task docs/tasks/task.151.review-verifies-claimed-properties/task.151.review-verifies-claimed-properties.md — ✅ **accepted + merged** ([PR #511](https://github.com/Gamaroff/agent-skills/pull/511), DoD accepted, QA PASS 95/100 over 3 cycles (cosmetic-residue exit), /review-pr APPROVE, CI 5/5). The review pre-pass measures a document against the repository's own `concepts/` headings (`prepass-axes.js`, a CommonMark ATX-H2 reader; Agent B returns `axes_checked`); review-task, review-story and create-task run a claimed property of an existing function (Invariant verification) and diff compatibility handling against the released shape (`git show <tag>:<path>`) (obs #130, #161, #170). Follow-ups (Deferred Work): U+2028 in a heading, headings inside HTML comments, a mistyped `--arch` reading as the no-docs fallback, joiners inside headings; obs #207
- [x] **T150** create-task: anchored claims, a bounded title, and a --from-observation entry · deps: none · touches: templates~, review-skills~, test-harness~ · /develop-task docs/tasks/task.150.create-task-authoring-evidence/task.150.create-task-authoring-evidence.md — ✅ **accepted + merged** ([PR #512](https://github.com/Gamaroff/agent-skills/pull/512), DoD accepted on run 3 after a Step 8a fix-and-recheck, QA PASS 100/100 over 5 cycles (3 + 2 granted after a convergence escalation), /review-pr CONCERNS (advisory), CI 5/5). create-task anchors current-state claims and per-member witnesses, and review-task check 13 enforces a discriminator rule (obs #127, #124, #135). The card preflight bounds the title at `CARD_TITLE_MAX` and freezes 43 legacy titles in a ratchet (#128). `/create-task --from-observation` seeds a draft and parks the observations (#147). `observation-log.js set-status` refuses an ambiguous `--id` and takes `--expect-status`. Follow-ups: the sync `--check-card` title check (Open Question 2), the observe-work Step 6 literal `--expect-status open` (5c CR-1), and the § 1.1 padded-prefix match (CR5-2); obs #208, #209, #210
- [x] **T154** Bundler and snippet-test hygiene: attributed warning, symlink-free test run · deps: none · touches: bundles~, test-harness~ · /develop-task docs/tasks/task.154.bundler-and-snippet-test-hygiene/task.154.bundler-and-snippet-test-hygiene.md — ✅ **accepted + merged** ([PR #513](https://github.com/Gamaroff/agent-skills/pull/513), DoD accepted on run 2 after run 1's three gaps were closed, QA PASS 100/100 over 5 cycles, /review-pr APPROVE, CI 5/5). The bundler's `not found` warning names its `file:line` and `--check` reports its scan size (obs #151). `makeConsumerRoot()` is the one consumer-shaped test root, and `npm run test:clean-checkout` runs the suite in a clean clone of HEAD, which `release.sh` gates on (obs #149). The base decision is the probeable `resolveBase` export. Follow-ups: `/private/var/tmp` in the engine's ephemeral patterns, `fast-gate-precondition.test.mjs` under `npm_config_loglevel=silent`, review-pr CR-1 (clone `origin/*` refs), gate-5 advisory cleanups; obs #212
- [x] **T153** Release gate reads CI's verdict; load-sensitive tests name themselves · deps: none · touches: test-harness~ · /develop-task docs/tasks/task.153.release-ci-gate-load-sensitive-tests/task.153.release-ci-gate-load-sensitive-tests.md — ✅ **accepted + merged** ([PR #515](https://github.com/Gamaroff/agent-skills/pull/515), DoD accepted on run 2 after two post-acceptance fixes, QA PASS 100/100 over 5 cycles, /review-pr APPROVE then CONCERNS answered by DoD run 2, CI 5/5). `release.sh` reads CI's verdict for HEAD before its local test and refuses unless green (`scripts/release-ci-verdict.mjs`, `--skip-ci-check`, fail-closed `--tsv` parse; obs #150). `loadSensitive()` marks seven load-sensitive test files, held to `traps.md` by a three-direction guard (obs #157). CR-6 retries only its precondition miss, and its group-kill check now actually holds (obs #166). Follow-ups: `gh run list` 50-run cap has no truncation check, the release runbook does not mention the CI gate, gate-5 advisory cleanups; obs #214, #215
- [x] **T158** QA read-back requires this cycle's links; one definition each for the cycle's gate file and for path containment · deps: none · touches: qa-skills~, pipeline-steps~, bundles~, test-harness~ · /develop-task docs/tasks/task.158.cycle-file-and-containment-definitions/task.158.cycle-file-and-containment-definitions.md — ✅ **accepted + merged** ([PR #521](https://github.com/Gamaroff/agent-skills/pull/521), QA PASS 100/100 over 3 cycles, /review-pr APPROVE, CI 5/5 on both readings). The QA read-back halts when the document does not link this cycle's gate and QA report (`doc-links.js` `resolved[]`). Every current-cycle gate lookup — qa-task/qa-story Phase 0 and Step 13b, the QA loop, the resume contract, Step 7 and `grant-qa-cycles.sh` — asks `qa-cycle.sh`, held by a fenced-block and a shell-helper guard. One ESM and one CJS `isWithin` are held by a parity test; `security-probe.mjs` refuses the root explicitly. Follow-ups: a distinct `qa-cycle.sh` exit code for gates without a usable number (QA3-CR-1), develop-next/qa-fix prose gate readers (QA2-CR-2, 5c CR-1); obs #216–#219

## PHASE 8 — task.185 follow-ups (opened 2026-10-06, closed 2026-10-06)

An **override**: without it the registry fallback selects T173, then 174, 175, 178–182 and 184
before this. task.186 goes first because its Phase 3 is a live defect in two shipped skills:
`pr-inline-comment.js` lists PR review comments with `-f` and no `-X GET`, which `gh` sends as a
POST (`/review-pr --inline`, `/review-code`). **Tick the row `[x]` the moment the task is accepted**
— a phase row is matched on its checkbox, not the document.

- [x] **T186** Eval harness hardening and task.185 leftovers · deps: none · touches: review-skills~, bundles~, test-harness~ · /develop-task docs/tasks/task.186.eval-harness-hardening-and-leftovers/task.186.eval-harness-hardening-and-leftovers.md — ✅ **accepted + merged** ([PR #576](https://github.com/Gamaroff/agent-skills/pull/576), DoD accepted on run 2 after an operator scope note on AC6, QA CONCERNS 90/100 over 3 cycles with no open entry, /review-pr CONCERNS, CI 5/5). The runner and `repeat.mjs` never score a non-verdict as a verdict (one assertion table; opt-in codes 73/74/75); the fake `gh` labels every refusal and fails closed on version argv, `-R` and missing `pick()` fields; `pr-inline-comment.js` lists comments with `-X GET`; six skills number reports highest + 1 through `next_numbered` (obs #272). Follow-ups in the task's Deferred Work

## PHASE 9 — up-front pipeline answers (opened 2026-10-09, closed 2026-10-11)

An **override**: without it the registry fallback selects B18 (bugs outrank tasks) and then every
lower-numbered task before T201 — 175, 180, 181, 184, 188–195 and 196–200 — because T201 is `Medium`
with the highest number. T201 goes second because its Phase 2 replaces the orchestrators' prose
directive with `--defaults` and "depends on bug.18's directive fix landing first". **Tick each row
`[x]` the moment its item is closed or accepted** — a phase row is matched on its checkbox, not the
document.

- [x] **B18** `develop-next` and `develop-batch` hardcode the Phase 0d base branch, overriding `epic-integration` · deps: none · touches: orchestrators!, pipeline-steps~, selection~ · /develop-bug docs/bugs/bug.18.autonomous-runs-hardcode-base-branch/bug.18.autonomous-runs-hardcode-base-branch.md — ✅ **accepted + merged** ([PR #625](https://github.com/Gamaroff/agent-skills/pull/625), `748eb85e`; DoD accepted, verify PASS in 1 cycle, CI 5/5). `develop-next`'s directive names no branch; `develop-batch`'s names its worktree base only beside an integration-branch HALT; `--batch` excludes `epic-integration` stories. **T201 is unblocked.**
- [x] **T201** Pipeline up-front answers and speed modes · deps: B18 · touches: pipeline-steps!, orchestrators~, pipeline-lock~, bundles~, test-harness~, docs-pipeline~ · /develop-task docs/tasks/task.201.pipeline-upfront-answers-and-speed-modes/task.201.pipeline-upfront-answers-and-speed-modes.md — ✅ **accepted + merged** ([PR #632](https://github.com/Gamaroff/agent-skills/pull/632), `b5a266ff`; QA PASS 100/100 after 8 cycles, DoD accepted on run 3, CI 5/5). Phase 0d answers resolve flag → policy → recommendation → ask in `pipeline-answers.js`; `--defaults` replaces the orchestrator directive; `--mode fast` / `--skip` within `develop.skippable` gate as WAIVED; Step 2 reuses a current review by blob; per-step UTC timestamps.

## PHASE 10 — resume from evidence (opened 2026-10-11, closed 2026-10-11)

An **override**: without it the registry fallback selects T175, then 180, 181 and 184 before T188,
because the fallback takes the lowest-numbered task. T188 goes first because the defect it fixes
stalls an unattended loop: a `/develop-next` run whose pipeline HALTed resumes into Step 3 and
HALTs on "not accepted" every time, even after the halt is cleared (obs #9, folded into task.188
v1.1; also obs #180, #197, #286). **Tick the row `[x]` the moment the task is accepted** — a phase
row is matched on its checkbox, not the document.

- [x] **T188** Resume from evidence, not flags · deps: none · touches: orchestrators!, test-harness~ · /develop-task docs/tasks/task.188.resume-from-evidence-not-flags/task.188.resume-from-evidence-not-flags.md — ✅ **accepted + merged** ([PR #634](https://github.com/Gamaroff/agent-skills/pull/634), `46223ec0`; QA PASS 100/100 after 4 cycles, DoD accepted on run 2 with a recorded security override, CI 5/5). A merge is judged by `gh pr view --json state`, not `gh pr merge`'s exit code; develop-next records a pipeline HALT (`halted`/`haltKind`/`prNumber`) and surfaces it on resume; both orchestrators reconcile `merged` (and develop-next `ticked`) from the PR and the roadmap row before routing.

---

## PHASE 11 — hierarchical document numbering (opened 2026-10-14, closed 2026-10-16)

An **override**: without it the registry fallback selects T189, then 190–200, before T202, because
the fallback takes the lowest-numbered task. The chain renames PRDs, epics and stories to
`prd.P` → `epic.P.E` → `story.P.E.S` (design: [`.agents/plans/hierarchical-doc-numbering.md`](../../.agents/plans/hierarchical-doc-numbering.md)).
**T205 is ordered ahead of T204** on purpose: T203 retires the global epic registry that
`/create-epic` reads until T205 lands, so T205 runs straight after T203 to close that window. T204
and T205 hard-conflict on `templates` and `review-skills`, so `--batch` never pairs them. **Tick each
row `[x]` the moment its task is accepted** — a phase row is matched on its checkbox, not the document.

- [x] **T202** Doc-id engine and PRD registry · deps: none · touches: selection~, test-harness~ · /develop-task docs/tasks/task.202.doc-id-engine-and-prd-registry/task.202.doc-id-engine-and-prd-registry.md — ✅ **accepted + merged** ([PR #667](https://github.com/Gamaroff/agent-skills/pull/667), `0b7a0494`; QA PASS 100/100 after 7 cycles, DoD accepted on run 2, CI 5/5). `shared/resources/doc-id.js` parses, formats, allocates and checks `prd.P` / `epic.P.E` / `story.P.E.S` ids; `select-next.mjs` gains a `prd` registry kind; `docs/standards/prd-registry.md` is new, and the naming standards carry dated interim notes until T203–T206
- [x] **T203** Migrate documents to hierarchical numbering · deps: T202 · touches: test-harness~ · /develop-task docs/tasks/task.203.migrate-doc-numbering/task.203.migrate-doc-numbering.md — ✅ **accepted + merged** ([PR #671](https://github.com/Gamaroff/agent-skills/pull/671), `267fdb4b`; QA CONCERNS 90/100 with no open finding after 4 cycles, DoD accepted on run 2, CI 5/5). `shared/resources/migrate-doc-numbering.mjs` is a dry-run-by-default migration to `prd.P` / `epic.P.E` / `story.P.E.S`; the onboarding PRD is now `prd.1.onboarding` (epics 1.1–1.4, stories `story.1.E.S`), `docs/prd/prd-registry.md` is new, and the global epic registry is retired to a pointer
- [x] **T205** PRD-scoped epic numbering · deps: T203 · touches: templates!, review-skills!, bundles!, setup-consumer~ · /develop-task docs/tasks/task.205.prd-scoped-epic-numbering/task.205.prd-scoped-epic-numbering.md — ✅ **accepted + merged** ([PR #674](https://github.com/Gamaroff/agent-skills/pull/674), `c5a672dc`; QA PASS 100/100 after 7 cycles, two operator cycle grants, DoD accepted on run 1, CI 5/5). Every epic skill names `epic.{P}.{E}` through `doc-id.js` with a mandatory parent PRD, tracker titles read `Epic P.E`, existing GitHub milestones are renamed in place (`tracker-issue --rename-from`, fail-closed), and the global epic registry and `epic-registry-manager` are retired
- [x] **T204** Numbered PRDs in the PRD skills · deps: T203 · touches: templates!, review-skills!, bundles! · /develop-task docs/tasks/task.204.numbered-prds-in-prd-skills/task.204.numbered-prds-in-prd-skills.md — ✅ **accepted + merged** ([PR #675](https://github.com/Gamaroff/agent-skills/pull/675), `fd76bed3`; QA CONCERNS 80/100 after 10 cycles, three operator cycle grants, accepted through 5c, DoD accepted on run 2, CI 5/5). `create-prd` allocates `prd.{P}` from the PRD registry and writes `prd.{P}.{feature}/`; `review-prd` reports numbering defects as Critical and offers the T203 migration behind a fail-closed guard (`migration-guard.mjs`); `shard-prd` explodes a numbered PRD in place. Engine gaps the guard withholds are task.211 (#676)
- [x] **T206** Hierarchical story ids in the pipeline · deps: T202, T203, T205 · touches: pipeline-steps!, selection!, bundles!, finalise~, templates~ · /develop-task docs/tasks/task.206.hierarchical-story-ids-in-pipeline/task.206.hierarchical-story-ids-in-pipeline.md — ✅ **accepted + merged** ([PR #677](https://github.com/Gamaroff/agent-skills/pull/677), `864673b7`; QA PASS 100/100 after 3 cycles, DoD accepted on run 1, CI 5/5). Every story-side reader and writer of a story or epic id (`finalise-fix-and-recheck.mjs`, `bug-doc.js`, `create-story`, the Step 0/0a blocks, `create-branch`, the GitHub story ensure/sync skills, `continuation.mjs`, `uat-status.mjs`, `select-next.mjs`) goes through `doc-id.js`; an epic is found by (P, E) and Step 0 HALTs on zero or several matches; story branches are `feature/story.{P}.{E}.{S}` and `branchPattern` requires `{p}`
- [x] **T212** qa-next: a note finding can be resolved, with evidence · deps: none · touches: +own · /develop-task docs/tasks/task.212.qa-next-resolvable-note-findings/task.212.qa-next-resolvable-note-findings.md — ✅ **accepted + merged** ([PR #680](https://github.com/Gamaroff/agent-skills/pull/680), `879ac337`; QA PASS 100/100 after 4 cycles, DoD accepted on run 1, CI 5/5). A note finding closes on a verified `— resolved YYYY-MM-DD by \`<evidence>\`` marker (a real commit or a later run file), written only by `uat-status.mjs --resolve-finding`; `--check` re-verifies every marker and `--changed-runs` drives Step 5 staging. Placed ahead of T207 by owner request (2026-10-16)
- [x] **T207** Doc numbering enforcement and sweep · deps: T204, T205, T206 · touches: test-harness!, docs-pipeline!, bundles!, review-skills~, templates~ · /develop-task docs/tasks/task.207.doc-numbering-enforcement-and-sweep/task.207.doc-numbering-enforcement-and-sweep.md — ✅ **accepted + merged** ([PR #682](https://github.com/Gamaroff/agent-skills/pull/682), `cb57127e`; QA PASS 90/100 after 8 cycles — 5 budgeted, escalated on the loop limit, 3 further approved by the owner; DoD accepted on run 1 after a Step 8a fix, CI 5/5). `doc-numbering-corpus.test.mjs` and `doc-id-chokepoint.test.js` hold the hierarchical scheme: one id parser (`doc-id.js`), and a §5 prose guard over every tracked Markdown/YAML file for placeholders, titles, two-level ids, flat layouts, tree diagrams and literal flat ids

---

## PHASE 12 — consumer-neutral library (opened 2026-10-20, closed 2026-10-20)

The library names one consumer in what it ships: provenance notes, example Jira keys and hosts, and a format profile in the wireframe skill. This phase removes them and adds a guard so they cannot return.

- [x] **T220** No consumer names in shipped skills · deps: none · touches: bundles!, jira-sync~, pipeline-steps~, finalise~, test-harness~, review-skills~ · /develop-task docs/tasks/task.220.no-consumer-names-in-shipped-skills/task.220.no-consumer-names-in-shipped-skills.md — ✅ **accepted + merged** ([PR #710](https://github.com/Gamaroff/agent-skills/pull/710), `20a95cd4`; QA PASS 100/100 after 1 cycle, DoD accepted on run 1, CI 5/5). Shipped skills and shared resources name no consumer: neutral examples and fixtures, the wireframe skill ships no format profile, and `tests/no-consumer-names.test.js` guards paths and contents over the whole shipped tree

---

## PHASE 13 — loop-supervisor probe follow-up (opened 2026-10-21, closed 2026-10-21)

An **override**: without it the registry fallback selects T216 first, because it takes the
lowest-numbered task. T224 closes task.214's QA findings CR-1 and CR-2 while that code is fresh.

- [x] **T224** loop-supervisor: say when the probe script is not found · deps: none · touches: loop-supervisor! · /develop-task docs/tasks/task.224.loop-supervisor-probe-not-found/task.224.loop-supervisor-probe-not-found.md — ✅ **accepted + merged** ([PR #724](https://github.com/Gamaroff/agent-skills/pull/724), `2c7bb8a4`; QA PASS 100/100 after 4 cycles, DoD accepted on run 1, CI 5/5). A missing probe script now reports the paths searched, or a missing configured `probeScript` by its config key, instead of "probe produced no output"; existence follows Node main-module resolution, re-checked on disk at each probe; the adapter table derives its default from `DEFAULT_PROBE_SCRIPT`

## PHASE 14 — security-probe loader refusal (opened 2026-10-22, closed 2026-10-22)

An **override**: without it the registry fallback selects T217 first, because it takes the
lowest-numbered task. T226 closes task.216's carried finding TASK-216-QA3-1 while that code is fresh:
the docs say every `LD_*`/`DYLD_*` variable is refused on a `cli:` case, and the code refuses four.

- [x] **T226** security-probe: refuse every LD_* and DYLD_* variable on cli: case fixtures · deps: none · touches: test-harness~, bundles~ · /develop-task docs/tasks/task.226.probe-cli-loader-env-prefix-refusal/task.226.probe-cli-loader-env-prefix-refusal.md — ✅ **accepted + merged** ([PR #729](https://github.com/Gamaroff/agent-skills/pull/729), `ca958146`; QA PASS 100/100 after 1 cycle, DoD accepted on run 1, CI 5/5). A `cli:` case’s `fixture.env` now refuses any key starting `LD_` or `DYLD_` by name, before any spawn, through one predicate (`steersInterpreter`); `MY_LD_FLAG`, `ld_audit` and `LDFLAGS` still run

## PHASE 15 — secret-scan clean tree and guard (opened 2026-10-22, closed 2026-10-22)

An **override**: without it the registry fallback selects T217 first, because it takes the
lowest-numbered task. The owner asked for these two ahead of every other story and task. T228
makes `gitleaks dir .` clean on tracked files, so a downstream consumer can drop its allowlist for
the vendored testing guide. T229 adds the CI lane that keeps it clean, and is red until T228 merges.

- [x] **T228** Replace the sample tokens gitleaks flags in tracked files · deps: none · touches: setup-consumer~ · /develop-task docs/tasks/task.228.fake-sample-tokens-gitleaks/task.228.fake-sample-tokens-gitleaks.md — ✅ **accepted + merged** ([PR #732](https://github.com/Gamaroff/agent-skills/pull/732), `74d12118`; QA PASS 100/100 after 1 cycle, DoD accepted on run 2, CI 5/5). The testing guide’s two sample tokens are now a `<header>.<payload>.<signature>` placeholder and two prose false positives are reworded; the tracked tree scans clean
- [x] **T229** Secret-scan CI lane over tracked files · deps: T228 · touches: test-harness~ · /develop-task docs/tasks/task.229.secret-scan-ci-lane/task.229.secret-scan-ci-lane.md — ✅ **accepted + merged** ([PR #733](https://github.com/Gamaroff/agent-skills/pull/733), `9cd7f1a6`; QA PASS 96/100 after 4 cycles, DoD accepted on run 1, CI 5/5). Every PR now runs a `Secret scan` lane (gitleaks 8.30.1, pinned rules and an empty ignore list) over the tracked tree, the PR's commit messages and its body, with a planted-token self-check and redacted output; `npm run lint:secrets` is its local twin

## PHASE 16 — change-log block holds only the log (opened 2026-10-22, closed 2026-10-23)

An **override**: without it the registry fallback selects T217 first, because it takes the
lowest-numbered task. T230 fixes observation #91 while the T229 run that found it is fresh:
`change-log.js` folds a sibling section written inside the change-log markers into the log, and
task.166, 170, 175 and 203 already carry a DoD section there.

- [x] **T230** Keep foreign sections out of the change-log block · deps: none · touches: change-log!, pipeline-steps~, bundles~ · /develop-task docs/tasks/task.230.change-log-block-foreign-sections/task.230.change-log-block-foreign-sections.md — ✅ **accepted + merged** ([PR #735](https://github.com/Gamaroff/agent-skills/pull/735), `31643ca4`; QA PASS 95/100 after 4 cycles, DoD accepted on run 1, CI 6/6). `change-log.js` lifts a sibling section written inside the change-log markers back out — above them if it sat before the log, below them if after — through one partition the writer and a new corpus guard share; task.166, 170, 175 and 203 repaired

## PHASE 17 — observation fixes from the T169 run (opened 2026-10-27, closed 2026-10-27)

An **override**: without it the registry fallback selects T174, which is blocked on tinker-city
task.127 and halts at its own Phase 0. The owner asked for these two ahead of every other story and
task. T235 goes first: it teaches the fallback to pass over a task like T174, so the loop stops
halting on it. T236 then fixes the `create-task` seed step. The two are independent and share only
a soft edit to `create-task/SKILL.md` (§ 1.2 and § 1.1).

- [x] **T235** select-next registry fallback passes over an external precondition · deps: none · touches: selection!, templates~ · /develop-task docs/tasks/task.235.select-next-external-precondition/task.235.select-next-external-precondition.md — ✅ **accepted + merged** ([PR #761](https://github.com/Gamaroff/agent-skills/pull/761), `d8e1b270`; QA PASS 100/100 after 2 cycles, DoD accepted on run 1, CI 6/6). A task may carry `blocked_on_external: "<condition>"`; the registry fallback passes it over with the condition named, and T174 now reads as held instead of being selected
- [x] **T236** create-task 1.1 seed step makes a runnable call · deps: none · touches: templates~ · /develop-task docs/tasks/task.236.create-task-seed-step-call/task.236.create-task-seed-step-call.md — ✅ **accepted + merged** ([PR #763](https://github.com/Gamaroff/agent-skills/pull/763), `86de1a42`; QA PASS 100/100 after 4 cycles, DoD accepted on run 2, CI 6/6). § 1.1 step 3 is one runnable block that passes `{ taskId }` to `seedFromObservations`, and a test executes that block from `SKILL.md`

## PHASE 18 — fail-closed open-coverage reader (opened 2026-10-28, closed 2026-10-28)

An **override**: the owner asked for T240 ahead of every other story and task. T240 replaces the
§5c open-coverage awk that task.238's QA loop escalated on after 9 cycles. It edits that block, so
it cannot start until T238 has merged. T238 sits here as a `manual` row: it is waiting on the
owner's acceptance decision (PR #770), and the loop stops at it rather than resuming that run.
Tick T238 when PR #770 merges; T240 is selected next.

- [x] **T238** QA loop acts on the signals it already has · deps: none · touches: pipeline-steps!, qa-skills~, bundles~ · /develop-task docs/tasks/task.238.qa-loop-acts-on-signals-it-has/task.238.qa-loop-acts-on-signals-it-has.md — ✅ **accepted + merged** ([PR #770](https://github.com/Gamaroff/agent-skills/pull/770), `780ac732`; QA CONCERNS 90/100 after 10 cycles with 4 owner-granted, DoD accepted on run 2, CI 6/6). The QA loop keeps a red gate log, classifies a red fast gate, reads PR CI once at Step 10 on GitHub and Bitbucket, and sends a 5c `CONCERNS` with an open coverage finding back to 5b. CR10-1 deferred to T240
- [x] **T240** Fail-closed reader for the 5c open-coverage check · deps: T238 · touches: pipeline-steps!, bundles~ · /develop-task docs/tasks/task.240.open-coverage-fail-closed-reader/task.240.open-coverage-fail-closed-reader.md — ✅ **accepted + merged** ([PR #776](https://github.com/Gamaroff/agent-skills/pull/776), `d820f8f2`; QA PASS 100/100 after 9 cycles, DoD accepted, CI 6/6). §5c's open-coverage count comes from `open-coverage.js`, a strict Node reader that answers `unreadable` (and halts) on anything it cannot place, in place of a 35-line awk

## PHASE 19 — shared-checkout safety before the QA-loop rework (opened 2026-10-29, closed 2026-10-30)

An **override**: without it the registry fallback selects T244 first, because it takes the
lowest-numbered task. T245 goes first because this checkout is shared with a parallel session (the
T243 wireframe work), and T245 fixes the two places that session's edits break a run: `/finalise` 6a
sweeping its registry row into an acceptance commit (obs #127), and the QA re-review halting on its
edit (obs #126). T244's QA loop runs the re-review on every cycle, so it benefits directly. The two
rows are independent (`deps: none`). They share a soft edit to `qa-task`/`qa-story`, so the second
to merge rebases.

- [x] **T245** Shared-checkout-safe guards and staging · deps: none · touches: finalise!, qa-skills~, orchestrators~, bundles~ · /develop-task docs/tasks/task.245.shared-checkout-safe-guards-and-staging/task.245.shared-checkout-safe-guards-and-staging.md · ✅ **accepted + merged** ([PR #796](https://github.com/Gamaroff/agent-skills/pull/796), QA PASS 100/100)
- [x] **T244** The QA loop always ends on a gate · deps: none · touches: pipeline-steps!, qa-skills~, bundles~ · /develop-task docs/tasks/task.244.qa-loop-ends-on-a-gate/task.244.qa-loop-ends-on-a-gate.md · ✅ **accepted + merged** ([PR #797](https://github.com/Gamaroff/agent-skills/pull/797), `e4b9a634`)

## PHASE 20 — close the snippet runner's known write gaps (opened 2026-11-09, closed 2026-11-12)

An **override**: without it the registry fallback selects T275 first, the lowest-numbered planned
task. T289 goes first because the QA snippet runner decides what a QA gate executes, and task 274
left seven ways a block classifies `runnable` and writes (reproduced by execution, identical on
develop). Every QA run until T289 lands carries that exposure. **Tick the row `[x]` when T289 is
accepted, and archive the phase at close.**

- [x] **T289** QA snippet runner allows flags, not just commands · deps: none · touches: test-harness~, bundles~ · /develop-task docs/tasks/task.289.qa-snippet-runner-flag-level-allow-list/task.289.qa-snippet-runner-flag-level-allow-list.md · ✅ **accepted + merged** ([PR #864](https://github.com/Gamaroff/agent-skills/pull/864), `5197d44e`)
- [x] **T290** QA snippet runner reads a # after an escaped space as a comment · deps: none · touches: test-harness~, bundles~ · /develop-task docs/tasks/task.290.qa-snippet-runner-comment-after-escaped-space/task.290.qa-snippet-runner-comment-after-escaped-space.md · ✅ **accepted + merged** ([PR #867](https://github.com/Gamaroff/agent-skills/pull/867), `4699eb0e`)
- [x] **T292** One bash tokenizer for the QA snippet classifier · deps: none · touches: test-harness~, bundles~ · /develop-task docs/tasks/task.292.qa-snippet-classifier-one-bash-tokenizer/task.292.qa-snippet-classifier-one-bash-tokenizer.md · ✅ **accepted + merged** ([PR #869](https://github.com/Gamaroff/agent-skills/pull/869), QA CONCERNS 90/100)
- [x] **T293** QA snippet classifier refuses indirect evaluation · deps: none · touches: test-harness~, bundles~ · /develop-task docs/tasks/task.293.qa-snippet-classifier-indirect-evaluation/task.293.qa-snippet-classifier-indirect-evaluation.md · ✅ **accepted + merged** ([PR #870](https://github.com/Gamaroff/agent-skills/pull/870), `3b71f9e9`)
- [x] **T294** QA snippet classifier allow-list · deps: T293 · touches: test-harness~, bundles~ · /develop-task docs/tasks/task.294.qa-snippet-classifier-allow-list/task.294.qa-snippet-classifier-allow-list.md · ✅ **accepted + merged** ([PR #874](https://github.com/Gamaroff/agent-skills/pull/874), QA PASS 95/100)
- [x] **B21** The PreCompact claim uses mkdir, which is not exclusive on some kernels · deps: none · touches: orchestrators~, bundles~ · /develop-bug docs/bugs/bug.21.precompact-claim-mkdir-not-exclusive/bug.21.precompact-claim-mkdir-not-exclusive.md · ✅ **fixed + merged** ([PR #881](https://github.com/Gamaroff/agent-skills/pull/881), verify PASS)
- [x] **T304** QA snippet classifier refuses git literal execution · deps: T294 · touches: test-harness~, bundles~ · /develop-task docs/tasks/task.304.qa-snippet-classifier-git-literal-execution/task.304.qa-snippet-classifier-git-literal-execution.md · ✅ **accepted + merged** ([PR #876](https://github.com/Gamaroff/agent-skills/pull/876), QA PASS 95/100)
- [x] **T291** The context-pressure statusline test leaks a ctx-wrap- temp directory · deps: none · touches: test-harness~ · /develop-task docs/tasks/task.291.context-pressure-statusline-test-leaks-ctx-wrap-directory/task.291.context-pressure-statusline-test-leaks-ctx-wrap-directory.md · ✅ **accepted + merged** ([PR #883](https://github.com/Gamaroff/agent-skills/pull/883), `4727c2b3`)
- [x] **T295** Run the test suite on the LAN server (test:remote) · deps: none · touches: test-harness~ · /develop-task docs/tasks/task.295.test-remote-lan-server-route/task.295.test-remote-lan-server-route.md · ✅ **accepted + merged** ([PR #872](https://github.com/Gamaroff/agent-skills/pull/872), `62a4026c`)

## PHASE 21 — follow-ups to the PreCompact lock fix and the test route (opened 2026-11-10, closed 2026-11-12)

An **override**: without it the registry fallback selects the lowest-numbered planned task, which is
T275 or older work, ahead of these. They follow PR #873 (the PreCompact hook keeps the lock) and task
295 (`test:remote`), and the owner asked for them to be queued. T301 and T303 both edit the PreCompact
hook, so whichever merges second rebases (`pipeline-lock~`). T302 and T296 both edit
`scripts/remote-test/run.sh` (no tag covers it, so both carry `test-harness~`), so the second to
merge rebases. **Tick each row `[x]` when its task is accepted, and archive the phase at close.**

- [x] **T301** PreCompact pause comment names the cycle and the pause count · deps: none · touches: pipeline-lock~, pipeline-steps~, test-harness~, bundles~ · /develop-task docs/tasks/task.301.precompact-pause-comment-names-cycle-and-count/task.301.precompact-pause-comment-names-cycle-and-count.md · ✅ **accepted + merged** ([PR #886](https://github.com/Gamaroff/agent-skills/pull/886), QA PASS 100/100)
- [x] **T303** Pause commits restart CI and block the docs-only shortcut · deps: none · touches: pipeline-lock~, finalise~, test-harness~, bundles~ · /develop-task docs/tasks/task.303.pause-commits-restart-ci-and-block-docs-only-shortcut/task.303.pause-commits-restart-ci-and-block-docs-only-shortcut.md · ✅ **accepted + merged** ([PR #889](https://github.com/Gamaroff/agent-skills/pull/889), QA PASS 95/100)
- [x] **T302** test:remote from a linked worktree · deps: none · touches: test-harness~ · /develop-task docs/tasks/task.302.test-remote-from-a-linked-worktree/task.302.test-remote-from-a-linked-worktree.md · ✅ **accepted + merged** ([PR #890](https://github.com/Gamaroff/agent-skills/pull/890), QA PASS 95/100)
- [x] **T296** test:remote per-run lock and image-tag prune · deps: none · touches: test-harness~ · /develop-task docs/tasks/task.296.test-remote-per-run-lock-and-image-prune/task.296.test-remote-per-run-lock-and-image-prune.md · ✅ **accepted + merged** ([PR #891](https://github.com/Gamaroff/agent-skills/pull/891), QA PASS 96/100)

## PHASE 22 — skill fixes cut from the task.295 observations (opened 2026-11-10, closed 2026-11-14)

An **override**: without it the registry fallback selects the lowest-numbered planned task, which is
T275 or older work, ahead of these. Each task was cut from observations #161 to #165 logged while
finishing task 295, and each starts with a premise check, because two of the observations were
partly wrong when read against the code (T297, T300). T297 to T300 are independent; they edit different
skills, but all regenerate bundled copies (`bundles~`), so whichever merges later runs
`npm run bundle` again. T306 is a fifth row, cut from a task.296 finding rather than these
observations: it runs last (`deps: T300`) because it edits the same engine as T300. **Tick each row `[x]` when its task is accepted, and archive the phase at
close.**

- [x] **T297** QA loop fast gate and an earlier structural move · deps: none · touches: pipeline-steps~, qa-skills~, bundles~ · /develop-task docs/tasks/task.297.qa-loop-fast-gate-and-earlier-structural-move/task.297.qa-loop-fast-gate-and-earlier-structural-move.md · ✅ **accepted + merged** ([PR #895](https://github.com/Gamaroff/agent-skills/pull/895), QA PASS 100/100)
- [x] **T300** security-probe names the sink it observes · deps: none · touches: finalise~, bundles~ · /develop-task docs/tasks/task.300.security-probe-names-the-sink-it-observes/task.300.security-probe-names-the-sink-it-observes.md · ✅ **accepted + merged** ([PR #896](https://github.com/Gamaroff/agent-skills/pull/896), `228ec1fc`)
- [x] **T298** review-task runs a plan's command and checks CI parity · deps: none · touches: review-skills~, templates~, bundles~ · /develop-task docs/tasks/task.298.review-task-runs-plan-command-and-ci-parity/task.298.review-task-runs-plan-command-and-ci-parity.md · ✅ **accepted + merged** ([PR #897](https://github.com/Gamaroff/agent-skills/pull/897), `fdb3d644`)
- [x] **T299** Orchestration reads status and time from the instrument · deps: none · touches: pipeline-steps~, test-harness~, bundles~ · /develop-task docs/tasks/task.299.orchestration-status-and-timestamp-from-the-instrument/task.299.orchestration-status-and-timestamp-from-the-instrument.md · ✅ **accepted + merged** ([PR #899](https://github.com/Gamaroff/agent-skills/pull/899), QA PASS 95/100)
- [x] **T306** Probe sandbox HOME shared across cases · deps: T300 · touches: finalise~, bundles~ · /develop-task docs/tasks/task.306.probe-sandbox-home-shared-across-cases/task.306.probe-sandbox-home-shared-across-cases.md · ✅ **accepted + merged** ([PR #900](https://github.com/Gamaroff/agent-skills/pull/900), `4cbfcf98`)
- [x] **T307** Instrument-read guard quote and redirect edges · deps: T299 · touches: test-harness~ · /develop-task docs/tasks/task.307.instrument-read-guard-quote-and-redirect-edges/task.307.instrument-read-guard-quote-and-redirect-edges.md · ✅ **accepted + merged** ([PR #902](https://github.com/Gamaroff/agent-skills/pull/902), `b57bf050`)

## PHASE 23 — follow-up to the 6c CI poll block (opened 2026-11-15, closed 2026-11-15)

An **override**: without it the registry fallback selects the lowest-numbered planned task, which is
T275 or older work, ahead of this. T310 closes finding CR-1 of the task 309 5c review (the 6c poll
block reads `CI_HEAD_2` and `PR_NUMBER` without binding them), and the owner asked for it to be queued.
It edits the block task 309 just changed, so it carries `deps: T309` (merged). **Tick the row `[x]`
when T310 is accepted, and archive the phase at close.**

- [x] **T310** The finalise 6c poll block guards its inputs · deps: T309 · touches: finalise~, test-harness~, bundles~ · /develop-task docs/tasks/task.310.finalise-6c-poll-block-guards-its-inputs/task.310.finalise-6c-poll-block-guards-its-inputs.md · ✅ **accepted + merged** ([PR #910](https://github.com/Gamaroff/agent-skills/pull/910), `9658a797`)

## PHASE 24 — the docs-only rule can exclude a path (opened 2026-11-25, closed 2026-11-26)

An **override**: without it the registry fallback selects T321 first, ahead of these. The owner asked
for T325 to be queued. It edits `ci-tree-equivalence.js`, which T320 edits first, so it carries
`deps: T320`. T320 has a row here for that reason alone: a `deps:` entry that names no current row
reads as already shipped, and T325 was selected at once without it. **Tick each row `[x]` when its
task is accepted, and archive the phase at close.**

- [x] **T320** Task 319's leftover findings are closed · deps: none · touches: docs-config~, test-harness~, bundles~ · /develop-task docs/tasks/task.320.task-319-leftover-findings/task.320.task-319-leftover-findings.md — ✅ **accepted + merged** ([PR #949](https://github.com/Gamaroff/agent-skills/pull/949), `8607d9b1`; QA CONCERNS 90/100 after 7 cycles with one loop-limit escalation, DoD accepted on run 4). Task 319's seven carried findings and two owner points are closed; the residual T320-CR-601/602/603 was deferred to task 326
- [x] **T325** The docs-only CI rule can exclude a path · deps: T320 · touches: docs-config~, docs-pipeline~, test-harness~, bundles~ · /develop-task docs/tasks/task.325.docs-only-rule-exclusions/task.325.docs-only-rule-exclusions.md — ✅ **accepted + merged** ([PR #954](https://github.com/Gamaroff/agent-skills/pull/954), `0150d033`; QA PASS 96/100 after 5 cycles, DoD accepted on run 2, CI 6/6). A `!` entry in `ci.docsOnly.patterns` excludes a path, in any order, inside `isDocsPath` only; run 1's two `path`-sink probes were a sink mismatch that task 329 closed with a `git-name` sink

## PHASE 25 — DoD instrument fixes cut from the task.320 observations (opened 2026-11-26, closed 2026-11-27)

An **override**: without it the registry fallback selects T321 first, ahead of these. The owner asked
for both to be queued. Each cost task 320 a DoD run. T327 (observation #185) teaches the `/finalise`
reply extractors to read a `SubagentHandback` reply, which every DoD run in this harness had to
hand-copy. T328 (observation #186) flags a measured criterion whose figure comes from a commit that is
not tree-equivalent to the head. They are independent of each other and share only soft tags.
**Tick each row `[x]` when its task is accepted, and archive the phase at close.**

- [x] **T327** SubagentHandback replies are extracted, not hand-copied · deps: none · touches: finalise~, test-harness~, bundles~ · /develop-task docs/tasks/task.327.subagenthandback-replies-are-extracted/task.327.subagenthandback-replies-are-extracted.md — ✅ **accepted + merged** ([PR #959](https://github.com/Gamaroff/agent-skills/pull/959), `4ebd303b`; QA PASS 100/100 after 4 cycles, DoD accepted on run 2, CI 6/6). `agent-reply-block.js` reads a `SubagentHandback` reply when no later text reply exists; a failed extract clears `--out` first; `--out` naming the transcript or a directory is refused
- [x] **T328** A measured criterion is re-measured when the head moves · deps: none · touches: finalise~, qa-skills~, test-harness~, bundles~ · /develop-task docs/tasks/task.328.measured-criterion-re-measured-when-head-moves/task.328.measured-criterion-re-measured-when-head-moves.md — ✅ **accepted + merged** ([PR #960](https://github.com/Gamaroff/agent-skills/pull/960), `6d9d589b`; QA PASS 100/100 after 7 cycles, DoD accepted on run 2, CI 6/6). `finalise-record-preflight.js` flags a numeric bound as `measured`; qa-task and qa-story grade a measured figure by finalise's Step 3 rule, cited not restated, and bundle `finalise-delta.js`

## PHASE 26 — follow-ups from the task 325 and task 329 runs (opened 2026-11-26, closed 2026-11-28)

An **override**, on the owner's request: these run after Phase 25 and ahead of the registry fallback.
T330 closes the two pre-existing `isDocsPath` gaps task 329's QA found (a `.git:` stream segment and a
C1 control, both read as documentation), with the four LOW findings tasks 325 and 329 deferred to it.
T331 (observation #191) makes the AC merge refuse another document's result. It edits
`finalise-rerun-scope.js` and the Step 3c prose after T327, so it carries `deps: T327`.
T332 closes task 331's follow-ups: its DoD run 2 security spec challenges (`merge --doc` required, a
result must name its `story_file`) and its QA gate advisories. It edits the same files as T331, so it
carries `deps: T331`.
T333 closes task 332's follow-ups: observation #202's zsh `${X:+--flag "$X"}` trap (the two
review-story sites and a calibrated fence guard) and gate 3's advisories. It edits the finalise files
T332 edited, so it carries `deps: T332`.
**Tick each row `[x]` when its task is accepted, and archive the phase at close.**

- [x] **T330** isDocsPath refuses the NTFS .git stream and C1 controls · deps: none · touches: docs-pipeline~, test-harness~, bundles~ · /develop-task docs/tasks/task.330.docs-path-stream-and-c1-refusals/task.330.docs-path-stream-and-c1-refusals.md — ✅ **accepted + merged** ([PR #961](https://github.com/Gamaroff/agent-skills/pull/961), `7d3edb5d`; QA PASS 100/100 after 1 cycle, DoD accepted on run 1, CI 6/6). `isDotGitSegment` folds a `.git:` stream suffix and the path-form check uses `\p{Cc}`, so a `.git:` stream segment or a C1 control is code; a C1 control in an exclusion is a usage error
- [x] **T331** The AC merge refuses another document's result · deps: T327 · touches: finalise~, test-harness~, bundles~ · /develop-task docs/tasks/task.331.ac-merge-refuses-another-documents-result/task.331.ac-merge-refuses-another-documents-result.md — ✅ **accepted + merged** ([PR #962](https://github.com/Gamaroff/agent-skills/pull/962), `4325238e`; QA PASS 95/100 after 4 cycles, DoD accepted on run 2, CI 6/6). `finalise-rerun-scope.js merge` refuses an AC result whose `story_file` names another document, and with `--doc` a scope computed for another; `/finalise`'s AC state files are keyed by work-item stem
- [x] **T332** The AC merge closes task 331's follow-ups · deps: T331 · touches: finalise~, test-harness~, bundles~ · /develop-task docs/tasks/task.332.ac-merge-closes-task-331-follow-ups/task.332.ac-merge-closes-task-331-follow-ups.md — ✅ **accepted + merged** ([PR #964](https://github.com/Gamaroff/agent-skills/pull/964), `77bbde27`; QA PASS 100/100 after 3 cycles, DoD accepted on run 1, CI 6/6). `merge` requires `--doc`, refuses a result with no `story_file` (`result-document-unnamed`) and tells a pre-task-331 scope apart (`scope-document-missing`); the scope and extract state files are keyed by work-item stem
- [x] **T333** Close task 332's follow-ups and guard the zsh flag trap · deps: T332 · touches: finalise~, review-story~, test-harness~, bundles~ · /develop-task docs/tasks/task.333.close-task-332-follow-ups-and-zsh-flag-guard/task.333.close-task-332-follow-ups-and-zsh-flag-guard.md — ✅ **accepted + merged** ([PR #966](https://github.com/Gamaroff/agent-skills/pull/966), `03ba7eae`; QA PASS 100/100 after 2 cycles, DoD accepted on run 1, CI 6/6). Both review-story `${PIN_BRANCH:+--doc-branch …}` sites use a `PIN_ARGS` array; `zsh-flag-expansion-guard.test.mjs` fails on any new `${X:+--flag "$X"}` site (spaced form too) in every SKILL.md, `shared/resources/*.md` and hand-authored `references/*.md`; `/finalise` discloses `AC_YAML_VERIFIED=false`, stem-keys its re-run-at-head files and parses the AC answer once

## PHASE 27 — the roadmap tick moves into one engine (opened 2026-11-28, closed 2026-11-28)

An **override**, on the owner's request: without it the registry fallback selects T322 first. T337
(task 337, issue #972) extracts the roadmap tick from its two prose copies (develop-next Step 4,
develop-batch Step 3.5) into an idempotent `roadmap-tick.js`, with no behaviour change. It runs
first because tasks 335 and 336 (in-PR ticking, issues #970 and #971) both depend on it. Their
registry rows carry `task.337`, so the fallback holds them until it is accepted.
**Tick the row `[x]` when its task is accepted, and archive the phase at close.**

- [x] **T337** One engine writes the roadmap tick · deps: none · touches: orchestrators~, selection~, test-harness~, bundles~ · /develop-task docs/tasks/task.337.roadmap-tick-engine/task.337.roadmap-tick-engine.md — ✅ **accepted + merged** ([PR #973](https://github.com/Gamaroff/agent-skills/pull/973), `2bc60ba3`; QA PASS 100/100 after 5 cycles, DoD accepted on run 1, CI 6/6). One engine (`roadmap-tick.js`) writes the row and its Change Log entry, idempotently; tasks 335 and 336 build on it. Owner decision open: `--pr-url` accepts a `)`, which could break the row's link.

## PHASE 28 — the open backlog, ranked by value (opened 2026-12-01, closed 2026-12-07)

An **override**, on the owner's request: it ranks every planned task by value rather than by the
registry's priority-then-number order, which would run T334 first and put T326 seventh. The ranking:

1. **Correctness gaps reproduced by the DoD probe first.** T326 holds the eight probe cases that still
   reproduce at task 320's head: a configuration opt-out silently replaced by the defaults, and a
   fenced `## ` line hidden from `/finalise`. It is filed Low but is the only item with known escapes.
2. **Instrument fixes next, because every later DoD and QA run leans on them.** T334 lets the security
   probe test a block that takes several inputs; today such a probe cannot fail. T338 stops
   `red-first.js` missing a test declared after a runtime `t.skip()` (2h).
3. **Pipeline cost.** T336 makes a batch of N items on a protected base cost N PRs, not 2N (8h, the
   largest item, and its dependency T335 is accepted).
4. **Consumer-facing gaps, each small and fail-safe today.** T340 (a project's `request`/`input`
   records read as bad names), T339 (the CI skip guard's messages and zsh `is_docs`; zsh fails safe).
5. **Re-ranked 2026-12-03, on the owner's request: the eight open rows, by the harm of their
   failure.** Items 1–4 and T315 are done. The rows below are in this order, and the selector takes
   them top to bottom.
   1. **T345, then T350: develop-next's force-pushes.** develop-next runs unattended and merges.
      T350 closes a lease that can overwrite a commit nobody reviewed, the one data-loss path left in
      the open backlog. T345 fixes the divergence HALT whose listing makes the owner judge an unpushed
      rebase against an outside push by eye; a wrong call there discards commits or merges them
      unreviewed. T350 edits the HALT lines T345 rewrites, so it keeps `deps: T345`.
   2. **T344: a malformed `--base` writes a ref.** A refspec value made the fetch create
      `refs/heads/main` in a scratch clone. The run failed closed, but it had changed the
      repository first.
   3. **T316: a false clean in a safety guard.** An untracked file two gitlinks deep is read as
      absent. That fails open, but only on a submodule nested inside another; this repository has no
      gitlinks at all (`git ls-files -s | awk '$1==160000'` lists none).
   4. **T352: a false drift FAIL in another clone.** PR #1016 fixed the clone that runs the review,
      which is where every current reader runs, so the open case is a fresh clone or a blob pruned
      after two weeks. It fails closed: a criterion is graded FAIL, never passed.
   5. **T349: develop-batch advisories.** Each is safe today, because `--batch` selects from the
      roadmap only. They harden it before a registry-aware batch exists.
   6. **T346: a second PR note in a registry row.** It costs only the in-PR tick; the post-merge
      route records the row anyway.
   7. **T343 last: a padded `none`.** It reaches the engine only through a quoted config value or a
      hand-typed flag, and the result is an unhelpful refusal.

   T344 and T346 both edit `tick-in-pr.js`, and T345, T350 and T349 the orchestrators' HALT and tick
   blocks, so in each pair the second to merge rebases. **Task 351** (High; the `/finalise` gaps from a
   consumer run) is not a row: its phases ship as their own PRs (#1013, #1015) outside this queue.

**T348 runs first (added 2026-12-01, on the owner's request).** A consumer is blocked: its history
file's live Change Log is newest-first and the first of three tables, and `roadmap-tick.js` refuses
both. T348 edits the same `--change-log` parsing in `main` as T343, so whichever merges second
rebases.

T210 waits on a real Mac and sits under "Deferred / human-gated". The open rows are independent except
T350, which waits on T345. **Tick each row `[x]` when its task is accepted, and archive the phase at close.**

- [x] **T326** Task 320's accepted residual is closed · deps: none · touches: test-harness~, bundles~ · /develop-task docs/tasks/task.326.task-320-accepted-residual/task.326.task-320-accepted-residual.md — ✅ **accepted + merged** ([PR #996](https://github.com/Gamaroff/agent-skills/pull/996), `92ca45dc1` · QA PASS 100/100 · CI 6/6 green)
- [x] **T348** roadmap-tick writes to a newest-first Change Log and a named table · deps: none · touches: orchestrators~, docs-config~, test-harness~, bundles~ · /develop-task docs/tasks/task.348.roadmap-tick-newest-first-change-log/task.348.roadmap-tick-newest-first-change-log.md — ✅ **accepted + merged** ([PR #999](https://github.com/Gamaroff/agent-skills/pull/999), `f7b688b6` · QA PASS 100/100 · CI 6/6)
- [x] **T334** Probe fenced blocks that take several inputs · deps: none · touches: finalise~, test-harness~, bundles~ · /develop-task docs/tasks/task.334.probe-fence-blocks-with-several-inputs/task.334.probe-fence-blocks-with-several-inputs.md — ✅ **accepted + merged** ([PR #1002](https://github.com/Gamaroff/agent-skills/pull/1002), `fc4c26f77` QA PASS 95/100)
- [x] **T338** red-first.js lists subtests declared after a runtime t.skip() · deps: none · touches: test-harness~, bundles~ · /develop-task docs/tasks/task.338.red-first-runtime-skip-subtests/task.338.red-first-runtime-skip-subtests.md — ✅ **accepted + merged** ([PR #1003](https://github.com/Gamaroff/agent-skills/pull/1003), `4c6d19358` · QA PASS 100/100)
- [x] **T336** develop-batch ticks inside the item's own PR · deps: none · touches: orchestrators~, test-harness~, bundles~ · /develop-task docs/tasks/task.336.develop-batch-ticks-inside-the-item-pr/task.336.develop-batch-ticks-inside-the-item-pr.md — ✅ **accepted + merged** ([PR #1004](https://github.com/Gamaroff/agent-skills/pull/1004), `bea4b861c` · QA PASS 95/100)
- [x] **T340** doc-id reads request and input records · deps: none · touches: finalise~, test-harness~, bundles~ · /develop-task docs/tasks/task.340.request-and-input-records/task.340.request-and-input-records.md — ✅ **accepted + merged** ([PR #1008](https://github.com/Gamaroff/agent-skills/pull/1008), `37b1f3b9b` · QA PASS 95/100 · CI 6/6)
- [x] **T339** CI skip guard: task 324 residuals and is_docs under zsh · deps: none · touches: docs-pipeline~, test-harness~, bundles~ · /develop-task docs/tasks/task.339.ci-skip-guard-residuals-and-zsh/task.339.ci-skip-guard-residuals-and-zsh.md — ✅ **accepted + merged** ([PR #1009](https://github.com/Gamaroff/agent-skills/pull/1009), `e0e6e0c2c` QA PASS 100/100)
- [x] **T315** qa-fix Step 4 guard reads quoted gitlink paths · deps: none · touches: test-harness~, bundles~ · /develop-task docs/tasks/task.315.qa-fix-step4-guard-reads-quoted-gitlink-paths/task.315.qa-fix-step4-guard-reads-quoted-gitlink-paths.md — ✅ **accepted + merged** ([PR #1014](https://github.com/Gamaroff/agent-skills/pull/1014), `f9a09cbdc` QA PASS 100/100)
- [x] **T345** develop-next's divergence HALT marks pre-rebase copies · deps: none · touches: orchestrators~, test-harness~ · /develop-task docs/tasks/task.345.develop-next-divergence-halt-listing/task.345.develop-next-divergence-halt-listing.md — ✅ **accepted + merged** ([PR #1019](https://github.com/Gamaroff/agent-skills/pull/1019), `d312edd25` QA WAIVED 90/100)
- [x] **T350** develop-next pins every force-push lease to the SHA it checked · deps: T345 · touches: orchestrators~, test-harness~ · /develop-task docs/tasks/task.350.develop-next-pinned-lease/task.350.develop-next-pinned-lease.md — ✅ **accepted + merged** ([PR #1024](https://github.com/Gamaroff/agent-skills/pull/1024), `1e026cf4b` QA WAIVED 90/100)
- [x] **T344** tick-in-pr refuses a --base or --branch that is not a branch name · deps: none · touches: test-harness~, bundles~ · /develop-task docs/tasks/task.344.tick-in-pr-ref-name-guard/task.344.tick-in-pr-ref-name-guard.md — ✅ **accepted + merged** ([PR #1025](https://github.com/Gamaroff/agent-skills/pull/1025), `8819f6c91` QA PASS 100/100)
- [x] **T316** qa-fix Step 4 guard looks inside nested gitlinks · deps: T315 · touches: test-harness~, bundles~ · /develop-task docs/tasks/task.316.qa-fix-step4-guard-looks-inside-nested-gitlinks/task.316.qa-fix-step4-guard-looks-inside-nested-gitlinks.md — ✅ **accepted + merged** ([PR #1028](https://github.com/Gamaroff/agent-skills/pull/1028), `286e9da62`, QA PASS 100/100)
- [x] **T352** Commit the reviewed document with its review report at the end of Step 2 · deps: none · touches: test-harness~, bundles~ · /develop-task docs/tasks/task.352.commit-reviewed-document-at-step-2/task.352.commit-reviewed-document-at-step-2.md — ✅ **accepted + merged** ([PR #1030](https://github.com/Gamaroff/agent-skills/pull/1030), QA PASS 100/100)
- [x] **T349** develop-batch in-PR tick hardening · deps: none · touches: orchestrators~, test-harness~ · /develop-task docs/tasks/task.349.develop-batch-in-pr-tick-hardening/task.349.develop-batch-in-pr-tick-hardening.md — ✅ **accepted + merged** ([PR #1031](https://github.com/Gamaroff/agent-skills/pull/1031), `07206d138` QA PASS 100/100)
- [x] **T346** tick-in-pr reads every registry PR note · deps: none · touches: selection~, test-harness~, bundles~ · /develop-task docs/tasks/task.346.tick-in-pr-registry-notes-and-resume-tests/task.346.tick-in-pr-registry-notes-and-resume-tests.md — ✅ **accepted + merged** ([PR #1032](https://github.com/Gamaroff/agent-skills/pull/1032), `01adfe74a` QA PASS 98/100)
- [x] **T343** roadmap-tick refuses a whitespace-padded none · deps: none · touches: docs-config~, test-harness~, bundles~ · /develop-task docs/tasks/task.343.roadmap-tick-padded-none-keyword/task.343.roadmap-tick-padded-none-keyword.md — ✅ **accepted + merged** ([PR #1033](https://github.com/Gamaroff/agent-skills/pull/1033), `4ab55107d`, QA PASS 100/100, CI 6/6 green, gate 9583 tests 0 fail)
- [x] **T353** tick-in-pr answers a refused ref name with a reason of its own · deps: none · touches: test-harness~, bundles~ · /develop-task docs/tasks/task.353.tick-in-pr-ref-name-refusal-reason/task.353.tick-in-pr-ref-name-refusal-reason.md — ✅ **accepted + merged** ([PR #1035](https://github.com/Gamaroff/agent-skills/pull/1035), `c1d7b3352` — QA PASS 100/100)
- [x] **T354** A git-ref-name sink in the security-input corpus · deps: none · touches: test-harness~, bundles~ · /develop-task docs/tasks/task.354.ref-name-corpus-sink/task.354.ref-name-corpus-sink.md — ✅ **accepted + merged** ([PR #1036](https://github.com/Gamaroff/agent-skills/pull/1036), `3fbcec698` — QA PASS 100/100)
- [x] **T355** qa-fix Step 4 guard reports a failed NUL listing · deps: T316 · touches: test-harness~, bundles~ · /develop-task docs/tasks/task.355.qa-fix-step4-guard-reports-a-failed-nul-listing/task.355.qa-fix-step4-guard-reports-a-failed-nul-listing.md — ✅ **accepted + merged** ([PR #1037](https://github.com/Gamaroff/agent-skills/pull/1037), `ec50a8d20` — QA PASS 100/100)
- [x] **T356** roadmap-tick refuses a none carrying an invisible character · deps: none · touches: docs-config~, test-harness~, bundles~ · /develop-task docs/tasks/task.356.roadmap-tick-invisible-char-none-keyword/task.356.roadmap-tick-invisible-char-none-keyword.md — ✅ **accepted + merged** ([PR #1038](https://github.com/Gamaroff/agent-skills/pull/1038), `8056d4ce0` · QA PASS 100/100 · CI 6/6)
