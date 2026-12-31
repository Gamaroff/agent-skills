---
id: task.396.plan
title: "Implementation Plan: Every CI workflow installs the same PyYAML"
type: plan
task-ref: task.396.same-pyyaml-in-every-workflow.md
---

# Implementation Plan: Every CI workflow installs the same PyYAML

> Requirements and success criteria: [task.396.same-pyyaml-in-every-workflow.md](task.396.same-pyyaml-in-every-workflow.md)

## Overview

Write the parity test first, then pin the three workflows.

## Phase 1: Guard

In `tests/release-workflow-tools.test.js`, beside `aptPackages`, read for each of `test.yml`, `release.yml` and `validate.yml`:

- the `python-version:` value;
- the `pip install` line that names `pyyaml`.

Assert that each file has both, that the install matches `pyyaml==<x.y.z>`, and that the three pairs are equal. A missing value fails the test.

## Phase 2: Workflows

```yaml
- name: Set up Python
  uses: actions/setup-python@v7
  with:
    python-version: '3.15'

- name: Install PyYAML
  run: pip install pyyaml==6.0.5
```

Add the first step to `test.yml`. Change the version and the install line in the other two.

## Testing Approach

Change one pin by hand, see the test fail, restore it.
