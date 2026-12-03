#!/usr/bin/env node
// AUTO-GENERATED — DO NOT EDIT. Source: shared/resources/finalise-rerun-scope.js. Regenerate via `npm run bundle`.
/**
 * finalise-rerun-scope — give a `/finalise` re-run a fixed scope (task 242).
 *
 * The AC traceability agent judged every criterion from scratch on every run,
 * and each run judged them more finely than the last. task.239 ran `/finalise`
 * five times: run 5 failed SC-11 on three assertion groups no earlier run had
 * named, on a tree whose only change since run 4 was the task document
 * (observation #121). Nothing kept a machine-readable record of what the last
 * run passed, so nothing could be carried.
 *
 * Three commands:
 *
 *   scope      — read the newest prior AC record and decide what this run re-judges.
 *                `full` (judge everything — today's behaviour) or `scoped` (re-judge
 *                the reported gaps, the criteria whose text or evidence changed, and
 *                carry every other verdict). Every doubt fails toward `full`.
 *   merge      — enforce the scope on the agent's YAML: restore every carried verdict
 *                whatever the agent said, send a differing verdict to `advisories[]`,
 *                recompute `overall`, and build this run's record. `--doc` is required.
 *                Each refusal below writes nothing: a scope with no document
 *                (`scope-document-missing`, task 332) or another document's
 *                (`scope-document-mismatch`, task 331), then a result that names no
 *                document (`result-document-unnamed`, task 332), a file that does not
 *                exist, or another document (`result-document-mismatch`, task 331).
 *   resolve-ci — at Step 6, grade every `DEFERRED-CI` criterion from CI reading 1
 *                (SUCCESS → PASS, FAILURE → FAIL, anything else stays deferred),
 *                rewrite the merged result and the record, and return the
 *                re-folded section verdict the caller rebinds `AC_OVERALL` from
 *                (task 249).
 *
 * Peer of `tracker-comment.js` and `registry-tick.js`: `--json` prints a
 * `reason`, every answer exits 0, and only a usage error exits 2. Read `mode`
 * and `reason`, never the exit code alone.
 *
 * The record (`{STEM}.dod.{N}.ac.json`, schema 1) is the only state `scope`
 * reads. It holds the head the agents read, and per criterion its engine id,
 * text hash, verdict, citations and — for a quantified criterion — members.
 */

"use strict";

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execFileSync } = require("child_process");
const { parseYamlSubset } = require("./yaml-subset.js");
const agentReplyBlock = require("./agent-reply-block.js");
const {
  criteriaSection,
  readCriteriaEntries,
  RE_CHECKBOX,
  RE_NUMBERED,
} = require("./criteria-section.js");

const SCHEMA = 1;

// The four reasons a run is `full`, plus `no-criteria`: a document whose
// criteria section yields no line the engine can key has nothing to carry, and
// a scoped run over zero criteria would send every agent verdict to advisories.
const FULL_REASONS = Object.freeze([
  "no-prior-record",
  "prior-unreadable",
  "reopened",
  "head-not-ancestor",
  "no-criteria",
]);

// A CI-state criterion's status until Step 6 grades it from CI reading 1
// (task 249, obs #110). The AC agent runs before that reading exists, so it
// defers rather than guesses. It is never PASS: `computeOverall` folds it like
// any other non-PASS verdict, so an entry nothing resolved fails loudly.
const DEFERRED_CI = "DEFERRED-CI";

// The three answers of `resolve-ci`. Every one exits 0; the caller reads
// `overall` on all three and the CI decision table still governs the rest.
const RESOLVE_CI_REASONS = Object.freeze([
  "none-deferred", // no DEFERRED-CI criterion: nothing to resolve, overall unchanged
  "resolved", // every DEFERRED-CI criterion graded from the reading
  "ci-undecided", // the reading is neither SUCCESS nor FAILURE: entries stay deferred
]);

// The per-criterion outcomes of a scoped run (task § 3's table, plus task
// 249's ci-state).
const CRITERION_REASONS = Object.freeze([
  "new-criterion",
  "criterion-changed",
  "ci-state", // a CI-state criterion: graded from each run's own CI reading, never carried
  "rerun-at-head", // graded on a command run at one head (finalise-rerun-at-head.js), never carried
  "reported-gap",
  "evidence-changed",
  "evidence-unresolved",
  "unchanged",
]);

// The answers of finalise-rerun-at-head.js that say what was run: every other one is a refusal.
const RERUN_ANSWERED = Object.freeze(["ran", "none-named", "not-configured"]);

// The test citation the AC prompt gives a criterion it graded on a re-run command.
const RE_RERUN_CITATION = /^NOT_APPLICABLE: command re-run at the head\b/;

// ── criteria ────────────────────────────────────────────────────────────────

// What a criterion is, and where the section is, are criteria-section.js's
// (RE_CHECKBOX, RE_NUMBERED, criteriaSection): one reader for this engine,
// criteria-drift.js and the boundary CLI. This engine reads the criterion line
// only; criteria-drift.js also reads its continuation lines.
// A leading id the document wrote itself: `SC-7:`, `AC3.`, `**AC1**:`, `SC-12 —`.
const RE_LEADING_ID =
  /^(?:\*\*)?([A-Z]{1,6}-?\d+[A-Za-z]?)(?:\*\*)?\s*(?:[:.)—–-]|\*\*)\s*/;

function normaliseText(text) {
  return String(text).replace(/\s+/g, " ").trim();
}

function hashText(text) {
  return crypto
    .createHash("sha256")
    .update(normaliseText(text), "utf8")
    .digest("hex");
}

/**
 * Read the criteria of a story or task document. Returns
 * `[{ id, text, text_hash }]` in document order, or `[]` when the section is
 * absent or holds no criterion line. The id is the document's own leading id
 * when the line has one, else `#N` by position — and once any criterion carries
 * an id, an id-less sibling still gets `#N`, so every criterion has exactly one.
 */
function readCriteria(body) {
  const section = criteriaSection(body);
  if (section === null) return [];
  const out = [];
  for (const line of section.split("\n")) {
    const m = RE_CHECKBOX.exec(line) || RE_NUMBERED.exec(line);
    if (!m) continue;
    const text = normaliseText(m[1]);
    if (!text) continue;
    const idMatch = RE_LEADING_ID.exec(text);
    const id = idMatch ? idMatch[1] : `#${out.length + 1}`;
    out.push({ id, text, text_hash: hashText(text) });
  }
  return out;
}

function frontmatterStatus(body) {
  const fm = /^---\n([\s\S]*?)\n---/.exec(String(body));
  if (!fm) return null;
  const m = /^status:\s*['"]?([^'"\n]+?)['"]?\s*$/m.exec(fm[1]);
  return m ? m[1].trim() : null;
}

