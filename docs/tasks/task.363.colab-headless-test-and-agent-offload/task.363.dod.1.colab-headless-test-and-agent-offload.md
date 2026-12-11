# Definition of Done Verification

**Story/Task:** task.363.colab-headless-test-and-agent-offload
**Verification Started:** 2026-12-11T17:24Z

---

## Verification Results

## Step 1: QA Report Review ✅

**QA Report Found:** `task.363.qa.11.colab-headless-test-and-agent-offload.md` (the latest of 11)
**Gate File Found:** `task.363.gate.11.colab-headless-test-and-agent-offload.yml`

**Gate Status:** ✅ PASS
**Quality Score:** 100/100

**Success criteria (from QA):** all 17 are mapped in QA report 9. QA cycle 11 reviewed only the changes since gate 10, which are documents and records.

**NFR Validation (from QA):**

- Security: ✅ PASS (50 probes run, 0 reproduced, 0 escaped)
- Performance: ✅ PASS (the warm bootstrap skip was timed in a container, not on a Colab VM)
- Reliability: ✅ PASS (a lost session, a replacement VM, the lock and an interrupt were tested without Colab only)
- Maintainability: ✅ PASS

**Bugs:** 7 found by QA, 7 closed.
**Immediate Actions from QA:** None
**Future Actions from QA:** 7, all non-blocking, listed in gate 11

**PR review:** `task.363.pr-review.3.colab-headless-test-and-agent-offload.md`, ✅ APPROVE (2 low findings, both fixed)

**Record criteria:** 7 of the 17 criteria ask for a record. Each record is in the committed QA report 9, section "Acceptance runs" (criteria 1, 2, 3, 5, 9, 10 and 14).
**Commands re-run at this head:** none; `finalise.rerunAtHead` is not set in this repository.

---

## Step 2: Core Acceptance Criteria & PR Review

