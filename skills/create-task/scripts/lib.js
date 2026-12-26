"use strict";
/**
 * create-task deterministic helpers. Extracted from the skill protocol so
 * regressions in naming, frontmatter, ID-uniqueness, source citations,
 * template population, and sprint-status merge can be unit-tested without
 * invoking the LLM.
 *
 * Pure functions, except findOverlappingTasks, which reads the task documents
 * under the root it is given. Tests inject fixtures.
 */

const fs = require("fs");
const path = require("path");
const shared = require("../references/create-skills-lib.js");
// The card title bound is defined once, beside the card spec, and read from
// there (task.150). A copy of the number here would be a second definition.
const { CARD_TITLE_MAX } = require("../references/jira-sync.js");
// An entry's status is read by the engine's own reader, never re-derived here:
// `statusOf` trims and reads an empty status as `open`, and a second reading
// refused entries the log lists as open (task.150 QA cycle 1, TASK-150-BUG-2).
const {
  statusOf,
  parseFrontmatter: parseObservationFrontmatter,
} = require("../references/observation-log.js");

const {
  parseFrontmatter,
  extractSourceCitations,
  mergeSprintStatus: sharedMergeSprintStatus,
} = shared;

// ---------------------------------------------------------------------------
// Filename validation — `task.{N}.{kebab-name}.md`
//
// Rules (from SKILL.md "File Naming Convention"):
//   - dots are structural separators
//   - hyphens within descriptive names
//   - lowercase kebab-case
//   - sequential ID with no leading zeros
// ---------------------------------------------------------------------------
const TASK_FILENAME_RE =
  /^task\.(?<id>[1-9][0-9]*)\.(?<name>[a-z0-9]+(?:-[a-z0-9]+)*)\.md$/;

function validateTaskFilename(name) {
  if (typeof name !== "string" || name.length === 0) {
    return { ok: false, reason: "filename is empty" };
  }
  const m = name.match(TASK_FILENAME_RE);
  if (!m) {
    if (/_/.test(name))
      return {
        ok: false,
        reason: "underscores not allowed — use dots/hyphens",
      };
    if (/[A-Z]/.test(name))
      return { ok: false, reason: "uppercase not allowed — use kebab-case" };
    if (/^task\.0/.test(name))
      return { ok: false, reason: "leading zero in id not allowed" };
    return { ok: false, reason: `does not match task.{id}.{kebab-name}.md` };
  }
  return { ok: true, id: Number(m.groups.id), name: m.groups.name };
}

function validatePlanFilename(name) {
  // task.{N}.plan.{kebab-name}.md
  const re =
    /^task\.(?<id>[1-9][0-9]*)\.plan\.(?<name>[a-z0-9]+(?:-[a-z0-9]+)*)\.md$/;
  if (typeof name !== "string" || !re.test(name)) {
    return {
      ok: false,
      reason: `does not match task.{id}.plan.{kebab-name}.md`,
    };
  }
  const m = name.match(re);
  return { ok: true, id: Number(m.groups.id), name: m.groups.name };
}

// ---------------------------------------------------------------------------
// ID uniqueness — given a directory listing (array of names), return the set
// of in-use task IDs and the next free ID.
// ---------------------------------------------------------------------------
function scanExistingTaskIds(entries) {
  if (!Array.isArray(entries)) throw new TypeError("entries must be string[]");
  const ids = new Set();
  for (const e of entries) {
    // Accept either flat `task.N.name.md` or directory name `task.N.name`.
    const m = e.match(/^task\.([1-9][0-9]*)\b/);
    if (m) ids.add(Number(m[1]));
  }
  return ids;
}

function nextTaskId(entries) {
  const ids = scanExistingTaskIds(entries);
  let n = 1;
  while (ids.has(n)) n++;
  return n;
}

function assertUniqueTaskId(id, entries) {
  if (!Number.isInteger(id) || id < 1) {
    throw new Error(
      `assertUniqueTaskId: id must be a positive integer, got ${id}`,
    );
  }
  const ids = scanExistingTaskIds(entries);
  if (ids.has(id)) {
    throw new Error(`HALT: task.${id} already exists`);
  }
  return true;
}

