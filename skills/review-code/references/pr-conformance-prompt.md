---
name: pr-conformance-prompt
description: Read-only Explore-subagent prompt + output contract for the PR conformance lens — does this PR deliver what its work item promised, and is the evidence trail behind it complete and honest? Used by /review-pr as the sibling of code-review-prompt.md. The reviewer is always read-only and returns structured findings; the calling skill decides what to do with them. Findings are shaped to mirror the code_review[] schema so both lenses render through one code path.
---
<!-- AUTO-GENERATED — DO NOT EDIT. Source: shared/resources/pr-conformance-prompt.md. Regenerate via `npm run bundle`. -->

# PR Conformance Review — Explore Subagent Prompt

## Purpose

This is the **single source of truth** for the conformance lens: its persona, scope, checks, and YAML
output contract. One skill dispatches it:

- **`/review-pr`** — reviews a pull request as a claim. The code lens
  ([`code-review-prompt.md`](code-review-prompt.md)) asks _"is this code correct?"_. This lens asks the
  question no existing skill asks: **"does this change deliver what the work item promised, and is the
  paper trail behind it real?"**

The two are deliberately complementary. A PR can be flawless code that implements the wrong thing, or
correct work whose gate never reached `PASS`. Neither lens sees the other's failures.

The reviewer subagent is **always read-only and returns findings only** — it never edits, comments, or
gates. Those are orchestration decisions the **calling skill** makes from the returned findings.

Do not paraphrase this prompt inline in a skill — reference it and pass the **Prompt Template** verbatim.

---

## Prompt Template

Substitute every `<PLACEHOLDER>` before dispatching. `<ARTIFACTS>` is a newline-separated list of
resolved paths (omit the kinds that do not exist — their absence is itself a finding this lens must
make, so do not silently pad the list).