// `/finalise` Step 2's reopen rule, read the same way: a body that already
// carries an acceptance block while its status is not `accepted` was reopened,
// and a reopened document is new work.
function isReopened(body) {
  const prior = String(body)
    .split("\n")
    .filter((l) => /^## Definition of Done.*(PASSED|✅)/.test(l)).length;
  return prior > 0 && frontmatterStatus(body) !== "accepted";
}

// ── citations ───────────────────────────────────────────────────────────────

/**
 * Resolve the paths a citation names. A token contributes a path only when it
 * resolves to a tracked file, or to one gone since the prior head: a
 * repo-relative path as written, or a bare basename (any token without a
 * slash, a root file's name included), which resolves to every file that
 * carries it (at HEAD or gone). An abbreviated `:N-M`, a commit SHA
 * and `NOT_APPLICABLE: …` resolve to nothing.
 */
function resolveCitation(citation, tracked) {
  if (citation === null || citation === undefined) return [];
  const s = String(citation).trim();
  if (!s || /^NOT_APPLICABLE\b/i.test(s)) return [];
  const out = new Set();
  for (const raw of s.split(/[\s;,]+/)) {
    const token = raw
      .replace(/^[`'"(\[]+|[`'")\],.]+$/g, "")
      .replace(/:.*$/, "");
    if (!token) continue;
    // A token with a slash is a path, taken as written. A token without one is
    // a bare basename even when a repository-root file has that name: the
    // exact-path test would answer it with the root file alone and miss a
    // changed same-basename file elsewhere, and in merge's index it would
    // match a gone root file the basename rule excludes (QA cycle 9, QA9-1).
    if (token.includes("/")) {
      if (tracked.paths.has(token)) out.add(token);
      continue;
    }
    // A bare basename resolves to every file that carries it. The engine never
    // guesses which one a citation meant: the evidence changed when any
    // candidate changed (added, modified or gone — a gone path is always
    // changed), and is unchanged when none did. An ambiguous basename is
    // therefore never "unresolved", which a lone citation and the same token
    // beside an unchanged path would read differently (QA cycles 4–8, CR4-1,
    // CR6-1, QA7-1, QA8-1).
    for (const p of tracked.byBase.get(token) || []) out.add(p);
    for (const p of (tracked.goneByBase && tracked.goneByBase.get(token)) || [])
      out.add(p);
  }
  return [...out];
}

// The paths a citation may resolve to: the files tracked at HEAD, plus every
// path that changed since the prior head. A cited file deleted or renamed
// since then is in the second set only; without it the citation resolved to
// nothing and the criterion's other, unchanged paths carried it (task.242 QA
// cycle 2, CR2-3). The gone paths keep their own basename map: merged into
// HEAD's, a file moved under the same name (src/b.js → lib/b.js) made its
// bare basename ambiguous, and the move was carried (QA cycle 3, CR3-1);
// kept apart, a shared basename resolves to both and fails toward re-judge
// (CR4-1). `goneCandidates: false` is merge's index for a current-run
// citation: a bare basename this run's agent wrote meant a file at HEAD, so a
// gone path is no basename candidate (CR5-1). A gone path cited in full still
// resolves, and reads as changed.
function evidenceIndex(trackedPaths, changed, { goneCandidates = true } = {}) {
  const head = trackedIndex(trackedPaths);
  const gone = [...changed].filter((p) => !head.paths.has(p));
  for (const p of gone) head.paths.add(p);
  return {
    ...head,
    goneByBase: goneCandidates ? trackedIndex(gone).byBase : null,
  };
}

function trackedIndex(paths) {
  const byBase = new Map();
  for (const p of paths) {
    const b = path.posix.basename(p);
    if (!byBase.has(b)) byBase.set(b, []);
    byBase.get(b).push(p);
  }
  return { paths: new Set(paths), byBase };
}

function entryPaths(entry, tracked) {
  const paths = [
    ...resolveCitation(entry.code_citation, tracked),
    ...resolveCitation(entry.test_citation, tracked),
  ];
  for (const m of Array.isArray(entry.members) ? entry.members : []) {
    paths.push(...resolveCitation(m && m.evidence, tracked));
  }
  return [...new Set(paths)];
}

// A member's evidence: `changed`, `unresolved` or `unchanged`.
function memberEvidence(member, tracked, changed) {
  const paths = resolveCitation(member && member.evidence, tracked);
  if (paths.length === 0) return "unresolved";
  return paths.some((p) => changed.has(p)) ? "changed" : "unchanged";
}

// ── git ─────────────────────────────────────────────────────────────────────

function git(cwd, args) {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    // `ls-files -z` of a large repository prints more than Node's 1 MiB default (task 351).
    maxBuffer: 256 * 1024 * 1024,
  });
}

const DIFF_NAMES = ["diff", "--name-only", "--no-renames", "-z"];
const nameList = (s) => s.split("\0").filter(Boolean);

function gitIo(cwd) {
  return {
    revParse: (ref) =>
      git(cwd, ["rev-parse", "--verify", `${ref}^{commit}`]).trim(),
    isAncestor: (a, b) => {
      try {
        git(cwd, ["merge-base", "--is-ancestor", a, b]);
        return true;
      } catch {
        return false;
      }
    },
    // Committed changes since the prior head, plus the tracked files the
    // working tree has changed since HEAD. A superset of the committed diff,
    // so an uncommitted edit to a cited file re-judges rather than carries.
    // --no-renames: a rename is listed under both names, so a citation of the
    // old name is seen as changed (CR2-3). -z: raw names, as `tracked` reads
    // them; a C-quoted non-ASCII name never matched a citation (QA cycle 3,
    // CR3-2).
    changed: (from, to) =>
      new Set([
        ...nameList(git(cwd, [...DIFF_NAMES, from, to])),
        ...nameList(git(cwd, [...DIFF_NAMES, "HEAD"])),
      ]),
    // The tracked files the working tree has changed since HEAD: what this
    // run's agents read and the head does not hold (CR2-4).
    dirty: () => nameList(git(cwd, [...DIFF_NAMES, "HEAD"])),
    tracked: () => nameList(git(cwd, ["ls-files", "-z"])),
  };
}

// ── scope ───────────────────────────────────────────────────────────────────

function fullScope(reason, criteria, head, extra = {}) {
  return {
    reason,
    exitCode: 0,
    mode: "full",
    head,
    criteria,
    rejudge: criteria.map((c) => ({ id: c.id, reason: "full" })),
    carry: [],
    ...extra,
  };
}

/**
 * The texts of the criteria a finalise-rerun-at-head.js record lists, as readCriteria reads them. Its
 * `criteria[].index` counts readCriteriaEntries from 1, so the line is looked up there and not by this
 * engine's own position, which skips an empty criterion. Throws when the record names a criterion this
 * document does not have, or has in other words: it is another document's, or another state of it.
 */
function rerunCriterionLines(rerun, docBody) {
  const out = new Set();
  if (!rerun) return out;
  const entries = readCriteriaEntries(docBody) || [];
  for (const r of Array.isArray(rerun.runs) ? rerun.runs : [])
    for (const c of Array.isArray(r.criteria) ? r.criteria : []) {
      const entry = entries[c.index - 1];
      if (!entry)
        throw new Error(
          `the re-run record names criterion #${c.index}; the document has ${entries.length}`,
        );
      const text = [entry.line, ...entry.continuation]
        .filter(Boolean)
        .join(" ")
        .trim();
      if (c.text !== text)
        throw new Error(
          `the re-run record's criterion #${c.index} is not the document's; run the re-run block again`,
        );
      out.add(normaliseText(entry.line));
    }
  return out;
}

/**
 * Decide what this run re-judges.
 *
 * @param {object} input
 * @param {string|null} input.priorText  the prior record's raw text, or null when there is none
 * @param {string}      input.priorPath  the prior record's path, for messages
 * @param {string}      input.docBody    the document's text
 * @param {string}      input.head       the commit this run's agents read
 * @param {object|null} input.rerun      this run's finalise-rerun-at-head.js record, or null
 * @param {object}      io               { isAncestor, changed, tracked } — gitIo(cwd) in the CLI
 */
function scope(input, io) {
  const s = scopeOf(input, io);
  // What the agents of THIS run will read beyond the head. merge copies it into
  // the record, and the next scope treats it as changed: a verdict made on an
  // uncommitted edit that is later discarded is not carried (CR2-4).
  return { ...s, dirty: io.dirty ? io.dirty() : [] };
}

function scopeOf(input, io) {
  const criteria = readCriteria(input.docBody);
  const head = input.head;
  if (input.priorText === null || input.priorText === undefined) {
    return fullScope("no-prior-record", criteria, head);
  }
  let prior;
  try {
    prior = JSON.parse(input.priorText);
  } catch {
    return fullScope("prior-unreadable", criteria, head, {
      prior_path: input.priorPath,
    });
  }
  if (
    !prior ||
    prior.schema !== SCHEMA ||
    typeof prior.head !== "string" ||
    !/^[0-9a-f]{40}$/.test(prior.head) ||
    !Array.isArray(prior.criteria)
  ) {
    return fullScope("prior-unreadable", criteria, head, {
      prior_path: input.priorPath,
    });
  }
  if (isReopened(input.docBody)) {
    return fullScope("reopened", criteria, head, {
      prior_path: input.priorPath,
    });
  }
  if (!io.isAncestor(prior.head, head)) {
    return fullScope("head-not-ancestor", criteria, head, {
      prior_path: input.priorPath,
      prior_head: prior.head,
    });
  }
  if (criteria.length === 0) {
    return fullScope("no-criteria", criteria, head, {
      prior_path: input.priorPath,
    });
  }

  const changed = io.changed(prior.head, head);
  // The prior run's agents also read these, uncommitted; HEAD may no longer
  // hold what they read, so they count as changed (CR2-4).
  for (const p of Array.isArray(prior.dirty_paths) ? prior.dirty_paths : [])
    if (typeof p === "string" && p) changed.add(p);
  const tracked = evidenceIndex(io.tracked(), changed);
  // Match by id when the document wrote ids, else by text hash: an id-less
  // criterion's `#N` moves when a sibling is inserted, its text does not.
  const hasIds = criteria.some((c) => !c.id.startsWith("#"));
  const priorById = new Map(prior.criteria.map((p) => [p.id, p]));
  const priorByHash = new Map(prior.criteria.map((p) => [p.text_hash, p]));

  const rerunLines = rerunCriterionLines(input.rerun, input.docBody);
  const rejudge = [];
  const carry = [];
  const carriedPrior = {};
  for (const c of criteria) {
    const p = hasIds ? priorById.get(c.id) : priorByHash.get(c.text_hash);
    if (!p) {
      rejudge.push({ id: c.id, reason: "new-criterion" });
      continue;
    }
    if (p.text_hash !== c.text_hash) {
      rejudge.push({ id: c.id, reason: "criterion-changed" });
      continue;
    }
    // A CI-state criterion's verdict is a reading of ONE head's CI. Its
    // citation is the CI config, which rarely changes, so the evidence rule
    // below would carry a PASS graded on an earlier head's run (task 249,
    // QA cycle 1, T249-QA-1). resolve-ci stamps ci_reading on every entry it
    // grades; an unresolved one still reads DEFERRED-CI.
    if (p.status === DEFERRED_CI || p.ci_reading) {
      rejudge.push({ id: c.id, reason: "ci-state" });
      continue;
    }
    // A criterion graded on a command's run is graded on ONE head's run, and its citation is the DoD
    // file, which the evidence rule below would read as unchanged (task 319). It is judged whole
    // whatever the prior verdict: a prior FAIL left to the member merge could be overturned by its
    // members while the command still fails (T319-CR-2). Two signals, either of which is enough: this
    // run's record lists the criterion (so a prior verdict reached another way is not carried past it,
    // T319-CR-5), or the prior verdict cites a re-run.
    if (
      rerunLines.has(c.text) ||
      RE_RERUN_CITATION.test(String(p.test_citation))
    ) {
      rejudge.push({ id: c.id, reason: "rerun-at-head" });
      continue;
    }
    if (p.status !== "PASS") {
      const members = Array.isArray(p.members) ? p.members : [];
      const carried = members.filter(
        (m) =>
          m &&
          m.status === "PASS" &&
          memberEvidence(m, tracked, changed) === "unchanged",
      );
      const carriedNames = new Set(carried.map((m) => m.member));
      rejudge.push({
        id: c.id,
        reason: "reported-gap",
        prior: { ...p, id: c.id },
        known_members: members.map((m) => m && m.member).filter(Boolean),
        carried_members: carried,
        rejudge_members: members
          .filter((m) => m && !carriedNames.has(m.member))
          .map((m) => m.member),
      });
      continue;
    }
    const paths = entryPaths(p, tracked);
    if (paths.some((x) => changed.has(x))) {
      rejudge.push({
        id: c.id,
        reason: "evidence-changed",
        paths: paths.filter((x) => changed.has(x)),
      });
    } else if (paths.length === 0) {
      rejudge.push({ id: c.id, reason: "evidence-unresolved" });
    } else {
      carry.push({ id: c.id, reason: "unchanged" });
      carriedPrior[c.id] = { ...p, id: c.id };
    }
  }
  return {
    reason: "prior-record",
    exitCode: 0,
    mode: "scoped",
    head,
    prior_path: input.priorPath,
    prior_head: prior.head,
    criteria,
    changed: [...changed].sort(),
    rejudge,
    carry,
    carried_prior: carriedPrior,
  };
}

/** The text substituted for `<RERUN_SCOPE>` in the AC prompt. */
function renderScopeText(s) {
  const quoteId = (id) => JSON.stringify(id);
  const textOf = new Map(s.criteria.map((c) => [c.id, c.text]));
  const short = (id) => {
    const t = textOf.get(id) || "";
    return t.length > 80 ? `${t.slice(0, 77)}…` : t;
  };
  const lines = [];
  if (s.mode === "full") {
    lines.push(`mode: full (${s.reason})`);
    if (s.criteria.length === 0) {
      lines.push(
        "No criterion line was read from the document. Judge every criterion, as in Step 3, with your own ids.",
      );
      return lines.join("\n");
    }
    lines.push(
      "Judge every criterion, as in Step 3. Use these ids as `ac_id`, quoted exactly:",
    );
    for (const c of s.criteria)
      lines.push(`- ${quoteId(c.id)}: ${short(c.id)}`);
    return lines.join("\n");
  }
  lines.push(
    `mode: scoped (prior record ${s.prior_path} at ${String(s.prior_head).slice(0, 12)})`,
  );
  lines.push("Use these ids as `ac_id`, quoted exactly. Re-judge:");
  for (const r of s.rejudge) {
    let line = `- ${quoteId(r.id)} (${r.reason}): ${short(r.id)}`;
    if (r.reason === "reported-gap" && r.prior && r.prior.non_member_fail) {
      line += `\n  prior non-member FAIL (re-check it): ${r.prior.non_member_fail}`;
    }
    if (r.reason === "reported-gap" && r.known_members.length > 0) {
      const carried = r.carried_members.map((m) => m.member);
      line += `\n  re-check members: ${r.rejudge_members.join("; ") || "(none)"}`;
      if (carried.length)
        line += `\n  carried members (do not re-judge): ${carried.join("; ")}`;
    }
    lines.push(line);
  }
  if (s.carry.length) {
    lines.push(
      "Carry (copy through unchanged; anything you see in one goes to `advisories`):",
    );
    for (const c of s.carry) lines.push(`- ${quoteId(c.id)}: ${short(c.id)}`);
  }
  return lines.join("\n");
}

// ── merge ───────────────────────────────────────────────────────────────────

function computeOverall(acs, docs) {
  // No criterion verdict at all is not "every criterion passed".
  if (acs.length === 0) return "NEEDS_MANUAL_REVIEW";
  // Only a literal PASS counts: a DEFERRED-CI criterion Step 6 has not resolved
  // is not met, so the section is PARTIAL or FAIL until it is (task 249).
  const docOk = (d) =>
    d && (d.status === "PASS" || d.status === "NOT_APPLICABLE");
  const allPass = acs.every((a) => a.status === "PASS") && docs.every(docOk);
  if (allPass) return "PASS";
  if (acs.length > 0 && !acs.some((a) => a.status === "PASS")) return "FAIL";
  return "PARTIAL";
}

// The record keeps three statuses: PASS, DEFERRED-CI (Step 6 rewrites it) and
// FAIL for everything else. Coercing DEFERRED-CI to FAIL here would leave
// Step 6 nothing to resolve in the record (task 249).
function recordStatus(status) {
  return status === "PASS" || status === DEFERRED_CI ? status : "FAIL";
}

function recordEntry(c, ac) {
  const status = recordStatus(ac.status);
  return {
    id: c.id,
    text_hash: c.text_hash,
    status,
    description: ac.description ?? null,
    code_citation: ac.code_citation ?? null,
    test_citation: ac.test_citation ?? null,
    members: Array.isArray(ac.members) ? ac.members : [],
    // Why a FAIL rested on something other than a member (CR2-2). Kept so the
    // next run's scope can name it, and is only meaningful beside a FAIL.
    non_member_fail: status === "FAIL" ? nonMemberFail(ac) : null,
    note: ac.note ?? null,
  };
}

// The agent's structured reason for a FAIL that is not a member: a non-empty
// string, or null. A note cannot be parsed; this field is what the merge reads.
function nonMemberFail(ac) {
  const v = ac && ac.non_member_fail;
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

// Re-judge a `reported-gap` criterion member by member (task § 3, *Members in
// a reported-gap re-judge*). Carried members keep their prior verdict; prior
// FAIL members and members whose evidence moved take the agent's (FAIL when it
// does not answer one); a member the prior record never listed, whose evidence
// is unchanged, is an advisory. The status is computed from the counted
// members, except that an agent FAIL stands when the members do not explain it
// (task.242 QA cycle 1, CR-3, CR-4).
function mergeReportedGap(r, agentAc, io, advisories) {
  const prior = r.prior;
  // No verdict for a gap: the prior FAIL stands, member-shaped or not. Carried
  // members alone cannot clear it — the prior FAIL may rest on no member at all
  // (task.242 QA cycle 2, CR2-1).
  if (!agentAc) {
    return {
      ...prior,
      ac_id: r.id,
      status: "FAIL",
      note: `no verdict returned for ${r.id}; prior FAIL stands`,
    };
  }
  if (r.known_members.length === 0 || agentAc.status === DEFERRED_CI) {
    // The prior gap was not member-shaped, or the agent deferred the criterion
    // to CI reading 1 (a CI-state criterion has no members to merge): an
    // ordinary re-judge.
    return { ...agentAc, ac_id: r.id };
  }
  const agentMembers = new Map(
    (Array.isArray(agentAc.members) ? agentAc.members : [])
      .filter((m) => m && m.member)
      .map((m) => [m.member, m]),
  );
  const carried = new Map(r.carried_members.map((m) => [m.member, m]));
  const known = new Set(r.known_members);
  const counted = [];
  for (const m of prior.members) {
    if (!m || !m.member) continue;
    const a = agentMembers.get(m.member);
    if (carried.has(m.member)) {
      counted.push(m);
      if (a && a.status !== m.status) {
        advisories.push({
          ac_id: r.id,
          note: `agent re-judged carried member ${m.member} as ${a.status}${a.evidence ? ` (${a.evidence})` : ""}`,
        });
      }
    } else if (a) {
      counted.push(a);
    } else {
      // Listed for re-check and not answered: the prior verdict rests on
      // evidence that moved (or was a FAIL), so it is not carried.
      counted.push({
        ...m,
        status: "FAIL",
        note: `no verdict returned for re-check member ${m.member}`,
      });
    }
  }
  for (const [name, a] of agentMembers) {
    if (known.has(name)) continue;
    const evidence = io.memberEvidence(a);
    if (evidence === "unchanged") {
      advisories.push({
        ac_id: r.id,
        note: `new member ${name} judged ${a.status} on unchanged evidence${a.evidence ? ` (${a.evidence})` : ""}${a.note ? `: ${a.note}` : ""}`,
      });
    } else {
      counted.push(a);
    }
  }
  const code = agentAc.code_citation ?? prior.code_citation ?? null;
  const test = agentAc.test_citation ?? prior.test_citation ?? null;
  // The members may overturn an agent FAIL only when the members explain it:
  // every member the agent failed is carried or was sent to advisories, AND
  // the agent named no non-member reason. A FAIL that names no failing member,
  // or that carries `non_member_fail`, rests on something else (the execution
  // rule, a test that does not cover the criterion), and stands. The field is
  // what tells "failed because of finer member G7" (task.239: overturned) from
  // "failed for X, and also listed G7" (stands) — a note cannot be parsed
  // (task.242 QA cycle 2, CR2-2).
  const agentFailed = agentAc.status !== "PASS";
  const agentFailMembers = [...agentMembers.values()].filter(
    (m) => m.status !== "PASS",
  );
  const explainedByMembers =
    !nonMemberFail(agentAc) &&
    agentFailMembers.length > 0 &&
    agentFailMembers.every(
      (m) => carried.has(m.member) || !known.has(m.member),
    );
  const pass =
    counted.length > 0 &&
    counted.every((m) => m.status === "PASS") &&
    code !== null &&
    test !== null &&
    agentAc.test_runs_per_pr !== false &&
    (!agentFailed || explainedByMembers);
  // An overturned FAIL keeps the agent's own words, as an advisory.
  if (pass && agentFailed && agentAc.note) {
    advisories.push({
      ac_id: r.id,
      note: `agent's FAIL overturned by the merged members: ${agentAc.note}`,
    });
  }
  // The agent's grade belongs to its FAIL. When the members overturn that FAIL
  // the merged criterion is a PASS, and a PASS carries no severity — a stale
  // `low` on it would read as a graded finding that is no longer there (task 257).
  const { severity: agentSeverity, ...agentRest } = agentAc;
  return {
    ...agentRest,
    ...(pass || agentSeverity === undefined ? {} : { severity: agentSeverity }),
    ac_id: r.id,
    description: agentAc.description ?? prior.description ?? null,
    status: pass ? "PASS" : "FAIL",
    code_citation: code,
    test_citation: test,
    members: counted,
    note: pass
      ? `PASS from merged members (${counted.length} counted)${agentFailed ? `; agent's FAIL rested on carried or advisory members` : ""}`
      : (agentAc.note ?? prior.note ?? null),
  };
}

/**
 * Read the AC agent's YAML the one way both the CLI checks and `merge()` read it. `ok: false` is
 * every answer `merge()` reports as `result-unparseable`: a parse that throws, and a parse that
 * holds no `ac_traceability.acs` list — `parseYamlSubset` returns `{}` for plain prose rather than
 * throwing (task 332). The CLI's document checks run only on `ok: true`, so they can never make
 * `result-unparseable` unreachable.
 */
function readAnswer(agentYaml) {
  let parsed;
  try {
    parsed = parseYamlSubset(String(agentYaml));
  } catch (err) {
    return { ok: false, message: String(err && err.message) };
  }
  const ac = parsed && (parsed.ac_traceability ?? parsed);
  if (!ac || typeof ac !== "object" || !Array.isArray(ac.acs))
    return {
      ok: false,
      message: "no ac_traceability.acs list in the agent's output",
    };
  return { ok: true, parsed, ac };
}

/**
 * The document an accepted answer says it is for: `ac_traceability.story_file`, then a root
 * `story_file` beside an `ac_traceability` block (task 332, G1-3). `null` when neither is a
 * non-empty string.
 */
function storyFileOf(answer) {
  const pick = (v) =>
    typeof v === "string" && v.trim() !== "" ? v.trim() : null;
  const named = pick(answer.ac.story_file);
  if (named !== null) return named;
  return answer.ac !== answer.parsed &&
    answer.parsed &&
    typeof answer.parsed === "object"
    ? pick(answer.parsed.story_file)
    : null;
}

/**
 * Whether two spellings name one document: resolved against the repository root, so an absolute
 * and a relative path to the same file agree; then, when they still differ, by real path, so a
 * symlinked checkout or temp directory does not refuse a correct answer (task 331).
 */
function sameDocument(cwd, a, b) {
  const ra = path.resolve(cwd, a);
  const rb = path.resolve(cwd, b);
  if (ra === rb) return true;
  try {
    return fs.realpathSync(ra) === fs.realpathSync(rb);
  } catch {
    return false;
  }
}

/**
 * Enforce a scope on the AC agent's YAML.
 *
 * @param {object} s           the `scope` result
 * @param {string} agentYaml   the AC agent's raw YAML
 * @param {object} opts        { dodN, document, answer? } — `answer` is readAnswer(agentYaml) when the
 *                             caller already read it; the CLI passes it, so one run parses once and
 *                             its document checks and this merge read the same answer (task 333)
 * @param {object} io          { tracked } — the CLI passes gitIo(cwd)
 */
function merge(s, agentYaml, opts, io) {
  const answer =
    opts && opts.answer !== undefined ? opts.answer : readAnswer(agentYaml);
  if (!answer.ok) {
    return {
      reason: "result-unparseable",
      exitCode: 0,
      mode: s.mode,
      message: answer.message,
    };
  }
  const { ac } = answer;
  const docs = Array.isArray(ac.docs) ? ac.docs : [];
  const advisories = (Array.isArray(ac.advisories) ? ac.advisories : []).filter(
    (a) => a && typeof a === "object",
  );
  const changed = new Set(s.changed || []);
  // A new member's evidence is this run's agent citing HEAD, so its bare
  // basename resolves against HEAD's files alone; the gone-candidate rule is
  // for the prior record's citations, written before the deletion (QA cycle 5,
  // CR5-1). A gone path cited in full still resolves, as changed. The
  // ambiguity rule is shared: a basename several HEAD files carry resolves to
  // all of them (QA7-1, QA8-1).
  const atHead = evidenceIndex(io.tracked(), changed, {
    goneCandidates: false,
  });
  const mio = { memberEvidence: (m) => memberEvidence(m, atHead, changed) };

  // Zero criteria: nothing to key on, so the agent's verdicts pass through.
  if (s.criteria.length === 0) {
    const acs = ac.acs.filter((a) => a && typeof a === "object");
    return finish(s, ac, acs, docs, advisories, [], [], opts);
  }

  const engineIds = new Set(s.criteria.map((c) => c.id));
  const agentById = new Map();
  const idMismatches = [];
  for (const a of ac.acs) {
    if (!a || typeof a !== "object") continue;
    const id = a.ac_id === undefined || a.ac_id === null ? "" : String(a.ac_id);
    if (engineIds.has(id)) {
      agentById.set(id, a);
      continue;
    }
    idMismatches.push(id || "(none)");
    advisories.push({
      ac_id: id || "(none)",
      note: `agent returned an id the engine did not issue (${a.status ? a.status : "no status"}${a.note ? `: ${a.note}` : ""}); not merged`,
    });
  }

  const rejudgeById = new Map(s.rejudge.map((r) => [r.id, r]));
  const acs = [];
  const entries = [];
  for (const c of s.criteria) {
    const agentAc = agentById.get(c.id);
    let merged;
    if (s.mode === "scoped" && s.carried_prior && s.carried_prior[c.id]) {
      const p = s.carried_prior[c.id];
      merged = {
        ac_id: c.id,
        description: p.description,
        status: p.status,
        code_citation: p.code_citation,
        test_citation: p.test_citation,
        members: p.members || [],
        note: p.note,
        carried: true,
      };
      if (agentAc && agentAc.status !== p.status) {
        advisories.push({
          ac_id: c.id,
          note: `agent re-judged a carried criterion as ${agentAc.status}${agentAc.note ? `: ${agentAc.note}` : ""}`,
        });
      }
    } else if (
      s.mode === "scoped" &&
      rejudgeById.get(c.id) &&
      rejudgeById.get(c.id).reason === "reported-gap"
    ) {
      merged = mergeReportedGap(
        rejudgeById.get(c.id),
        agentAc,
        mio,
        advisories,
      );
    } else if (agentAc) {
      merged = { ...agentAc, ac_id: c.id };
    } else {
      merged = {
        ac_id: c.id,
        description: c.text.slice(0, 80),
        status: "FAIL",
        code_citation: null,
        test_citation: null,
        note: `no verdict returned under id ${c.id}`,
      };
    }
    acs.push(merged);
    entries.push(recordEntry(c, merged));
  }
  return finish(s, ac, acs, docs, advisories, idMismatches, entries, opts);
}

function finish(s, ac, acs, docs, advisories, idMismatches, entries, opts) {
  const overall = computeOverall(acs, docs);
  const carried = s.mode === "scoped" ? s.carry.length : 0;
  const rejudged =
    s.mode === "scoped" ? s.rejudge.length : s.criteria.length || acs.length;
  const rerunScope = { mode: s.mode, reason: s.reason, rejudged, carried };
  const acResult = {
    ac_traceability: {
      ...ac,
      acs,
      docs,
      advisories,
      overall,
      ...(ac.overall !== undefined && ac.overall !== overall
        ? { agent_overall: ac.overall }
        : {}),
      id_mismatches: idMismatches,
      rerun_scope: rerunScope,
    },
  };
  const record = {
    schema: SCHEMA,
    dod_n: opts.dodN ?? null,
    head: s.head,
    // Tracked files the agents read uncommitted at this run (scope time). The
    // next scope counts them as changed, so a verdict resting on an edit that
    // never reached a commit is re-judged rather than carried (CR2-4).
    dirty_paths: Array.isArray(s.dirty) ? s.dirty : [],
    document: opts.document ?? null,
    // The AC answer this record was merged from: its size and SHA-256, and whether a hash handed
    // over by `extract` was checked against it (task 269). `verified: false` is an honest record of
    // a hand copy, not a defect: it says nothing checked the file against the agent's reply.
    result: opts.result ?? null,
    scope: rerunScope,
    criteria: entries.length
      ? entries
      : acs.map((a) =>
          recordEntry({ id: String(a.ac_id ?? ""), text_hash: null }, a),
        ),
    advisories,
  };
  return {
    reason: "merged",
    exitCode: 0,
    mode: s.mode,
    scope_line: `**Re-run scope:** ${s.mode} (${s.reason}) — ${rejudged} re-judged, ${carried} carried`,
    ac_result: acResult,
    record,
  };
}

// ── resolve-ci ──────────────────────────────────────────────────────────────

/**
 * The status a DEFERRED-CI criterion takes from CI reading 1's rollup, or
 * `null` when the reading decides nothing. Only SUCCESS passes: PENDING, NONE,
 * CANCELLED and UNKNOWN are undecided, and Step 6's CI table owns them (task
 * 249). A docs-only head the tree-equivalence arm satisfied arrives here as
 * SUCCESS, with its green sha passed separately.
 */
function ciResolution(rollup) {
  if (rollup === "SUCCESS") return "PASS";
  if (rollup === "FAILURE") return "FAIL";
  return null;
}

function ciReadingText({ rollup, ciHead, treeEq }) {
  return `CI reading 1: ${rollup}${treeEq ? ` (tree-equivalent to ${treeEq})` : ""}${ciHead ? ` @ ${ciHead}` : ""}`;
}

/**
 * A CI-state entry: still deferred, or already graded from a CI reading. Both
 * are graded again from each new reading — Step 8a retakes CI reading 1 on a
 * fix head and re-enters Step 6, and a verdict from the earlier head's reading
 * must not survive it (task 249, QA cycle 2, T249-QA-3).
 */
function isCiState(entry) {
  return (
    Boolean(entry) &&
    (entry.status === DEFERRED_CI || Boolean(entry.ci_reading))
  );
}

/** One CI-state verdict (an `acs` entry or a record entry) graded from `reading`. */
function gradeDeferred(entry, to, reading) {
  // A re-grade replaces the previous reading's note prefix rather than stacking it.
  let note = entry.note || null;
  const prior = entry.ci_reading ? `resolved from ${entry.ci_reading}` : null;
  if (note && prior && note.startsWith(prior))
    note = note.slice(prior.length).replace(/^ — /, "") || null;
  return {
    ...entry,
    status: to,
    ci_reading: reading,
    // A FAIL rests on the reading, not on a member: the next run's scope names it.
    non_member_fail: to === "FAIL" ? reading : null,
    note: `resolved from ${reading}${note ? ` — ${note}` : ""}`,
  };
}

/**
 * Grade every DEFERRED-CI criterion of a merged `ac_traceability` from CI
 * reading 1 and re-fold the section verdict. Pure: the CLI does the I/O.
 *
 * @param {object} ac    `ac_result.ac_traceability` from a `merge`
 * @param {object} ci    { rollup, ciHead, treeEq }
 * @returns {{reason: string, overall: string, acs: object[], resolved: object[], undecided: string[]}}
 */
function resolveDeferredCi(ac, ci) {
  const acs = Array.isArray(ac && ac.acs) ? ac.acs : [];
  const docs = Array.isArray(ac && ac.docs) ? ac.docs : [];
  const deferred = acs.filter(isCiState);
  if (deferred.length === 0) {
    return {
      reason: "none-deferred",
      overall: computeOverall(acs, docs),
      acs,
      resolved: [],
      undecided: [],
    };
  }
  const to = ciResolution(ci.rollup);
  if (to === null) {
    // An undecided reading decides nothing, and an earlier head's verdict is
    // not this head's: fold every CI-state entry as not met. Nothing is
    // written on this path, so the files keep the last decided reading.
    const held = acs.map((a) =>
      isCiState(a) && a.status !== DEFERRED_CI
        ? { ...a, status: DEFERRED_CI }
        : a,
    );
    return {
      reason: "ci-undecided",
      overall: computeOverall(held, docs),
      acs,
      resolved: [],
      undecided: deferred.map((a) => String(a.ac_id)),
    };
  }
  const reading = ciReadingText(ci);
  const resolved = [];
  const out = acs.map((a) => {
    if (!isCiState(a)) return a;
    resolved.push({ ac_id: String(a.ac_id), status: to });
    return gradeDeferred(a, to, reading);
  });
  return {
    reason: "resolved",
    overall: computeOverall(out, docs),
    acs: out,
    resolved,
    undecided: [],
    reading,
  };
}

// ── CLI ─────────────────────────────────────────────────────────────────────

const USAGE = [
  "usage:",
  "  finalise-rerun-scope.js scope --doc <document> --head <rev> [--prior <record.ac.json>] [--rerun-at-head <run.json|none>] [--json]",
  "  finalise-rerun-scope.js extract (--agent-id <id> | --transcript <file>) --out <path> [--block <info-string>] [--projects-root <dir>] [--json]",
  "  finalise-rerun-scope.js merge --scope <scope.json> --result <agent.yaml> --doc <document> [--sha256 <hex>] [--dod-n <N>] [--record-out <path>] [--json]",
  "  finalise-rerun-scope.js resolve-ci --merged <merged.json> --rollup <CI_ROLLUP> [--ci-head <sha>] [--tree-eq <sha>] [--record <record.ac.json>] [--json]",
].join("\n");

function parseArgs(argv) {
  const out = { cmd: argv[0], json: false };
  const takes = new Set([
    "--doc",
    "--head",
    "--prior",
    "--scope",
    "--result",
    "--dod-n",
    "--record-out",
    "--cwd",
    "--merged",
    "--rollup",
    "--ci-head",
    "--tree-eq",
    "--record",
    "--agent-id",
    "--transcript",
    "--block",
    "--out",
    "--projects-root",
    "--sha256",
    "--rerun-at-head",
  ]);
  for (let i = 1; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--json") out.json = true;
    else if (takes.has(a)) {
      const v = argv[i + 1];
      // `--prior ""` is a real answer (no prior record), so an empty value is
      // kept; only a missing value or another flag in its place is refused.
      if (v === undefined || /^--/.test(v))
        return { ...out, error: `${a} requires a value` };
      out[a.slice(2).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase())] = v;
      i++;
    } else return { ...out, error: `unknown argument: ${a}` };
  }
  return out;
}

function emit(json, payload) {
  if (json) process.stdout.write(JSON.stringify(payload, null, 2) + "\n");
  else if (payload.mode && payload.reason !== "usage") {
    process.stdout.write(
      `${payload.mode} (${payload.reason})${payload.scope_text ? `\n${payload.scope_text}` : ""}\n`,
    );
  } else process.stdout.write(`${payload.reason}: ${payload.message || ""}\n`);
  process.exitCode = payload.exitCode;
}

function usage(json, message) {
  emit(json, { reason: "usage", exitCode: 2, message: `${message}\n${USAGE}` });
}

function main(argv) {
  const opts = parseArgs(argv);
  if (opts.error) return usage(opts.json, opts.error);
  const cwd = opts.cwd || process.cwd();
  const io = gitIo(cwd);
  if (opts.cmd === "scope") {
    if (!opts.doc || !opts.head)
      return usage(opts.json, "scope needs --doc and --head");
    let docBody;
    try {
      docBody = fs.readFileSync(path.resolve(cwd, opts.doc), "utf8");
    } catch {
      return usage(opts.json, `--doc not readable: ${opts.doc}`);
    }
    let head;
    try {
      head = io.revParse(opts.head);
    } catch {
      return usage(opts.json, `--head is not a commit: ${opts.head}`);
    }
    let priorText = null;
    if (opts.prior) {
      try {
        priorText = fs.readFileSync(path.resolve(cwd, opts.prior), "utf8");
      } catch {
        priorText = null;
      }
    }
    // The record of THIS run, document and head, or nothing: another head's, another document's, one
    // that cannot be read, or a refused run's (no runs, and not because nothing was named) would leave
    // out criteria whose command ran or should have, so it is refused rather than ignored.
    let rerun = null;
    if (opts.rerunAtHead && opts.rerunAtHead !== "none") {
      try {
        rerun = JSON.parse(
          fs.readFileSync(path.resolve(cwd, opts.rerunAtHead), "utf8"),
        );
      } catch {
        return usage(
          opts.json,
          `--rerun-at-head is not a readable record: ${opts.rerunAtHead}`,
        );
      }
      if (!rerun || rerun.head !== head || !Array.isArray(rerun.runs))
        return usage(
          opts.json,
          `--rerun-at-head is not a record of ${head}: ${opts.rerunAtHead}`,
        );
      if (!RERUN_ANSWERED.includes(rerun.reason))
        return usage(
          opts.json,
          `--rerun-at-head is a run that did not answer (${rerun.reason}): ${opts.rerunAtHead}`,
        );
      // `ran` names at least one criterion per run, and the other two answers have no run (T319-CR-411).
      const named = rerun.runs.filter(
        (r) => r && Array.isArray(r.criteria) && r.criteria.length > 0,
      ).length;
      if (
        named !== rerun.runs.length ||
        (rerun.reason === "ran") !== rerun.runs.length > 0
      )
        return usage(
          opts.json,
          `--rerun-at-head says ${rerun.reason} and holds ${rerun.runs.length} run(s), ${named} naming a criterion: ${opts.rerunAtHead}`,
        );
      if (rerun.document !== path.basename(opts.doc))
        return usage(
          opts.json,
          `--rerun-at-head is a record of ${rerun.document}, not of ${path.basename(opts.doc)}: ${opts.rerunAtHead}`,
        );
    }
    let s;
    try {
      s = scope(
        { priorText, priorPath: opts.prior || null, docBody, head, rerun },
        io,
      );
      rerunCriterionLines(rerun, docBody); // checked on a full run too
    } catch (e) {
      if (!rerun) throw e;
      return usage(opts.json, e.message);
    }
    s.document = opts.doc;
    s.scope_text = renderScopeText(s);
    return emit(opts.json, s);
  }
  if (opts.cmd === "merge") {
    if (!opts.scope || !opts.result)
      return usage(opts.json, "merge needs --scope and --result");
    let s;
    let agentYaml;
    try {
      s = JSON.parse(fs.readFileSync(path.resolve(cwd, opts.scope), "utf8"));
    } catch {
      return usage(
        opts.json,
        `--scope is not a readable scope result: ${opts.scope}`,
      );
    }
    if (
      !s ||
      !Array.isArray(s.criteria) ||
      !["full", "scoped"].includes(s.mode)
    ) {
      return usage(opts.json, `--scope is not a scope result: ${opts.scope}`);
    }
    let resultBuf;
    try {
      resultBuf = fs.readFileSync(path.resolve(cwd, opts.result));
      agentYaml = resultBuf.toString("utf8");
    } catch {
      return usage(opts.json, `--result not readable: ${opts.result}`);
    }
    if (opts.dodN !== undefined && !/^\d+$/.test(opts.dodN))
      return usage(opts.json, "--dod-n must be a number");
    if (opts.sha256 !== undefined && !/^[0-9a-f]{64}$/.test(opts.sha256))
      return usage(opts.json, "--sha256 must be 64 lowercase hex digits");
    // --doc is required: an optional check is one a caller skips by leaving it out (task 332, S2).
    if (opts.doc === undefined || opts.doc === "")
      return usage(
        opts.json,
        "merge needs --doc: the document this merge is for",
      );
    // The scope must be THIS document's. Merged, another document's criteria and carried verdicts
    // would become this item's record (task 331, T331-CR-1). A scope with no document predates
    // task 331 and is its own refusal, with its own remedy (task 332, G3-2).
    if (!s.document)
      return emit(opts.json, {
        reason: "scope-document-missing",
        exitCode: 0,
        mode: s.mode,
        message: `--scope has no document: it predates task 331 — re-run Step 3a`,
      });
    if (!sameDocument(cwd, opts.doc, s.document))
      return emit(opts.json, {
        reason: "scope-document-mismatch",
        exitCode: 0,
        mode: s.mode,
        message: `--scope is the re-run scope of ${s.document}, not ${opts.doc}`,
      });
    // The file the merge reads must be the file `extract` wrote. A different hash is a refusal that
    // writes nothing, so a file edited between the two steps never becomes the acceptance record.
    const resultSha = agentReplyBlock.sha256(resultBuf);
    if (opts.sha256 !== undefined && opts.sha256 !== resultSha)
      return emit(opts.json, {
        reason: "result-hash-mismatch",
        exitCode: 0,
        mode: s.mode,
        message: `--result hashes to ${resultSha}, not the ${opts.sha256} extract recorded`,
      });
    // The file must be an answer for THIS document. A result another work item left in
    // .claude/state is refused and writes nothing, so its verdicts never become this item's record
    // (task 331). It must name its document: the AC prompt always asks for story_file, so an answer
    // without one is incomplete, and merging it would leave only the optional --sha256 to guard it
    // (task 332, S1). An answer merge() cannot read skips these checks and is merge()'s to report
    // as result-unparseable.
    const answer = readAnswer(agentYaml);
    if (answer.ok) {
      const named = storyFileOf(answer);
      if (named === null)
        return emit(opts.json, {
          reason: "result-document-unnamed",
          exitCode: 0,
          mode: s.mode,
          message:
            "--result names no document (ac_traceability.story_file is missing): it is not a complete AC answer",
        });
      if (!fs.existsSync(path.resolve(cwd, named)))
        return emit(opts.json, {
          reason: "result-document-mismatch",
          exitCode: 0,
          mode: s.mode,
          message: `--result names ${named}, which does not exist: the answer's story_file is wrong — it must be the exact document path`,
        });
      if (!sameDocument(cwd, named, s.document))
        return emit(opts.json, {
          reason: "result-document-mismatch",
          exitCode: 0,
          mode: s.mode,
          message: `--result is for ${named}, not ${s.document}: it is another document's answer`,
        });
    }
    const r = merge(
      s,
      agentYaml,
      {
        dodN: opts.dodN ? Number(opts.dodN) : null,
        document: s.document ?? null,
        answer, // read once above: merge does not parse the YAML a second time (task 333, CR-4)
        result: {
          bytes: resultBuf.length,
          sha256: resultSha,
          verified: opts.sha256 !== undefined,
        },
      },
      io,
    );
    // The record is written only from a merged result: an unparseable answer
    // leaves Step 3c's NEEDS_MANUAL_REVIEW rule in force and writes nothing.
    if (r.reason === "merged" && opts.recordOut) {
      fs.writeFileSync(
        path.resolve(cwd, opts.recordOut),
        JSON.stringify(r.record, null, 2) + "\n",
        "utf8",
      );
      r.record_path = opts.recordOut;
    }
    return emit(opts.json, r);
  }
  if (opts.cmd === "resolve-ci") return resolveCiCli(opts, cwd);
  if (opts.cmd === "extract") {
    const o = { ...opts, block: opts.block || "finalise-ac-yaml" };
    const bad = agentReplyBlock.extractUsageError(o);
    if (bad) return usage(opts.json, bad);
    o.out = path.resolve(cwd, o.out);
    const r = agentReplyBlock.extract(o);
    return emit(opts.json, {
      ...r,
      message: r.message || `${r.bytes} bytes, sha256 ${r.sha256}`,
    });
  }
  return usage(
    opts.json,
    opts.cmd ? `unknown command: ${opts.cmd}` : "a command is required",
  );
}

// `resolve-ci`: rewrite the merged result (and the record, when named) in
// place, and print the re-folded verdict. Writes only on `resolved` — the
// other two answers change nothing on disk.
function resolveCiCli(opts, cwd) {
  if (!opts.merged || !opts.rollup)
    return usage(opts.json, "resolve-ci needs --merged and --rollup");
  const mergedPath = path.resolve(cwd, opts.merged);
  let payload;
  try {
    payload = JSON.parse(fs.readFileSync(mergedPath, "utf8"));
  } catch {
    return usage(opts.json, `--merged is not readable JSON: ${opts.merged}`);
  }
  const ac =
    payload &&
    payload.reason === "merged" &&
    payload.ac_result &&
    payload.ac_result.ac_traceability;
  if (!ac || !Array.isArray(ac.acs))
    return usage(opts.json, `--merged is not a merged result: ${opts.merged}`);
  let record = null;
  const recordPath = opts.record ? path.resolve(cwd, opts.record) : null;
  if (recordPath) {
    try {
      record = JSON.parse(fs.readFileSync(recordPath, "utf8"));
    } catch {
      return usage(opts.json, `--record is not readable JSON: ${opts.record}`);
    }
    if (!record || !Array.isArray(record.criteria))
      return usage(opts.json, `--record is not an AC record: ${opts.record}`);
  }
  const ci = {
    rollup: opts.rollup,
    ciHead: opts.ciHead || null,
    treeEq: opts.treeEq || null,
  };
  const r = resolveDeferredCi(ac, ci);
  if (r.reason === "resolved") {
    const grade = (e) =>
      isCiState(e) ? gradeDeferred(e, ciResolution(ci.rollup), r.reading) : e;
    payload.ac_result.ac_traceability = {
      ...ac,
      acs: r.acs,
      overall: r.overall,
    };
    if (payload.record && Array.isArray(payload.record.criteria))
      payload.record.criteria = payload.record.criteria.map(grade);
    fs.writeFileSync(
      mergedPath,
      JSON.stringify(payload, null, 2) + "\n",
      "utf8",
    );
    if (record) {
      record.criteria = record.criteria.map(grade);
      fs.writeFileSync(
        recordPath,
        JSON.stringify(record, null, 2) + "\n",
        "utf8",
      );
    }
  }
  return emit(opts.json, {
    reason: r.reason,
    exitCode: 0,
    overall: r.overall,
    resolved: r.resolved,
    undecided: r.undecided,
    message: `overall ${r.overall}`,
  });
}

if (require.main === module) {
  try {
    main(process.argv.slice(2));
  } catch (err) {
    process.stderr.write(
      `finalise-rerun-scope: ${err && err.stack ? err.stack : err}\n`,
    );
    process.exitCode = 2;
  }
}

module.exports = {
  SCHEMA,
  FULL_REASONS,
  CRITERION_REASONS,
  DEFERRED_CI,
  RESOLVE_CI_REASONS,
  ciResolution,
  resolveDeferredCi,
  readCriteria,
  hashText,
  isReopened,
  resolveCitation,
  trackedIndex,
  evidenceIndex,
  scope,
  renderScopeText,
  merge,
  computeOverall,
  gitIo,
  main,
};