// ---------------------------------------------------------------------------
// Template population — substitutes `[PLACEHOLDER]`-style tokens in the
// task-template.md. Keeps placeholders the template doesn't bind so the
// generator can flag missing data instead of silently shipping `[TASK_TITLE]`.
// ---------------------------------------------------------------------------
const MANDATORY_SECTION_HEADINGS = [
  "## 1. Overview",
  "## 2. Motivation",
  "## 3. Technical Background",
  "## 4. Scope",
  "## 5. Breaking Changes",
  "## 6. Implementation Plan",
  "## 7. Files Summary",
  "## 8. Testing Strategy",
  "## 9. Success Criteria",
  "## 10. Risk Assessment",
  "## 11. Rollback Plan",
];

function countMandatorySections(markdown) {
  if (typeof markdown !== "string") return 0;
  let count = 0;
  for (const h of MANDATORY_SECTION_HEADINGS) {
    if (markdown.includes(h)) count++;
  }
  return count;
}

function populateTaskTemplate(template, answers) {
  if (typeof template !== "string")
    throw new TypeError("template must be string");
  if (!answers || typeof answers !== "object")
    throw new TypeError("answers must be object");
  // `assignee` is deliberately NOT required. Jira needs an accountId, which an
  // author rarely has to hand, and the old required-then-substitute behaviour is
  // how `assignee: TBD` — and names like "platform-team" — reached the API and
  // came back as a bare HTTP 400. Left blank, the template's null value makes the
  // sync fall back to `jira.defaultAssignee` in skills-config.yaml, or leave
  // Jira's existing assignee alone if that is unset too.
  const required = [
    "task_title",
    "task_id",
    "created",
    "priority",
    "estimated_effort_hours",
  ];
  for (const k of required) {
    if (answers[k] === undefined || answers[k] === null || answers[k] === "") {
      throw new Error(`populateTaskTemplate: missing required answer "${k}"`);
    }
  }
  let out = template;
  // `[TASK_TITLE]` appears in the YAML frontmatter `title:` and the H1.
  out = out.split("[TASK_TITLE]").join(String(answers.task_title));
  // `id: task.[ID]` — `[ID]` is the only bracketed token (also used in the footer cross-refs).
  out = out.split("[ID]").join(String(answers.task_id));
  // `created`/`updated` are bare `YYYY-MM-DD` placeholders in the frontmatter; stamp both at creation.
  out = out.replace(/^created: YYYY-MM-DD/m, `created: ${answers.created}`);
  out = out.replace(/^updated: YYYY-MM-DD/m, `updated: ${answers.created}`);
  // priority / assignee / estimated_effort_hours are frontmatter keys (default values + trailing comments).
  out = out.replace(/^priority: [^\n]+/m, `priority: ${answers.priority}`);
  // Only overwrite when an assignee was actually supplied — otherwise keep the
  // template's documented, null-valued line.
  if (answers.assignee) {
    out = out.replace(/^assignee: [^\n]+/m, `assignee: ${answers.assignee}`);
  }
  out = out.replace(
    /^estimated_effort_hours: [^\n]+/m,
    `estimated_effort_hours: ${answers.estimated_effort_hours}`,
  );
  return out;
}

// ---------------------------------------------------------------------------
// Sprint-status merge — delegates to shared lib with listKey="tasks".
// ---------------------------------------------------------------------------
function mergeSprintStatus(yaml, entry) {
  return sharedMergeSprintStatus(yaml, entry, { listKey: "tasks" });
}

// ---------------------------------------------------------------------------
// Exports
// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------
// --from-observation seed (task.150, obs #147)
//
// A task cut from observation-log entries used to be improvised through every
// mandatory prompt, and the entries were then parked by hand — 9 of them, by
// whichever session remembered. These two pure functions turn the entries into
// the answers create-task would otherwise have asked for, and into the exact
// `observation-log.js set-status` vectors that park them. The skill runs the
// vectors itself, after both files exist (§ 5 step 2b).
//
// The engine has no body reader — `renderObservation` treats the body as
// opaque — so the parser lives here, with its only consumer. If a second
// consumer appears, it belongs in the engine.
// ---------------------------------------------------------------------------

