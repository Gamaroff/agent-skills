---
id: task.382.plan
title: "Implementation Plan: Pipeline completion checks run before commit and merge"
type: plan
task-ref: task.382.pipeline-completion-checks-before-commit-and-merge.md
---

# Implementation Plan: Pipeline completion checks run before commit and merge

> Requirements and success criteria: [task.382.pipeline-completion-checks-before-commit-and-merge.md](task.382.pipeline-completion-checks-before-commit-and-merge.md)

## Overview

Five small prose-and-bash additions to shared pipeline documents, each with a test that extracts the shipped block and runs it. Edit `shared/resources/` sources only, then run `npm run bundle`. Never hand-edit a `references/` copy, because the bundle reverts it.

## Phase-by-Phase Implementation Guide

### Phase 1: Step 8 completeness before the commit

**File**: `shared/resources/develop-pipeline-step-8-commit.md`. Insert a new H2 between `## Lint the report before the terminal commit` (currently `:35`) and `## Invoke /commit-changes` (currently `:54`).

```bash
REPORT="${IMPLEMENTATION_REPORT:?must be set from lock or context}"
command node .agents/skills/{develop-story|develop-task|develop-bug}/references/pipeline-completeness.js --report "$REPORT"; rc=$?
case $rc in
  0) ;;
  1) echo "Step 8: Pipeline Progress is not finished — update the rows named above in $REPORT, then re-run this block"; exit 1 ;;
  2) echo "HALT: pipeline-completeness could not read $REPORT (rc 2) — no Pipeline Progress table, or no Step/Status column"; exit 1 ;;
  *) echo "HALT: pipeline-completeness.js not runnable (rc $rc) — check the bundled path"; exit 1 ;;
esac
```

- Read `rc` before the `case`, the same shape as the report-lint block above it (`:41-47`). Inside a `*)` arm, `$?` no longer names the engine's status.
- Exit 1 is a repair, not a HALT. The rows the engine names are the ones the Final Implementation Report Update (`:16-21`) should already have written.
- Add one sentence saying check 4 of the Completion Checklist stays as the post-commit re-read.
- Bundling: the block's `{develop-story|develop-task|develop-bug}` placeholder is the spelling the bundler's discovery reads (`skills/create-skill/SKILL.md` § "A bundled copy nothing reaches is `UNREACHED`"). After `npm run bundle`, confirm `skills/develop-{task,story,bug}/references/pipeline-completeness.js` exist and `npm run bundle:check` is clean. The engine `require`s `./change-log.js`, which is already bundled in all three.

**Test** `shared/resources/tests/step8-completeness-precommit.test.mjs`:
- Read the step-8 doc, find the bash block containing `pipeline-completeness.js`, and substitute the `.agents/skills/{…}/references/pipeline-completeness.js` path with the absolute path of `shared/resources/pipeline-completeness.js`.
- Fixtures: copy a complete report from a recent task (for example `task.362.implementation.1.*`) into a temp dir. Make one copy with Step 7's Status set to `⏳ Pending`, and one with the `## Pipeline Progress` heading removed.
- Run with `IMPLEMENTATION_REPORT=<fixture>`. Expect exit 0, exit 1 with `step-not-done` in stdout, and exit 1 with the `rc 2` HALT text.
- Also assert the block's offset is before the `## Invoke /commit-changes` offset. That is an ordering fact the behaviour test cannot show.
- Remove the temp dir in `t.after`. `scripts/test-tmpdir.mjs` rejects leaking prefixes.

### Phase 2: merge-gate lock check

**File**: `skills/develop-next/SKILL.md`, Step 3, a new bullet directly before `- **Pipeline completeness**` (currently `:399`).

```bash
LOCK=.claude/state/develop-pipeline.lock
ITEM_REPORT="{report}"      # the report the completeness block below resolves
if [ -e "$LOCK" ]; then
  LOCKED_REPORT=$(jq -r '.report_path // empty' "$LOCK" 2>/dev/null)
  if [ -n "$LOCKED_REPORT" ] && [ "$LOCKED_REPORT" = "$ITEM_REPORT" ]; then
    echo "HALT: the pipeline lock for this item still exists — its Step 8 Completion Checklist has not passed. Run develop-pipeline-step-8-commit.md § Completion Checklist (it ends in advance-pipeline-lock.sh --complete), then re-run Step 3."
  else
    echo "HALT: a pipeline lock exists for $(jq -r '.task_or_story_id // "an unreadable lock"' "$LOCK" 2>/dev/null) — resume that run first (Step 0 item 2)."
  fi
  exit 1
fi
```

