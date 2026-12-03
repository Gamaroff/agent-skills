---
id: task.339.plan
title: "Implementation Plan: CI skip guard: task 324 residuals and is_docs under zsh"
type: plan
task-ref: task.339.ci-skip-guard-residuals-and-zsh.md
---

# Implementation Plan: CI skip guard: task 324 residuals and is_docs under zsh

> Requirements and success criteria: [task.339.ci-skip-guard-residuals-and-zsh.md](task.339.ci-skip-guard-residuals-and-zsh.md)

## Overview

Two small changes to the guard's key walk, one `LIMITS` entry, and a zsh guard in both classifier templates. Each comes with its tests and a recorded mutation.

## Phase 1: Guard messages and scope (QA-28, QA-29)

**File**: `docs/examples/ci/github-actions/check-ci-skip.mjs`, the `walk` in `patternsFromWorkflow` (`named` at about line 730).

Today:

```js
const named = PATTERN_VARS.test(k) || PATTERN_KEY_ANY_CASE.test(k);
if (named && !allowedEnvs.has(n)) refuse(..., `is a key outside an env: mapping (${k})`);
if (named && !PATTERN_KEY.test(k)) refuse(..., MISSPELT(k));
```

Target, in outline:

```js
const isEnvMap = /* n is an env: map: allowedEnvs.has(n), or the env: value of a step or job */;
const anyCase = isEnvMap && PATTERN_KEY_ANY_CASE.test(k);   // QA-29: any case only in env:
const named = PATTERN_VARS.test(k) || anyCase;
if (named && !allowedEnvs.has(n)) refuse(..., `is a key outside an env: mapping (${k})`);
if (named && !PATTERN_KEY.test(k))
  refuse(..., anyCase ? MISSPELT(k) : `is not the exact name DOCS_PATTERNS or CODE_PATTERNS (${k})`); // QA-28
```

Work out how the walk knows a map is an `env:` map before writing `isEnvMap`. The walk visits `changes.node`, and `allowedEnvs` holds only the classifier step's env and the job's env. A sibling step's `env:` must still refuse a lower-case key. Read how the walk descends and pass the parent key down, rather than guessing from the node.

Tests in `check-ci-skip.test.js`, using the existing `wf()` builder:
- `DOCS_PATTERNS-x: "*"` in the classifier step's env → exit 2, and the message does not contain "upper case".
- A sibling step `uses: x/y@v1` with `with: { docs_patterns: "*" }` → exit 0.
- `MY_DOCS_PATTERNS` and `docs_patterns_x` in the classifier env → exit 0.
- `docs_patterns` in a sibling step's `env:` → still exit 2 (pins the `env:` case).

## Phase 2: The runner assumption (QA-27)

- Add to `LIMITS` (`check-ci-skip.mjs:56`): "rules 4 and 5 assume a Linux or macOS runner, as the shipped snippet's ubuntu-latest does: on Windows the environment reads names without case, and the guard searches values with case".
- In `docs/runbooks/ci-docs-only-skip.md`, under "What the guard promises", add one sentence saying the same.
- Test: the guard's output that prints `LIMITS` (find where the existing limits test asserts them) includes "Linux or macOS".

## Phase 3: is_docs under zsh

Measured in the task's § 3: `emulate sh; set -f` makes zsh agree with bash. Options, in order of preference:

1. In each template, near the top and after the shebang: `[ -n "${ZSH_VERSION:-}" ] && emulate sh`. Check it holds when the file is **sourced** (the probe's `shell-fn:` form sources it) and when it is run as `zsh classify-changes.sh`.
2. If (1) leaks into a caller that sources the file, scope it: `emulate -L sh` inside `is_docs` behind the same guard. `-L` makes the options local to the function.

Keep the two `is_docs` bodies identical. The parity test in `bitbucket-pipelines/classify-changes.test.js` checks that. If the guard sits outside `is_docs`, put it in both files at the same place.

Run ShellCheck on both templates (`npm run lint:shell`). `emulate` is not POSIX, and the `ZSH_VERSION` guard may need a `# shellcheck disable=` with a reason.

Tests: in each `classify-changes.test.js`, a `zsh` block that runs the classifier rows and the 4 deferred inputs (`$(touch PWNED).md`, `docs/*`, `contest/a.md`, `apps/web/README.md`) through `is_docs` under zsh, and asserts bash's answer. The 8 deferred cases are these 4 inputs in each of the 2 templates. Skip it with a stated reason when `zsh` is not installed locally. CI installs zsh (`.github/workflows/test.yml`, "Install awk variants and zsh"), and `tests/ci-tool-skips.test.js` fails any zsh skip under `CI=true`, so probe with `command -v zsh` (a form that test finds) and expect CI to run the block. Verified at review: under zsh, `emulate sh` before sourcing gives bash's answer on all 4 inputs, and `scripts/README.md` stays code.

Probe: re-run `docs/tasks/task.324.ci-skip-exclusions-and-guard/task.324.dod.1.security.plan.json` on its two `is_docs` entries through `.agents/skills/finalise/references/security-probe-plan.mjs` into a scratch record. Task 324's record reads `reproduced: 0, overblocked: 4` on each; the deferred zsh cases are the `overblocked` count. Expect 0 overblocked and 0 reproduced. Record the command and result in the QA report.

## Testing Approach

Mutations to record (§ 8 of the task):
- Remove `isEnvMap &&` → the `with:` test goes red.
- Use `MISSPELT(k)` for every non-exact key → the `DOCS_PATTERNS-x` test goes red.
- Remove the zsh guard → the zsh `is_docs` test goes red.
- Remove the `LIMITS` entry → the limits test goes red.
