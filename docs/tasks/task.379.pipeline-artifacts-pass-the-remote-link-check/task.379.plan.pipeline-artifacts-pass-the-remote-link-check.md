---
id: task.379.plan
title: "Implementation Plan: Pipeline artifacts pass the remote link check"
type: plan
task-ref: task.379.pipeline-artifacts-pass-the-remote-link-check.md
---

# Implementation Plan: Pipeline artifacts pass the remote link check

> Requirements and success criteria: [task.379.pipeline-artifacts-pass-the-remote-link-check.md](task.379.pipeline-artifacts-pass-the-remote-link-check.md)

## Overview

Ignore the `mailto:` scheme in the link checker's config, held by a test that reads the real config. Then add one `qa-ci-read.sh` call to 5c, after `/review-pr` returns, and route a `top_issue` CI finding to the REQUEST CHANGES arm. Hold that with a test that runs the block as the document spells it.

## Phase-by-Phase Implementation Guide

### Phase 1: The link checker ignores mailto

**Files to modify:**

- `tests/markdown-link-check-config.test.js` (new) — written first, run red on today's config.
- `.github/markdown-link-check.json` — one entry.
- `docs/contributing/traps.md` — the entry under `### A bare host-at-address string in Markdown becomes a mailto: link`.

**The config entry.** Append to `ignorePatterns`, after the localhost entries:

```json
{ "pattern": "^mailto:" }
```

**The guard.** markdown-link-check tests each link with `new RegExp(pattern).test(link)`. The guard applies the same test to the real config:

```js
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const CONFIG = path.resolve(__dirname, "..", ".github", "markdown-link-check.json");
const ignored = (link) =>
  JSON.parse(fs.readFileSync(CONFIG, "utf8")).ignorePatterns.some(({ pattern }) => new RegExp(pattern).test(link));

// Both targets were witnessed red in CI: task.331 (obs #199) and task.347 (obs #236).
for (const link of ["mailto:ci@192.168.1.249", "mailto:yaml@2.9.0"]) {
  test(`link-check ignores the autolinked ${link}`, () => assert.equal(ignored(link), true));
}
test("an ordinary URL is still checked", () => assert.equal(ignored("https://example.org/page"), false));
```

The third case stops a pattern that ignores everything from passing. Run `tests/no-consumer-names.test.js` once over the new file: its fixture literals land in a tracked file.

**Calibration run (record it in the QA report).** In a scratch directory, never the repository:

```bash
npm install --silent markdown-link-check@3
./node_modules/.bin/markdown-link-check --version   # 3.15.0 when this task was cut
./node_modules/.bin/markdown-link-check --config <repo>/.github/markdown-link-check.json probe.md   # pre-task config: exit 1
./node_modules/.bin/markdown-link-check --config <repo>/.github/markdown-link-check.json probe.md   # post-task config: exit 0
```

`probe.md` holds `ci@192.168.1.249` and `yaml@2.9.0` in plain prose (not in backticks). Write it with the Write tool. When the task was cut, these runs gave `[✖] mailto:… → Status: 400`, exit 1, then `[/]` for both, exit 0.

**Trap entry.** Keep the history paragraph. Replace the bold instruction with a sentence saying `.github/markdown-link-check.json` ignores `mailto:` since task.379, so the string no longer fails the lane. Backticks are still tidier for a host name.

### Phase 2: 5c reads CI on the pushed head

**File to modify:** `shared/resources/develop-pipeline-step-5-6-qa-loop.md`, in `### 5c. PR Conformance Review (shared)`.

**New subsection**, between `#### Invoke the review` and `#### Verdict branching`:

````markdown
#### Read the PR's CI on the pushed head (after the review)