- **Ordering trap**: `shared/resources/tests/pipeline-completeness.test.mjs:392-396` takes the **first** develop-next bash block containing `pipeline-completeness.js`. Do not write that string in this block or its comments.
- The report is resolved inside the completeness block. Either move the `REPORT=` lookup into this new block and let the completeness block reuse it, or compare on `task_or_story_directory` against `$(dirname "$ITEM_DOC")`. Matching on the directory is simpler, and it does not depend on the report lookup. Pick one and say which in the Decisions Log. If you move the lookup, the completeness test still needs its block to set `REPORT`.
- `jq` is already a pipeline dependency (`advance-pipeline-lock.sh` uses it).

**File**: `skills/develop-batch/SKILL.md`, Step 3, next to `**Pipeline completeness:**` (currently `:731`). One bullet: the same refusal, read from `<worktree>/.claude/state/develop-pipeline.lock` for the item's worktree. Cite develop-next Step 3 and do not copy the block, matching how the completeness bullet already cites it.

**Test** `shared/resources/tests/develop-next-merge-lock.test.mjs`: extract the block (key on `develop-pipeline.lock` together with `Completion Checklist`, a compound key, so the test cannot catch Step 0 item 2's prose). Substitute the input and run it with `cwd` set to a temp dir, in three cases: a lock whose identity matches, a lock for another item, and no lock. Assert the exit codes and the two message arms.

### Phase 3: skill-resolution on every load

1. `shared/resources/skill-resolution.md`, after the first paragraph of `## After every load` (`:14`), add a paragraph: "A load with no transition before it is still a load: the first sub-skill a resume enters at (Phase 0b), a re-entry, and a sub-skill run on its own while a pipeline lock exists. The check runs before acting on it. task T351's resumed `/finalise` committed, pushed and posted before anything checked what had loaded (obs #235)." Leave the fenced command unchanged, because `skill-resolution-reach.test.mjs` executes it.
2. `shared/resources/develop-pipeline-resume-contract.md` § Phase 0b (`:273`): where it hands control to the step it resumes at, add "the step's first `Skill(...)` call is followed by the check in `[skill-resolution.md#after-every-load](skill-resolution.md#after-every-load)` (a link written into the shared file), exactly as transition action 4 requires". Inside `shared/resources/`, cite by bare filename, never by the `shared/resources/` literal.
3. `skills/finalise/SKILL.md` § Step 0 (`:133`), as the first block:

```bash
if [ -e .claude/state/develop-pipeline.lock ]; then
  command node .agents/skills/finalise/references/skill-resolution.js check \
    --name finalise --base-dir "{path from the Base directory line}" \
    --root "$(git rev-parse --show-toplevel)" --json
fi
```

Then add a one-line rule: read `reason` per `references/skill-resolution.md#after-every-load` (source: [`shared/resources/skill-resolution.md` § After every load](../../../shared/resources/skill-resolution.md#after-every-load)). On `shadowed`, read `.agents/skills/finalise/SKILL.md` and follow it. With no lock, nothing runs: a standalone finalise from a global install answers `shadowed` (measured), and must not be stopped.

- Citing `references/skill-resolution.md#…` with a fragment is a citation (it bundles that file alone). The bare `references/skill-resolution.js` in the block is a dependency, which bundles the script. Run `npm run bundle` and check `skills/finalise/references/skill-resolution.js` appears.

**Test** `shared/resources/tests/skill-resolution-entry-paths.test.mjs`: build a temp repo root containing `.agents/skills/finalise/SKILL.md` and a separate "global" dir. Extract finalise's block, point the script path at `shared/resources/skill-resolution.js`, and run three cases:
- lock + global base: JSON `reason: shadowed`, and the lock now has `skill_loads.finalise`.
- lock + repo base: `reason: repo`.
- no lock: empty stdout, exit 0.

Mutation: drop the `if [ -e … ]` guard, and the no-lock case prints JSON.

### Phase 4: logged plan lookup

`shared/resources/develop-pipeline-step-3-develop-loop.md` § Plan File Discovery, task variant (`:103-108`). The story variant is the same, with `{story-directory}` and `story.{P}.{E}.{S}.plan.*.md`:

```bash
PLAN=$(find {task-directory} -maxdepth 1 -name "task.{id}.plan.*.md" 2>/dev/null | head -1)
echo "Plan file lookup: find {task-directory} -maxdepth 1 -name \"task.{id}.plan.*.md\" → ${PLAN:-no match}"
```

- Prose: copy the printed line into the Decisions Log **in both cases**. On a hit, add the existing `Plan file found: …` line too. An absence is recorded only as the lookup line's `no match`, never as a sentence of its own.
- Inline precondition 1 (`:150`): "`Plan file lookup: … → {path}` followed by `Plan file found: {path} — …`". Keep the `Plan file found` words, because `develop-loop-inline-branch.test.mjs:48` matches them.
- `qa-execute-snippets.test.mjs:3301` carries its own literal copy of the old `find` line as an incident fixture. It does not read this doc, so leave it alone.

**Test**: extend `develop-loop-inline-branch.test.mjs`. Extract the task variant block, substitute `{task-directory}` and `{id}`, and run it in a temp dir with and without `task.1.plan.x.md`. Assert `→ ` followed by the path, or `→ no match`. Assert the precondition section matches `/Plan file lookup/`.

### Phase 5: inline mutation revert

1. Inline section, after `**How files change on this path.**` (`:168-170`), add a paragraph that does three things:
   - Says a mutation proof on this path follows [`file-write-rules.md` § Mutation revert](../../../shared/resources/file-write-rules.md#mutation-revert).
   - Requires every mutated file to pass `cmp <snapshot> <file>`, printing nothing, before the next `npm run bundle`, fast gate or test run.
   - States the reason: task.330's empty-`new_string` revert joined two lines in `ci-tree-equivalence.js`, and the bundle copied it into nine skills (obs #196).
2. `shared/resources/file-write-rules.md` § Mutation revert, step 4: split it in two.
   - A mutation that changed one line: `Edit` it back.
   - A mutation that **added or removed** a line: `cp <snapshot> <file>`, as `mutation-proving.md` step 7 does, because an Edit that deletes a line can take its newline and join the neighbours.
   - Either way, `cmp <snapshot> <file>` prints nothing.
   Keep the anchor heading `### Mutation revert` unchanged, because three skills cite `#mutation-revert` (`develop-task/SKILL.md:316`, `qa-task/SKILL.md:862`, `qa-fix/SKILL.md:684`).

**Test**: in `develop-loop-inline-branch.test.mjs`, assert the inline section links `file-write-rules.md#mutation-revert`, and that the anchor resolves to a heading in `file-write-rules.md`. Then a behavioural case: write a snapshot and a copy with two lines joined (`a\nb\n` → `ab\n`), and run the recipe's `cmp` line from the doc. Expect non-zero. Against an exact copy, expect 0.

## Key Patterns and References

- The rc-capture `case` shape: `develop-pipeline-step-8-commit.md:41-47` (report-lint), and its rationale at `:50`.
- Extracting and executing a shipped block: `pipeline-completeness.test.mjs:385-410` and `skill-resolution-reach.test.mjs`. Reuse `shared/resources/tests/lib/executed-prose.mjs` (`readDoc`) where it fits.
- Lock fields: `develop-pipeline-step-1-create-branch.md:208-221`.
- Edit files with the Edit tool, one hunk per call. No interpreter scripts, `sed -i` or heredocs carrying file content.

## Testing Approach

- Run each new or changed test file alone first, then `npm run test:remote` (LAN server; `TEST_LOCAL=1` only when it is down), then with `CI=true` before push.
- Mutation-prove each check (list in the task doc § 8) and record each outcome in the QA report.
- `npm run bundle:check` and `npm run test:clean-checkout` before the PR, because the gitignored `.agents/skills` symlink can mask a missing bundled copy.