const OBS_SECTIONS = {
  Issue: "issue",
  Improvement: "improvement",
  Principle: "principle",
};

/**
 * Split an observation body into its three canonical sections. A missing
 * section is "", never undefined, so a caller can read any field unconditionally.
 */
function parseObservationBody(text) {
  const out = { issue: "", improvement: "", principle: "" };
  let current = null;
  const buf = { issue: [], improvement: [], principle: [] };
  for (const line of String(text || "").split(/\r?\n/)) {
    const h = /^## (Issue|Improvement|Principle)\s*$/.exec(line);
    if (h) {
      current = OBS_SECTIONS[h[1]];
      continue;
    }
    if (/^## /.test(line)) {
      current = null;
      continue;
    }
    if (current) buf[current].push(line);
  }
  for (const k of Object.keys(out)) out[k] = buf[k].join("\n").trim();
  return out;
}

function asArray(v) {
  if (v == null || v === "") return [];
  return (Array.isArray(v) ? v : [v]).map(String).filter(Boolean);
}

// An observation's IDENTITY is the one `set-status --id N` resolves, and the
// engine resolves it by FILENAME: `findAllById` matches the numeric prefix of
// `NNNN-slug.md`, never the frontmatter. So the park vector is built from the
// scan entry's `file`, and the frontmatter id is only checked against it.
//
// Keying on the frontmatter id was wrong twice. `Number()` coerced "0x10" to 16
// (task.150 QA cycle 1, TASK-150-BUG-1); the stricter string check that fixed it
// never saw the raw text on the real path, because `scan` has already run
// `parseInt` on it — `id: 1e2` in `0005-x.md` arrived as 1 and parked 0001-*
// (QA cycle 2, TASK-150-BUG-3).
function fileId(file) {
  const m = /^(\d+)-/.exec(
    String(file || "")
      .split("/")
      .pop(),
  );
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isSafeInteger(n) && n >= 1 ? n : null;
}

// The frontmatter id, read strictly: a safe positive integer number, or a
// string of base-10 digits with no leading zero. Anything else is not an id.
function frontmatterId(raw) {
  if (typeof raw === "number") {
    return Number.isSafeInteger(raw) && raw >= 1 ? raw : null;
  }
  if (typeof raw === "string" && /^[1-9][0-9]*$/.test(raw)) {
    const n = Number(raw);
    return Number.isSafeInteger(n) ? n : null;
  }
  return null;
}

// A seeded description shorter than this is refused, not written: "1." passes
// "non-empty" and is worse than no value (obs #291).
const DESCRIPTION_MIN = 20;

