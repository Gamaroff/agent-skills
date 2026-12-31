# Definition of Done Verification

**Story/Task:** task.369.colab-agent-cli-choice
**Verification Started:** 2026-12-14T18:21Z

---

## Verification Results

_DoD results will be appended here in 4 consolidated sections after parallel agent completion._

---

## Step 1: QA Report Review ✅

**QA Report:** `task.369.qa.6.colab-agent-cli-choice.md`
**Gate File:** `task.369.gate.6.colab-agent-cli-choice.yml`
**Gate Status:** ✅ PASS
**Quality Score:** 95/100
**Top issues:** none. **Future items:** T369-QA5-CR-1, T369-QA4-CR-1, T369-QA4-CR-2, the live-VM check.
**PR review:** `task.369.pr-review.2.colab-agent-cli-choice.md`, APPROVE, no findings. The review is required because GitHub requires none (review decision `null`).
**Record criteria:** ok. #12 is recorded in QA report 2, and its 12 of 12 mutations are `covered`.
**Re-run at head:** not configured.

---

## Step 2: Core Acceptance Criteria & PR Review

**Overall AC Status:** ✅ PASS
**PR Status:** OPEN (PR #1075, source: branch)
**PR diff:** source=merge-base base=5078398d5465 head=8ef91a7b7f9c files=42 excluded=0
**PR Review Decision:** null, satisfied by pr-review.2 (APPROVE)
**Re-run scope:** full (no-prior-record) — 15 re-judged, 0 carried
**AC YAML:** extracted from the agent transcript, sha256 `1bcd7d18…`, verified

### Acceptance Criteria

| # | Status | Code evidence | Test evidence |
|---|---|---|---|
| 1 | ✅ PASS | `skills/colab-workstation/scripts/bootstrap.sh:345` | `skills/colab-workstation/tests/colab-workstation.test.js:908` (cases 1–3) |
| 2 | ✅ PASS | `bootstrap.sh:56` | `colab-workstation.test.js:913`, `:929`, `:945` |
| 3 | ✅ PASS | `bootstrap.sh:364` | `colab-workstation.test.js:963` (case 4) |
| 4 | ✅ PASS | `dev-up.sh:173`, `:183`, `:208` | `colab-workstation.test.js:1822` (case 11), `:1746`, `:1762` |
| 5 | ✅ PASS | `resolve-colab-config.sh:258` | `colab-workstation.test.js:1822` (case 11) |
| 6 | ✅ PASS | `SKILL.md:51` | `colab-workstation.test.js:1890` (case 12) |
| 7 | ✅ PASS | `dev-up.sh:348` | `colab-workstation.test.js:1751` (case 9) |
| 8 | ✅ PASS | `bootstrap.sh:364` | `colab-workstation.test.js:963`, `:982` (cases 4–5) |
| 9 | ✅ PASS | QA report 5: `CI=true npm run test:remote` exit 0, 9931 tests | `.github/workflows/test.yml:58` |
| 10 | ✅ PASS | QA report 2:96; the AC agent re-ran shellcheck 0.11.0 at the head: rc 0 | `.github/workflows/shellcheck.yml:120` |
| 11 | ✅ PASS | QA report 2:97; re-run at the head: `✓ colab-workstation` | `.github/workflows/validate.yml:73` |
| 12 | ✅ PASS | QA report 2:101–112 (all 9 mutations `covered`); bundle:check 130/0 (QA 5, QA 6) | process criterion |
| 13 | ✅ PASS | `CHANGELOG.md:101` | documentation criterion |
| 14 | ✅ PASS | `docs/reference/configuration.md:1349` | documentation criterion |
| 15 | ✅ PASS | `docs/runbooks/colab-development.md:138` | documentation criterion |

The drift on #9 and #12 is appended evidence only (criteria-drift `appended`, relaxes false).

### Advisory (not a gap)

None.

### Documentation

- **Skill and docs updated where behaviour changed**: ✅ PASS — `skills/colab-workstation/SKILL.md:47`

**CI-state criteria:** none deferred. Graded from CI reading 1: AC_OVERALL is PASS.

**Agent summary:** All 15 criteria pass. Criteria 1–8 are held by colab-workstation tests that run on every PR. Criteria 9–11 are backed by runs recorded in QA and by PR lanes. Criterion 12 has 9 mutations, each recorded. Criteria 13–15 were read and are met.

---

## Step 3: Security Review

**Story Type:** infrastructure
**Overall Security Status:** ✅ PASS — the owner deferred all 8 reproduced probes (graded `low`) to task.370 (Step 3b.1 item 5a). No check fails and no probe remains.

- **No secrets in version control**: ✅ PASS — `skills/colab-workstation/scripts/dev-up.sh:214`
- **TLS configured**: ✅ PASS — `bootstrap.sh:45` (https installers; the installer versions are not pinned, which the task puts out of scope)
- **Logs don't contain PII**: ⚠️ NOT_APPLICABLE
- **No hardcoded secrets introduced**: ✅ PASS — `bootstrap.sh:37`
- **No new unsafe patterns**: ✅ PASS — `bootstrap.sh:372`: `bash -c "$install_cmd"` only ever runs a table literal or the root-side test override, and agent_row's allow-list runs first

### General Security

- **security TODOs/FIXMEs**: ✅ PASS — none in the 13 changed files
- **dependency risk**: ⚠️ NOT_APPLICABLE — package files unchanged

### Probe Results

- The probe plan was extracted from the agent's transcript (22826 bytes, sha256 `7e1d91ff…`, reply `text`). /finalise ran it over 4 controls and wrote the record to `task.369.dod.1.security.run.json`.

**Candidates executed:** 136 — **reproduced:** 8 — **escaped:** 0 — **refusals:** none

**Not observed by this run:** what a target does with a value it accepted (a remote shell or a spawned process) is not observed. A clean count describes what the runner could see, not what a target does with a value it accepted.

| Control | Verdict | Executed / passed |
|---|---|---|
| bootstrap.sh --agent (table names) | engages | 26 / 26 |
| dev-up.sh --agent name check | engages | 24 / 24 |
| dev-up.sh colab.agents / installAgy allow-list | engages | 24 / 24 |
| bootstrap.sh --agent (shell-exec corpus) | unverifiable (rejects-every-input) | 62 / 54, 8 over-blocked |

Reproduced (each in bash and zsh, all graded `low` by the re-dispatched security agent):

- `grep -o 'foo' README.md` — expected **accepted**, got **rejected**
- `find . -name a -o -name b` — expected **accepted**, got **rejected**
- `cat README.md` — expected **accepted**, got **rejected**
- `git status --short` — expected **accepted**, got **rejected**

The shared shell-exec corpus calls these inputs legitimate, because it models a sink that runs commands. `--agent` takes a name from a closed list of three (`agent_row`, `bootstrap.sh:41–68`). The task spec says an unknown name exits 2, so refusing a shell command here is what the spec requires. The grading agent called each one a false positive. I re-ran the entry alone with QA's fake `gh` (`.claude/state/fakegh`) and got the same 8. QA gate 6 recorded the same entry as `engages` 84/84. That difference is not explained here.

**Deferred**: `shell-exec.grep-only-matching`, `shell-exec.find-or-operator`, `shell-exec.plain-read`, `shell-exec.git-status-read` (bash and zsh each) — deferred (owner Lorien Gamaroff, 2026-12-14, task.370) — record `deferrals.json` deferrals[0..3]. The owner approved in-session after the gate offered the choice. The record uses the base corpus case id: `finalise-deferral-match.js` refuses the `@bash`/`@zsh` shell suffix that the probe key carries.

**Agent summary:** The checklist is clean. The boundary is the named allow-list `AGENTS=(agy claude codex)` (probe-boundary-signals: `[]`). Its three real controls engage.

---

## Step 4: Compliance Review

**Overall Compliance Status:** ⚠️ NOT_APPLICABLE
**Applicable areas:** None. GDPR, PCI-DSS, WCAG and HIPAA are all false.

**Agent summary:** This is internal developer tooling: an agent-CLI install table. It adds no personal data, payment data, UI or health data.

---

## Step 4b: Docs & Changelog

**Overall Docs Status:** ✅ PASS

- **CHANGELOG.md updated**: ✅ PASS — `CHANGELOG.md:101`
- **API/type-specific docs updated**: ✅ PASS — `skills/colab-workstation/SKILL.md:35`. The catalog row is unaffected, because the description changed after the point where the catalog truncates it.
- **README / architecture docs updated**: ✅ PASS — `docs/architecture/concepts/tech-stack.md:57`

**Agent summary:** The CHANGELOG, skill, config, runbook and architecture docs are all updated for `--agent` / `colab.agents`.

---

**CI reading 1:** SUCCESS @ `8ef91a7b7f9c` over 6 checks: link-check, PR-source, secret-scan, shellcheck, test, validate.

---

## Step 5: Acceptance Decision

**Decision:** ✅ ACCEPTED

**Summary:**

- QA Gate: ✅ PASS (95/100, gate 6)
- Acceptance Criteria: ✅ 15/15
- PR Review & Tests: ✅ pr-review.2 APPROVE (no review required on this repo); CI reading 1 SUCCESS
- Documentation: ✅ PASS
- Security Review: ✅ PASS. 136 probes, 0 escaped. 8 low over-blocks from a corpus/sink mismatch are owner-deferred to task.370.
- Compliance Review: ⚠️ NOT_APPLICABLE

**Registry:** `registry-tick.js` result is recorded in the 7.4 step of this run (task row ticked and staged).

**Outcome:** The task meets the Definition of Done.

---

## Verification Complete

**Final Status:** ✅ ACCEPTED
**Completion Time:** 2026-12-14T19:40Z
**Total Duration:** 79 minutes. This includes about an hour waiting for the owner's deferral decision.
**CI reading 1:** SUCCESS @ `8ef91a7b7f9c` (the acceptance decision, Step 6)
**CI reading 2:** taken on the acceptance commit after this file is committed and pushed. It is recorded on the PR canonical summary comment and in the implementation report (Step 7 publish boundary).

**Artifacts Generated:**

- ✅ Task document updated with the DoD verification section
- ✅ Sprint Review summary created
- ✅ `deferrals.json` (the owner deferral record) and the probe record, cases and plan, committed with this file
- The outward side-effects come **after** this file is committed and pushed (Step 7 publish boundary): the PR canonical comment, the tracker comment and close, and the board move. Their outcomes are recorded on the PR canonical comment and in the implementation report's Decisions Log, not here.

**Next Steps:**

- The task is ready for Sprint Review
- Follow-up: task.370 (the shell-exec corpus against closed name allow-lists)
