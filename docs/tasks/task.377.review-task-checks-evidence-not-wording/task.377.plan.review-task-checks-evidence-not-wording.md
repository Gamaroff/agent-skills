---
id: task.377.plan
title: "Implementation Plan: review-task checks evidence, not wording"
type: plan
task-ref: task.377.review-task-checks-evidence-not-wording.md
---

# Implementation Plan: review-task checks evidence, not wording

> Requirements and success criteria: [task.377.review-task-checks-evidence-not-wording.md](task.377.review-task-checks-evidence-not-wording.md)

## Overview

Prose edits to four skills and one shared reference, held by one new presence test in the shape of `tests/review-run-and-parity-checks.test.js`. Every edit adds sub-bullets or widens a trigger. No pinned heading or token is removed. Line numbers are from `develop` at 7a6a97d2b; find each site by the quoted identifier.

## Phase-by-Phase Implementation Guide

### Phase 1: Check 15 reads behaviour pins (obs #173)

**Files to modify:**

- `skills/review-task/SKILL.md` — `15. **Removed-literal test sweep** (obs #203):` (line 1056).
- `skills/review-story/SKILL.md` — `11. **Removed-literal test sweep** (obs #203):` (line 1076).

**Exact changes:**

1. Trigger line: append "— or loosens or removes a validation (accepts a value it refused, drops a guard, widens a flag's domain)". Keep `- Trigger:` and the heading text; `tests/review-plan-shape-checks.test.js` finds the item by name.
2. New last sub-bullet:

   > **A loosened validation is pinned by behaviour, not by its message** (obs #173). When the plan loosens or removes a validation, also search the test tree for the behaviour the refusal produces: the exit code, the `reason` value and the flag name (`git grep -n -e '--<flag>' -e "'<reason>'" -- '*.test.*' 'tests/**' 'evals/**'`), and read each hit for an assertion on the refusal. List every test that would turn red. Worked example: task 281's decision D2 relaxed `--expect-status` to any literal; `shared/resources/tests/observation-log.test.mjs` already pinned an unknown value as a usage error, and the change reversed in development after three documents were written around it.

3. Detection Rule 9 (review-task, `Removed-Literal Verification`) and Rule 8 (review-story): append "and a plan that loosens a validation MUST list every test that pins the refusal's exit code, `reason` or flag".

### Phase 2: Check 31 per command, scripts and stubs (obs #220, #244)

**Files to modify:** `skills/review-task/SKILL.md` check 31 (line 1280), the ❌ line (1342), Issues to Flag (1348-1349), Detection Rule 15 (2539); `skills/create-task/SKILL.md` § 3.5 Should Add (after line 589).

**Exact changes to check 31** (keep every token listed in the task's Risk 1):

1. Trigger: "the plan or a success criterion names a command, or a snippet, that a phase or criterion depends on — a transfer (`rsync`, `scp`), a build (`docker build`, `make`), an install or deploy script, or a repository script (`npm run <script>`)".
2. New sub-bullets after the safe-form bullet:
   - **One verdict per command** (obs #244). List every command and snippet the plan and criteria give, and record for each `run` with its output or `unrun — no safe form`. A waiver covers the command it names; it never covers the others in the plan. A snippet that wraps an unsafe command is run with that command stubbed (a shell function that echoes its argv), so the rest of the snippet is exercised.
   - **A repository script is read before it is run** (obs #220). Resolve `npm run <script>` against `package.json` `scripts`. No such script → **Important**. A script whose command needs an argument the criterion omits → **Important**, quoting the run (`npm run validate` → `Usage: python quick_validate.py <skill_directory>`, exit 1; `npm run validate -- skills/<name>` → exit 0).
   - **Failure behaviour is read from installed source** (obs #244). When the plan relies on how an external tool fails, retries or reconnects and the tool is installed locally, read that code path; `--help` lists flags, not behaviours.
   - Second worked example: task 363 review 1 waived all of check 31 for the `colab` commands; review 2 ran the four local mechanics the same day and three failed as written.
3. Do **not** write the phrase `guard list` anywhere in check 31 (the control test at `tests/review-run-and-parity-checks.test.js:121` forbids it).
4. ❌ line: append "or a waiver taken for a whole plan, or a script a criterion names that `package.json` does not define as invoked (check 31)" — keep `(check 31)` as the line's end.
5. Detection Rule 15: append "every `npm run` a criterion names MUST resolve in `package.json` with its required argument, and a waiver MUST name its command".

**create-task § 3.5 Should Add, new bullet after `CI scripts run in a new environment`:**

> - **A criterion that names a repository script** (obs #220; review-task check 31): take the invocation from `package.json` `scripts`, with any argument the script's command requires — `npm run validate -- skills/<name>`, once per skill the task touches or bundles into. A bare `npm run validate` exits 1 with a usage line, and a script `package.json` does not define (`npm run lint` here) cannot pass.

### Phase 3: The review's own claims are run (obs #243)

**Files to modify:** `skills/review-task/SKILL.md` check 11 (line 953); `skills/review-story/SKILL.md` check 8 (line 1007).

New last sub-bullet in each:

> **The review's own claims are run too** (obs #243). When a recommendation this review makes rests on how a runtime or library behaves, run the smallest command that shows it and quote the output beside the recommendation; an unrun claim is marked `(unverified)` and cannot justify a Critical. Every test the review specifies names the mutation it must turn red. Worked example: task.358's review said a spread copying `maxBuffer: undefined` makes Node apply a 1 MiB default; on Node 26.14.0 an explicit `undefined` is no limit, and the specified test passed with the fix removed.

Keep the existing check 11 elements `tests/review-property-checks.test.js` pins (`existing function`, `inputs`, `Report a falsified invariant as Critical`). Do not alter the `Critical: Invented libraries/APIs …` line prefix.

### Phase 4: Step 10 reports open criticals (obs #245)

**Six sites** (from `call-sites.js --engine tracker-comment`, filtered to `--slot blocking=`):

| File | Line | Today |
|---|---|---|
| `skills/review-task/SKILL.md` | 2361 (Jira arm) | `--slot blocking="${CRITICAL}"` |
| `skills/review-task/SKILL.md` | 2435 (GitHub arm) | same |
| `skills/review-story/SKILL.md` | 2668 | same |
| `skills/review-bug/SKILL.md` | 224 | same |
| `shared/resources/develop-pipeline-step-2-review.md` | 549 | `"{blocking issue count, or omit the flag when there are none}"` |
| `shared/resources/develop-pipeline-step-2-review.md` | 573 | same |

**review-task changes:**

1. Collect-context list (line 2290): replace the `CRITICAL` entry with `CRITICAL_FOUND` (Step 8's count) and `CRITICAL_OPEN` (found minus the criticals Step 8.5 fixed; equal to found when the user chose "No, I will fix manually").
2. Both bodies (lines 2337-2341, 2414-2418): table becomes

   ```markdown
   | Severity | Found | Open |
   |---|---|---|
   | Critical 🚨 | {CRITICAL_FOUND} | {CRITICAL_OPEN} |
   | Important ⚠️ | {IMPORTANT_FOUND} | {IMPORTANT_OPEN} |
   | Optional 💡 | {OPTIONAL} | — |
   ```

3. Both bash blocks: replace `CRITICAL={…}` with `CRITICAL_OPEN={the open critical count written into the body above}` and pass `--slot blocking="${CRITICAL_OPEN}"`.
4. Note at 2457-2459: "`blocking` reads the **open** count: a review that found three criticals and fixed all three in Step 8.5 is not blocked, and its lead must say so beside `ready to build`."

**review-story** (fix step is 9.5) and **review-bug** (fix step 6.5; body line 206 `**Issues**: Critical {CRITICAL} · …`): the same binding and slot change; review-bug's line becomes `Critical {CRITICAL_FOUND} found, {CRITICAL_OPEN} open · …`.

**develop-pipeline-step-2-review.md** both arms: placeholder → `"{count of blocking issues still open after the review's fixes, or omit the flag when there are none}"`. Then `npm run bundle` (regenerates `skills/develop-story/references/` and `skills/develop-task/references/`).

Before editing, re-check the comment-slot guard: `shared/resources/tests/comment-slot-coverage.test.mjs` validates slot **names**, and the name `blocking` does not change.

### Phase 5: Check 33 and dependents in Next Steps (obs #246)

Append after check 32 (ends line 1314):

```markdown
33. **A prerequisite's latest review is compared** (obs #246):
    - Trigger: the document names a prerequisite task — a `depends_on:` frontmatter entry, a
      `task.N` in its registry row's `Depends on` cell before the first ` — ` or ` · ` (the grammar
      `parseDepCell` in `skills/develop-next/scripts/select-next.mjs` defines), or a body sentence
      that builds on `task.N`
    - For each prerequisite, read its newest `task.{N}.review.{K}.*.md` and its Change Log rows dated
      after this document's `created:`. List each rule or interface they added or changed
    - Require the document to keep each listed item or state why not. Record the list in the review
    - Worked example: task.364 built on task.363. 363's review 2 added four rules about the shared
      code (one socket per session, bootstrap safe over stdin, no reconnect that creates a VM, no
      `colab stop --all`); the 364 review found 364 broke all four
    - Flag as **Important** a listed item the document breaks or does not address. Not applicable when
      the document names no prerequisite: record that. This is not check 23, which compares a
      sibling mechanism; this compares a prerequisite's review
```

Companion edits: ❌ line `- ❌ A prerequisite whose newest review changed a rule this document never addresses (check 33)`; Issues to Flag Important: append "and of check 33 (a prerequisite's changed rule left unaddressed)"; Detection Rule 17 `**Prerequisite Verification**: … (Step 3 check 33)`.

Step 8 `## Next Steps` (line 1944): add "[If this review changed the document] **Dependents to re-check**: every task whose `depends_on:` or registry `Depends on` cell names this task, by id."

### Phase 6: Test, bundle, changelog

Create `tests/review-evidence-checks.test.js` reusing `sectionOf` from `tests/lib/markdown-section` and the `itemByName` reader shape from `tests/review-allow-list-timing-checks.test.js`. Support `REVIEW_SHAPE_ROOT` for scratch-copy mutation proofs.

Slot test sketch:

```js
const SITES = [
  "skills/review-task/SKILL.md",
  "skills/review-story/SKILL.md",
  "skills/review-bug/SKILL.md",
  "shared/resources/develop-pipeline-step-2-review.md",
];
const hits = SITES.flatMap((f) =>
  read(f).split("\n").map((l, i) => ({ f, n: i + 1, l }))
    .filter((x) => /--slot blocking=/.test(x.l)));
assert.equal(hits.length, 6, "non-vacuity floor: six blocking sites");
for (const h of hits)
  assert.match(h.l, /blocking="(\$\{CRITICAL_OPEN\}|\{count of blocking issues still open)/, `${h.f}:${h.n}`);
```

Behaviour test: `require("../shared/resources/stakeholder-summary.js").renderLead("review-task", { outcome: "ready to build", blocking: "0" })` matches `/Nothing is blocking/`; with `"3"` matches `/Some things need answering/`.

Then `npm run bundle`, a `CHANGELOG.md` entry, and the Code Quality commands from the task's Section 9.

## Key Patterns and References

- Check addition pattern: task.298 (`8ee45815e`, check 31) and task.312 (`790fc9921`, check 32) each added the item, its ❌ line, Issues to Flag line, Detection Rule and a presence test.
- Sibling presence tests to keep green: `tests/review-run-and-parity-checks.test.js`, `tests/review-plan-shape-checks.test.js`, `tests/review-property-checks.test.js`, `tests/review-allow-list-timing-checks.test.js`.
- Edit `shared/resources/develop-pipeline-step-2-review.md`, never its bundled copies.

## Testing Approach

Run the new test and the four siblings alone after each phase (`command node --test tests/review-*.test.js`), then `ci:fast` under `CI=true` via `npm run test:remote`. Mutation-prove each element in a scratch copy and record each mutation and the red test in the QA report's Findings table.
