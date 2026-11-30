#!/usr/bin/env node
// AUTO-GENERATED — DO NOT EDIT. Source: shared/resources/qa-test-globs.js. Regenerate via `npm run bundle`.
/**
 * qa-test-globs — the QA loop's `qa.testArtifactGlobs` as a JSON array, or a reason (task 323,
 * observation #175).
 *
 * Two classifiers of the QA loop take the globs as JSON (`classifyLoopRoute` and
 * `classifyNarrowingResidue`, in qa-diminishing-returns.js). Before this command a table said
 * where the value came from and the orchestrator made it by hand: on task 319 cycle 5 a reader it
 * wrote returned YAML text, the classifier threw on `JSON.parse`, and the globs were typed in.
 * This is the one reader, so the value has one source and one shape.
 *
 *   qa-test-globs.js [--root <dir>] [--json]
 *
 * Reads `<root>/skills-config.yaml` (`--root` defaults to the current directory) through the YAML
 * subset (yaml-subset.js) the rest of the repository reads it with.
 *
 *   absent     no file, no `qa`, no key, or an empty key → `[]`               exit 0
 *   ok         a block list of non-empty strings, or `[]` → the array        exit 0
 *   malformed  an inline list (the subset reads `[..]` as text), a scalar,
 *              a `qa` that is not a block mapping, an entry that is not a
 *              non-empty string, a file that is not a regular file or
 *              cannot be read → nothing on stdout, the reason on stderr      exit 2
 *   usage      an unknown argument                                           exit 2
 *
 * stdout carries the JSON array and nothing else, so `$(…)` binds it directly. With `--json` it is
 * `{reason, globs, message, exitCode}` instead, and a malformed value is reported there too.
 *
 * The refusals are modelled on ci-tree-equivalence.js `readConfig`: ENOENT means "not configured",
 * and every other read error is a reason, never a default.
 */

"use strict";

const fs = require("fs");
const path = require("path");
const { parseYamlSubset } = require("./yaml-subset.js");

const CONFIG_BASENAME = "skills-config.yaml";

function isMapping(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

const absent = (message) => ({ reason: "absent", globs: [], message });
const ok = (globs) => ({
  reason: "ok",
  globs,
  message: `${globs.length} glob(s)`,
});
const malformed = (message) => ({ reason: "malformed", globs: null, message });

/**
 * The decision, over the file's text. `null` text means the file does not exist.
 * @param {string|null} text
 */
function readGlobs(text) {
  if (text === null) return absent(`no ${CONFIG_BASENAME}`);
  const cfg = parseYamlSubset(text);
  if (cfg === null || cfg === undefined) return absent("the file is empty");
  if (!isMapping(cfg)) return malformed(`${CONFIG_BASENAME} is not a mapping`);
  if (!Object.hasOwn(cfg, "qa") || cfg.qa === null) return absent("no `qa`");
  if (!isMapping(cfg.qa)) return malformed("`qa` is not a block mapping");
  if (!Object.hasOwn(cfg.qa, "testArtifactGlobs")) {
    return absent("no `qa.testArtifactGlobs`");
  }
  const v = cfg.qa.testArtifactGlobs;
  if (v === null || v === "") return absent("`qa.testArtifactGlobs` is empty");
  if (!Array.isArray(v)) {
    return malformed(
      "`qa.testArtifactGlobs` is not a block list (an inline [..] is read as text; write one `- glob` per line)",
    );
  }
  const bad = v.find((g) => typeof g !== "string" || g.trim() === "");
  if (bad !== undefined) {
    return malformed(
      `a \`qa.testArtifactGlobs\` entry is not a non-empty string: ${JSON.stringify(bad)}`,
    );
  }
  return ok(v);
}

/** The file's text, `null` when it does not exist, or a malformed result. */
function readConfigText(root) {
  const p = path.join(root, CONFIG_BASENAME);
  try {
    if (!fs.lstatSync(p).isFile()) {
      return { error: malformed(`${CONFIG_BASENAME} is not a regular file`) };
    }
    return { text: fs.readFileSync(p, "utf8") };
  } catch (e) {
    if (e && e.code === "ENOENT") return { text: null };
    return {
      error: malformed(`${CONFIG_BASENAME} could not be read: ${e.message}`),
    };
  }
}

function read(root) {
  const r = readConfigText(root);
  return r.error ? r.error : readGlobs(r.text);
}

function exitCodeFor(reason) {
  return reason === "absent" || reason === "ok" ? 0 : 2;
}

function parseArgs(argv) {
  const out = { json: false, root: process.cwd() };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === "--json") out.json = true;
    else if (a === "--root") {
      const v = argv[i + 1];
      if (v === undefined || v === "" || v.startsWith("--")) {
        return { error: "--root needs a value" };
      }
      out.root = v;
      i += 1;
    } else return { error: `unknown argument ${a}` };
  }
  return out;
}

function main(argv) {
  const args = parseArgs(argv);
  const result = args.error
    ? { reason: "usage", globs: null, message: args.error }
    : read(args.root);
  const exitCode = exitCodeFor(result.reason);
  if (args.json) {
    process.stdout.write(`${JSON.stringify({ ...result, exitCode })}\n`);
  } else if (exitCode === 0) {
    process.stdout.write(`${JSON.stringify(result.globs)}\n`);
  } else {
    process.stderr.write(
      `qa-test-globs: ${result.reason}: ${result.message}\n`,
    );
  }
  return exitCode;
}

module.exports = { readGlobs, read, exitCodeFor, parseArgs, CONFIG_BASENAME };

if (require.main === module) {
  process.exitCode = main(process.argv.slice(2));
}
