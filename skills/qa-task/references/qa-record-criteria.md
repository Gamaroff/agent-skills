<!-- AUTO-GENERATED — DO NOT EDIT. Source: shared/resources/qa-record-criteria.md. Regenerate via `npm run bundle`. -->
# Record criteria: the `record_criteria=` token

The one rule both QA skills follow for a criterion that says where its record lives (task.374).
`record_criteria=<path>` names the listing the orchestrator saved from
`finalise-record-preflight.js check --json`: every success or acceptance criterion that says where
its record lives, with `index`, `criterion`, `location`, `state` and `measured`. Absent or empty
`listed` → nothing extra to write.

For each `listed` entry, write the record **into the report its `location` names** (`qa-report` is
this run's QA report) as the step that produces the evidence runs, with the command and its output,
and cite it from the Findings table. A `state` of `location-absent` for `qa-report` is expected while
the report is being written. **Never edit a criterion's wording to fit the evidence**: the evidence
moves, the criterion does not. A mutation-proof record names the **test that went red**, not only
that one did. An entry with `measured: true` is a candidate, not a classification: its text states a
numeric bound. `measured: false` rules nothing out, because the flag is a pattern match that can miss
a bound. Classify every listed entry by `finalise-dod-ac-prompt.md` Step 3 first, and grade only a
criterion Step 3 calls measured by the measured-figure rule of the QA skill you are running ("A
measured figure counts for this head only as finalise grades it") before its record is written or
carried.

Then cite the record in the gate: that criterion's `criteria_grades` entry carries `record:
'path:line'`, the repository-relative line where the record now sits. `qa-read-back.js` halts on a
PASS that names the QA report or the gate and has no such line.
