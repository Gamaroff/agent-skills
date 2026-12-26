#!/usr/bin/env node
// Probe entry for task.374: the shipped internalReasonProblems over the shipped
// disqualified table, with the case's input as the reason. Exit 0 accepts.
"use strict";
const fs = require("fs");
const path = require("path");
const root = path.resolve(__dirname, "../../..");
const engine = require(
  path.join(root, "shared/resources/internal-boundary.js"),
);

const table = engine.readDisqualified(
  fs.readFileSync(
    path.join(root, "shared/resources/finalise-dod-security-prompt.md"),
    "utf8",
  ),
);
const problems = engine.internalReasonProblems(process.argv[2], table);
process.stdout.write(problems.join("\n"));
process.exitCode = problems.length ? 1 : 0;
