#!/usr/bin/env node
// AUTO-GENERATED — DO NOT EDIT. Source: shared/resources/criteria-grades.js. Regenerate via `npm run bundle`.
"use strict";

// QA's per-criterion grades, held to finalise's rules (task.374).
//
// finalise-dod-ac-prompt.md Step 3 defines how a criterion is graded: the two
// citations, the kinds that need no test citation, the member-by-member rule
// for a criterion over a set, where a record or a measurement may live. The QA
// gate carried one grade line in prose, so QA and finalise disagreed after the
// gate had passed. The gate now carries `criteria_grades`, one entry per
// criterion, and qa-read-back.js runs this check over it.
//
// The rules live in the prompt. This file checks that a grade ANSWERS them; it
// never decides a grade. Where finalise accepts more than one form, this check
// accepts all of them: a read-back stricter than finalise halts correct work.
// It is laxer in one place, on purpose: whether a cited test runs on the PR
// (the prompt's execution rule) needs the project's CI configuration.
//
// Pure: no I/O, no process.exit. The caller supplies `resolve`.

const { LOCATIONS } = require("./finalise-record-preflight.js");

const CRITERION_KINDS = Object.freeze([
  "behaviour",
  "no-unit-tests",
  "documentation",
  "measured",
  "process",
  "ci-state",
  "re-run",
]);

// DEFERRED-CI is finalise's own ungraded state for a CI-state criterion.
// UNVERIFIED is QA's: finalise would grade it FAIL, and this check treats it so.
const STATUSES = Object.freeze(["PASS", "FAIL", "UNVERIFIED", "DEFERRED-CI"]);

// Flags a criterion over a set, or a parity of two modes. The flag asks for a
// member list or a stated reason there is no set; it never grades.
const SET_SIGNAL =
  /\b(every|each|all|any)\b|\bagrees?\b|\bmatch(?:es)?\b|\bparity\b/i;

const CITATION = /^(.+?):(\d+)(?:-(\d+))?$/;
const NOT_APPLICABLE = /^NOT_APPLICABLE:/;
const NOT_A_RECORD = /\.implementation\.|implementation report/i;
// The files finalise accepts a measurement in: a QA report, a gate, a DoD. The
// first two are the record preflight's own patterns; it gives the DoD none,
// because finalise writes that file itself.
const RECORD_FILES = [
  ...LOCATIONS.map((l) => l.file).filter(Boolean),
  /\.dod\.\d+\..*\.md$/,
];

const ABSENT =
  "cite where it appears (file:line); an absent mechanism is a FAIL, not an empty cell";

const text = (v) =>
  v === undefined || v === null ? "" : String(v).trim().replace(/^`|`$/g, "");

