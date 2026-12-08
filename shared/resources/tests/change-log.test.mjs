// change-log.test.mjs — the document Change Log engine
//
// Each block below guards a defect class that was live before the engine was
// extracted from jira-sync.js, or that the extraction made newly reachable:
//
//   A — H3 headings.       `/^## Change Log/m` could not see the `### Change Log`
//                          that the epic and story templates emit, so a SECOND
//                          block was inserted at the top of the body.
//   B — block extent.      An H3 log ran to the next H2 and swallowed its siblings.
//   C — frontmatter.       A `description:` block scalar quoting `## Change Log`
//                          captured the insertion point (ported from
//                          jira-sync-publishing-fidelity.test.mjs).
//   D — legacy migration.  Two marker pairs, 2-column rows, dual-synced documents.
//   E — insertion anchors. "Before the first ##" put a log above the Epic Goal.
//   F — fenced examples.   A marker pair or heading inside a ``` block is a picture
//                          of a Change Log, not one. Documentation about this
//                          module is full of them.
//   G — bumpUpdated.       `updated` moves, `created` does not.

import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const CL = require("../change-log.js");

const ENTRY = {
  date: "2026-08-12",
  version: "",
  description: "Review passed",
  author: "review-epic",
};

// ---------------------------------------------------------------------------
// A — H3 headings are found and preserved
// ---------------------------------------------------------------------------

