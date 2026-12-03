#!/usr/bin/env node
// AUTO-GENERATED — DO NOT EDIT. Source: shared/resources/record-reviewed-blob.js. Regenerate via `npm run bundle`.
"use strict";

/**
 * record-reviewed-blob — stamp a review report with the revision it reviewed.
 *
 * task.201. `review-task`, `review-story` and `review-bug` call this as the last
 * edit of a review — after their own fixes and status edit, so the review's own
 * changes are inside the hash. It writes one line into the report:
 *
 *     **reviewed_blob:** <git hash-object of the document>
 *
 * directly under the report's `**Reviewed:**` (or `**Review Date:**`) line, or at
 * the end when there is none, replacing any earlier `**reviewed_blob:**` line.
 * The develop pipelines' Step 2 then reuses the review exactly when the
 * document's hash still matches (review-report-freshness.js, property 5).
 *
 * One writer for three skills: the line's spelling is the reader's contract, so
 * it is written in one place. The write is read back through the reader itself,
 * so a line the reader cannot see is reported, not assumed.
 *
 * Usage:
 *   record-reviewed-blob.js --doc <document> --report <review report> [--json]
 *
 * Exit codes: 0 for every outcome below (a review never halts over this line —
 * the cost of a missing stamp is one re-review); 2 for a usage error.
 *   reason: written | no-doc | no-report | git-failed | unreadable-after-write
 *   stored: true when the reviewed bytes were written to the document's object
 *           store (`git hash-object -w`), so criteria-drift.js can read them back;
 *           false outside a repository, where the stamp is the hash alone.
 */

const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const {
  reportReviewedBlob,
  isReviewedBlobLine,
  blankNonProse,
  splitFrontmatter,
} = require("./review-report-freshness.js");

const ANCHOR_RE =
  /^ {0,3}(?:[-*][ \t]+)?\*\*(?:Reviewed|Review Date)(?:\*\*:|:\*\*|\*\*)/;

/**
 * Pure: the report text with exactly one `**reviewed_blob:**` line for `blob`.
 *
 * Every earlier stamp is removed with the READER's matcher, in every spelling it
 * accepts, and from frontmatter too — a stamp the reader can see but the writer
 * leaves behind makes the report ambiguous (gate 1, CR-4). Both the removal and
 * the anchor search run on the reader's blanked-prose view, so a `**Reviewed:**`
 * or a stamp inside a fenced example is neither moved nor chosen (CR-5).
 */
function stampReport(reportText, blob) {
  const eol = reportText.includes("\r\n") ? "\r\n" : "\n";
  const lines = reportText.split(/\r?\n/);
  // Frontmatter is what the READER calls frontmatter (gate 2, CR-4): its
  // splitFrontmatter rejects a `---` block that is not YAML, and such a block
  // stays body here too. Within real frontmatter, every TOP-LEVEL key spelling
  // the reader accepts (`reviewed_blob:`, `"reviewed_blob":`, `reviewed_blob :`)
  // goes — column 0 only, like the reader's own key match; a nested key is
  // neither read nor removed (gate 3, CR-2).
  const { body: bodyText } = splitFrontmatter(reportText);
  const bodyLines =
    bodyText === reportText ? lines.length : bodyText.split(/\r?\n/).length;
  const fmEnd = lines.length - bodyLines;
  const head = lines
    .slice(0, fmEnd)
    .filter((l, i) => i === 0 || !/^["']?reviewed_blob["']?\s*:/.test(l));
  let body = lines.slice(fmEnd);
  const prose = blankNonProse(body.join("\n")).split("\n");
  // A stamp line is deleted only when the raw line IS the stamp. A line that
  // carries more than its prose view shows (an unclosed `<!--`, a trailing
  // comment) keeps its other content; its hash is rewritten instead, so the
  // reader still sees one hash and nothing below it changes view (CR-5).
  const out = [];
  const outProse = [];
  body.forEach((l, i) => {
    const view = prose[i] || "";
    if (!isReviewedBlobLine(view)) {
      out.push(l);
      outProse.push(view);
    } else if (l.trim() !== view.trim()) {
      out.push(l.replace(/[0-9a-fA-F]{40}(?:[0-9a-fA-F]{24})?/, blob));
      outProse.push(view);
    }
  });
  body = out;
  const stamp = `**reviewed_blob:** ${blob}`;
  const at = outProse.findIndex((l) => ANCHOR_RE.test(l));
  if (at >= 0) body.splice(at + 1, 0, stamp);
  else {
    while (body.length && body[body.length - 1] === "") body.pop();
    body.push("", stamp, "");
  }
  return [...head, ...body].join(eol);
}

function record(doc, report) {
  if (!doc || !fs.existsSync(doc)) return { reason: "no-doc", blob: null };
  if (!report || !fs.existsSync(report))
    return { reason: "no-report", blob: null };
  // `-w` stores the reviewed bytes as a blob, so criteria-drift.js can read the
  // document exactly as reviewed. A bare hash named an object nothing wrote: by
  // the time QA read it, Step 3 had edited the document, and the drift base fell
  // back to a commit that predates the review's own fixes — every criterion the
  // review added read as unapproved drift (obs #193, three recurrences).
  // git runs in the DOCUMENT's directory: `-w` writes to the repository of its
  // cwd, and the caller's cwd need not be the document's repository. Outside any
  // repository `-w` fails; the stamp is still the plain hash (stored: false).
  const g = (args) =>
    execFileSync("git", args, {
      encoding: "utf8",
      maxBuffer: 256 * 1024 * 1024,
      cwd: path.dirname(path.resolve(doc)),
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  const base = path.basename(doc);
  let blob;
  let stored = true;
  try {
    blob = g(["hash-object", "-w", "--", base]);
  } catch {
    stored = false;
    try {
      blob = g(["hash-object", "--", base]);
    } catch {
      return { reason: "git-failed", blob: null, stored };
    }
  }
  fs.writeFileSync(report, stampReport(fs.readFileSync(report, "utf8"), blob));
  const back = reportReviewedBlob(fs.readFileSync(report, "utf8"));
  if (back.blob !== blob)
    return { reason: "unreadable-after-write", blob, stored };
  return { reason: "written", blob, stored };
}

function main(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--json") o.json = true;
    else if (
      (argv[i] === "--doc" || argv[i] === "--report") &&
      i + 1 < argv.length
    )
      o[argv[i].slice(2)] = argv[++i];
    else {
      process.stderr.write(
        "usage: record-reviewed-blob.js --doc <document> --report <review report> [--json]\n",
      );
      process.exitCode = 2;
      return;
    }
  }
  if (!o.doc || !o.report) {
    process.stderr.write(
      "usage: record-reviewed-blob.js --doc <document> --report <review report> [--json]\n",
    );
    process.exitCode = 2;
    return;
  }
  const r = { ...record(o.doc, o.report), exitCode: 0 };
  process.stdout.write(
    o.json
      ? `${JSON.stringify(r)}\n`
      : `reviewed_blob: ${r.reason}${r.blob ? ` ${r.blob}` : ""}\n`,
  );
  process.exitCode = 0;
}

if (require.main === module) main(process.argv.slice(2));

module.exports = { stampReport, record };
