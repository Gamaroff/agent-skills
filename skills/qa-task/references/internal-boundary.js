#!/usr/bin/env node
// AUTO-GENERATED — DO NOT EDIT. Source: shared/resources/internal-boundary.js. Regenerate via `npm run bundle`.
"use strict";

// Does a `boundary: internal` reason hold? (task.374, obs #203)
//
// /finalise Step 3c honours `internal` on three conditions: internal_reason is
// present, it begins with the entry as `path#export`, and that entry is not one
// of the entries a sink models. QA wrote the reason and only finalise checked
// it, so a gate passed and the DoD then failed it. Both now run this file.
//
// The disqualified list stays where it is, in finalise-dod-security-prompt.md:
// this file parses that table rather than keeping a second copy of it. A table
// that reads as empty is a broken reader, never "nothing is disqualified".
//
//   node internal-boundary.js check --reason-file <f> [--json]
//     exit 0  the reason holds
//     exit 1  it does not; each problem is printed
//     exit 2  could not look: bad arguments, an unreadable file, or the
//             disqualified table is missing or empty
//
// bundle-dependency: shared/resources/finalise-dod-security-prompt.md

const fs = require("fs");
const path = require("path");

const PROMPT = path.join(__dirname, "finalise-dod-security-prompt.md");
const HEADING = "**Entries disqualified from `internal`**";
const ENTRY = /^`([^\s`#]+)#([A-Za-z_$][\w$]*)`$/;
// Two questions, kept apart. Is the reason well formed? Any run without a space,
// a `#`, then a name: a path may hold almost anything ([slug].tsx, users.$id.ts,
// a script with no extension). Is its entry disqualified? Asked of the folded
// names below, so no mark written around an entry can answer it.
const REASON = /^([^\s#]+)#[`*"']*([A-Za-z_$][\w$]*)/;

/** The letters and digits of a name: what quotes, emphasis and `_` cannot change. */
const fold = (name) => name.replace(/[^A-Za-z0-9]/g, "").toLowerCase();

/** A file name without its line suffix, the marks around it, or its extension. */
function stem(file) {
  const trim = (s) => s.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, "");
  const bare = trim(
    trim(path.posix.basename(file)).replace(/:\d+(-\d+)?$/, ""),
  );
  return fold(bare.replace(/\.[A-Za-z0-9]+$/, ""));
}

/** `[{ file, exportName }]` from the prompt's disqualified table. Throws when it finds none. */
function readDisqualified(text) {
  const lines = String(text).split("\n");
  const at = lines.findIndex((l) => l.startsWith(HEADING));
  const rows = [];
  let inTable = false;
  for (const line of at === -1 ? [] : lines.slice(at + 1)) {
    if (!line.startsWith("|")) {
      if (inTable) break;
      continue;
    }
    inTable = true;
    const m = ENTRY.exec((line.split("|")[1] || "").trim());
    if (m) rows.push({ file: path.posix.basename(m[1]), exportName: m[2] });
  }
  if (!rows.length)
    throw new Error("the disqualified table was not found or has no rows");
  return rows;
}

/** finalise Step 3c's three conditions. `[]` when the reason holds. */
function internalReasonProblems(reason, disqualified) {
  const value = String(reason ?? "").trim();
  if (!value)
    return [
      "internal_reason is empty — begin it with the entry as path#export, then say why no sink models its input",
    ];
  const m = REASON.exec(value);
  if (!m)
    return [
      `internal_reason does not begin with path#export: "${value.slice(0, 80)}" — quote the value in the gate (an unquoted # starts a YAML comment), or probe the entry and record boundary: true`,
    ];
  const hit = disqualified.find(
    (d) => stem(d.file) === stem(m[1]) && fold(d.exportName) === fold(m[2]),
  );
  if (hit)
    return [
      `internal_reason names ${hit.file}#${hit.exportName}, which is disqualified from internal — probe it under the sink finalise-dod-security-prompt.md gives, and record boundary: true`,
    ];
  return [];
}

const USAGE = "usage: internal-boundary.js check --reason-file <f> [--json]";

function main(argv) {
  const json = argv.includes("--json");
  const args = argv.filter((a) => a !== "--json");
  const emit = (exitCode, reason, problems, message) => {
    if (json)
      process.stdout.write(
        JSON.stringify({ reason, problems, message, exitCode }, null, 2) + "\n",
      );
    else {
      const out = exitCode === 2 ? process.stderr : process.stdout;
      out.write(`${reason}: ${message}\n`);
      for (const p of problems) out.write(`✖ ${p}\n`);
    }
    return exitCode;
  };
  if (args[0] !== "check" || args[1] !== "--reason-file" || args.length !== 3)
    return emit(2, "usage", [], USAGE);
  let reason;
  let disqualified;
  try {
    reason = fs.readFileSync(args[2], "utf8");
    disqualified = readDisqualified(fs.readFileSync(PROMPT, "utf8"));
  } catch (e) {
    return emit(2, "could-not-look", [], e.message);
  }
  const problems = internalReasonProblems(reason, disqualified);
  return problems.length
    ? emit(1, "not-internal", problems, "the reason does not hold")
    : emit(0, "holds", [], "the reason holds");
}

module.exports = { readDisqualified, internalReasonProblems, main };

// process.exitCode, never a hard exit: a hard exit truncates a piped write (bug.3).
if (require.main === module) process.exitCode = main(process.argv.slice(2));