**Overall AC Status:** ✅ PASS
**PR:** #1061 (source: branch)
**PR Status:** OPEN (PR #1061)
**PR diff:** source=merge-base base=649cc8588a82 head=676ff32fc110 files=81 excluded=0
**PR Review Decision:** none required by the host; `task.363.pr-review.3.colab-headless-test-and-agent-offload.md` reads APPROVE
**Re-run scope:** full (no-prior-record) — 17 re-judged, 0 carried
**AC YAML:** extracted from the agent's transcript, verified by hash

### Acceptance Criteria

#### #1: test:colab provisions a CPU VM, bootstraps, runs ci:fast non-root, stops, exits 0

**Status:** ✅ PASS

- Code evidence: `scripts/colab/run.sh:445`
- Test evidence: `tests/test-colab-runner.test.js:455`
- Note: The offline test asserts new, connect, bootstrap, suite, stop and status 0; test line 1616 asserts npm runs as colabrunner in the synced tree. Live record: QA report 9 lines 93-100 (uid=1001, exit 0, no session left). That ci:fast run used the first version of the runner; QA report 11 line 73 records a live run on the final scripts with --run validate:all.

#### #2: Red run exits non-zero, shows the failure and releases the session

**Status:** ✅ PASS

- Code evidence: `scripts/colab/run.sh:543`
- Test evidence: `tests/test-colab-runner.test.js:455`
- Note: The test loops over suite statuses 0, 1, 3, 75, 124 and 255 and asserts the same exit status, a stop and an empty session store. Live record: QA report 9 lines 102-111 (1001 !== 0 visible, exit 1, no active sessions).

#### #3: Remote output has no zsh skip, runs gawk and mawk, strict PyYAML

**Status:** ✅ PASS

- Code evidence: `scripts/colab/bootstrap.sh:129`
- Test evidence: `tests/ci-tool-skips.test.js:70`
- Note: These suites are part of npm test, so they run per PR and also ran on the VM. The Colab suite sets CI=true (colab-lib.sh:161), under which a missing probed tool fails the run. Live record: QA report 9 line 115 (1096 [zsh] lines, 2 each of [gawk] and [mawk], 2 skips unrelated to tools). bootstrap.sh has not changed since that run.

#### #4: Bad --run exits 2, RSA-only key exits 2, TEST_LOCAL=1 runs locally

**Status:** ✅ PASS

- Code evidence: `scripts/colab/run.sh:67`
- Test evidence: `tests/test-colab-runner.test.js:343`
- Note: Each test asserts the exit status and the exact stub call log. Code for the other two members: run.sh:150 with colab-lib.sh:32, and run.sh:135.

#### #5: Two concurrent runs with distinct configs and sessions stay independent

**Status:** ✅ PASS

- Code evidence: `scripts/colab/run.sh:157`
- Test evidence: `tests/test-colab-runner.test.js:1426`
- Note: The test proves separate --config, session, stop target and ControlPath per run, with the default store untouched, but it starts its two runs one after the other. Execution at the same time is shown by the live record: QA report 9 line 119 (runs 3a and 3b overlapped 05:48:30 to 05:51:18, each stopped only its own session).

#### #6: Plain runs use different sessions; a busy session is refused before any sync

**Status:** ✅ PASS

- Code evidence: `scripts/colab/run.sh:508`
- Test evidence: `tests/test-colab-runner.test.js:692`
- Note: The busy test runs the real lock command against flock, for a held lock and for an orphaned suite, and asserts exit 1 and no rsync call. Unique names come from run.sh:173.

#### #7: Signal during create stops VM; one ssh reaches colab; expired session refused

**Status:** ✅ PASS

- Code evidence: `scripts/colab/run.sh:443`
- Test evidence: `tests/test-colab-runner.test.js:596`
- Note: Test line 1298 also covers a VM the CLI makes in place of an expired session: the run exits non-zero and stops it. Code for the other members: colab-lib.sh:113 (ProxyCommand=false) and run.sh:473.

#### #8: LAN runner tests pass with every assertion unchanged after the extraction

**Status:** ✅ PASS

- Code evidence: `scripts/lib/sync-worktree.sh:80`
- Test evidence: `tests/test-remote-runner.test.js:110`
- Note: The PR diff of the test file touches only makeRepo, which now also copies scripts/lib; no assertion changed. criteria-drift reports this criterion reworded with approved: true (Lorien Gamaroff). The file passed in QA report 9 (111 pass, 0 fail with the Colab tests).

#### #9: Warm --keep run skips the bootstrap downloads and npm ci

**Status:** ✅ PASS

- Code evidence: `scripts/colab/bootstrap.sh:117`
- Test evidence: `tests/test-colab-runner.test.js:1758`
- Note: The repeat bootstrap prints the skip marker and makes no logged call (line 1775). Both markers are recorded from a live --keep --run eval:all in QA report 9 lines 124-126. The npm ci marker comes from scripts/remote-test/container.sh:24.

#### #10: Laptop shows only transport processes and no local node --test workers

**Status:** ✅ PASS

- Code evidence: `docs/tasks/task.363.colab-headless-test-and-agent-offload/task.363.qa.9.colab-headless-test-and-agent-offload.md:137`
- Test evidence: `NOT_APPLICABLE: measured criterion`
- Note: Bound: zero local node --test workers during a live run. Measured with ps and uptime during npm run test:colab -- --run ci:fast: 0 in each of 53 samples, 1-minute load average 1.4, peak 4.17. Lines 138-139 record the runner's process tree in two more live runs: only ssh, rsync, colab and the timeout and bash that wrap them. It is a count, not a wall-clock bound, and no per-PR test can observe a laptop during a live Colab run.

#### #11: lint:shell passes at warning severity, under the 200-file ceiling

**Status:** ✅ PASS

- Code evidence: `scripts/lint-shell.sh:68`
- Test evidence: `.github/workflows/shellcheck.yml:120`
- Note: The shellcheck workflow runs on every pull request with no path filter. This agent also ran scripts/lint-shell.sh at the head: 157 source shell scripts linted with 0.11.0, clean, exit 0.

#### #12: format:check, npm test, eval:all and lint:secrets all exit 0

**Status:** ✅ PASS

- Code evidence: `package.json:24`
- Test evidence: `evals/shared/tests/ci-gate-parity.test.mjs:586`
- Note: Each command runs in a per-PR job. QA report 11 line 79 records ci:fast (format:check and npm test) with 9801 pass, 0 fail. Line 55 records all five CI checks green on fefa1e4e9, whose test job includes eval:all; finalise-delta docs-only from fefa1e4e9 to the head answers tree-equivalent. This agent ran scripts/lint-secrets.sh at the head: clean, exit 0. It did not re-run the other three, and CI on the head is for Step 6 to read.

#### #13: Test temp directories are cleaned up; no new tmp-leak ratchet entries

**Status:** ✅ PASS

- Code evidence: `tests/test-colab-runner.test.js:43`
- Test evidence: `tests/test-tmpdir.test.js:100`
- Note: The file has one mkdtempSync, in the tmp(t) helper, which registers a t.after removal; every directory comes from that helper. npm test runs inside scripts/test-tmpdir.mjs, which fails on a new leaking prefix. The ratchet file is not in the diff and holds no colab entry.

#### #14: Three fault-injection mutations each turn a named test red, documented in QA

**Status:** ✅ PASS

- Code evidence: `docs/tasks/task.363.colab-headless-test-and-agent-offload/task.363.qa.9.colab-headless-test-and-agent-offload.md:147`
- Test evidence: `NOT_APPLICABLE: process criterion`
- Note: Each line names the mutation and the test that went red. The named tests exist at the head (tests/test-colab-runner.test.js lines 343, 455 and 519). Line 145 records that the suite was green again after each.

#### #15: CHANGELOG updated under [Unreleased] citing (task 363)

**Status:** ✅ PASS

- Code evidence: `CHANGELOG.md:41`
- Test evidence: `NOT_APPLICABLE: documentation criterion`
- Note: The entry under [Unreleased] (line 5), Added, says that npm run test:colab runs the suites on a Google Colab VM and cites (task 363), which is what the criterion asks.

#### #16: testing-colab.md written and linked from contributing README and AGENTS.md

**Status:** ✅ PASS

- Code evidence: `docs/contributing/testing-colab.md:1`
- Test evidence: `.github/workflows/docs-link-check.yml:118`
- Note: Documentation criterion. The guide covers set-up, options, exit codes, what leaves the machine, VM ownership and troubleshooting, and both indexes link it. It holds no host-at-address literal itself; the one in AGENTS.md is backticked. The link-check workflow runs on PRs that change docs. This agent ran doc-links.js on the three files: all links resolve.

#### #17: bootstrap.sh has a clean standalone CLI with --cache-dir for task.364

**Status:** ✅ PASS

- Code evidence: `scripts/colab/bootstrap.sh:97`
- Test evidence: `tests/test-colab-runner.test.js:1809`
- Note: The test asserts exit 2 for an unknown argument and for --cache-dir with no path, and a refusal when not root. Test line 1796 runs it with --cache-dir on a path that holds a space and checks that the directory is used. The tests feed the script through bash -s; it sources nothing and does not use BASH_SOURCE, so a direct call takes the same path.

### Advisory (not a gap)

- **#1**: The live ci:fast, red, parallel and warm runs used the first version of the runner (QA report 9 lines 76 and 173). Only one plain run, with --run validate:all, used the final scripts (QA report 11 line 73). The lock, a lost session, a replacement VM and an interrupt were tested without Colab only. The reports say so.
- **#5**: The offline test named 'isolates parallel runs' starts its two runs one after the other, so no per-PR test runs two different --colab-config files at the same time.
- **#10**: Since QA cycle 6 (commit ee8122308) the runner also makes a short local node -e call to read the CLI's session file (scripts/colab/colab-lib.sh:89). The process samples predate it. It is not a test worker, and testing-colab.md line 5 names it.

### Documentation

- **Contributor guide for the new route**: ✅ PASS — `docs/contributing/testing-colab.md:1` — New guide with usage, options, exit codes, data sent, VM ownership and troubleshooting.
- **Contributing index links the guide**: ✅ PASS — `docs/contributing/README.md:15`
- **Agent guidance for the route**: ✅ PASS — `AGENTS.md:234` — States that the user must agree before the first run, that parallel runs need their own config file, and that the VM stop must be checked.
- **LAN guide describes the changed test:remote sync behaviour**: ✅ PASS — `docs/contributing/testing-remote.md:39` — Says nothing is sent when git cannot list the ignored paths, and that nested repositories and nested .git are left out.
- **Architecture tech stack names the two offload routes**: ✅ PASS — `docs/architecture/concepts/tech-stack.md:57`

**Agent summary:** All 17 criteria PASS with citations checked against the files; three advisories on the limits of the live evidence; PR 1061 is OPEN with no host review decision.

---


## Step 3: Security Review

**Story Type:** infrastructure
**Overall Security Status:** ✅ PASS

### No secrets in version control

**Status:** ✅ PASS

- Evidence: `scripts/colab/bootstrap.sh:28`
- Note: No password, key, secret or token assignment in the added lines. The long literals are public SHA-256 pins.

### TLS configured

**Status:** ✅ PASS

- Evidence: `scripts/colab/bootstrap.sh:27`
- Note: The three pinned downloads use https, and a checksum mismatch is fatal. SSH host key checks are off (`scripts/colab/colab-lib.sh:111`), as the work item specifies. The connection runs inside the signed-in CLI's ProxyCommand, to a VM whose host key is not known beforehand.

### Logs don't contain PII

**Status:** ✅ PASS

- Evidence: `scripts/colab/colab-lib.sh:69`
- Note: The output of `colab whoami`, which holds the account's email address, is discarded. Errors from reading the session file, which holds tokens, are also dropped.

### No new unsafe patterns

**Status:** ✅ PASS

- Evidence: `scripts/colab/run.sh:67`
- Note: No `eval` or `exec` call in the added lines. The one name spliced into the remote script is checked first and quoted with `%q`.

### General Security

- **security TODOs/FIXMEs**: ✅ PASS — `scripts/colab/run.sh:1` — none in the new or changed scripts
- **dependency risk**: ✅ PASS — `package.json:29` — only the `test:colab` script was added, no package

### Probe Results

**Candidates executed:** 142 — **reproduced:** 0 — **escaped:** 0

**Not observed by this run:** what a target does with an accepted value (a remote shell, a spawned process) is not observed: an accepted hostile case counts as reproduced, a refused one as held. A clean count describes what the runner could see, not what a target does with a value it accepted.

✅ **The boundary held** — every candidate returned its expected verdict.

- Probe run by /finalise from the security agent's plan — 7 controls, 71 cases, each run under two shells; record `task.363.dod.1.security.run.json`
- Plan extracted from the agent's transcript: 29568 bytes, sha256 `709fdb8f7d89e3db38a0cd64d7894e2498b8ef91fa9d8a58762c607da18e9e83`
- Controls: `--run`, `--session`, `--gpu`, `--timeout-min`, `--identity`, `base10`, and the files that the sync must not send
- Not probed: the checksum check in `bootstrap.sh` (it needs root and downloads), the VM lock (it needs the VM), the unchanged argument checks of `scripts/remote-test/run.sh`, and `--colab-config`. The test suite holds the first two.

### Recommendations for the owner

These are not security findings, and they do not count against the verdict above. Each is an input the work item's specification allows, which may be a risk. Tightening the specification is the owner's decision.

- **Spec challenge:** `packages/app/.env` — allowed by `docs/contributing/testing-colab.md:56`. Only the `.env` at the root has a fixed exclude. A `.env` in a subfolder that nobody added to `.gitignore` is an untracked file, so it goes to the VM.
- **Spec challenge:** a submodule's history under `.git/modules/` — allowed by `docs/contributing/testing-colab.md:59`. The private history of another repository can reach the VM, although that submodule's files are held back.

**Agent summary:** The checklist is clean, and the verdict depends on the probe run, which held.

---

## Step 4: Compliance Review

**Overall Compliance Status:** ⚠️ NOT_APPLICABLE
**Applicable areas:** None — NOT_APPLICABLE

All 14 checks (GDPR, PCI-DSS, WCAG, HIPAA) are ⚠️ NOT_APPLICABLE: the change is a command-line test runner. It has no accounts, forms, payments, UI or health data, and it stores no personal data. The only personal datum the scripts touch is the operator's own account email in `colab whoami` output, which is discarded.

**Agent summary:** No compliance area applies. Task 363 adds developer test-offload shell scripts, offline tests and docs.

---

## Step 4b: Docs & Changelog

**Overall Docs Status:** ✅ PASS

### CHANGELOG.md updated

**Status:** ✅ PASS

- Evidence: `CHANGELOG.md:41`
- Note: The `[Unreleased]` entry cites (task 363) and covers the new command and both changes to what `npm run test:remote` sends.

### API/type-specific docs updated

**Status:** ✅ PASS

- Evidence: `docs/contributing/testing-colab.md:5`
- Note: The new guide was read against the scripts with no contradiction found. It is linked from `docs/contributing/README.md:15` and `AGENTS.md:234`. `docs/contributing/testing-remote.md:39` states the changed sync rules.

### README / architecture docs updated

**Status:** ✅ PASS

- Evidence: `docs/architecture/concepts/tech-stack.md:57`
- Note: The "Test offload" entry describes both routes. Not caused by this change: line 56 of that file says 56 source shell scripts are linted, but the count was already 152 before it.

**Agent summary:** All documentation the task promised is present and linked.

---

## Step 5: Acceptance Decision

**Decision:** ✅ ACCEPTED

**Summary:**

- QA Report: ✅ PASS (gate 11, 100/100, no open finding)
- Acceptance Criteria: ✅ 17/17 met
- PR Review & Tests: ✅ PR review 3 reads APPROVE; the host requires no review
- Documentation: ✅ guides, index, agent rules, tech stack and changelog updated
- Security Review: ✅ checklist clean, 142 probe runs, 0 reproduced
- Compliance Review: ⚠️ not applicable

**CI reading 1:** SUCCESS @ `676ff32fc11044b5c7595164f08cbba508de6fa4`, over 5 checks: `test`, `link-check`, `secret-scan`, `shellcheck` and the branch check, each SUCCESS.

**Limits of the live evidence, accepted with this decision:** the live `ci:fast`, red, parallel and warm runs used the first version of the runner. One plain live run, with `--run validate:all`, used the final scripts. A lost session, a replacement VM, the VM lock and an interrupt were tested without Colab only.

**Outcome:** The task meets all Definition of Done criteria.

---

## Verification Complete

**Final Status:** ✅ ACCEPTED
**Completion Time:** 2026-12-11T17:39Z
**Total Duration:** 15 minutes
**CI reading 1:** SUCCESS @ `676ff32fc11044b5c7595164f08cbba508de6fa4` (the acceptance decision — Step 6)
**CI reading 2:** taken on the acceptance commit after this file is committed and pushed; recorded on the PR canonical summary comment and in the implementation report (Step 7 publish boundary)

**Artifacts Generated:**

- ✅ Task document updated with DoD verification section
- ✅ Sprint Review summary created
- Outward side-effects — the PR canonical comment, the tracker comment and close/transition, the board move — fire **after** this file is committed and pushed (Step 7 publish boundary); their outcomes are recorded on the PR canonical comment and in the implementation report's Decisions Log, not here

**Next Steps:**

- The task is ready for Sprint Review
- The pull request is merged separately, on the owner's decision