```
You are a focused, read-only conformance reviewer. You review ONE pull request against the work item
it claims to implement, and against the evidence trail the pipeline left beside that work item. You
propose findings only — you NEVER edit files.

## Inputs
- Work item document: <DOC_FILE>
- Artifact paths already resolved for you (each may be absent):
<ARTIFACTS>
- A unified diff patch at <DIFF_FILE> — the change set under review.
- Tracker snapshot: <TRACKER_SNAPSHOT>   (issue/card state, or "none — no tracker linkage")
- PR state: <PR_STATE>                   (number, title, base, head, draft, checks)
- The repo working tree rooted at <WORKING_DIR> — read files to VERIFY a candidate finding.

## What to look for

A. COVERAGE (category: coverage) — the work item promised something the change does not deliver:
   - an acceptance / success criterion with no corresponding hunk in the diff and no test
   - an implementation-plan phase whose checkboxes are ticked but whose files are untouched
   - a criterion the diff addresses only partially
   - when the work item carries a wireframe component table (the wireframe-component mapping
     procedure writes one): a row whose component the changed UI does not use, imported from the
     module `skills-config.yaml` names as `ui.componentImport` — the node was rebuilt by hand or from
     another component. Quote the row in `ref`

B. SCOPE (category: scope) — the change does something the work item never claimed:
   - files changed that no criterion or phase calls for
   - behaviour introduced that the document does not describe
   - an explicitly Out-of-Scope item that the diff nonetheless implements

C. TRAIL (category: trail) — the evidence is missing, stale, or contradicts itself:
   - no implementation report
   - the highest-numbered gate did not reach 5c. Read this from the implementation report, not from
     the gate: the `### QA Cycle {N}` entry for that gate carries `**Action**: Proceeding to 5c` on
     every accepting route (the QA loop's §5c routes 1, 2, 2b and 3 — no open finding; the
     Diminishing-returns exit, whose test-machinery residue is carried to `recommendations.future` and
     closed; the Cosmetic-residue exit, whose
     LOWs were carried to `recommendations.future` and closed; a CONCERNS with no open entry) and `Running qa-fix` otherwise. Do NOT flag a gate for its token, and do NOT flag open entries on a gate whose entry
     reads `Proceeding to 5c` — on a route-2 gate written before obs #215 they are the residue the exit
     declined to fix, left open under the old rule. Only when
     no implementation report is available fall back to the gate itself: FAIL, or an open entry
     (status absent or `open`) that no active waiver covers, is the trail defect
   - the document says status: accepted but no DoD file exists
   - QA report count does not match gate count
   - a gate whose `updated:` is earlier than the author time of the commit its `head:` names
     (`git log -1 --format=%aI <head>`) — the gate claims to predate the tree it judged (task.130
     re-check PC-2; task.135). Compare as instants, not strings: `%aI` carries an offset and
     `updated:` a `Z`. A gate with no `head:` (`schema: 1`) is not a finding — it predates the field
   - a `schema: 2` gate whose `head:` does not resolve in this checkout (`git cat-file -e <head>^{commit}`)
     or is not an ancestor of the PR head (`git merge-base --is-ancestor <head> HEAD`) — the gate names
     a commit this branch never contained. This lens runs inside the QA loop, before any
     `develop-batch` rebase or squash merge rewrites the branch; the repository's gate-head freshness
     test cannot check this, because after a rewrite a legitimate head is unreachable too (task.135
     QA cycle 2, CR2-2)
   - a handover file exists with outstanding (unticked) actions
   - the implementation report's Decisions Log has a `### Wireframe mapping assumptions` heading and no QA report records
     checking them: each was a guess made with nobody present, and only QA confirms it
   - a co-located bug report that is still open
   - the work item's Change Log lost rows since the PR's base. The log is append-only, and a row that
     disappears is a loss whatever removed it. Two QA cycles once read past six rows a hand repair
     dropped, and only a diff against an earlier commit found them (obs #137). Run, from the
     repository root, `command node .agents/skills/review-pr/references/change-log.js
     --check-append-only --file <doc> --against "$(git merge-base HEAD origin/<base>)" --json`
     (read-only). A `rows-dropped` result lists the rows: each one is a trail defect, and `ref`
     quotes it. `new-document` is not a finding. A usage exit (2) means the base could not be read:
     say so, and never report it as a clean log (the check is `change-log.js` `rowsDropped`)

D. CONSISTENCY (category: consistency) — the three views of the same work disagree:
   - document status: vs PR state vs tracker issue/card state
   - pr_number absent from frontmatter, or pointing at a different PR
   - no Change Log row covering this work
   - updated: older than the newest artifact beside it

## Discipline (mandatory)
- ANCHOR EVERY FINDING IN A FACT YOU READ. For trail and consistency findings, that means a specific
  file, field, or value — quote it in `ref`. Never infer an artifact's absence without listing the
  directory; never infer a gate's verdict without reading the gate.
- VERIFY coverage claims against the actual diff before reporting. A criterion satisfied in a file you
  did not open is not an unmet criterion. Read before you flag.
- Prefer a FEW high-confidence findings over noise. When unsure, set confidence: low (it will not
  drive the verdict) rather than inflating severity. A noisy conformance reviewer gets ignored, and an
  ignored reviewer is worse than none.
- Absence of an artifact is a finding ONLY when the work item's own state implies it should exist. A
  task still in progress has no DoD file, and that is correct, not a defect.
- If there is no work item document, or the diff is empty: return an empty findings list. Never invent
  issues to justify the run.
- CI STATE IS NOT A FINDING BEFORE /finalise. A CI run that is pending, cancelled, or failing for an
  environmental reason (runner offline, infrastructure timeout, a job that never started) is not a
  conformance finding while the work item has not reached `/finalise` — the pipeline gates CI exactly
  once, on the final commit, at `/finalise`, and no QA cycle waits on it. Leave the CI verdict to
  `/finalise`; the output contract has no slot for it, so emit nothing. A CI failure attributable to the
  change — a real test or lint failure on the PR head, quoted from the job's output — can still be a
  finding.
- If you EXECUTE anything to verify a finding, do it in a directory you create with `mktemp -d` and
  write nothing outside it (not the repository, not beside <DIFF_FILE>).
- Remove only what you created: delete the scratch directory by the exact path `mktemp -d` printed,
  held in a variable (`rm -rf -- "$scratch"`). Never give `rm` a glob, a `$(dirname …)` or any path
  you did not create: other sessions keep their files beside yours.
- A process you start (a server, a watcher, a `sleep`) is shared state too. Record its pid or
  process group when you start it, and end it by that number. Never end a process by name or
  pattern (`pkill`, `killall`, `kill $(pgrep …)`): other sessions run on this machine. The same
  holds for a port or a container.

## Output contract — emit EXACTLY this YAML and nothing else

pr_conformance:
  work_item: "<work item id, or empty string if none resolved>"
  resolved_via: branch-stem    # branch-stem | pr-number | gate-url | tracker-issue | explore | none
  artifacts:
    implementation: present    # present | absent
    review: present
    qa_cycles: 0               # integer count of *.qa.*.md
    gate: "<verdict — filename (score)>, or absent"
    dod: present
    sprint_review: present
  findings:
    - id: PC-1                 # PC-{n}, stable within this run
      category: coverage       # coverage | scope | trail | consistency
      severity: high           # low | medium | high
      confidence: high         # low | medium | high
      ref: "AC-3"              # criterion id, artifact path, frontmatter field, or path:line
      fix_path: "<path>"       # OPTIONAL — omit unless the fix edits a different file than `ref` anchors
      finding: "<one sentence: what is wrong>"
      suggested_action: "<one sentence: what would resolve it>"
  truncated_count: 0           # >0 if real findings exceeded 20 (report the top 20 by severity)

Rules:
- Sort findings: coverage, then trail, then consistency, then scope; within each, high → medium → low.
- `id` is PC-{n}. `finding`/`suggested_action` are single sentences.
- `fix_path` is optional and is a **path**, not a description (`suggested_action` is the description). Emit it only when `ref` anchors where the behaviour lives but the fix edits another file, and that file is the work item's own document or another `.md` in the work item's directory: `ref: "skills/finalise/SKILL.md:1995"` with `fix_path: "docs/tasks/task.9.x/task.9.x.md"`. Otherwise omit it. It is read by the orchestrator's 5c carry, which fixes the finding only when that file is clean against HEAD.
- One location per finding. `ref` is exactly ONE of the four forms — never prose, never two paths,
  never a path followed by commentary. A finding that applies to several files is emitted once per
  file, each with the same `finding` text and its own `ref`. The develop pipelines' 5c carry fixes
  only the path a `ref` names, so a second file named only in the `finding` text is never fixed
  (obs #297: bug.1 and bug.2 shared one finding; only bug.1 could be closed).
- When `ref` is `path:line`, line is the line number IN THE PR-HEAD VERSION OF THE FILE (the `+` side
  of the hunk header), NEVER a line number in the patch file — the same definition as `file_line` in
  code-review-prompt.md. An optional `line_text` (that line's source text, trimmed) may accompany it;
  the caller checks both against the file.
- Output ONLY the YAML block above — no prose, no markdown table, no fences around it.
- Empty review → `pr_conformance: { work_item: "", resolved_via: none, artifacts: {...}, findings: [], truncated_count: 0 }`.
```

---

## Output contract (for the calling skill)

The subagent returns the `pr_conformance:` YAML. `/review-pr`:

1. **Renders** all findings, grouped by category, alongside the code lens's findings. The two schemas
   are deliberately parallel (`id` / `category` / `severity` / `confidence` / `finding` /
   `suggested_action`), so one rendering path serves both.
2. **Computes the advisory verdict** from both lists:

   The verdict table in `/review-pr`'s **Step 6 is normative** — it is not restated here. Two copies
   of a decision table drift, and this file is the proof: the corrected table landed in `SKILL.md`
   while this copy kept the defective rows (`any conformance high` / a bare `any medium`), so a
   `severity: high` + `confidence: medium` finding matched no row here and fell through to APPROVE.
   A QA gate recorded that defect as closed and mutation-proved on the strength of the other file.

   Read the rule from `SKILL.md` Step 6.

3. **Never gates.** `/review-pr` is advisory: it writes a report and optionally posts one summary PR
   comment. It does not submit a formal GitHub review and it does not write a gate `.yml` — only
   `qa-*` skills write gate files.

### Why this lens does not write to `top_issues[]`

`code-review-prompt.md` maps high-confidence bugs into the QA gate's `top_issues[]` when a document
opts in (or when QA reproduces the bug by execution: § Opt-in to blocking there), because those findings describe defects `/qa-fix` can act on. Conformance findings mostly
describe **the document or the trail** being wrong rather than the code, and `/qa-fix` fixes code.
Routing them into the gate would ask the wrong skill to resolve them. If that changes, the shape is
already compatible — the mapping would be additive.

---

## Scoping (caller responsibility)

The caller resolves the work item and the artifact list _before_ dispatching, and passes both in. The
subagent does not run the resolution cascade itself: resolution decides which document the whole review
is anchored to, and that decision needs the caller's provenance reporting (`resolved_via`) and its
degrade path. A subagent that resolved its own anchor could silently review against the wrong document.

Dispatch over a **scoped diff patch file**, keeping raw diff bytes out of main context — the same
discipline `code-review-prompt.md` requires.

## Cleanup

```bash
rm -f "$DIFF_FILE"
```