/** `{ path, last }` for a `path:line` or `path:line-line` citation, else null. */
function citation(value) {
  const m = CITATION.exec(text(value));
  if (!m) return null;
  return {
    path: m[1].replace(/^\.\//, ""),
    first: Number(m[2]),
    last: Number(m[3] || m[2]),
  };
}

const isMap = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

const membersOf = (grade) =>
  Array.isArray(grade.members) ? grade.members.filter(isMap) : [];

/**
 * The gate reader takes a block list of maps and nothing else: a flow list reads
 * as a string, an inline map as a string item, and a list at its key's own
 * indent as null. Each of those would hide a member, so each is refused.
 */
function memberShape(id, g, problems) {
  if (!Object.hasOwn(g, "members")) return;
  if (Array.isArray(g.members) && g.members.every(isMap)) return;
  problems.push(
    `criterion #${id} members is not a block list of maps — write "- member:" two spaces deeper than "members:", with evidence: and status: under it, or write members: [] (a flow list, an inline map or a list at the key's own indent is not read)`,
  );
}

/** Every citation a grade carries, with the field that carries it. */
function citationsOf(grade) {
  return [
    ["code_citation", grade.code_citation],
    ["test_citation", grade.test_citation],
    ["record", grade.record],
    ...membersOf(grade).map((m) => [
      `member "${text(m.member)}" evidence`,
      m.evidence,
    ]),
  ];
}

/** Check 1 — exactly one grade for each index 1..N. Returns the index → grade map. */
function coverage(count, grades, problems) {
  const byId = new Map();
  for (const g of grades) {
    const id = Number(g && g.id);
    if (!Number.isInteger(id) || id < 1 || id > count) {
      problems.push(
        `criterion #${text(g && g.id) || "?"} is not a criterion of this document (it has ${count}) — number grades 1..${count} in document order`,
      );
      continue;
    }
    if (byId.has(id))
      problems.push(
        `criterion #${id} has more than one grade in criteria_grades`,
      );
    else byId.set(id, g);
  }
  for (let id = 1; id <= count; id++)
    if (!byId.has(id))
      problems.push(`criterion #${id} has no grade in criteria_grades`);
  return byId;
}

/** Check 2 — a kind and a status this check knows. */
function shape(id, g, problems) {
  if (!CRITERION_KINDS.includes(g.kind))
    problems.push(
      `criterion #${id} has kind "${text(g.kind)}" — use one of ${CRITERION_KINDS.join(", ")}`,
    );
  if (!STATUSES.includes(g.status))
    problems.push(
      `criterion #${id} has status "${text(g.status)}" — use one of ${STATUSES.join(", ")}`,
    );
  else if (g.status === "DEFERRED-CI" && g.kind !== "ci-state")
    problems.push(
      `criterion #${id} is DEFERRED-CI but its kind is ${text(g.kind)} — only a ci-state criterion is deferred`,
    );
}

/** Check 3 — a PASS carries the citations its kind needs. */
function citedByKind(id, g, problems) {
  if (g.status !== "PASS" || !CRITERION_KINDS.includes(g.kind)) return;
  if (!citation(g.code_citation))
    problems.push(`criterion #${id} is PASS with no code_citation — ${ABSENT}`);
  if (g.kind === "behaviour") {
    if (!citation(g.test_citation))
      problems.push(
        `criterion #${id} is a behaviour PASS with no test_citation — ${ABSENT}`,
      );
    return;
  }
  // A documentation criterion may cite the test that pins its document.
  if (!NOT_APPLICABLE.test(text(g.test_citation)) && !citation(g.test_citation))
    problems.push(
      `criterion #${id} (${g.kind}) is PASS with no test_citation — write "NOT_APPLICABLE: ${g.kind} criterion", or cite the test that pins it`,
    );
}

/** Check 4 — every citation points at a line that exists in a tracked file. */
function resolves(id, g, resolve, problems) {
  for (const [field, value] of citationsOf(g)) {
    const c = citation(value);
    if (!c) continue;
    const lines = resolve(c.path);
    if (lines === null)
      problems.push(
        `criterion #${id} ${field} cites ${c.path}, which is not a tracked or staged file — ${ABSENT}`,
      );
    else if (c.first > c.last)
      problems.push(
        `criterion #${id} ${field} cites a reversed range ${c.first}-${c.last} of ${c.path} — ${ABSENT}`,
      );
    else if (c.first < 1 || c.last > lines)
      problems.push(
        `criterion #${id} ${field} cites line ${c.last} of ${c.path}, which has ${lines} line(s) — ${ABSENT}`,
      );
  }
}

/** Check 5 — a criterion over a set is graded member by member. */
function overASet(id, criterion, g, problems) {
  const members = membersOf(g);
  const whole = [criterion.line, ...(criterion.continuation || [])]
    .filter(Boolean)
    .join(" ");
  const signal = SET_SIGNAL.exec(whole);
  if (
    signal &&
    g.status !== "DEFERRED-CI" &&
    members.length === 0 &&
    !text(g.set_reason)
  )
    problems.push(
      `criterion #${id} says "${signal[0]}" and carries neither members nor a set_reason — list each member with its evidence and status, or state why this is not a set`,
    );
  if (g.status !== "PASS") return;
  const failing = members.filter((m) => m.status !== "PASS");
  if (failing.length)
    problems.push(
      `criterion #${id} is PASS but ${failing.length} of ${members.length} members are not PASS: ${failing.map((m) => text(m.member) || "(unnamed)").join(", ")}`,
    );
  const uncited = members.filter(
    (m) => m.status === "PASS" && !citation(m.evidence),
  );
  if (uncited.length)
    problems.push(
      `criterion #${id} has PASS members with no evidence: ${uncited.map((m) => text(m.member) || "(unnamed)").join(", ")} — ${ABSENT}`,
    );
}

/**
 * Check 6 — a measurement is recorded in a QA report, a gate or a DoD. The
 * implementation report is committed too late to record one.
 */
function measured(id, g, cycleFiles, problems) {
  if (g.kind !== "measured" || g.status !== "PASS") return;
  if (NOT_A_RECORD.test(text(g.code_citation))) {
    problems.push(
      `criterion #${id} is a measured PASS citing the implementation report — cite the QA report or the gate`,
    );
    return;
  }
  const c = citation(g.code_citation);
  if (!c) return; // citedByKind reports a missing citation
  const name = c.path.split("/").pop();
  if (
    !RECORD_FILES.some((pattern) => pattern.test(name)) &&
    !Object.values(cycleFiles).includes(c.path)
  )
    problems.push(
      `criterion #${id} is a measured PASS citing ${c.path} — cite the line of the QA report, the gate or the DoD that records the figure and its command`,
    );
}

/**
 * Check 7 — a criterion that names the QA report or the gate has its record
 * there. `entry` is one row of finalise-record-preflight.js's `listed`.
 */
function recorded(entry, g, resolve, cycleFiles, problems) {
  const locations = entry.locations || [];
  const named = locations.filter((l) => l === "qa-report" || l === "gate");
  // QA cannot write the DoD: a criterion that also names it is finalise's.
  if (!named.length || locations.includes("dod") || g.status !== "PASS") return;
  const places = new Set([
    ...(entry.artifacts || []),
    ...named.map((l) => cycleFiles[l]).filter(Boolean),
  ]);
  const where = named.join(" or ");
  const inPlace = (value) => {
    const c = citation(value);
    return Boolean(
      c && places.has(c.path) && resolve(c.path) !== null && c.first >= 1,
    );
  };
  if (!inPlace(g.record))
    problems.push(
      `criterion #${entry.index} names the ${where} and its PASS has no record citation into one — write the record there, then cite its line in record`,
    );
  if (g.kind !== "process") return;
  const outside = membersOf(g).filter((m) => !inPlace(m.evidence));
  if (outside.length)
    problems.push(
      `criterion #${entry.index} names the ${where} and these members have no record there: ${outside.map((m) => text(m.member) || "(unnamed)").join(", ")}`,
    );
}

/** Check 8 — a criterion finalise would fail keeps the work in the QA loop. */
function verdictAgrees(id, g, gate, problems) {
  if (g.status !== "FAIL" && g.status !== "UNVERIFIED") return;
  const { decision, openIssues = 0, waived = false } = gate;
  const staysInLoop =
    decision === "FAIL" ||
    (decision === "WAIVED" && waived) ||
    (decision !== "PASS" && openIssues > 0);
  if (!staysInLoop)
    problems.push(
      `criterion #${id} is ${g.status} but the gate reads ${decision} with ${openIssues} open finding(s) — /finalise would fail it: add the finding to top_issues[] and gate FAIL or CONCERNS, or correct the grade`,
    );
}

/**
 * @param criteria   readCriteriaEntries(body): `[{ line, continuation }]`
 * @param grades     the gate's `criteria_grades`
 * @param listing    finalise-record-preflight.js check().listed
 * @param resolve    (repo-relative path) => line count, or null when the file is
 *                   neither tracked nor staged
 * @param cycleFiles `{ "qa-report": path, gate: path }` for this cycle
 * @param gate       `{ decision, openIssues, waived }`
 * @returns string[] problems, each opening "criterion #<index>"
 */
function gradeProblems({
  criteria,
  grades,
  listing = [],
  resolve,
  cycleFiles = {},
  gate,
}) {
  const count = (criteria || []).length;
  if (count === 0) return [];
  if (!Array.isArray(grades) || grades.length === 0)
    return [
      `criterion #1..#${count} are ungraded: the gate has no criteria_grades — grade every criterion by finalise-dod-ac-prompt.md Step 3`,
    ];
  const problems = [];
  const byId = coverage(count, grades, problems);
  for (const [id, g] of [...byId].sort((a, b) => a[0] - b[0])) {
    shape(id, g, problems);
    citedByKind(id, g, problems);
    memberShape(id, g, problems);
    resolves(id, g, resolve, problems);
    overASet(id, criteria[id - 1], g, problems);
    measured(id, g, cycleFiles, problems);
    for (const entry of listing)
      if (entry.index === id) recorded(entry, g, resolve, cycleFiles, problems);
    if (gate) verdictAgrees(id, g, gate, problems);
  }
  return problems;
}

module.exports = {
  CRITERION_KINDS,
  STATUSES,
  SET_SIGNAL,
  gradeProblems,
};