test("A: an H3 Change Log under a parent heading is updated in place, not duplicated", () => {
  const doc = [
    "# [Epic 3] Runbook wrappers",
    "",
    "## Epic Goal",
    "",
    "Ship the wrappers.",
    "",
    "## Notes & Updates",
    "",
    "### Change Log",
    "",
    "| Date | Version | Description | Author |",
    "|------|---------|-------------|--------|",
    "| 2026-05-11 | 1.0 | Initial draft | create-epic |",
    "",
    "### Open Questions",
    "",
    "- [ ] Who owns the satellites?",
    "",
  ].join("\n");

  const out = CL.upsertChangeLog(doc, ENTRY, { docType: "epic" });

  assert.equal(
    out.match(/^#{2,3} Change Log$/gm).length,
    1,
    "must not add a second Change Log",
  );
  assert.match(out, /^### Change Log$/m, "heading level must be preserved");
  assert.ok(
    out.indexOf("## Epic Goal") < out.indexOf("Change Log"),
    "must not be inserted above Epic Goal",
  );
  assert.match(out, /^### Open Questions$/m, "sibling subsection must survive");
  assert.match(out, /\| 2026-05-11 \| 1\.0 \| Initial draft \| create-epic \|/);
  assert.match(out, /\| 2026-08-12 \|  \| Review passed \| review-epic \|/);
});

test("A: a numbered heading is found and its level preserved", () => {
  const doc = ["# PRD", "", "### 1.5 Change Log", "", "No rows yet.", ""].join(
    "\n",
  );
  const out = CL.upsertChangeLog(doc, ENTRY, { docType: "prd" });

  assert.match(out, /^### Change Log$/m);
  assert.equal(out.match(/Change Log/g).length, 1);
});

test("A: an H2 log stays H2", () => {
  const doc = [
    "# Task",
    "",
    "## Change Log",
    "",
    "| Date | Version | Description | Author |",
    "|------|---------|-------------|--------|",
    "| 2026-05-11 | 1.0 | Initial draft | create-task |",
    "",
  ].join("\n");

  const out = CL.upsertChangeLog(doc, ENTRY, { docType: "task" });
  assert.match(out, /^## Change Log$/m);
  assert.doesNotMatch(out, /^### Change Log$/m);
});

test("A: 'Change Log Format' is not a Change Log heading", () => {
  const doc = ["# Doc", "", "## Change Log Format", "", "Prose.", ""].join(
    "\n",
  );
  assert.equal(CL.findChangeLog(doc), null);
});

// ---------------------------------------------------------------------------
// B — block extent stops at the same or shallower heading
// ---------------------------------------------------------------------------

test("B: an H3 log ends at the next H3, not the next H2", () => {
  const doc = [
    "## Notes & Updates",
    "",
    "### Change Log",
    "",
    "| 2026-05-11 |  | Initial | create-epic |",
    "",
    "### Sibling",
    "",
    "Kept.",
    "",
    "## Later H2",
    "",
    "Also kept.",
    "",
  ].join("\n");

  const found = CL.findChangeLog(doc);
  assert.equal(found.level, 3);
  assert.ok(
    doc.slice(found.start, found.end).indexOf("### Sibling") === -1,
    "block must not extend into the sibling subsection",
  );

  const out = CL.upsertChangeLog(doc, ENTRY, { docType: "epic" });
  assert.match(out, /^### Sibling$/m);
  assert.match(out, /^## Later H2$/m);
  assert.match(out, /Also kept\./);
});

// ---------------------------------------------------------------------------
// C — frontmatter is never the insertion point
// ---------------------------------------------------------------------------

test("C: a heading name quoted in frontmatter does not capture the changelog", () => {
  // The live shape: a `description:` value that mentions a heading. Before the
  // fix, `/^## /m` matched INSIDE the frontmatter block and the changelog was
  // written there — and the file still parsed as valid YAML, so nothing failed.
  const doc = [
    "---",
    "id: task.99",
    "description: >-",
    "  This card explains why",
    "  ## Change Log",
    "  matters to reviewers.",
    "---",
    "",
    "# Task 99",
    "",
    "## Progress Tracking",
    "",
    "- [ ] Phase 1",
    "",
  ].join("\n");

  const out = CL.upsertChangeLog(doc, ENTRY, { docType: "task" });
  const fmEnd = out.indexOf("\n---", 3);
  assert.ok(
    out.indexOf(CL.CL_START) > fmEnd,
    "changelog must land in the body, never inside frontmatter",
  );
  assert.match(out, /^description: >-$/m, "frontmatter must be intact");
});

// ---------------------------------------------------------------------------
// D — legacy marker pairs migrate in place
// ---------------------------------------------------------------------------

const legacyDoc = (start, end) =>
  [
    "# Story",
    "",
    start,
    "## Change Log",
    "",
    "| Date (UTC) | Change |",
    "|------------|--------|",
    "| 2026-04-28 09:40 | Initial Jira story created |",
    end,
    "",
    "## Dev Agent Record",
    "",
  ].join("\n");

test("D: a legacy jira-sync block is migrated in place, rows widened, no duplication", () => {
  const doc = legacyDoc(
    "<!-- jira-sync-changelog-start -->",
    "<!-- jira-sync-changelog-end -->",
  );
  const out = CL.upsertChangeLog(doc, ENTRY, { docType: "story" });

  assert.equal(out.match(/Change Log/g).length, 1, "exactly one Change Log");
  assert.ok(
    !out.includes("jira-sync-changelog-start"),
    "legacy marker removed",
  );
  assert.match(out, /<!-- change-log-start -->/);
  assert.match(
    out,
    /\| 2026-04-28 \|  \| Initial Jira story created \| sync-jira-story \|/,
    "row widened to 4 columns, HH:MM dropped, author inferred",
  );
});

test("D: a legacy github-sync block migrates the same way", () => {
  const doc = legacyDoc(
    "<!-- github-sync-changelog-start -->",
    "<!-- github-sync-changelog-end -->",
  );
  const out = CL.upsertChangeLog(doc, ENTRY, { docType: "story" });

  assert.match(
    out,
    /\| 2026-04-28 \|  \| Initial Jira story created \| sync-github-story \|/,
  );
  assert.ok(!out.includes("github-sync-changelog-start"));
});

// Parameterised over BOTH document orderings. Testing only one is what let
// TASK-42-BUG-2 through: `findChangeLog` selected by LEGACY_MARKER_PAIRS array
// order rather than document position, so with github first, the github block was
// never examined and both blocks survived — while this test, built jira-first,
// stayed green.
const JIRA_BLOCK = [
  "<!-- jira-sync-changelog-start -->",
  "## Change Log",
  "",
  "| 2026-04-28 09:40 | Jira story created |",
  "<!-- jira-sync-changelog-end -->",
];
const GITHUB_BLOCK = [
  "<!-- github-sync-changelog-start -->",
  "## Change Log",
  "",
  "| 2026-03-01 12:00 | GitHub issue created |",
  "<!-- github-sync-changelog-end -->",
];

for (const [label, first, second] of [
  ["jira first", JIRA_BLOCK, GITHUB_BLOCK],
  ["github first", GITHUB_BLOCK, JIRA_BLOCK],
]) {
  test(`D: BOTH legacy pairs collapse to one block, rows in date order (${label})`, () => {
    const doc = [
      "# Story",
      "",
      ...first,
      "",
      "## Middle Section",
      "",
      ...second,
      "",
      "## Dev Agent Record",
      "",
    ].join("\n");

    const out = CL.upsertChangeLog(doc, ENTRY, { docType: "story" });

    assert.equal(
      out.match(/^#{2,3} Change Log$/gm).length,
      1,
      "collapses to exactly one block",
    );
    assert.ok(
      !out.includes("github-sync-changelog-start"),
      "github markers gone",
    );
    assert.ok(!out.includes("jira-sync-changelog-start"), "jira markers gone");
    assert.ok(
      out.indexOf("GitHub issue created") < out.indexOf("Jira story created"),
      "merged rows ordered by date (2026-03-01 before 2026-04-28)",
    );
    assert.match(
      out,
      /\| 2026-03-01 \|  \| GitHub issue created \| sync-github-story \|/,
      "github row widened with inferred author",
    );
    assert.match(
      out,
      /\| 2026-04-28 \|  \| Jira story created \| sync-jira-story \|/,
      "jira row widened with inferred author",
    );
    assert.match(out, /^## Middle Section$/m, "unrelated section survives");
    assert.match(out, /^## Dev Agent Record$/m, "anchor section survives");
  });
}

test("D: an already-canonical 4-column row is never rewritten", () => {
  const row = "| 2026-05-11 | 1.0 | Initial draft | create-story |";
  assert.equal(
    CL.migrateLegacyEntries([row], {
      legacyAuthor: "sync-jira",
      docType: "story",
    })[0],
    row,
  );
});

// ---------------------------------------------------------------------------
// E — insertion anchors
// ---------------------------------------------------------------------------

for (const [docType, anchor] of [
  ["story", "## Dev Agent Record"],
  ["task", "## Progress Tracking"],
  ["epic", "## Notes & Updates"],
]) {
  test(`E: a ${docType} with no log gets one before ${anchor}`, () => {
    const doc = [
      "# Doc",
      "",
      "## Overview",
      "",
      "Body text.",
      "",
      anchor,
      "",
      "Tail.",
      "",
    ].join("\n");

    const out = CL.upsertChangeLog(doc, ENTRY, { docType });

    assert.ok(
      out.indexOf(CL.CL_START) < out.indexOf(anchor),
      "inserted before the anchor",
    );
    assert.ok(
      out.indexOf("## Overview") < out.indexOf(CL.CL_START),
      "NOT inserted at the top of the body",
    );
  });
}

test("E: an unknown docType appends at end of document", () => {
  const doc = ["# Doc", "", "## Overview", "", "Body.", ""].join("\n");
  const out = CL.upsertChangeLog(doc, ENTRY, {});

  assert.ok(
    out.indexOf("## Overview") < out.indexOf(CL.CL_START),
    "never inserted before the first ## — that is the defect being removed",
  );
  assert.ok(out.trimEnd().endsWith(CL.CL_END));
});

test("E: a missing anchor falls back to EOF rather than guessing", () => {
  const doc = [
    "# Story",
    "",
    "## Overview",
    "",
    "No Dev Agent Record here.",
    "",
  ].join("\n");
  const out = CL.upsertChangeLog(doc, ENTRY, { docType: "story" });
  assert.ok(out.trimEnd().endsWith(CL.CL_END));
});

test("E: existing rows are never reordered or rewritten", () => {
  const doc = [
    "## Change Log",
    "",
    "| Date | Version | Description | Author |",
    "|------|---------|-------------|--------|",
    "| 2026-05-11 | 1.0 | Initial draft | create-task |",
    "| 2026-01-02 | 1.1 | Out of order on purpose | review-task |",
    "",
  ].join("\n");

  const out = CL.upsertChangeLog(doc, ENTRY, { docType: "task" });
  const rows = out.split("\n").filter((l) => CL.isEntryRow(l));

  assert.match(rows[0], /Initial draft/);
  assert.match(rows[1], /Out of order on purpose/);
  assert.match(rows[2], /Review passed/, "new row appended last");
});

// ---------------------------------------------------------------------------
// F — fenced examples are not Change Logs
// ---------------------------------------------------------------------------

test("F: a fenced heading is ignored and the samples are left byte-identical", () => {
  const sample = [
    "```markdown",
    "## Change Log",
    "",
    "| Date | Version | Description | Author |",
    "|------|---------|-------------|--------|",
    "| 2026-05-11 | 1.0 | Initial draft | create-story |",
    "```",
  ].join("\n");

  const doc = [
    "# Task 42",
    "",
    "## Technical Background",
    "",
    "Target shape:",
    "",
    sample,
    "",
    "## Progress Tracking",
    "",
    "- [ ] Phase 1",
    "",
  ].join("\n");

  assert.equal(
    CL.findChangeLog(doc),
    null,
    "a fenced heading is not a section",
  );

  const out = CL.upsertChangeLog(doc, ENTRY, { docType: "task" });
  assert.ok(
    out.includes(sample),
    "the fenced sample must survive byte-identical",
  );
  assert.ok(
    out.indexOf(CL.CL_START) < out.indexOf("## Progress Tracking"),
    "the real block goes at the task anchor",
  );
});

test("F: a fenced LEGACY marker pair is not migrated", () => {
  // This is the shape that actually fires: task.42's own §3 carries a complete
  // fenced jira-sync block. The marker path is checked before the heading path,
  // so filtering only headings would leave this wide open.
  const sample = [
    "```markdown",
    "<!-- jira-sync-changelog-start -->",
    "## Change Log",
    "",
    "| Date (UTC) | Change |",
    "|------------|--------|",
    "| 2026-04-28 09:40 | Initial Jira story created |",
    "<!-- jira-sync-changelog-end -->",
    "```",
  ].join("\n");

  const doc = [
    "# Task 42",
    "",
    "## Background",
    "",
    sample,
    "",
    "## Progress Tracking",
    "",
  ].join("\n");

  assert.equal(CL.findChangeLog(doc), null);

  const out = CL.upsertChangeLog(doc, ENTRY, { docType: "task" });
  assert.ok(out.includes(sample), "fenced legacy sample untouched");
  assert.ok(
    out.includes("| 2026-04-28 09:40 | Initial Jira story created |"),
    "the illustrative row must NOT be widened",
  );
});

test("F: a fenced NEW marker pair is ignored too", () => {
  const sample = [
    "```markdown",
    "<!-- change-log-start -->",
    "## Change Log",
    "",
    "| 2026-05-11 | 1.0 | Initial draft | create-story |",
    "<!-- change-log-end -->",
    "```",
  ].join("\n");

  const doc = [
    "# Spec",
    "",
    "## Example",
    "",
    sample,
    "",
    "## Progress Tracking",
    "",
  ].join("\n");

  assert.equal(CL.findChangeLog(doc), null);
  const out = CL.upsertChangeLog(doc, ENTRY, { docType: "task" });
  assert.ok(out.includes(sample));
});

test("F: a ~~~ fence is respected the same as a backtick fence", () => {
  const doc = [
    "# Doc",
    "",
    "~~~markdown",
    "## Change Log",
    "~~~",
    "",
    "## Progress Tracking",
    "",
  ].join("\n");

  assert.equal(CL.findChangeLog(doc), null);
});

test("F: a fenced example AND a real log — only the real one is updated", () => {
  const sample = [
    "```markdown",
    "## Change Log",
    "",
    "| 2020-01-01 |  | Example | x |",
    "```",
  ].join("\n");

  const doc = [
    "# Task",
    "",
    "## Background",
    "",
    sample,
    "",
    "## Change Log",
    "",
    "| Date | Version | Description | Author |",
    "|------|---------|-------------|--------|",
    "| 2026-05-11 | 1.0 | Initial draft | create-task |",
    "",
  ].join("\n");

  const out = CL.upsertChangeLog(doc, ENTRY, { docType: "task" });

  assert.ok(out.includes(sample), "fenced example untouched");
  assert.ok(
    !out.includes("| 2020-01-01 |  | Example | x |\n| 2026-08-12"),
    "new row must not be appended into the example",
  );
  assert.match(out, /\| 2026-05-11 \| 1\.0 \| Initial draft \| create-task \|/);
  assert.match(out, /\| 2026-08-12 \|  \| Review passed \| review-epic \|/);
});

test("F: a longer fence is not closed by a shorter one inside it", () => {
  const doc = [
    "# Doc",
    "",
    "````markdown",
    "```",
    "## Change Log",
    "```",
    "````",
    "",
    "## Progress Tracking",
    "",
  ].join("\n");

  assert.equal(
    CL.findChangeLog(doc),
    null,
    "the inner ``` must not close the outer ````",
  );
});

test("F: fencedRanges reports nothing for a document with no fences", () => {
  assert.deepEqual(CL.fencedRanges("# Doc\n\nJust prose.\n"), []);
});

test("F: fencedRanges finds a fence in a CRLF document, with the same offsets the LF lines imply", () => {
  // Found by task.131's markdown-structure probe: `(.*)$` cannot match the `\r`
  // a CRLF line keeps after split("\n") — `.` excludes line terminators — so no
  // fence was ever detected in a CRLF document. report-lint then read a fenced
  // `## Issues Log` as the real section (a missing section passed) and a quoted
  // report as a second H1 + header block (a valid report was refused).
  const lf = ["# Doc", "", "```", "## Change Log", "```", "", "tail"].join(
    "\n",
  );
  const crlf = lf.replace(/\n/g, "\r\n");
  const ranges = CL.fencedRanges(crlf);
  assert.equal(ranges.length, 1, "one fenced block in the CRLF document");
  const [a, b] = ranges[0];
  assert.equal(
    crlf.slice(a, a + 3),
    "```",
    "the range starts at the opening fence",
  );
  assert.ok(
    crlf.slice(a, b).includes("## Change Log"),
    "the fenced heading is inside the range",
  );
  assert.equal(
    crlf.slice(b).startsWith("\r\ntail") || crlf.slice(b).startsWith("tail"),
    true,
    "the range ends after the closing fence line, before the prose that follows",
  );
});

test("F: markers NAMED in inline code spans are not a marker block", () => {
  // Found by running the engine against task.42's own document: the Phase 2
  // checklist names both markers in backticks, and unguarded that pair reads as a
  // complete block — so the whole bullet was replaced by a generated table.
  const bullet =
    "- [ ] Create `change-log.js` with `CL_START`/`CL_END` = `<!-- change-log-start -->` /\n" +
    "      `<!-- change-log-end -->` plus a `LEGACY_MARKER_PAIRS` table";

  const doc = [
    "# Task 42",
    "",
    "## Implementation Plan",
    "",
    bullet,
    "",
    "## Progress Tracking",
    "",
  ].join("\n");

  assert.equal(
    CL.findChangeLog(doc),
    null,
    "inline-code mentions are not a block",
  );

  const out = CL.upsertChangeLog(doc, ENTRY, { docType: "task" });
  assert.ok(
    out.includes(bullet),
    "the checklist bullet must survive byte-identical",
  );
  assert.ok(
    out.indexOf(CL.CL_START + "\n## Change Log") <
      out.indexOf("## Progress Tracking"),
    "the real block still goes at the task anchor",
  );
});

test("F: a real unbackticked marker beside inline-code mentions is still found", () => {
  // The guard must not over-reach: prose naming the markers, followed by a genuine
  // block, must still resolve to the genuine block.
  const doc = [
    "# Doc",
    "",
    "The markers are `<!-- change-log-start -->` and `<!-- change-log-end -->`.",
    "",
    "<!-- change-log-start -->",
    "## Change Log",
    "",
    "| Date | Version | Description | Author |",
    "|------|---------|-------------|--------|",
    "| 2026-05-11 | 1.0 | Initial draft | create-task |",
    "<!-- change-log-end -->",
    "",
  ].join("\n");

  const found = CL.findChangeLog(doc);
  assert.ok(found, "the genuine block must be found");
  assert.ok(
    doc
      .slice(found.start)
      .startsWith("<!-- change-log-start -->\n## Change Log"),
    "found the real block, not the prose mention",
  );

  const out = CL.upsertChangeLog(doc, ENTRY, { docType: "task" });
  assert.match(
    out,
    /The markers are `<!-- change-log-start -->` and/,
    "prose intact",
  );
  assert.equal(CL.extractEntries(out).length, 2);
});

test("F: inlineCodeRanges pairs equal-length backtick runs only", () => {
  const ranges = CL.inlineCodeRanges("a `one` b ``two`` c");
  assert.equal(ranges.length, 2);
});

test("F: a fenced heading INSIDE the Change Log does not end the block (TASK-42-BUG-1)", () => {
  // The start-scan was guarded but the end-scan was not, so the block ended at a
  // fenced `##`. On rewrite that consumed the opening fence, left an orphaned
  // closing fence (mis-pairing every later fence in the file), and stranded the
  // rows below it OUTSIDE the log, where the next write would not carry them.
  const doc = [
    "# Doc",
    "",
    "## Change Log",
    "",
    "| Date | Version | Description | Author |",
    "|------|---------|-------------|--------|",
    "| 2026-01-01 | 1.0 | First | create-task |",
    "",
    "```markdown",
    "## Example heading in a fence",
    "```",
    "",
    "| 2026-02-02 |  | Second | qa-task |",
    "",
  ].join("\n");

  assert.equal(
    CL.extractEntries(doc).length,
    2,
    "both rows are inside the block",
  );

  const out = CL.upsertChangeLog(doc, ENTRY, { docType: "task" });

  assert.equal(
    CL.extractEntries(out).length,
    3,
    "both rows survive, plus the new one",
  );
  assert.match(
    out,
    /\| 2026-02-02 \|  \| Second \| qa-task \|/,
    "row not stranded",
  );
  assert.equal(
    (out.match(/^```/gm) || []).length % 2,
    0,
    "fences stay balanced — no orphaned closing fence",
  );
  // The fence is carried through (bug.13 — non-row content inside the section
  // is preserved, not dropped) and it stays a fence: the heading line is still
  // fenced on both sides, so a re-read does not see a heading there.
  assert.match(
    out,
    /^```markdown\n## Example heading in a fence\n```$/m,
    "the fenced heading is preserved inside its fence",
  );
  const headingAt = out.indexOf("## Example heading in a fence");
  assert.ok(
    CL.insideProtected(CL.protectedRanges(out), headingAt),
    "the fenced line is not promoted to a real heading",
  );

  // Until bug.13 the comment here read "residual, and correct: non-row content
  // that sits INSIDE the section is not preserved". It was residual; it was not
  // correct. The defect this test was written for — the block ENDING at the
  // fence, stranding the rows below it and orphaning the closing fence — is
  // still what the extractEntries / balanced-fence assertions above guard.
});

test("F: an H3 log with a fenced heading inside still ends at the next real sibling", () => {
  const doc = [
    "## Notes & Updates",
    "",
    "### Change Log",
    "",
    "| 2026-01-01 |  | First | create-epic |",
    "",
    "```markdown",
    "### Fenced sibling",
    "```",
    "",
    "| 2026-02-02 |  | Second | review-epic |",
    "",
    "### Real Sibling",
    "",
    "Kept.",
    "",
  ].join("\n");

  assert.equal(CL.extractEntries(doc).length, 2);
  const out = CL.upsertChangeLog(doc, ENTRY, { docType: "epic" });
  assert.equal(CL.extractEntries(out).length, 3);
  assert.match(out, /^### Real Sibling$/m);
  assert.match(out, /Kept\./);
  assert.match(out, /^### Change Log$/m, "level preserved");
});

// A partially-migrated document: one block still legacy, one already current.
// Reachable during the task.43-45 rollout, when fourteen vendored copies of the
// engine may be of different vintages. Sweeping only the legacy pairs left the
// current block standing, so the document kept two Change Logs (TASK-42-BUG-3).
const CURRENT_BLOCK = [
  "<!-- change-log-start -->",
  "## Change Log",
  "",
  "| Date | Version | Description | Author |",
  "|------|---------|-------------|--------|",
  "| 2026-05-05 | 1.0 | Current row | create-story |",
  "<!-- change-log-end -->",
];

for (const [label, first, second] of [
  ["legacy first", JIRA_BLOCK, CURRENT_BLOCK],
  ["current first", CURRENT_BLOCK, JIRA_BLOCK],
]) {
  test(`D: a legacy block beside a CURRENT block collapses to one (${label}) — TASK-42-BUG-3`, () => {
    const doc = [
      "# Story",
      "",
      ...first,
      "",
      "## Middle",
      "",
      ...second,
      "",
      "## Dev Agent Record",
      "",
    ].join("\n");

    const out = CL.upsertChangeLog(doc, ENTRY, { docType: "story" });

    assert.equal(
      out.match(/^#{2,3} Change Log$/gm).length,
      1,
      "exactly one Change Log",
    );
    assert.equal(
      (out.match(/<!-- change-log-start -->/g) || []).length,
      1,
      "exactly one opening marker",
    );
    assert.ok(
      !out.includes("jira-sync-changelog-start"),
      "legacy markers gone",
    );
    assert.equal(CL.extractEntries(out).length, 3, "all rows preserved");
    assert.match(out, /Jira story created/, "legacy row kept");
    assert.match(out, /Current row/, "already-canonical row kept");
    assert.match(out, /^## Middle$/m, "unrelated section survives");
  });
}

test("D: collapsing a block leaves no more than one blank line at the seam", () => {
  const doc = [
    "# Story",
    "",
    ...CURRENT_BLOCK,
    "",
    "## Middle",
    "",
    ...JIRA_BLOCK,
    "",
    "## Dev Agent Record",
    "",
  ].join("\n");

  const out = CL.upsertChangeLog(doc, ENTRY, { docType: "story" });
  assert.doesNotMatch(
    out,
    /\n{3,}/,
    "no run of 3+ newlines anywhere in the output",
  );
});

test("D: a 3-cell legacy row keeps all of its text", () => {
  // Neither legacy writer emitted 3 cells, so this only arises from a hand edit.
  // Widening must not silently drop the third cell.
  const [row] = CL.migrateLegacyEntries(["| 2026-01-01 | Desc | Extra |"], {
    legacyAuthor: "sync-jira",
    docType: "task",
  });
  assert.match(row, /Desc/);
  assert.match(row, /Extra/, "the third cell must not be dropped");
});

// ---------------------------------------------------------------------------
// G — bumpUpdated
// ---------------------------------------------------------------------------

test("G: bumpUpdated sets updated and leaves created alone", () => {
  const doc = [
    "---",
    "id: task.42",
    "created: 2026-01-01",
    "updated: 2026-01-01",
    "---",
    "",
    "# Task",
    "",
  ].join("\n");

  const out = CL.bumpUpdated(doc, "2026-08-12");
  assert.match(out, /^updated: 2026-08-12$/m);
  assert.match(out, /^created: 2026-01-01$/m, "created must not move");
});

test("G: bumpUpdated adds the key after created when absent", () => {
  const doc = [
    "---",
    "id: task.42",
    "created: 2026-01-01",
    "---",
    "",
    "# Task",
    "",
  ].join("\n");
  const out = CL.bumpUpdated(doc, "2026-08-12");
  assert.match(out, /^created: 2026-01-01\nupdated: 2026-08-12$/m);
});

test("G: bumpUpdated leaves a document with no frontmatter unchanged", () => {
  const doc = "# Task\n\nNo frontmatter.\n";
  assert.equal(CL.bumpUpdated(doc, "2026-08-12"), doc);
});

test("G: bumpUpdated does not touch an `updated:` that appears in the body", () => {
  const doc = [
    "---",
    "id: t",
    "updated: 2026-01-01",
    "---",
    "",
    "updated: not-frontmatter",
    "",
  ].join("\n");
  const out = CL.bumpUpdated(doc, "2026-08-12");
  assert.match(out, /^updated: not-frontmatter$/m, "body line untouched");
  assert.equal(out.match(/updated: 2026-08-12/g).length, 1);
});

// ---------------------------------------------------------------------------
// Round-trip / formatting
// ---------------------------------------------------------------------------

test("fmtEntry emits four cells with a blank version by default", () => {
  assert.equal(
    CL.fmtEntry({
      date: "2026-08-12",
      description: "Thing happened",
      author: "finalise",
    }),
    "| 2026-08-12 |  | Thing happened | finalise |",
  );
});

test("extractEntries reads back exactly what upsertChangeLog wrote", () => {
  let doc = "# Task\n\n## Progress Tracking\n\n- [ ] Phase 1\n";
  doc = CL.upsertChangeLog(
    doc,
    { date: "2026-01-01", description: "One", author: "a" },
    {
      docType: "task",
    },
  );
  doc = CL.upsertChangeLog(
    doc,
    { date: "2026-02-02", description: "Two", author: "b" },
    {
      docType: "task",
    },
  );

  const entries = CL.extractEntries(doc);
  assert.equal(entries.length, 2);
  assert.match(entries[0], /One/);
  assert.match(entries[1], /Two/);
});

test("an unrelated four-column body table is not absorbed into the log", () => {
  const doc = [
    "# Task",
    "",
    "## Files Summary",
    "",
    "| File | Type | Owner | Notes |",
    "|------|------|-------|-------|",
    "| a.js | src  | me    | none  |",
    "",
    "## Progress Tracking",
    "",
  ].join("\n");

  const out = CL.upsertChangeLog(doc, ENTRY, { docType: "task" });
  assert.match(out, /\| a\.js \| src  \| me    \| none  \|/, "table untouched");
  assert.equal(
    CL.extractEntries(out).length,
    1,
    "only the new row is an entry",
  );
});

// ---------------------------------------------------------------------------
// H — narrowed tracker-sync rules (task.45)
// ---------------------------------------------------------------------------
// The policy lives in `jira-sync.js`'s `buildChangeLogEntries`; the guarantee it
// buys lives here. The property under test throughout is that a sync which
// changes nothing writes nothing — including markers. Migration is a side effect
// of writing a row, so "no row" and "no rewrite" are the same statement.

const JS = require("../jira-sync.js");

const syncArgs = (over = {}) => ({
  created: false,
  issueKey: "PROJ-42",
  statusOutcome: null,
  author: "sync-jira-task",
  docNoun: "task",
  date: "2026-08-13",
  ...over,
});

test("H: a body-only sync writes no row", () => {
  // The single most important case. `transitioned: false` covers no-target,
  // already-in-target and no-available-transition alike — none is an event.
  const entries = JS.buildChangeLogEntries(
    syncArgs({ statusOutcome: { transitioned: false, reason: "no-target" } }),
  );
  assert.deepEqual(entries, [], "a body/summary/label update must earn no row");
});

test("H: issue creation writes exactly one row", () => {
  const entries = JS.buildChangeLogEntries(syncArgs({ created: true }));
  assert.equal(entries.length, 1);
  assert.equal(entries[0].description, "Jira task created (PROJ-42)");
  assert.equal(entries[0].author, "sync-jira-task");
  assert.equal(entries[0].version, undefined, "sync rows never bump Version");
});

test("H: a status transition writes exactly one row naming the landed status", () => {
  const entries = JS.buildChangeLogEntries(
    syncArgs({ statusOutcome: { transitioned: true, to: "In Progress" } }),
  );
  assert.equal(entries.length, 1);
  assert.equal(entries[0].description, "Status → In Progress");
});

test("H: create + transition in one run writes both rows, creation first", () => {
  const entries = JS.buildChangeLogEntries(
    syncArgs({
      created: true,
      statusOutcome: { transitioned: true, to: "To Do" },
    }),
  );
  assert.equal(entries.length, 2);
  assert.match(entries[0].description, /created/);
  assert.match(entries[1].description, /Status →/);
});

test("H: a transition with no reported destination still writes a row, naming the transition", () => {
  // This test previously asserted NO row, which traded a wrong value for a missing
  // one. `transitioned: true` means the card moved; only the destination NAME is
  // unknown. Dropping the row loses a real event irrecoverably, so the row is
  // written and says exactly what is known.
  const entries = JS.buildChangeLogEntries(
    syncArgs({
      statusOutcome: { transitioned: true, to: null, via: "Start Progress" },
    }),
  );
  assert.equal(entries.length, 1);
  assert.equal(entries[0].description, 'Status changed via "Start Progress"');
  assert.doesNotMatch(
    entries[0].description,
    /Status → /,
    "must not claim a landed status it was never given",
  );
});

test("H: a transition with neither destination nor transition name degrades to a bare row", () => {
  const entries = JS.buildChangeLogEntries(
    syncArgs({ statusOutcome: { transitioned: true } }),
  );
  assert.equal(entries.length, 1);
  assert.equal(entries[0].description, "Status changed");
  assert.doesNotMatch(entries[0].description, /undefined|null/);
});

test("H: the ladder walker's `landed` field is honoured when `to` is absent", () => {
  // `walkLadder` reports its destination as `landed`, not `to`. Reading only `to`
  // would silently drop every multi-hop walk's row if the walker were ever wired
  // into syncDocumentStatus.
  const entries = JS.buildChangeLogEntries(
    syncArgs({ statusOutcome: { transitioned: true, landed: "In Review" } }),
  );
  assert.equal(entries.length, 1);
  assert.equal(entries[0].description, "Status → In Review");
});

test("H: a landed status is preferred over the transition name", () => {
  const entries = JS.buildChangeLogEntries(
    syncArgs({
      statusOutcome: {
        transitioned: true,
        to: "In Progress",
        via: "Start Progress",
      },
    }),
  );
  assert.equal(entries[0].description, "Status → In Progress");
});

test("H: migration does not fire when nothing else is being written", () => {
  // Guards the no-op fast path. If this fails, every sync rewrites every
  // document — the exact defect `37bcf3f` fixed for hashBody, reintroduced via
  // markers. The mechanism is structural: migration lives inside upsertChangeLog,
  // so an empty entry list means the document is never passed through it.
  const legacy = [
    "---",
    "id: task.1",
    "---",
    "",
    "# Task",
    "",
    "<!-- jira-sync-changelog-start -->",
    "## Change Log",
    "",
    "| Date (UTC) | Change |",
    "|------------|--------|",
    "| 2026-01-01 09:00 | Initial Jira task created |",
    "<!-- jira-sync-changelog-end -->",
    "",
    "## Progress Tracking",
    "",
  ].join("\n");

  const entries = JS.buildChangeLogEntries(syncArgs());
  assert.deepEqual(entries, [], "precondition: a no-op sync earns no entries");

  // Simulate the caller loop faithfully: no entries means no call at all.
  let out = legacy;
  for (const e of entries)
    out = CL.upsertChangeLog(out, e, { docType: "task" });

  assert.equal(out, legacy, "a no-op sync must leave the file byte-identical");
  assert.match(
    out,
    /jira-sync-changelog-start/,
    "legacy markers survive untouched",
  );
});

test("H: migration DOES fire on the first sync that writes for another reason", () => {
  // The other half of the guarantee: deferring migration must not mean never.
  const legacy = [
    "---",
    "id: task.1",
    "---",
    "",
    "# Task",
    "",
    "<!-- jira-sync-changelog-start -->",
    "## Change Log",
    "",
    "| Date (UTC) | Change |",
    "|------------|--------|",
    "| 2026-01-01 09:00 | Initial Jira task created |",
    "<!-- jira-sync-changelog-end -->",
    "",
    "## Progress Tracking",
    "",
  ].join("\n");

  const entries = JS.buildChangeLogEntries(
    syncArgs({ statusOutcome: { transitioned: true, to: "Done" } }),
  );
  assert.equal(entries.length, 1);

  let out = legacy;
  for (const e of entries)
    out = CL.upsertChangeLog(out, e, { docType: "task" });

  assert.doesNotMatch(
    out,
    /jira-sync-changelog-start/,
    "legacy pair migrated away",
  );
  assert.match(out, /<!-- change-log-start -->/, "canonical pair adopted");
  assert.match(out, /Initial Jira task created/, "historical row preserved");
  assert.match(out, /Status → Done/, "new row appended");
});

test("H: both legacy marker pairs in one document collapse to a single block", () => {
  // The dual-sync case: a document synced to Jira AND GitHub grew two blocks.
  const dual = [
    "# Task",
    "",
    "<!-- jira-sync-changelog-start -->",
    "## Change Log",
    "",
    "| Date (UTC) | Change |",
    "|------------|--------|",
    "| 2026-01-01 09:00 | Jira task created |",
    "<!-- jira-sync-changelog-end -->",
    "",
    "<!-- github-sync-changelog-start -->",
    "## Change Log",
    "",
    "| Date (UTC) | Change |",
    "|------------|--------|",
    "| 2026-02-02 10:00 | GitHub issue created |",
    "<!-- github-sync-changelog-end -->",
    "",
    "## Progress Tracking",
    "",
  ].join("\n");

  const out = CL.upsertChangeLog(
    dual,
    {
      date: "2026-08-13",
      description: "Status → Done",
      author: "sync-jira-task",
    },
    { docType: "task" },
  );

  assert.equal(
    (out.match(/## Change Log/g) || []).length,
    1,
    "exactly one Change Log heading must survive",
  );
  assert.doesNotMatch(out, /jira-sync-changelog-start/);
  assert.doesNotMatch(out, /github-sync-changelog-start/);
  // Neither history is discarded — losing rows is worse than never having had them.
  assert.match(out, /Jira task created/);
  assert.match(out, /GitHub issue created/);
  assert.match(out, /Status → Done/);
});

test("H: rows the parser cannot read are preserved, never dropped", () => {
  // The worst outcome this module can produce is silent history loss. A log
  // written `| Version | Date | Change | Author |` — the column order this repo's
  // own roadmap template shipped with — has a non-date first cell in every row, so
  // every historical row fails `isEntryRow`. Regenerating the block from parsed
  // rows alone deleted all of them, with no warning.
  const doc = [
    "# Roadmap",
    "",
    "## Change Log",
    "",
    "| Version | Date | Change | Author |",
    "|---|---|---|---|",
    "| 1.0 | 2026-01-01 | Initial roadmap | me |",
    "| 1.1 | 2026-02-01 | Added phase 3 | me |",
    "",
    "## Next",
    "",
  ].join("\n");

  const out = CL.upsertChangeLog(doc, ENTRY, { docType: "task" });

  assert.match(
    out,
    /Initial roadmap/,
    "unparseable historical row was dropped",
  );
  assert.match(out, /Added phase 3/, "unparseable historical row was dropped");
  assert.match(out, /Review passed/, "the new row must still be appended");
  assert.equal(
    (out.match(/## Change Log/g) || []).length,
    1,
    "still exactly one Change Log",
  );
});

test("H: preserved rows keep their original relative order, ahead of the new row", () => {
  // The log is append-only and its order is its history, so recovered rows must
  // not be reordered against each other or float below a newer entry.
  const doc = [
    "# Roadmap",
    "",
    "## Change Log",
    "",
    "| Version | Date | Change | Author |",
    "|---|---|---|---|",
    "| 1.0 | 2026-01-01 | first | me |",
    "| 1.1 | 2026-02-01 | second | me |",
    "",
  ].join("\n");

  const out = CL.upsertChangeLog(doc, ENTRY, { docType: "task" });
  assert.ok(
    out.indexOf("first") < out.indexOf("second"),
    "preserved rows reordered against each other",
  );
  assert.ok(
    out.indexOf("second") < out.indexOf("Review passed"),
    "the new row must land last",
  );
});

// ---------------------------------------------------------------------------
// I — prose and nested subsections inside the section survive a write (bug.13)
// ---------------------------------------------------------------------------
//
// The block was regenerated from pipe-lines alone, so on the un-migrated path —
// the path EVERY legacy document takes exactly once, on its first write — an
// authoring note above the table and a nested `###` after it were silently
// deleted. Table rows and the following `##` survived, so the document still
// read as well-formed and nobody saw the diff. A machine writer's edit is
// additive; it never deletes text a human wrote.

// The document from the bug report, verbatim — once bare, once already marked.
const PROSE_BODY = [
  "",
  "AUTHORING NOTE prose.",
  "",
  "| Date | Version | Description | Author |",
  "| --- | --- | --- | --- |",
  "| 2026-09-01 | 1.0 | Initial | a |",
  "| 2026-09-02 | 1.1 | Edit | b |",
  "",
  "### Nested",
  "",
  "Nested body.",
  "",
];

const PROSE_DOC_BARE = [
  "---",
  "type: story",
  "---",
  "",
  "# Probe",
  "",
  "## Overview",
  "",
  "Overview body.",
  "",
  "## Change Log",
  ...PROSE_BODY,
  "## Next Section",
  "",
  "Next section body.",
  "",
].join("\n");

const PROSE_DOC_MARKED = [
  "---",
  "type: story",
  "---",
  "",
  "# Probe",
  "",
  "## Overview",
  "",
  "Overview body.",
  "",
  "<!-- change-log-start -->",
  "## Change Log",
  ...PROSE_BODY,
  "<!-- change-log-end -->",
  "",
  "## Next Section",
  "",
  "Next section body.",
  "",
].join("\n");

const PROBE_ENTRY = {
  date: "2026-09-12",
  version: "1.2",
  description: "Probe append",
  author: "probe",
};

// Every line the writer must carry, asserted individually so a failure names
// the line that went missing rather than reporting "output differs".
const CARRIED = [
  "AUTHORING NOTE prose.",
  "| 2026-09-01 | 1.0 | Initial | a |",
  "| 2026-09-02 | 1.1 | Edit | b |",
  "### Nested",
  "Nested body.",
  "## Next Section",
  "Next section body.",
];

for (const [label, doc, markers] of [
  ["un-migrated (hasMarkers:false)", PROSE_DOC_BARE, false],
  ["already marked (hasMarkers:true) — control", PROSE_DOC_MARKED, true],
]) {
  test(`I: prose and a nested ### inside the section survive the write — ${label}`, () => {
    assert.equal(CL.findChangeLog(doc).hasMarkers, markers, "fixture premise");

    const out = CL.upsertChangeLog(doc, PROBE_ENTRY, { docType: "story" });

    for (const line of CARRIED) {
      assert.ok(out.includes(line), `dropped by the write: ${line}`);
    }
    assert.match(out, /\| 2026-09-12 \| 1\.2 \| Probe append \| probe \|/);
    assert.equal(
      (out.match(/^## Change Log$/gm) || []).length,
      1,
      "exactly one Change Log heading",
    );
    assert.equal(
      (out.match(/<!-- change-log-start -->/g) || []).length,
      1,
      "exactly one start marker",
    );
    assert.equal(
      CL.extractEntries(out).length,
      3,
      "two old rows + the new one",
    );
  });

  test(`I: carried lines keep their position relative to the table — ${label}`, () => {
    const out = CL.upsertChangeLog(doc, PROBE_ENTRY, { docType: "story" });
    const at = (s) => {
      const i = out.indexOf(s);
      assert.notEqual(i, -1, `missing: ${s}`);
      return i;
    };

    // Prose that was above the table stays above it; the nested subsection
    // that followed the table follows the NEW row — and sits inside the
    // markers, because the marker pair delimits the whole section.
    assert.ok(
      at("## Change Log") < at("AUTHORING NOTE prose."),
      "prose below heading",
    );
    assert.ok(
      at("AUTHORING NOTE prose.") < at("| Date | Version"),
      "prose above table",
    );
    assert.ok(
      at("| 2026-09-02 |") < at("| 2026-09-12 |"),
      "new row appended last",
    );
    assert.ok(
      at("| 2026-09-12 |") < at("### Nested"),
      "nested block after the new row",
    );
    assert.ok(
      at("### Nested") < at("Nested body."),
      "nested body under its heading",
    );
    assert.ok(
      at("Nested body.") < at("<!-- change-log-end -->"),
      "nested block inside the markers",
    );
    assert.ok(
      at("<!-- change-log-end -->") < at("## Next Section"),
      "next section outside",
    );
  });
}

test("I: a second write on the migrated output is stable — nothing duplicates, nothing drops", () => {
  const once = CL.upsertChangeLog(PROSE_DOC_BARE, PROBE_ENTRY, {
    docType: "story",
  });
  const twice = CL.upsertChangeLog(once, ENTRY, { docType: "story" });

  for (const line of CARRIED) {
    assert.equal(
      twice.split(line).length - 1,
      1,
      `carried line must appear exactly once after two writes: ${line}`,
    );
  }
  assert.equal(CL.extractEntries(twice).length, 4);
  assert.equal((twice.match(/<!-- change-log-end -->/g) || []).length, 1);
  assert.doesNotMatch(
    twice,
    /\n{3,}/,
    "no blank-line accumulation across writes",
  );
});

test("I: an H3 log keeps its prose and its level", () => {
  const doc = [
    "## Notes & Updates",
    "",
    "### Change Log",
    "",
    "Why 1.1 happened: the reviewer asked for it.",
    "",
    "| 2026-01-01 |  | First | create-epic |",
    "",
    "### Real Sibling",
    "",
    "Kept.",
    "",
  ].join("\n");

  const out = CL.upsertChangeLog(doc, ENTRY, { docType: "epic" });
  assert.match(out, /^### Change Log$/m, "level preserved");
  assert.match(
    out,
    /Why 1\.1 happened: the reviewer asked for it\./,
    "prose dropped",
  );
  assert.match(out, /^### Real Sibling$/m);
  assert.match(out, /Kept\./);
  assert.equal(CL.extractEntries(out).length, 2);
});

test("I: a marked block with nothing but the table is regenerated byte-for-byte as before", () => {
  // The common case — an engine-written block — must not grow stray blank
  // lines or carried nothing-lines from the preservation path.
  const doc = [
    "# Doc",
    "",
    "<!-- change-log-start -->",
    "## Change Log",
    "",
    "| Date | Version | Description | Author |",
    "|------|---------|-------------|--------|",
    "| 2026-01-01 | 1.0 | First | create-task |",
    "<!-- change-log-end -->",
    "",
    "## After",
    "",
  ].join("\n");

  // (The blank line between `# Doc` and the start marker is not in the expected
  // output: the write has always tightened the head seam to a single newline.
  // Pre-existing and cosmetic — this test pins the engine, not the ideal.)
  const out = CL.upsertChangeLog(doc, ENTRY, { docType: "task" });
  assert.equal(
    out,
    [
      "# Doc",
      "<!-- change-log-start -->",
      "## Change Log",
      "",
      "| Date | Version | Description | Author |",
      "|------|---------|-------------|--------|",
      "| 2026-01-01 | 1.0 | First | create-task |",
      "| 2026-08-12 |  | Review passed | review-epic |",
      "<!-- change-log-end -->",
      "",
      "## After",
      "",
    ].join("\n"),
  );
});

// bug.13, verify cycle 1 — the first fix carried prose but classified it
// without the module's protected ranges and without regard to nesting.

test("I: a marker mentioned in inline code or shown in a fence inside the section is carried verbatim (CR-1)", () => {
  // The first fix stripped marker text from every carried line by substring,
  // so a prose mention became `` `` `` and a fenced marker line vanished — the
  // exact class guard 4 in the module header exists for.
  const doc = [
    "# D",
    "",
    "## Change Log",
    "",
    "Wrapped by `<!-- change-log-start -->` markers.",
    "",
    "```md",
    "<!-- change-log-start -->",
    "```",
    "",
    "| 2026-01-01 | | First | a |",
    "",
    "## Next",
    "",
  ].join("\n");

  const out = CL.upsertChangeLog(doc, ENTRY, { docType: "task" });
  assert.match(out, /^Wrapped by `<!-- change-log-start -->` markers\.$/m);
  assert.match(out, /^```md\n<!-- change-log-start -->\n```$/m);
  assert.equal(CL.extractEntries(out).length, 2);

  // And the output is still a well-formed single block on the next write:
  // the fenced marker must not be mistaken for the block's boundary.
  const again = CL.upsertChangeLog(out, ENTRY, { docType: "task" });
  assert.equal(CL.extractEntries(again).length, 3);
  assert.equal((again.match(/^## Change Log$/gm) || []).length, 1);
  assert.equal(
    (again.match(/^```md\n<!-- change-log-start -->\n```$/gm) || []).length,
    1,
  );
});

test("I: a fenced example with rows inside the section is carried, not absorbed as history (CR-2)", () => {
  // The first fix classified every `|`-leading line as the table, so a fenced
  // example's entry row was promoted into real history and the fence hollowed
  // out around it.
  const doc = [
    "# D",
    "",
    "## Change Log",
    "",
    "| 2026-01-01 | | First | a |",
    "",
    "```markdown",
    "## Change Log",
    "| Date | Version | Description | Author |",
    "| 2026-05-05 | | Example | ex |",
    "```",
    "",
    "## Next",
    "",
  ].join("\n");

  const out = CL.upsertChangeLog(doc, ENTRY, { docType: "task" });
  assert.match(
    out,
    /^```markdown\n## Change Log\n\| Date \| Version \| Description \| Author \|\n\| 2026-05-05 \| \| Example \| ex \|\n```$/m,
    "the fence is carried intact, rows and all",
  );
  // The example row is NOT in the live table: it appears exactly once, inside
  // the fence, and the live table holds the real row + the new one only.
  assert.equal(out.split("| 2026-05-05 | | Example | ex |").length - 1, 1);
  const live = out.slice(out.indexOf("|------|"), out.indexOf("```markdown"));
  assert.doesNotMatch(live, /Example/);
  assert.match(live, /First/);
  assert.match(live, /Review passed/);
  assert.equal((out.match(/^```/gm) || []).length % 2, 0, "fences balanced");
});

test("I: a nested subsection keeps its own table (CR-2)", () => {
  const doc = [
    "# D",
    "",
    "## Change Log",
    "",
    "| 2026-01-01 | | First | a |",
    "",
    "### Nested",
    "",
    "| Col | Val |",
    "|---|---|",
    "| k | v |",
    "",
    "## Next",
    "",
  ].join("\n");

  const out = CL.upsertChangeLog(doc, ENTRY, { docType: "task" });
  assert.match(
    out,
    /^### Nested\n\n\| Col \| Val \|\n\|---\|---\|\n\| k \| v \|$/m,
    "the nested table stays under its heading, untouched",
  );
  const live = out.slice(out.indexOf("|------|"), out.indexOf("### Nested"));
  assert.doesNotMatch(
    live,
    /\| k \| v \|/,
    "nested rows not merged into the log",
  );
  assert.doesNotMatch(live, /\| Col \| Val \|/);
  assert.ok(out.indexOf("Review passed") < out.indexOf("### Nested"));
});

test("I: paragraphs between two table fragments keep their blank lines when moved below (CR-3)", () => {
  const doc = [
    "# D",
    "",
    "## Change Log",
    "",
    "| 2026-01-01 | | First | a |",
    "",
    "Para one.",
    "",
    "Para two.",
    "",
    "| 2026-02-02 | | Second | b |",
    "",
    "## Next",
    "",
  ].join("\n");

  const out = CL.upsertChangeLog(doc, ENTRY, { docType: "task" });
  assert.equal(CL.extractEntries(out).length, 3, "both fragments merged");
  assert.match(
    out,
    /Review passed \| review-epic \|\n\nPara one\.\n\nPara two\.\n<!-- change-log-end -->/,
  );
});

test("I: a section with prose and a nested subsection but no table keeps the subsection below the new table", () => {
  const doc = [
    "# D",
    "",
    "## Change Log",
    "",
    "Note only.",
    "",
    "### Nested",
    "",
    "Body.",
    "",
    "## Next",
    "",
  ].join("\n");
  const out = CL.upsertChangeLog(doc, ENTRY, { docType: "task" });
  assert.ok(out.indexOf("Note only.") < out.indexOf("| Date |"));
  assert.ok(out.indexOf("Review passed") < out.indexOf("### Nested"));
  assert.ok(out.indexOf("### Nested") < out.indexOf("Body."));
  assert.ok(out.indexOf("Body.") < out.indexOf("<!-- change-log-end -->"));
});

test("I: markers that share a line with the heading or the last row are stripped by position, not by substring", () => {
  const doc = [
    "# D",
    "",
    "<!-- change-log-start -->## Change Log",
    "",
    "| 2026-01-01 | | First | a |<!-- change-log-end -->",
    "",
    "## Next",
    "",
  ].join("\n");
  const out = CL.upsertChangeLog(doc, ENTRY, { docType: "task" });
  assert.equal((out.match(/<!-- change-log-start -->/g) || []).length, 1);
  assert.equal((out.match(/<!-- change-log-end -->/g) || []).length, 1);
  assert.equal(CL.extractEntries(out).length, 2);
  assert.equal((out.match(/^## Change Log$/gm) || []).length, 1);
});

test("I: extractEntries does not read a fenced example row as history", () => {
  const doc = [
    "# D",
    "",
    "<!-- change-log-start -->",
    "## Change Log",
    "",
    "| 2026-01-01 | | First | a |",
    "",
    "```markdown",
    "| 2026-05-05 | | Example | ex |",
    "```",
    "<!-- change-log-end -->",
    "",
  ].join("\n");
  assert.equal(CL.extractEntries(doc).length, 1);
});

// bug.13, verify cycle 2 — the refute pass over the cycle-1 fix.

test("I: a fenced END marker inside the section does not close the block on the next write (cycle 2, CR-1)", () => {
  // findMarkerBlock guarded only the START index; once fenced content
  // survived write 1, write 2 ended the block at the fenced end marker,
  // stranded the real table outside it, and added an end marker per write.
  const doc = [
    "# D",
    "",
    "## Change Log",
    "",
    "```md",
    "<!-- change-log-start -->",
    "<!-- change-log-end -->",
    "```",
    "",
    "| 2026-01-01 | | First | a |",
    "",
    "## Next",
    "",
  ].join("\n");
  const ends = (s) => (s.match(/<!-- change-log-end -->/g) || []).length;

  const w1 = CL.upsertChangeLog(doc, ENTRY, { docType: "task" });
  const w2 = CL.upsertChangeLog(w1, ENTRY, { docType: "task" });
  const w3 = CL.upsertChangeLog(w2, ENTRY, { docType: "task" });

  // One real end marker plus the one in the fence — on every write.
  assert.equal(ends(w1), 2);
  assert.equal(ends(w2), 2);
  assert.equal(ends(w3), 2);
  assert.equal(
    CL.extractEntries(w1).length,
    2,
    "the real row is inside the block",
  );
  assert.equal(CL.extractEntries(w2).length, 3);
  assert.equal(CL.extractEntries(w3).length, 4);
  assert.equal((w3.match(/^## Change Log$/gm) || []).length, 1);
  assert.match(
    w3,
    /^```md\n<!-- change-log-start -->\n<!-- change-log-end -->\n```$/m,
  );
});

test("I: findMarkerBlock ignores a protected end marker and takes the next real one", () => {
  const doc = [
    "<!-- change-log-start -->",
    "## Change Log",
    "```",
    "<!-- change-log-end -->",
    "```",
    "| 2026-01-01 | | First | a |",
    "<!-- change-log-end -->",
    "",
  ].join("\n");
  const found = CL.findChangeLog(doc);
  assert.equal(found.hasMarkers, true);
  assert.equal(
    doc.slice(found.start, found.end).split("\n").pop(),
    "<!-- change-log-end -->",
  );
  assert.equal(
    CL.extractEntries(doc).length,
    1,
    "the row is inside the located block",
  );
});

test("I: a boundary line that opens with an inline code span still has its end marker stripped (cycle 2, CR-2)", () => {
  const doc = [
    "# D",
    "",
    "<!-- change-log-start -->",
    "## Change Log",
    "",
    "| 2026-01-01 | | First | a |",
    "`note`<!-- change-log-end -->",
    "",
  ].join("\n");
  const out = CL.upsertChangeLog(doc, ENTRY, { docType: "task" });
  assert.equal((out.match(/<!-- change-log-end -->/g) || []).length, 1);
  assert.match(
    out,
    /^`note`$/m,
    "the inline code is carried, the marker is not",
  );
  assert.equal(CL.extractEntries(out).length, 2);
});

test("I: a nested heading BEFORE the table does not demote the rows below it (cycle 2, CR-3)", () => {
  // Rows below a heading that merely precedes the table were history before
  // bug.13 and must stay history; only a heading AFTER the table closes it.
  const doc = [
    "# D",
    "",
    "## Change Log",
    "",
    "### Notes",
    "",
    "| 2026-01-01 | | First | a |",
    "",
    "## Next",
    "",
  ].join("\n");
  assert.equal(CL.extractEntries(doc).length, 1);
  const out = CL.upsertChangeLog(doc, ENTRY, { docType: "task" });
  assert.equal(CL.extractEntries(out).length, 2);
  assert.ok(
    out.indexOf("### Notes") < out.indexOf("| Date |"),
    "the heading is carried above the table",
  );
  assert.ok(out.indexOf("First") < out.indexOf("Review passed"));
});

test("I: a fenced example row inside a stray legacy block is not absorbed when the block is collapsed (cycle 2, CR-4)", () => {
  const doc = [
    "# D",
    "",
    "<!-- jira-sync-changelog-start -->",
    "## Change Log",
    "| 2026-01-01 10:00 | Legacy row |",
    "<!-- jira-sync-changelog-end -->",
    "",
    "<!-- github-sync-changelog-start -->",
    "## Change Log",
    "```",
    "| 2026-05-05 | | Example | ex |",
    "```",
    "| 2026-02-02 11:00 | Other row |",
    "<!-- github-sync-changelog-end -->",
    "",
  ].join("\n");
  const out = CL.upsertChangeLog(doc, ENTRY, { docType: "task" });
  assert.equal(CL.extractEntries(out).length, 3, "legacy + other + new");
  assert.doesNotMatch(out, /Example/, "the fenced picture row is not history");
  assert.match(out, /Legacy row/);
  assert.match(out, /Other row/);
});

// bug.13, verify cycle 3 — the narrowed review of the cycle-2 diff.

test("I: sweeping a stray block harvests a row that sits after a nested heading inside it (cycle 3, CR-1)", () => {
  // The block is removed wholesale, so every real row in it must be taken —
  // nesting is irrelevant there. Cycle 2 read only the table-classified rows,
  // so a row under a nested heading was erased with the block.
  const doc = [
    "# D",
    "",
    "<!-- jira-sync-changelog-start -->",
    "## Change Log",
    "| 2026-01-01 10:00 | Row J |",
    "<!-- jira-sync-changelog-end -->",
    "",
    "<!-- github-sync-changelog-start -->",
    "## Change Log",
    "| 2026-02-02 11:00 | Row A |",
    "### Notes",
    "| 2026-03-03 12:00 | Row B |",
    "```",
    "| 2026-04-04 13:00 | Fenced |",
    "```",
    "<!-- github-sync-changelog-end -->",
    "",
  ].join("\n");
  const out = CL.upsertChangeLog(doc, ENTRY, { docType: "task" });
  assert.equal(CL.extractEntries(out).length, 4, "J + A + B + new");
  assert.match(out, /Row B/, "the nested row is history, not erased");
  assert.doesNotMatch(out, /Fenced/, "the fenced picture row is still not");
});

test("I: a start and end marker on ONE line with an inline span between them are both stripped (cycle 3, CR-2)", () => {
  const span = "`" + "a".repeat(35) + "`";
  const doc = [
    "# D",
    "",
    `<!-- change-log-start -->${span}<!-- change-log-end -->`,
    "",
    "",
  ].join("\n");
  const out = CL.upsertChangeLog(doc, ENTRY, { docType: "task" });
  assert.equal((out.match(/<!-- change-log-start -->/g) || []).length, 1);
  assert.equal((out.match(/<!-- change-log-end -->/g) || []).length, 1);
  assert.ok(out.includes(span), "the span is carried");
  assert.equal(CL.extractEntries(out).length, 1);
});

test("a hand-authored heading directly above the markers is absorbed, not duplicated (obs #104, task.127)", () => {
  // task.120 shipped `## Change Log` ABOVE `<!-- change-log-start -->` with only the
  // table inside; the first machine write rebuilt the block with its own heading
  // inside the markers and the document carried two consecutive headings.
  const doc = [
    "---",
    "id: x",
    "type: task",
    "---",
    "# T",
    "",
    "## Change Log",
    "",
    "<!-- change-log-start -->",
    "",
    "| Date | Version | Description | Author |",
    "|------|---------|-------------|--------|",
    "| 2026-09-01 | 1.0 | Initial | create-task |",
    "",
    "<!-- change-log-end -->",
    "",
    "## Notes",
    "",
    "- x",
    "",
  ].join("\n");
  const entry = {
    date: "2026-09-21",
    version: "",
    description: "row",
    author: "t",
  };
  const once = CL.upsertChangeLog(doc, entry, { docType: "task" });
  assert.equal((once.match(/^## Change Log$/gm) || []).length, 1, once);
  assert.match(
    once,
    /<!-- change-log-start -->\n## Change Log\n/,
    "the surviving heading is the block's own, inside the markers",
  );
  assert.match(
    once,
    /\| 2026-09-01 \| 1\.0 \| Initial \|/,
    "history preserved",
  );
  assert.match(
    once,
    /# T\n<!-- change-log-start -->/,
    "nothing else above the block was touched (the engine seats the block directly under the previous line)",
  );
  // A heading that is NOT directly above the markers (prose between) is somebody
  // else's section and stays.
  const far = doc.replace(
    "## Change Log\n\n<!--",
    "## Change Log\n\nSee the table.\n\n<!--",
  );
  const kept = CL.upsertChangeLog(far, entry, { docType: "task" });
  assert.equal((kept.match(/^## Change Log$/gm) || []).length, 2, kept);
  // The already-doubled state (heading outside AND inside — tasks 122/124/128)
  // converges to one on the next write too.
  const doubled = doc.replace(
    "<!-- change-log-start -->\n",
    "<!-- change-log-start -->\n## Change Log\n",
  );
  assert.equal(
    (doubled.match(/^## Change Log$/gm) || []).length,
    2,
    "fixture is doubled",
  );
  const repaired = CL.upsertChangeLog(doubled, entry, { docType: "task" });
  assert.equal((repaired.match(/^## Change Log$/gm) || []).length, 1, repaired);
  // Idempotent: a second write on the repaired document changes nothing structural.
  const twice = CL.upsertChangeLog(
    once,
    { ...entry, description: "row 2" },
    { docType: "task" },
  );
  assert.equal((twice.match(/^## Change Log$/gm) || []).length, 1);
});

// ---------------------------------------------------------------------------
// I — checkUpdatedCoherence: the reader beside bumpUpdated (task.149, obs #164)
// ---------------------------------------------------------------------------

const CL_CLI = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "change-log.js",
);

function logDoc(updated, rows, extra = "") {
  return [
    "---",
    "id: task.1",
    "type: task",
    ...(updated ? [`updated: ${updated}`] : []),
    "---",
    "",
    "# T",
    "",
    extra,
    "## Change Log",
    "",
    "| Date | Version | Description | Author |",
    "| ---- | ------- | ----------- | ------ |",
    ...rows.map((d) => `| ${d} | 1.0 | x | a |`),
    "",
  ].join("\n");
}

test("I: a row dated after updated: is stale-updated", () => {
  const r = CL.checkUpdatedCoherence(
    logDoc("2026-09-22", ["2026-09-20", "2026-09-23"]),
  );
  assert.deepEqual(r, {
    ok: false,
    reason: "stale-updated",
    newest: "2026-09-23",
    updated: "2026-09-22",
  });
});

test("I: newest row equal to or older than updated: is ok", () => {
  assert.equal(
    CL.checkUpdatedCoherence(logDoc("2026-09-23", ["2026-09-23"])).reason,
    "ok",
  );
  assert.equal(
    CL.checkUpdatedCoherence(logDoc("2026-09-30", ["2026-09-23"])).reason,
    "ok",
  );
});

test("I: a fenced example row dated later is ignored — it is a picture, not history", () => {
  const fenced = "```markdown\n| 2099-01-01 | 9.9 | example | a |\n```\n";
  const withFence = logDoc("2026-09-23", ["2026-09-23"]).replace(
    "## Change Log\n",
    "## Change Log\n\n" + fenced,
  );
  assert.equal(CL.checkUpdatedCoherence(withFence).ok, true);
});

test("I: no Change Log is no-log; rows with no updated: are no-updated — both pass", () => {
  assert.deepEqual(CL.checkUpdatedCoherence("---\ntype: task\n---\n# T\n"), {
    ok: true,
    reason: "no-log",
  });
  assert.equal(
    CL.checkUpdatedCoherence(logDoc(null, ["2026-09-23"])).reason,
    "no-updated",
  );
});

test("I: the CLI exits 1 on stale-updated, 0 otherwise, 2 on usage — and requiring the module runs nothing", () => {
  const dir = mkdtempSync(join(tmpdir(), "change-log-cli-"));
  try {
    const stale = join(dir, "stale.md");
    const ok = join(dir, "ok.md");
    writeFileSync(stale, logDoc("2026-09-22", ["2026-09-23"]));
    writeFileSync(ok, logDoc("2026-09-23", ["2026-09-23"]));
    const run = (args) => {
      try {
        return {
          code: 0,
          out: execFileSync("node", [CL_CLI, ...args], {
            encoding: "utf8",
            stdio: ["ignore", "pipe", "pipe"],
          }),
        };
      } catch (e) {
        return { code: e.status, out: e.stdout };
      }
    };
    const s = run(["--check-updated", "--file", stale, "--json"]);
    assert.equal(s.code, 1);
    assert.equal(JSON.parse(s.out).reason, "stale-updated");
    assert.match(
      run(["--check-updated", "--file", stale]).out,
      /^FAIL change-log: .*bumpUpdated/m,
    );
    assert.equal(run(["--check-updated", "--file", ok]).code, 0);
    assert.equal(run(["--check-updated"]).code, 2);
    assert.equal(run(["--file", ok]).code, 2);
    assert.equal(
      run(["--check-updated", "--file", join(dir, "absent.md")]).code,
      2,
    );
    // Side-effect-free on require: no output, no exitCode set.
    const probe = execFileSync(
      "node",
      [
        "-e",
        `require(${JSON.stringify(CL_CLI)}); process.stdout.write(String(process.exitCode))`,
      ],
      { encoding: "utf8" },
    );
    assert.equal(probe, "undefined");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// J — append-only across revisions (task.133; obs #137)
//
// At fdba78d9 a hand repair of task.130's corrupted Change Log block dropped six rows; two QA
// cycles read the document and missed it. upsertChangeLog did not do it — run on the pre-repair
// shape it keeps all six (J2 pins that) — so the check compares two revisions, not a write's
// input and output. The fixtures are the two revisions' blocks, verbatim, as .txt so no Markdown
// tool reformats or link-checks them.
// ---------------------------------------------------------------------------

const FX = join(dirname(fileURLToPath(import.meta.url)), "fixtures");
const readFx = (n) =>
  require("node:fs").readFileSync(
    join(FX, `change-log-append-only.task130-${n}.txt`),
    "utf8",
  );

test("J1: rowsDropped names exactly the six rows fdba78d9 removed from task.130's log", () => {
  const dropped = CL.rowsDropped(readFx("parent"), readFx("repair"));
  assert.equal(dropped.length, 6, dropped.join("\n"));
  assert.ok(dropped.every(CL.isEntryRow), "a dropped entry is not a row");
  assert.ok(
    dropped.some((r) => r.includes("Initial draft — follow-ups from task.124")),
    "the 1.0 row is not among the dropped",
  );
});

test("J2: the writer keeps every row — an append, even on the corrupted shape, drops none", () => {
  const parent = readFx("parent");
  const next = CL.upsertChangeLog(parent, ENTRY, { docType: "task" });
  assert.deepEqual(CL.rowsDropped(parent, next), []);
  assert.equal(CL.extractEntries(next).length, 7);
});

test("J3: a legacy-marker migration and a reorder are not losses", () => {
  const legacy = [
    "---",
    "type: story",
    "---",
    "# S",
    "",
    "<!-- jira-sync-changelog-start -->",
    "## Change Log",
    "",
    "| Date | Change |",
    "|------|--------|",
    "| 2026-04-28 09:40 | Initial Jira story created |",
    "| 2026-04-29 10:00 | Status → in-progress |",
    "<!-- jira-sync-changelog-end -->",
    "",
  ].join("\n");
  const migrated = CL.upsertChangeLog(legacy, ENTRY, { docType: "story" });
  assert.match(migrated, /change-log-start/);
  assert.deepEqual(CL.rowsDropped(legacy, migrated), []);
  const rows = CL.extractEntries(migrated);
  const reordered = migrated
    .replace(rows[0], "\u0000")
    .replace(rows[1], rows[0])
    .replace("\u0000", rows[1]);
  assert.deepEqual(CL.rowsDropped(migrated, reordered), []);
  // Multiset, not set: one of two identical rows removed IS a loss.
  const twice = CL.upsertChangeLog(migrated, ENTRY, { docType: "story" });
  assert.equal(CL.rowsDropped(twice, migrated).length, 1);
});

test("J4: --check-append-only compares the file with its copy at --against <rev>", () => {
  const dir = mkdtempSync(join(tmpdir(), "change-log-append-only-"));
  const git = (...a) =>
    execFileSync("git", a, {
      cwd: dir,
      encoding: "utf8",
      maxBuffer: 256 * 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"],
    });
  const run = (args) => {
    try {
      return {
        code: 0,
        out: execFileSync("node", [CL_CLI, ...args], {
          cwd: dir,
          encoding: "utf8",
          stdio: ["ignore", "pipe", "pipe"],
        }),
      };
    } catch (e) {
      return { code: e.status, out: e.stdout };
    }
  };
  try {
    git("init", "-q");
    git("config", "user.email", "t@example.com");
    git("config", "user.name", "t");
    writeFileSync(join(dir, "doc.md"), readFx("parent"));
    git("add", "doc.md");
    git("commit", "-q", "-m", "parent");
    // appended — ok
    writeFileSync(
      join(dir, "doc.md"),
      CL.upsertChangeLog(readFx("parent"), ENTRY, { docType: "task" }),
    );
    let r = run([
      "--check-append-only",
      "--file",
      "doc.md",
      "--against",
      "HEAD",
      "--json",
    ]);
    assert.equal(r.code, 0, r.out);
    assert.equal(JSON.parse(r.out).reason, "ok");
    // the fdba78d9 repair — six rows dropped
    writeFileSync(join(dir, "doc.md"), readFx("repair"));
    r = run([
      "--check-append-only",
      "--file",
      "doc.md",
      "--against",
      "HEAD",
      "--json",
    ]);
    assert.equal(r.code, 1, r.out);
    const j = JSON.parse(r.out);
    assert.equal(j.reason, "rows-dropped");
    assert.equal(j.dropped.length, 6);
    assert.match(
      run(["--check-append-only", "--file", "doc.md", "--against", "HEAD"]).out,
      /^FAIL change-log: .*6 row/m,
    );
    // absent at the revision — a new document, not a loss
    writeFileSync(join(dir, "new.md"), readFx("repair"));
    r = run([
      "--check-append-only",
      "--file",
      "new.md",
      "--against",
      "HEAD",
      "--json",
    ]);
    assert.equal(r.code, 0, r.out);
    assert.equal(JSON.parse(r.out).reason, "new-document");
    // …under a translated git too: "absent at <rev>" is not decided from English stderr, or a German
    // or French locale turns a new document into usage exit 2 (TASK-133-QA-6).
    for (const [LANGUAGE, LC_ALL] of [
      ["de", "de_DE.UTF-8"],
      ["fr", "fr_FR.UTF-8"],
    ]) {
      let out;
      try {
        out = execFileSync(
          "node",
          [
            CL_CLI,
            "--check-append-only",
            "--file",
            "new.md",
            "--against",
            "HEAD",
            "--json",
          ],
          {
            cwd: dir,
            encoding: "utf8",
            stdio: ["ignore", "pipe", "pipe"],
            env: { ...process.env, LANGUAGE, LC_ALL },
          },
        );
      } catch (e) {
        out = e.stdout;
      }
      assert.equal(
        JSON.parse(out).reason,
        "new-document",
        `[${LANGUAGE}] ${out}`,
      );
    }
    // an unknown revision is a usage error, never "new-document"
    assert.equal(
      run([
        "--check-append-only",
        "--file",
        "doc.md",
        "--against",
        "no-such-rev",
      ]).code,
      2,
    );
    assert.equal(run(["--check-append-only", "--file", "doc.md"]).code, 2);
    // An EMPTY revision is not "the index": `git show :./doc.md` reads the staged copy, so an
    // unresolvable base — `--against "$(git merge-base …)"` expanding to "" — used to report ok /
    // exit 0 (TASK-133-QA-1). Empty and whitespace-only are usage, never a clean log.
    for (const rev of ["", "  "]) {
      const u = run([
        "--check-append-only",
        "--file",
        "doc.md",
        "--against",
        rev,
        "--json",
      ]);
      assert.equal(u.code, 2, `--against '${rev}' → ${u.out}`);
      assert.equal(JSON.parse(u.out).reason, "usage");
    }
    // --against belongs to --check-append-only only
    assert.equal(
      run(["--check-updated", "--file", "doc.md", "--against", "HEAD"]).code,
      2,
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("J5: rows the writer keeps but extractEntries skips are compared too (TASK-133-QA-3)", () => {
  const mk = (rows, extra = []) =>
    [
      "---",
      "type: task",
      "---",
      "# T",
      "",
      "<!-- change-log-start -->",
      "## Change Log",
      "",
      "| Version | Date | Change | Author |",
      "|---|---|---|---|",
      ...rows,
      "<!-- change-log-end -->",
      "",
      ...extra,
    ].join("\n");
  // A Version-first log: no row passes isEntryRow, yet upsertChangeLog preserves every one.
  const prev = mk([
    "| 1.0 | 2026-01-01 | first | a |",
    "| 1.1 | 2026-01-02 | second | b |",
  ]);
  const next = mk(["| 1.0 | 2026-01-01 | first | a |"]);
  assert.equal(
    CL.extractEntries(prev).length,
    0,
    "premise: the reader sees none of them",
  );
  assert.ok(
    CL.upsertChangeLog(prev, ENTRY, { docType: "task" }).includes(
      "| 1.1 | 2026-01-02 | second | b |",
    ),
    "premise: the writer keeps them",
  );
  assert.deepEqual(CL.rowsDropped(prev, next), [
    "| 1.1 | 2026-01-02 | second | b |",
  ]);
  assert.deepEqual(
    CL.rowsDropped(prev, CL.upsertChangeLog(prev, ENTRY, { docType: "task" })),
    [],
  );
  // A second, legacy block the writer would sweep in: its rows count as carried.
  const legacy = [
    "<!-- jira-sync-changelog-start -->",
    "| Date | Change |",
    "|------|--------|",
    "| 2026-04-28 09:40 | Initial Jira story created |",
    "<!-- jira-sync-changelog-end -->",
  ];
  const twoBlocks = mk(["| 1.0 | 2026-01-01 | first | a |"], legacy);
  assert.deepEqual(
    CL.rowsDropped(
      twoBlocks,
      CL.upsertChangeLog(twoBlocks, ENTRY, { docType: "story" }),
    ),
    [],
  );
  assert.deepEqual(
    CL.rowsDropped(twoBlocks, mk(["| 1.0 | 2026-01-01 | first | a |"])),
    // reported in the canonical form the writer would carry it in
    ["| 2026-04-28 |  | Initial Jira story created | sync-jira |"],
  );
});

// ---------------------------------------------------------------------------
// K — foreign sections inside the markers are lifted out, never absorbed (task.230)
// ---------------------------------------------------------------------------
//
// A section written between `<!-- change-log-start -->` and the table used to
// be carried as prose INSIDE the regenerated block, so it became part of the
// log and nothing warned (obs #91: the QA loop's `## Deferred Work`; obs #229:
// finalise's `## Definition of Done - PASSED ✅`, still inside the block on four
// accepted tasks). A heading at or above the log's own level that is not a
// Change Log heading starts a foreign section; the write moves it out — above
// the start marker on the `before` side, below the end marker on the `after`
// side — and the block keeps only the log. Deeper headings are the log's own
// subsections and stay (section I).

const K_HEAD = [
  "---",
  "type: task",
  "updated: 2026-10-01",
  "---",
  "",
  "# Probe",
  "",
  "## 11. Rollback Plan",
  "",
  "Revert.",
  "",
  "---",
  "",
];
const K_TABLE = [
  "| Date | Version | Description | Author |",
  "|------|---------|-------------|--------|",
  "| 2026-10-01 | 1.0 | Initial draft | create-task |",
];
const K_TAIL = [
  "<!-- change-log-end -->",
  "",
  "---",
  "",
  "## Progress Tracking",
  "",
  "- [ ] Phase 1",
  "",
];
const kDoc = (inner, head = K_HEAD) =>
  [...head, "<!-- change-log-start -->", ...inner, ...K_TAIL].join("\n");
const K_ENTRY = {
  date: "2026-10-22",
  version: "",
  description: "Probe append",
  author: "probe",
};
const K_ENTRY_2 = { ...K_ENTRY, description: "Second append" };
const K_ROW = "| 2026-10-22 |  | Probe append | probe |";
const K_ROW_2 = "| 2026-10-22 |  | Second append | probe |";
const kBlock = (doc) =>
  doc.slice(doc.indexOf(CL.CL_START), doc.indexOf(CL.CL_END));
const kNonBlank = (s) =>
  s
    .split("\n")
    .filter((l) => l.trim())
    .sort();

const K_CASES = {
  "obs #91 — Deferred Work between the marker and the heading": kDoc([
    "## Deferred Work",
    "",
    "- CR-1 carried.",
    "- CR-2 carried.",
    "",
    "## Change Log",
    "",
    ...K_TABLE,
  ]),
  "task.203 — a DoD section between the heading and the table": kDoc([
    "## Change Log",
    "",
    "## Definition of Done - PASSED ✅",
    "",
    "**Verified:** 2026-10-01",
    "",
    "### QA Report Summary",
    "",
    "All green.",
    "",
    ...K_TABLE,
  ]),
  "a foreign section holding its own pipe table": kDoc([
    "## Change Log",
    "",
    "## Definition of Done - PASSED ✅",
    "",
    "| Criterion | Status |",
    "| --- | --- |",
    "| AC1 | ✅ |",
    "",
    ...K_TABLE,
  ]),
  "a sibling section after the table": kDoc([
    "## Change Log",
    "",
    ...K_TABLE,
    "",
    "## Notes",
    "",
    "After prose.",
  ]),
  "two foreign sections": kDoc([
    "## A",
    "",
    "a body",
    "",
    "## B",
    "",
    "b body",
    "",
    "## Change Log",
    "",
    ...K_TABLE,
  ]),
};

test("K1 obs #91: Deferred Work comes out directly above the start marker", () => {
  const doc =
    K_CASES["obs #91 — Deferred Work between the marker and the heading"];
  assert.deepEqual(
    CL.foreignSections(doc).map(({ side, heading }) => ({ side, heading })),
    [{ side: "before", heading: "## Deferred Work" }],
  );
  const out = CL.upsertChangeLog(doc, K_ENTRY, { docType: "task" });
  assert.ok(
    out.includes(
      "## Deferred Work\n\n- CR-1 carried.\n- CR-2 carried.\n<!-- change-log-start -->\n",
    ),
    out,
  );
  assert.equal(
    kBlock(out),
    [
      "<!-- change-log-start -->",
      "## Change Log",
      "",
      ...K_TABLE,
      K_ROW,
      "",
    ].join("\n"),
  );
});

test("K2 task.203: the whole DoD section, its ### included, comes out above the marker", () => {
  const doc =
    K_CASES["task.203 — a DoD section between the heading and the table"];
  const out = CL.upsertChangeLog(doc, K_ENTRY, { docType: "task" });
  const marker = out.indexOf(CL.CL_START);
  assert.ok(out.indexOf("## Definition of Done - PASSED ✅") < marker);
  assert.ok(out.indexOf("### QA Report Summary") < marker);
  assert.ok(out.indexOf("All green.") < marker);
  assert.doesNotMatch(kBlock(out), /Definition of Done|QA Report Summary/);
});

test("K3 a foreign section's own pipe table moves with it; the log keeps only its rows", () => {
  const doc = K_CASES["a foreign section holding its own pipe table"];
  const out = CL.upsertChangeLog(doc, K_ENTRY, { docType: "task" });
  const marker = out.indexOf(CL.CL_START);
  assert.ok(out.indexOf("| AC1 | ✅ |") < marker, out);
  assert.ok(out.indexOf("| Criterion | Status |") < marker);
  assert.doesNotMatch(kBlock(out), /AC1|Criterion/);
  assert.deepEqual(CL.extractEntries(out), [K_TABLE[2], K_ROW]);
});

test("K4 a sibling section after the table comes out directly below the end marker", () => {
  const doc = K_CASES["a sibling section after the table"];
  assert.deepEqual(
    CL.foreignSections(doc).map(({ side, heading }) => ({ side, heading })),
    [{ side: "after", heading: "## Notes" }],
  );
  const out = CL.upsertChangeLog(doc, K_ENTRY, { docType: "task" });
  assert.ok(
    out.includes("<!-- change-log-end -->\n\n## Notes\n\nAfter prose.\n\n---"),
    out,
  );
  assert.doesNotMatch(kBlock(out), /Notes|After prose/);
});

test("K5 two foreign sections keep their order", () => {
  const out = CL.upsertChangeLog(K_CASES["two foreign sections"], K_ENTRY, {
    docType: "task",
  });
  const a = out.indexOf("## A");
  const b = out.indexOf("## B");
  assert.ok(a !== -1 && a < b && b < out.indexOf(CL.CL_START), out);
  assert.deepEqual(
    CL.foreignSections(K_CASES["two foreign sections"]).map((s) => s.heading),
    ["## A", "## B"],
  );
});

test("K6 a foreign section inside a legacy jira-sync block is lifted on the migrating write", () => {
  const doc = [
    ...K_HEAD,
    "<!-- jira-sync-changelog-start -->",
    "## Deferred Work",
    "",
    "- x carried",
    "",
    "| Date | Change |",
    "|------|--------|",
    "| 2026-04-28 09:40 | Initial Jira story created |",
    "<!-- jira-sync-changelog-end -->",
    "",
  ].join("\n");
  const out = CL.upsertChangeLog(doc, K_ENTRY, { docType: "task" });
  assert.doesNotMatch(out, /jira-sync-changelog/);
  assert.ok(out.indexOf("## Deferred Work") < out.indexOf(CL.CL_START), out);
  assert.doesNotMatch(kBlock(out), /Deferred Work|x carried/);
  assert.equal(CL.extractEntries(out).length, 2);
});

test("K7 an H3 log lifts a sibling ### (with its ####) and keeps its own #### note", () => {
  const doc = [
    "# PRD",
    "",
    "## 9. Notes",
    "",
    "<!-- change-log-start -->",
    "### Change Log",
    "",
    "#### Note",
    "",
    "note body",
    "",
    "### Foo",
    "",
    "foo body",
    "",
    "#### Bar",
    "",
    "bar body",
    "",
    ...K_TABLE,
    "<!-- change-log-end -->",
    "",
  ].join("\n");
  assert.deepEqual(
    CL.foreignSections(doc).map((s) => s.heading),
    ["### Foo"],
  );
  const out = CL.upsertChangeLog(doc, K_ENTRY, { docType: "prd" });
  const marker = out.indexOf(CL.CL_START);
  assert.ok(
    out.indexOf("### Foo") < marker && out.indexOf("#### Bar") < marker,
    out,
  );
  assert.match(
    kBlock(out),
    /^### Change Log\n\n#### Note\n\nnote body\n\n\| Date/m,
  );
});

test("K8 controls stay put: nested ###, authoring note, fenced ## Example, a clean block", () => {
  // Section I's document: an authoring note above the table and a nested ### after it.
  assert.deepEqual(CL.foreignSections(PROSE_DOC_MARKED), []);
  const fenced = kDoc([
    "## Change Log",
    "",
    "```markdown",
    "## Example",
    "```",
    "",
    ...K_TABLE,
  ]);
  assert.deepEqual(CL.foreignSections(fenced), []);
  assert.match(
    kBlock(CL.upsertChangeLog(fenced, K_ENTRY, { docType: "task" })),
    /```markdown\n## Example\n```/,
  );
  const clean = kDoc(["## Change Log", "", ...K_TABLE]);
  assert.deepEqual(CL.foreignSections(clean), []);
  assert.deepEqual(CL.liftForeignSections(clean), {
    content: clean,
    lifted: [],
  });
  assert.deepEqual(CL.foreignSections("no log here\n"), []);
});

test("K9 properties over every lifting case: one definition, idempotent, a move not a delete", () => {
  for (const [name, doc] of Object.entries(K_CASES)) {
    const out = CL.upsertChangeLog(doc, K_ENTRY, { docType: "task" });
    // one definition: the write path leaves nothing the read predicate would lift
    assert.deepEqual(
      CL.foreignSections(out),
      [],
      `${name}: foreign after write`,
    );
    // a move, not a delete: non-blank lines in + the new row = non-blank lines out
    assert.deepEqual(
      kNonBlank(out),
      [...kNonBlank(doc), K_ROW].sort(),
      `${name}: lines lost or invented`,
    );
    // idempotent: a second write changes only its own row
    const twice = CL.upsertChangeLog(out, K_ENTRY_2, { docType: "task" });
    assert.equal(
      twice,
      out.replace(`${K_ROW}\n`, `${K_ROW}\n${K_ROW_2}\n`),
      `${name}: second write changed more than its row`,
    );
  }
});

test("K10 obs #104 composition: an absorbed heading above the marker and a lifted section", () => {
  const head = [...K_HEAD, "## Change Log", ""];
  const doc = kDoc(
    ["## Deferred Work", "", "- CR-9 carried.", "", ...K_TABLE],
    head,
  );
  const out = CL.upsertChangeLog(doc, K_ENTRY, { docType: "task" });
  assert.equal(out.split("## Change Log").length - 1, 1, out);
  assert.ok(out.indexOf("## Deferred Work") < out.indexOf(CL.CL_START));
  assert.ok(out.indexOf(CL.CL_START) < out.indexOf("## Change Log"));
});

test("K11 liftForeignSections repairs without a row: same rows, sections outside", () => {
  const doc =
    K_CASES["task.203 — a DoD section between the heading and the table"];
  const { content, lifted } = CL.liftForeignSections(doc);
  assert.deepEqual(lifted, ["## Definition of Done - PASSED ✅"]);
  assert.deepEqual(CL.extractEntries(content), CL.extractEntries(doc));
  assert.deepEqual(CL.foreignSections(content), []);
  assert.deepEqual(kNonBlank(content), kNonBlank(doc));
  // and it agrees with the write path apart from the row
  assert.equal(
    CL.upsertChangeLog(doc, K_ENTRY, { docType: "task" }),
    content.replace(`${K_TABLE[2]}\n`, `${K_TABLE[2]}\n${K_ROW}\n`),
  );
});

// --- task.230 QA cycle 1: the log's table starts under its own heading ------
// The log's table was the first date-first row anywhere in the block, then the
// first `| Date |` header, then the first pipe line — document-wide matches
// that a foreign section's own table could win. Its heading moved out and its
// rows stayed in the log as history (CR-1, CR-2), and the header back-up could
// walk into a foreign table written directly above the heading (CR-3).

const K_CR_CASES = {
  "CR-1 a before-side foreign section with a date-first table": kDoc([
    "## Definition of Done",
    "",
    "| Date | Run | Result |",
    "|---|---|---|",
    "| 2026-10-02 | run 1 | gaps |",
    "",
    "## Change Log",
    "",
    ...K_TABLE,
  ]),
  "CR-3 a foreign table directly above the heading, no blank line": kDoc([
    "## Checks",
    "",
    "| Check | Result |",
    "|---|---|",
    "| a | ok |",
    "## Change Log",
    ...K_TABLE,
  ]),
};

test("K12 a foreign section's dated or adjacent table moves with it, whole", () => {
  const stray = {
    "CR-1 a before-side foreign section with a date-first table":
      "| 2026-10-02 | run 1 | gaps |",
    "CR-3 a foreign table directly above the heading, no blank line":
      "| a | ok |",
  };
  for (const [name, doc] of Object.entries(K_CR_CASES)) {
    for (const out of [
      CL.upsertChangeLog(doc, K_ENTRY, { docType: "task" }),
      CL.liftForeignSections(doc).content,
    ]) {
      assert.ok(
        !kBlock(out).includes(stray[name]),
        `${name}: row left in the log`,
      );
      assert.ok(
        out.indexOf(stray[name]) < out.indexOf(CL.CL_START),
        `${name}: row not above the start marker`,
      );
      assert.deepEqual(
        CL.extractEntries(out).filter((row) => row !== K_ROW),
        CL.extractEntries(kDoc(["## Change Log", "", ...K_TABLE])),
        `${name}: log history changed`,
      );
      assert.deepEqual(
        CL.foreignSections(out),
        [],
        `${name}: foreign after write`,
      );
    }
  }
});

test("K13 a block with no log table: a foreign section's table leaves whole", () => {
  const doc = kDoc([
    "## Change Log",
    "",
    "## Deferred Work",
    "",
    "| Item | Owner |",
    "|---|---|",
    "| thing | dev |",
  ]);
  assert.deepEqual(
    CL.foreignSections(doc).map(({ side, heading }) => ({ side, heading })),
    [{ side: "after", heading: "## Deferred Work" }],
  );
  const { content } = CL.liftForeignSections(doc);
  assert.ok(
    !kBlock(content).includes("| thing | dev |"),
    "row left in the log",
  );
  assert.ok(
    !kBlock(content).includes("| Item | Owner |"),
    "header left in the log",
  );
  assert.ok(
    content.indexOf("| thing | dev |") > content.indexOf(CL.CL_END),
    "row not below the end marker",
  );
  const out = CL.upsertChangeLog(doc, K_ENTRY, { docType: "task" });
  assert.deepEqual(CL.extractEntries(out), [K_ROW]);
  assert.deepEqual(CL.foreignSections(out), []);
});

test("K14 a log whose rows the parser cannot read: an after-side dated table stays out", () => {
  const doc = kDoc([
    "## Change Log",
    "",
    "| Version | Date | Notes |",
    "|---|---|---|",
    "| 1.0 | 2026-01-01 | first |",
    "",
    "## DoD",
    "",
    "| Date | Check |",
    "|---|---|",
    "| 2026-02-02 | verified |",
  ]);
  assert.deepEqual(
    CL.foreignSections(doc).map(({ side, heading }) => ({ side, heading })),
    [{ side: "after", heading: "## DoD" }],
  );
  const { content } = CL.liftForeignSections(doc);
  assert.ok(!kBlock(content).includes("| 2026-02-02 | verified |"));
  assert.ok(kBlock(content).includes("| 1.0 | 2026-01-01 | first |"));
});

test("K15 an authoring note under the heading stays when a section above is lifted", () => {
  const doc = kDoc([
    "## Deferred Work",
    "",
    "- carried",
    "",
    "## Change Log",
    "",
    "_Append-only; newest at the bottom._",
    "",
    ...K_TABLE,
  ]);
  for (const out of [
    CL.upsertChangeLog(doc, K_ENTRY, { docType: "task" }),
    CL.liftForeignSections(doc).content,
  ]) {
    assert.ok(kBlock(out).includes("_Append-only; newest at the bottom._"));
    assert.ok(!kBlock(out).includes("- carried"));
  }
});

test("K16 properties hold on the cycle-1 shapes: one definition, idempotent, a move", () => {
  for (const [name, doc] of Object.entries(K_CR_CASES)) {
    const out = CL.upsertChangeLog(doc, K_ENTRY, { docType: "task" });
    assert.deepEqual(kNonBlank(out), [...kNonBlank(doc), K_ROW].sort(), name);
    const twice = CL.upsertChangeLog(out, K_ENTRY_2, { docType: "task" });
    assert.equal(
      twice,
      out.replace(`${K_ROW}\n`, `${K_ROW}\n${K_ROW_2}\n`),
      name,
    );
  }
});

// --- task.230 QA cycle 2: the log's own section decides --------------------
// Any table under the log's heading, before the next foreign heading, is the
// log's. Only when that section holds none does the search look past a foreign
// heading, and then only for a log-shaped table: a header naming Date and one
// of Version, Description, Change or Author, else entry rows. A block with no
// heading inside takes no table that sits under a foreign heading unless it is
// log-shaped.

const K_VD_LOG = [
  "| Version | Date | Change | Author |",
  "|---|---|---|---|",
  "| 1.0 | 2026-01-01 | first | me |",
];
const K_C2_CASES = {
  "CR2-1 a Version|Date log behind a DoD section": kDoc([
    "## Change Log",
    "",
    "## DoD",
    "",
    "done",
    "",
    ...K_VD_LOG,
  ]),
  "CR2-2 a Date|Description log above a Release Matrix with Date|Version": kDoc(
    [
      "## Change Log",
      "",
      "| Date | Description | Author |",
      "|---|---|---|",
      "| 2026-01-01 | first | me |",
      "",
      "## Release Matrix",
      "",
      "| Date | Version | Platform |",
      "|---|---|---|",
      "| 2026-02-01 | 2.0 | ios |",
    ],
  ),
  "CR2-3 a headingless block whose DoD table comes first": kDoc(
    [
      "## Definition of Done",
      "",
      "| Check | Result |",
      "|---|---|",
      "| tests | pass |",
      "",
      ...K_VD_LOG,
    ],
    [...K_HEAD, "## Change Log", ""],
  ),
};

test("K17 a Version|Date log behind a DoD section stays in the log", () => {
  const doc = K_C2_CASES["CR2-1 a Version|Date log behind a DoD section"];
  for (const out of [
    CL.upsertChangeLog(doc, K_ENTRY, { docType: "task" }),
    CL.liftForeignSections(doc).content,
  ]) {
    assert.ok(kBlock(out).includes(K_VD_LOG[2]), "log row left the markers");
    assert.ok(!kBlock(out).includes("## DoD"), "DoD left in the block");
    assert.ok(out.indexOf("## DoD") < out.indexOf(CL.CL_START));
    assert.deepEqual(CL.foreignSections(out), []);
  }
});

test("K18 a foreign Date|Version table never beats a table under the log's heading", () => {
  const doc =
    K_C2_CASES[
      "CR2-2 a Date|Description log above a Release Matrix with Date|Version"
    ];
  assert.deepEqual(
    CL.foreignSections(doc).map(({ side, heading }) => ({ side, heading })),
    [{ side: "after", heading: "## Release Matrix" }],
  );
  const { content } = CL.liftForeignSections(doc);
  assert.ok(!kBlock(content).includes("| 2026-02-01 | 2.0 | ios |"));
  assert.ok(kBlock(content).includes("| 2026-01-01 | first | me |"));
  assert.ok(
    content.indexOf("| 2026-02-01 | 2.0 | ios |") > content.indexOf(CL.CL_END),
  );
});

test("K19 a headingless block: the DoD keeps its table, the log keeps its own", () => {
  const doc =
    K_C2_CASES["CR2-3 a headingless block whose DoD table comes first"];
  assert.deepEqual(
    CL.foreignSections(doc).map(({ side, heading }) => ({ side, heading })),
    [{ side: "before", heading: "## Definition of Done" }],
  );
  const { content } = CL.liftForeignSections(doc);
  assert.ok(
    !kBlock(content).includes("| tests | pass |"),
    "DoD row in the log",
  );
  assert.ok(content.indexOf("| tests | pass |") < content.indexOf(CL.CL_START));
  assert.ok(kBlock(content).includes(K_VD_LOG[2]), "log row left the markers");
});

test("K20 a doubled Change Log heading converges on the first write", () => {
  const doc = kDoc([
    "## Change Log",
    "",
    "## DoD",
    "",
    "done",
    "",
    "## Change Log",
    "",
    ...K_TABLE,
  ]);
  const out = CL.upsertChangeLog(doc, K_ENTRY, { docType: "task" });
  assert.ok(!kBlock(out).includes("## DoD"));
  assert.equal(
    out.split("\n").filter((l) => /^#{1,6}\s+Change Log\s*$/.test(l)).length,
    1,
    "one Change Log heading after the write",
  );
  assert.deepEqual(CL.extractEntries(out), [K_TABLE[2], K_ROW]);
  const twice = CL.upsertChangeLog(out, K_ENTRY_2, { docType: "task" });
  assert.equal(twice, out.replace(`${K_ROW}\n`, `${K_ROW}\n${K_ROW_2}\n`));
});

test("K21 properties hold on the cycle-2 shapes: one definition, idempotent, a move", () => {
  for (const [name, doc] of Object.entries(K_C2_CASES)) {
    const out = CL.upsertChangeLog(doc, K_ENTRY, { docType: "task" });
    assert.deepEqual(
      CL.foreignSections(out),
      [],
      `${name}: foreign after write`,
    );
    // The writer renders the log's header in the canonical form (as the base
    // engine does), so the log's own header and separator are compared out;
    // every other line, the DoD's table included, must survive.
    const without = (lines, drop) => {
      const rest = [...lines];
      for (const d of drop) rest.splice(rest.indexOf(d), 1);
      return rest;
    };
    // The log's own header row (Version|Date or Date|Description; the CR2-2
    // foreign table is Date|Version, so it does not match) and its separator,
    // the row below it.
    const blockLines = kBlock(doc).split("\n");
    const at = blockLines.findIndex((l) =>
      /^\|\s*(Version\s*\|\s*Date|Date\s*\|\s*Description)\s*\|/.test(l),
    );
    assert.ok(at !== -1, `${name}: log header not found`);
    assert.deepEqual(
      without(kNonBlank(out), [K_TABLE[0], K_TABLE[1]]),
      [
        ...without(kNonBlank(doc), [blockLines[at], blockLines[at + 1]]),
        K_ROW,
      ].sort(),
      name,
    );
    const twice = CL.upsertChangeLog(out, K_ENTRY_2, { docType: "task" });
    assert.equal(
      twice,
      out.replace(`${K_ROW}\n`, `${K_ROW}\n${K_ROW_2}\n`),
      name,
    );
  }
});

test("K22 position beats shape: a table under the log's heading wins over a log-shaped one under a foreign heading", () => {
  const doc = kDoc([
    "## Change Log",
    "",
    "| Rev | When | What |",
    "|---|---|---|",
    "| r1 | Jan | first |",
    "",
    "## Audit",
    "",
    "| Date | Author |",
    "|---|---|",
    "| 2026-02-02 | auditor |",
  ]);
  assert.deepEqual(
    CL.foreignSections(doc).map(({ side, heading }) => ({ side, heading })),
    [{ side: "after", heading: "## Audit" }],
  );
  const { content } = CL.liftForeignSections(doc);
  assert.ok(kBlock(content).includes("| r1 | Jan | first |"));
  assert.ok(!kBlock(content).includes("| 2026-02-02 | auditor |"));
  assert.ok(
    content.indexOf("| 2026-02-02 | auditor |") > content.indexOf(CL.CL_END),
  );
});

// --- task.230 QA cycle 3: a sign-off table is not a log ----------------------
// Log-shaped means Date plus Version, Description or Change(s): Date plus
// Author alone is a sign-off table's header too. A table under the log's own
// heading wins when it looks like a log (log-shaped or dated rows); a
// log-shaped table past a foreign heading beats an own-section table that
// does not; only then does the first own-section table win.

const K_SIGNOFF = [
  "| Date | Reviewer | Author | Result |",
  "|---|---|---|---|",
  "| 2026-05-05 | qa | dev | PASS |",
];

test("K23 a Date/Author sign-off table under a DoD is the DoD's, not the log", () => {
  const doc = kDoc([
    "## Change Log",
    "",
    "## Definition of Done - PASSED",
    "",
    ...K_SIGNOFF,
    "",
    ...K_TABLE,
  ]);
  for (const out of [
    CL.upsertChangeLog(doc, K_ENTRY, { docType: "task" }),
    CL.liftForeignSections(doc).content,
  ]) {
    assert.ok(!kBlock(out).includes(K_SIGNOFF[2]), "sign-off row in the log");
    assert.ok(out.indexOf(K_SIGNOFF[2]) < out.indexOf(CL.CL_START));
    assert.ok(kBlock(out).includes(K_TABLE[2]), "log row left the log");
    assert.deepEqual(CL.foreignSections(out), []);
  }
});

test("K24 a headingless block: an own-section dated log beats a foreign sign-off table", () => {
  const doc = kDoc(
    [
      "| When | Version | What | Who |",
      "|---|---|---|---|",
      "| 2026-01-01 | 1 | a | me |",
      "",
      "## QA Sign-off",
      "",
      "| Date | Author | Verdict |",
      "|---|---|---|",
      "| 2026-02-02 | qa | PASS |",
    ],
    [...K_HEAD, "## Change Log", ""],
  );
  assert.deepEqual(
    CL.foreignSections(doc).map(({ side, heading }) => ({ side, heading })),
    [{ side: "after", heading: "## QA Sign-off" }],
  );
  const { content } = CL.liftForeignSections(doc);
  assert.ok(!kBlock(content).includes("| 2026-02-02 | qa | PASS |"));
  assert.ok(kBlock(content).includes("| 2026-01-01 | 1 | a | me |"));
});

test("K25 a legend under the heading does not beat a dated log past a foreign heading", () => {
  const doc = kDoc([
    "## Change Log",
    "",
    "| Key | Meaning |",
    "|---|---|",
    "| v | version |",
    "",
    "## DoD",
    "",
    "done",
    "",
    ...K_TABLE,
  ]);
  const { content } = CL.liftForeignSections(doc);
  assert.ok(kBlock(content).includes(K_TABLE[2]), "log row left the log");
  assert.ok(kBlock(content).includes("| v | version |"), "legend left the log");
  assert.ok(!kBlock(content).includes("## DoD"));
  assert.deepEqual(CL.extractEntries(content), [K_TABLE[2]]);
});

test("K26 a deeper ### Change Log heading is kept, not dropped as a repeat", () => {
  const doc = kDoc([
    "## Change Log",
    "",
    "### Change Log",
    "",
    "nested note",
    "",
    ...K_TABLE,
  ]);
  const out = CL.upsertChangeLog(doc, K_ENTRY, { docType: "task" });
  assert.ok(out.includes("### Change Log"), "deeper heading dropped");
  assert.deepEqual(kNonBlank(out), [...kNonBlank(doc), K_ROW].sort());
});

test("K27 an own-section dated log beats a log-shaped foreign table, with or without a heading", () => {
  const inner = [
    "| When | Notes |",
    "|---|---|",
    "| 2026-01-01 | first |",
    "",
    "## Release Matrix",
    "",
    "| Date | Version | Platform |",
    "|---|---|---|",
    "| 2026-02-01 | 2.0 | ios |",
  ];
  for (const doc of [
    kDoc(["## Change Log", "", ...inner]),
    kDoc(inner, [...K_HEAD, "## Change Log", ""]),
  ]) {
    assert.deepEqual(
      CL.foreignSections(doc).map(({ side, heading }) => ({ side, heading })),
      [{ side: "after", heading: "## Release Matrix" }],
    );
    const { content } = CL.liftForeignSections(doc);
    assert.ok(kBlock(content).includes("| 2026-01-01 | first |"));
    assert.ok(!kBlock(content).includes("| 2026-02-01 | 2.0 | ios |"));
  }
});

// ---------------------------------------------------------------------------
// L — blank-date continuation rows (bug.20)
// ---------------------------------------------------------------------------

const lDoc = (rows) =>
  [
    "# T",
    "",
    "<!-- change-log-start -->",
    "## Change Log",
    "",
    "| Date | Version | Description | Author |",
    "| ---------- | ------- | ----------- | ------ |",
    ...rows,
    "<!-- change-log-end -->",
    "",
  ].join("\n");
const lRows = (doc) =>
  doc
    .split("\n")
    .filter((l) => l.startsWith("|"))
    .slice(2);
const L_NEW = {
  date: "2026-11-05",
  version: "1.2",
  description: "DoD passed",
  author: "finalise",
};

test("L1 a blank-date continuation row stays under the row it continues", () => {
  const input = [
    "| 2026-11-05 | 1.0     | Initial draft | create-task |",
    "| 2026-11-05 | 1.1     | Review passed | review-task |",
    "|            |         | Status → ready-for-development | review-task |",
    "| 2026-11-05 |         | Implemented | develop-task |",
  ];
  const rows = lRows(CL.upsertChangeLog(lDoc(input), L_NEW));
  assert.deepEqual(rows.slice(0, 4), input);
  assert.match(rows[4], /DoD passed/);
  assert.equal(rows.length, 5);
});

test("L2 a continuation row travels with its entry row when a second block forces a sort", () => {
  const doc =
    lDoc([
      "| 2026-02-01 | 1.0 | Later | a |",
      "|            |     | continues Later | a |",
    ]) +
    [
      "<!-- github-sync-changelog-start -->",
      "| 2026-01-01 | Earlier |",
      "<!-- github-sync-changelog-end -->",
      "",
    ].join("\n");
  const rows = lRows(CL.upsertChangeLog(doc, L_NEW));
  const later = rows.findIndex((r) => r.includes("Later |"));
  assert.match(rows[later + 1], /continues Later/);
  assert.ok(rows.findIndex((r) => r.includes("Earlier")) < later);
});

test("L3 a blank-date row with no entry row above it stays leading, and a Version-first row is untouched", () => {
  const lead = "|            |         | orphan note | x |";
  const vf = "| 1.0 | 2026-01-01 | Version-first row | a |";
  const rows = lRows(CL.upsertChangeLog(lDoc([lead, vf]), L_NEW));
  assert.deepEqual(rows.slice(0, 2), [lead, vf]);
});