const LIST_MARKER = /^\s*(?:\d+[.)]|[-*+])\s+/;
// A dot that closes one of these is not a sentence end. "etc." can be, so it
// ends one only when a capital follows (obs #101: "e.g." cut a description).
const NEVER_ENDS = /(?:^|[\s("'`])(?:e\.g|i\.e|vs|cf)\.$/i;
const ETC = /(?:^|[\s(])etc\.$/i;

// True when the section opens with prose ending in ":" and then a list: its
// first sentence introduces the options and describes none of them (obs #109).
function leadsIntoList(text) {
  const lines = String(text || "").split("\n");
  const at = lines.findIndex((l) => LIST_MARKER.test(l));
  return at > 0 && lines.slice(0, at).join(" ").trim().endsWith(":");
}

function firstSentence(text) {
  const flat = String(text || "")
    .split("\n")
    // A list marker's own dot is not the end of a sentence, whether it opens
    // the section (obs #291) or a later line (obs #109).
    .map((l) => l.replace(LIST_MARKER, ""))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
  const end = /[.!?](?=\s|$)/g;
  for (let m; (m = end.exec(flat));) {
    const sentence = flat.slice(0, m.index + 1);
    const rest = flat.slice(m.index + 1).trimStart();
    if (rest && NEVER_ENDS.test(sentence)) continue;
    if (rest && ETC.test(sentence) && !/^[A-Z]/.test(rest)) continue;
    return sentence;
  }
  return flat;
}

/**
 * Seed a task document from observation-log entries.
 *
 * @param {{frontmatter: object, body: string}[]} entries  any order. `frontmatter`
 *   is the `scan --json` entry, which carries `file`: the id is the file's numeric
 *   prefix, because that is what `set-status --id` resolves.
 * @param {{taskId: number|string}} opts
 * @returns {{
 *   ids: number[], title: string|null, titleReason: string|null,
 *   description: string|null, descriptionReason: string|null,
 *   tags: string[], references: string[],
 *   changeLogDescription: string, park: string[][]
 * }}
 *
 * Throws on an entry that is not `open`: a parked or actioned entry already has
 * a home, and cutting a second task from it is the duplicate this entry exists
 * to prevent. Throws, too, on an entry whose identity is not certain: no `file`,
 * a file with no safe numeric prefix, a frontmatter id that disagrees with it,
 * or two entries naming the same id. Each would park a different entry, or the
 * same one twice.
 */
function seedFromObservations(entries, { taskId } = {}) {
  if (!Array.isArray(entries) || entries.length === 0) {
    throw new Error(
      "seedFromObservations: at least one observation entry is required",
    );
  }
  if (taskId == null || taskId === "") {
    throw new Error(
      "seedFromObservations: taskId is required (it names the park condition)",
    );
  }
  const rows = entries.map(({ frontmatter = {}, body = "" }) => {
    const id = fileId(frontmatter.file);
    const status = statusOf(frontmatter);
    if (id === null) {
      throw new Error(
        `observation entry has no usable file id: ${JSON.stringify(frontmatter.file)} — pass the scan entry, whose \`file\` is what set-status resolves`,
      );
    }
    // The agreement check reads the RAW id when it can. Scan has already run
    // parseInt on `frontmatter.id` (`7abc` arrives as 7), so checking that value
    // would check the parser against itself. The skill passes the entry's file
    // text as `body`; its own header carries the id as written.
    const raw = (parseObservationFrontmatter(body) || {}).id;
    const declared = raw !== undefined ? raw : frontmatter.id;
    if (frontmatterId(declared) !== id) {
      throw new Error(
        `observation ${frontmatter.file} has frontmatter id ${JSON.stringify(declared)}, which does not match its file id ${id} — fix the entry before cutting a task from it`,
      );
    }
    if (status !== "open") {
      throw new Error(
        `observation #${id} is ${status} — it already has a home`,
      );
    }
    return {
      id,
      title: String(frontmatter.title || ""),
      skills: asArray(frontmatter.skill),
      sections: parseObservationBody(body),
    };
  });
  rows.sort((a, b) => a.id - b.id);
  const ids = rows.map((r) => r.id);
  // Two selected entries on one id would park one of them twice. The engine now
  // refuses an id two files share (`ambiguous-id`); this refuses it earlier,
  // before any document is written, naming the id.
  const dup = ids.find((id, i) => ids.indexOf(id) !== i);
  if (dup !== undefined) {
    throw new Error(
      `observation #${dup} is named by more than one entry — refusing to park it twice`,
    );
  }

  const tags = [];
  for (const r of rows)
    for (const sk of r.skills) if (!tags.includes(sk)) tags.push(sk);
  tags.push("observation");

  // The title is a NAME (obs #128). One entry gives a candidate: its title with
  // a leading "<skill>: " prefix removed. Observation titles run long (median
  // 127 on 2026-09-24), so a candidate over the bound is refused rather than
  // truncated, and several entries never name the task by themselves. Either
  // way the one remaining question is the title.
  let title = null;
  let titleReason = null;
  if (rows.length > 1) {
    titleReason = "multiple-entries";
  } else {
    let bare = rows[0].title;
    for (const sk of rows[0].skills) {
      if (bare.startsWith(`${sk}: `)) {
        bare = bare.slice(sk.length + 2);
        break;
      }
    }
    // The title is the bare name every task document carries. The bound is
    // checked on the card form, because that is the string the tracker holds;
    // ensure-task-github-issue adds the prefix (obs #291).
    const candidate = `[Task ${taskId}] ${bare}`;
    if (candidate.length <= CARD_TITLE_MAX) title = bare;
    else titleReason = "over-bound";
  }

  let description = rows
    .map((r) => firstSentence(r.sections.improvement))
    .filter(Boolean)
    .join(" ");
  let descriptionReason = null;
  if (rows.some((r) => leadsIntoList(r.sections.improvement))) {
    description = null;
    descriptionReason = "list-lead-in";
  } else if (description.length < DESCRIPTION_MIN) {
    description = null;
    descriptionReason = "too-short";
  }
  const references = rows.map((r) => `Observation #${r.id} — ${r.title}`);
  const list = ids.map((i) => `#${i}`).join(", ");
  const changeLogDescription = `Initial draft — cut from observation${ids.length > 1 ? "s" : ""} ${list}`;
  const park = ids.map((id) => [
    "set-status",
    "--id",
    String(id),
    "--status",
    "parked",
    "--parked-until",
    `task.${taskId} merged to develop`,
    // Checked by the engine on the file it writes, at the moment it writes it:
    // an entry parked or actioned since it was selected is refused
    // (`status-changed`), and an id two files share is refused
    // (`ambiguous-id`) — task.150 QA cycle 3, TASK-150-BUG-4.
    "--expect-status",
    "open",
    "--json",
  ]);

  return {
    ids,
    title,
    titleReason,
    description,
    descriptionReason,
    tags,
    references,
    changeLogDescription,
    park,
  };
}

// ---------------------------------------------------------------------------
// Split a --from-observation selection across the tasks § 1.2 decided on
// (obs #241). seedFromObservations takes ONE taskId and writes it into every
// park vector, so a run that cuts several tasks seeds once per task.
// ---------------------------------------------------------------------------
const isPositiveInt = (n) => Number.isSafeInteger(n) && n > 0;

/**
 * @param {number[]} selectedIds  the observation ids the run selected
 * @param {{taskId: number, ids: number[]}[]} groups  the split, one per task
 * @returns {{taskId: number, TASK_ID: string, OBS_IDS: string}[]} one run of the
 *   § 1.1 seed block per task. `TASK_ID` and `OBS_IDS` are built from integers,
 *   so they stay inside the block's digits, commas and spaces alphabet.
 *
 * Throws, naming the id or task, on a split that would park an entry on the
 * wrong task or leave it unparked.
 */
function planSeedRuns(selectedIds, groups) {
  const refuse = (why) => {
    throw new Error(`planSeedRuns: ${why}`);
  };
  if (!Array.isArray(selectedIds) || selectedIds.length === 0)
    refuse("no observation ids are selected");
  if (!Array.isArray(groups) || groups.length === 0) refuse("no task groups");
  const selected = new Set();
  for (const id of selectedIds) {
    if (!isPositiveInt(id))
      refuse(`selected id ${JSON.stringify(id)} is not a positive integer`);
    if (selected.has(id)) refuse(`observation #${id} is selected twice`);
    selected.add(id);
  }
  const taskOf = new Map();
  const taskIds = new Set();
  const runs = groups.map((group) => {
    const { taskId, ids } = group || {};
    if (!isPositiveInt(taskId))
      refuse(`taskId ${JSON.stringify(taskId)} is not a positive integer`);
    if (taskIds.has(taskId)) refuse(`task.${taskId} has two groups`);
    taskIds.add(taskId);
    if (!Array.isArray(ids) || ids.length === 0)
      refuse(`task.${taskId} has no observation ids`);
    for (const id of ids) {
      if (!selected.has(id))
        refuse(
          `observation #${JSON.stringify(id)} in task.${taskId} was not selected`,
        );
      if (taskOf.has(id))
        refuse(
          `observation #${id} is in both task.${taskOf.get(id)} and task.${taskId}`,
        );
      taskOf.set(id, taskId);
    }
    return { taskId, TASK_ID: String(taskId), OBS_IDS: ids.join(",") };
  });
  const unassigned = selectedIds.filter((id) => !taskOf.has(id));
  if (unassigned.length > 0)
    refuse(`observation #${unassigned.join(", #")} is in no group`);
  return runs;
}

// ---------------------------------------------------------------------------
// Is this GOAL already taken (obs #219)? Sits beside scanExistingTaskIds, which
// answers whether a NUMBER is taken. The documents are read, not only the
// registry: during a parallel batch the sibling documents exist before their
// rows do.
// ---------------------------------------------------------------------------
const OVERLAP_TERM_RE = /^[A-Za-z0-9._/-]+$/;
// Terminal statuses: document-status-lifecycle.md.
const TERMINAL_TASK_STATUSES = new Set(["accepted", "cancelled", "superseded"]);

// `| 12 | [Title](link) | status | …` → 12 → "Title".
function registryTitles(registryText) {
  const titles = new Map();
  for (const line of String(registryText).split("\n")) {
    const m = line.match(/^\|\s*([1-9][0-9]*)\s*\|((?:\\\||[^|])*)\|/);
    if (!m) continue;
    const cell = m[2].trim();
    const link = cell.match(/^\[(.*)\]\([^)]*\)$/);
    titles.set(Number(m[1]), link ? link[1] : cell);
  }
  return titles;
}

const unquote = (v) =>
  String(v == null ? "" : v)
    .trim()
    .replace(/^(["'])(.*)\1$/, "$2");

/**
 * Every task in a non-terminal status whose title, description or registry title
 * holds one of the terms, case-insensitive.
 *
 * @param {{terms: string[], tasksRoot: string, registryText?: string}} o
 * @returns {{id: number, title: string, status: string, path: string,
 *   matched: string[]}[]} sorted by id. A document with no status is listed.
 */
function findOverlappingTasks({ terms, tasksRoot, registryText = "" } = {}) {
  if (!Array.isArray(terms) || terms.length === 0) {
    throw new Error("findOverlappingTasks: at least one search term is needed");
  }
  for (const term of terms) {
    if (typeof term !== "string" || !OVERLAP_TERM_RE.test(term)) {
      throw new Error(
        `findOverlappingTasks: term ${JSON.stringify(term)} holds a character outside [A-Za-z0-9._/-]`,
      );
    }
  }
  const rows = registryTitles(registryText);
  const hits = [];
  for (const dirent of fs.readdirSync(tasksRoot, { withFileTypes: true })) {
    const m = dirent.name.match(/^task\.([1-9][0-9]*)\./);
    if (!m || !dirent.isDirectory()) continue;
    const file = path.join(tasksRoot, dirent.name, `${dirent.name}.md`);
    if (!fs.existsSync(file)) continue;
    const id = Number(m[1]);
    const { frontmatter } = parseFrontmatter(fs.readFileSync(file, "utf8"));
    const status = unquote(frontmatter.status).toLowerCase();
    if (TERMINAL_TASK_STATUSES.has(status)) continue;
    const title = unquote(frontmatter.title);
    const rowTitle = rows.get(id) || "";
    const text = [title, unquote(frontmatter.description), rowTitle]
      .join("\n")
      .toLowerCase();
    const matched = terms.filter((t) => text.includes(t.toLowerCase()));
    if (matched.length === 0) continue;
    hits.push({
      id,
      title: title || rowTitle,
      status: status || "(none)",
      path: file,
      matched,
    });
  }
  return hits.sort((a, b) => a.id - b.id);
}

module.exports = {
  planSeedRuns,
  findOverlappingTasks,
  TASK_FILENAME_RE,
  MANDATORY_SECTION_HEADINGS,
  parseFrontmatter,
  validateTaskFilename,
  validatePlanFilename,
  scanExistingTaskIds,
  nextTaskId,
  assertUniqueTaskId,
  extractSourceCitations,
  countMandatorySections,
  populateTaskTemplate,
  mergeSprintStatus,
  parseObservationBody,
  seedFromObservations,
};