The `qa-pre-5c` push carried this cycle's gate and QA report, and CI has never read them before. The
gate-composition read in `/qa-task` and `/qa-story` judged the head before those artifacts were committed,
so a red they introduce reaches nothing until `/finalise` (task.347, obs #237). Read once, now. The
link-check lane takes 15 to 30 s and `/review-pr` takes minutes, so it is complete by now. `test` is
usually still pending, and that decides nothing.

```bash
source .agents/skills/{develop-story|develop-task}/references/resolve-platform.sh || exit 1
mkdir -p .claude/state
bash .agents/skills/{develop-story|develop-task}/references/qa-ci-read.sh --vcs "$VCS" --pr "{PR_NUMBER}" \
  >.claude/state/5c-ci-read.txt
cat .claude/state/5c-ci-read.txt
```
````

Keep the `{develop-story|develop-task}` mid-word placeholder form the file already uses. A word-initial `{a|b}` is a zsh parse error (`#### Invoke the review`'s note). Check how the bundler reads that spelling before relying on it to reach `qa-ci-read.sh` (`skills/create-skill/SKILL.md` § *A bundled copy nothing reaches is `UNREACHED`* covers the `{a|b|c}` spelling). Then confirm, after `npm run bundle`:

```bash
ls skills/develop-task/references/qa-ci-read.sh skills/develop-story/references/qa-ci-read.sh
npm run bundle:check
```

`qa-ci-read.sh` sources `bitbucket-auth.sh` from its own directory. Both develop skills already carry `references/bitbucket-auth.sh` and `references/resolve-platform.sh`.

**Verdict rule.** Add it to `#### Verdict branching`, immediately before the table:

```markdown
**A red lane on the pushed head is an open finding, whatever the verdict.** Read
`.claude/state/5c-ci-read.txt`. Apply the rows below only when the review did not fail. A **Review failed** arm HALTs first,
and no CI reading overrides a HALT.

| CI reading | Action |
| --- | --- |
| a `CI_FINDING` line tagged `top_issue` | take the **REQUEST CHANGES** arm, with the same cycle accounting and the same `N == QA_MAX_CYCLES` escalation. Pass each `top_issue` line to `/qa-fix` as a finding: `CI check {check} failed on {sha} ({url}); {base evidence}` |
| only `pre-existing` `CI_FINDING` lines | record them on the cycle's entry; route on the verdict as below |
| `CI_STATE` `PENDING`, `CANCELLED`, `NONE`, `SUCCESS`, `HEAD_MISMATCH` or `UNKNOWN` | record `CI_SUMMARY` on the cycle's entry; route on the verdict as below |
```

Find the REQUEST CHANGES `/qa-fix` invocation the table links to, and add the CI findings to its input next to the review's findings. Do not add a second invocation.

**The second read, stated.** One sentence in the subsection: this read sits beside the gate-composition read (`/qa-task`, `/qa-story` Step 10, task.238), and does not replace it. It judges the head the loop pushed, and `/finalise` CI reading 1 is still the authority on the acceptance head.

### Phase 3: Tests that hold the 5c rule

**New file:** `shared/resources/tests/qa-loop-5c-ci-read.test.mjs`.

- Lift the subsection's bash block out of `shared/resources/develop-pipeline-step-5-6-qa-loop.md` by its heading, not by line number. Substitute `develop-task` and a PR number, and run it under `bash` in a `mkdtemp` scratch repository. Copy `qa-ci-read.sh`, `resolve-platform.sh` and `bitbucket-auth.sh` into `.agents/skills/develop-task/references/` there. Remove the directory in `t.after`.
- Stub `gh` on `PATH`. Copy the rollup builders from `shared/resources/tests/qa-ci-read.test.mjs` (`checkRun(...)`, `statusCheckRollup:`) rather than inventing a new stub shape. Cases:
  1. `link-check` COMPLETED/FAILURE on the head and green on the base. Expect `CI_STATE=FAILURE` and a `CI_FINDING\ttop_issue\tlink-check` line in `.claude/state/5c-ci-read.txt`.
  2. The same red on the base. Expect `pre-existing`.
  3. `link-check` in progress. Expect `CI_STATE=PENDING`.
  4. The PR head differs from local `HEAD`. Expect `CI_STATE=HEAD_MISMATCH`.
- The routing rule is prose. Hold it by reading the verdict-rule table out of the same section and asserting it names `.claude/state/5c-ci-read.txt` (the file the block writes), `top_issue`, and **REQUEST CHANGES** in one row. This is a check on the text, so the two mutations below are what prove it.

**Mutations to record in the QA report:**

| Mutation | Test that must go red |
| --- | --- |
| delete `{ "pattern": "^mailto:" }` | `markdown-link-check-config.test.js`, both mailto cases |
| change it to `.*` | `markdown-link-check-config.test.js`, the ordinary-URL case |
| delete the 5c read block | `qa-loop-5c-ci-read.test.mjs`, all four cases (no block found) |
| change the block's output path | `qa-loop-5c-ci-read.test.mjs`, the rule-reads-the-same-file assertion |
| delete the `top_issue` row | `qa-loop-5c-ci-read.test.mjs`, the routing assertion |

## Key Patterns and References

- `shared/resources/qa-ci-read.sh` header: the output contract, and why it never waits (task.238).
- `skills/qa-task/SKILL.md:1375` and `skills/qa-story/SKILL.md:2081`: how the existing read is called and how its lines map to gate entries. Reuse the finding text format.
- `tests/doc-link-branch-sites-execute.test.js`: the pattern for executing a fenced block lifted from a document, with `gh` stubbed.
- `shared/resources/develop-pipeline-step-5-6-qa-loop.md` `#### Verdict branching`: the REQUEST CHANGES arm's accounting, which the CI rule reuses unchanged.

## Testing Approach

Run the two new files alone first, then the full suite through `npm run test:remote` with `CI=true` parity. The integration proof for Phase 1 is this PR's own `Docs link check` run: the PR changes `.github/markdown-link-check.json`, which the workflow's `paths` filter lists.
