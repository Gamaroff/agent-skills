# Definition of Done Verification

**Story/Task:** task.354 — A git-ref-name sink in the security-input corpus
**Verification Started:** 2026-12-06T17:55Z

---

## Verification Results

---

## Step 1: QA Report Review ✅

**QA Report Found:** `task.354.qa.1.ref-name-corpus-sink.md`
**Gate File Found:** `task.354.gate.1.ref-name-corpus-sink.yml`
**PR Review Found:** `task.354.pr-review.1.ref-name-corpus-sink.md` (APPROVE, 0 findings)

**Gate Status:** ✅ PASS
**Quality Score:** 100/100
**Immediate Actions from QA:** none

**PR:** #1036 (source: branch)
**Preconditions:** `finalise-preconditions.js check` → ok
**Record criteria:** 3 listed (#5, #10, #13), all with a committed place.
**Re-run at head:** not configured (`finalise.rerunAtHead` unset).

**Two criteria needed evidence written first (record-criteria rule), both committed before the agents' final pass:**

- #5: the first AC run failed it (low): the QA report timed only `isRefName`. Both probes were re-timed at finalise and the report's performance row now reads `git-ref-name` on `isRefName` 1270 ms and `git-name` on `isDocsPath` 1599 ms (`eb754fd87`).
- #10: the second AC run failed it (low): the QA report's M3 record named a different test than the task's § 8 row. M3 was run as § 8 names it. The charset entry in the exactness test's expected list lost `glob`, the test "each isRefName refusal removed reproduces exactly its git-ref-name cases" went red (1 fail), the file was restored from a backup (clean `git status`) and the test passed again. Recorded in the QA report (`caaadbb2d`).

Neither fix changed code.

---

## Step 2: Core Acceptance Criteria & PR Review

**Overall AC Status:** ✅ PASS (after CI reading 1 graded #8)
**PR Status:** OPEN (PR #1036)
**PR diff:** source=merge-base base=515c9624e9ca head=1670fc06d083 files=18 excluded=14
**PR Review Decision:** none required on this repository (`reviewDecision` null). Satisfied by the pipeline's PR review report `task.354.pr-review.1.ref-name-corpus-sink.md`, verdict APPROVE.
**Re-run scope:** full (no-prior-record) — every criterion judged.
**AC YAML:** extracted from the agent's transcript, hash verified (`result.verified: true`).

### Acceptance Criteria

- **#1** corpusFor("git-ref-name") frozen, both directions — ✅ PASS. Code `shared/resources/security-input-corpus.mjs:880`; test `security-input-corpus.test.mjs:86`, floor `:66` (17 hostile / 5 legitimate).
- **#2** `isRefName` through the sink answers `engages` — ✅ PASS. Test `security-probe.test.mjs:4910`; recorded run `task.354.qa.1.security.run.json` (22 executed, 0 reproduced).
- **#3** Control A present-but-inert (scratch repo with a previous checkout), Control B absent — ✅ PASS. Tests `security-probe.test.mjs:4988` and `:5037`.
- **#4** every hostile case reached, each removal reproduces exactly its cases — ✅ PASS. Tests `security-probe.test.mjs:4920` and `:4932`; 17 members, all PASS.
- **#5** wall time of both probe runs recorded — ✅ PASS (after the evidence above). QA report line 86.
- **#6** no surviving temp directory — ✅ PASS. `finally` removals at `security-probe.test.mjs:4978` and `:5032`.
- **#7** `bundle:check` 0 problems, `validate` rc 0 per changed skill — ✅ PASS. QA report line 74.
- **#8** `npm run ci` green on the LAN server — ✅ PASS. QA report line 75 (`CI_EXIT=0`, 9588 pass, 0 fail) and **CI reading 1: SUCCESS @ `00ac00273`** over 6 checks, which graded the CI-state criterion.
- **#9** each effect-claiming `why` witnessed — ✅ PASS. QA report Witnesses block.
- **#10** every § 8 mutation turns its named test red — ✅ PASS (after the evidence above). M1 was measured through the M5 edit, not as a separate deletion; the QA report says so.
- **#11** CHANGELOG cites `(task 354)` — ✅ PASS. `CHANGELOG.md:9`.
- **#12** document, both prompts and boundary rule name the sink; the "not closed" line names no count — ✅ PASS. `security-input-corpus.md:301`, `:467`.
- **#13** recorded run committed beside the QA report — ✅ PASS.

### Advisory (not a gap)

- **#10**: M1 was not applied as a deletion. The floor test went red under the M5 edit, which drops the hostile count from 17 to 16.
- **#8**: the LAN run was on `50e202701`; the later commits are documentation only, and CI reading 1 is on the current head.

### Documentation

- **Corpus document, prompts, boundary rule, bundled copies**: ✅ PASS — `shared/resources/security-input-corpus.md:301`.

**Agent summary:** 13 of 13 criteria PASS; criteria-drift clean.

---

## Step 3: Security Review

**Story Type:** task
**Overall Security Status:** ✅ PASS

- No hardcoded secrets introduced: ✅ PASS.
- No new unsafe patterns: ✅ PASS (`spawnSync('git', [...])` with an argv array, test-only, `ref-name-git-rules-only.mjs:25`).
- General security: TODOs ✅ PASS; dependency risk ⚠️ NOT_APPLICABLE (`package.json` not in the diff).

### Probe Results

_Probe mode did not fire — the deliverable is not a boundary._ `boundary: false`: the diff adds data-only corpus cases, docs and two test controls. The shipped predicate `isRefName` is not in the diff, and QA probed it through the new sink (`engages`, 22 executed, 0 reproduced).

The security agent's read was shallow (4 tool calls); its notes say it did not grep the whole diff for secret or `exec` patterns. The probe record from QA is the executed evidence.

**Agent summary:** boundary false is a legitimate skip, with the QA record covering the unchanged predicate.

---

## Step 4: Compliance Review

**Overall Compliance Status:** ⚠️ NOT_APPLICABLE
**Applicable areas:** None — NOT_APPLICABLE (GDPR, PCI-DSS, WCAG, HIPAA all false: an internal corpus, documentation and tests change).

---

## Step 4b: Docs & Changelog

**Overall Docs Status:** ✅ PASS

- CHANGELOG.md updated: ✅ PASS — `CHANGELOG.md:9`.
- API/type-specific docs updated: ✅ PASS — `shared/resources/security-input-corpus.md`.
- README / architecture docs: ⚠️ NOT_APPLICABLE (no public API, config or user-facing feature).

---

## Step 5: Acceptance Decision

**Decision:** ✅ ACCEPTED

**Summary:**

- QA Report: ✅ PASS (Quality Score 100/100)
- Acceptance Criteria: ✅ 13/13
- PR Review & Tests: ✅ PR review report APPROVE; CI reading 1 SUCCESS
- Documentation: ✅ PASS
- Security Review: ✅ PASS
- Compliance Review: ⚠️ NOT_APPLICABLE

**Outcome:** The task meets every Definition of Done criterion.

---

## Verification Complete

**Final Status:** ✅ ACCEPTED
**Completion Time:** 2026-12-06T18:09Z
**Total Duration:** 14 minutes
**CI reading 1:** SUCCESS @ `00ac00273` over 6 checks (the acceptance decision — Step 6)
**CI reading 2:** taken on the acceptance commit after this file is committed and pushed; recorded on the PR canonical summary comment and in the implementation report (Step 7 publish boundary)

**Artifacts Generated:**

- ✅ Task document updated with the DoD verification section
- ✅ Sprint Review summary created
- Outward side-effects (PR canonical comment, tracker comment and close, board move) fire after this file is committed and pushed; their outcomes are recorded on the PR and in the implementation report.

**Next Steps:**

- Ready for Sprint Review
- No further action required
