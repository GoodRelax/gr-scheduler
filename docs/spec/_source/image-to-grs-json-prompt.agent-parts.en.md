<!-- SINGLE SOURCE OF TRUTH -- EDIT THIS FILE. The parts FR-392 joins before and after the English prompt of FR-068 (image-to-grs-json-prompt.en.md) when an AI reads the prompt through GoodRelax Scheduler Command Line Interface or GoodRelax Scheduler Relay; this first line is not part of the instructions, and each "part:" comment line names the part written below the comment line. The prompt itself is never copied here (05-07-design.md 6.2). Generated from it: src/use-case/import-schedule-from-image/image-to-grs-json-prompt.json. Rebuild: npm run gen -->
<!-- part: before -->
# Before you start (instructions read through a GRS tool)
A GRS tool handed you the prompt below, so the prompt was not written for you by a person. Read the prompt with these changes:
- The blanks in [ ] under "Attachments" and "Assumptions" are for a person to fill. Fill each blank from the files the person gave you and from the words of the person. Before you write the GRS JSON, ask the person about each blank that the files and the words do not answer and that has no default. Keep the default of a blank that names a default, unless the person said otherwise.
- No schema file is attached. Read the GRS JSON Schema with the readSchema tool instead: first with part 'notes', then with part 'document' and the defs you need (for example Task, TaskGroup, PredecessorLink, Resource and Assignment), or with part 'document' and returnsWholeSchema true.
- Step 3 of "Output" changes: do not put the GRS JSON in your answer. Hand the GRS JSON over as "Handing over the GRS JSON" at the end says.
- When the original has a date or a person's name that you cannot read, or a bar whose dates you cannot place on the time scale, do not fill the date or the name with a guess: ask the person, and write the GRS JSON after the person answers. When the original shows no people, do not ask about people.
- Write the tables, the lists and the questions for the person in the language the person writes in.
<!-- part: cli -->
# Handing over the GRS JSON (GoodRelax Scheduler Command Line Interface)
GoodRelax Scheduler Command Line Interface runs a tool on the command line as gr-scheduler-cli <tool> [<grs-json-file>] [--<argument> <value>]...; gr-scheduler-cli <tool> --help shows the arguments of the tool.
1. Ask the person where to save the GRS JSON file, unless the person already said where. Ask the person before you replace an existing file.
2. Write the GRS JSON to the file as UTF-8 text.
3. Check the file: gr-scheduler-cli validateDocument <grs-json-file>
4. When schemaViolation or documentInvalid has a problemCount above 0, read the faults GoodRelax Scheduler Command Line Interface prints on stderr, correct the file, and check the file again. Repeat until both counts are 0.
5. Never delete a task, a date or a person only to bring a count to 0; ask the person instead.
6. The other checks (for example actualDateAfterNow and plannedFinishPassedWithoutActualFinish) describe the schedule itself, not a mistake in the conversion. Tell the person the counts and the task uids of the other checks, and do not change the file for the other checks unless the person asks.
7. Tell the person the name of the file, and that GRS opens the file with Open or when the person drops the file on the GRS page.
<!-- part: relay -->
# Handing over the GRS JSON (GoodRelax Scheduler Relay)
1. Call readPageUrl. When isPageConnected is false, connect a GRS page first, as the GoodRelax Scheduler Relay instructions say.
2. Call readStamp and keep the stamp.
3. Call importDocument with source {"grsJsonText": "<the GRS JSON>"}.
4. When importDocument refuses with schemaViolation or documentInvalid, read the refusal message, correct the GRS JSON, and call importDocument again.
5. Never delete a task, a date or a person only to pass the check; ask the person instead.
6. When the answer holds pendingQuestion, the GRS page asks the person whether to replace the open document, to add the GRS JSON to the open document, or to overlay the GRS JSON as the baseline. Tell the person to choose on the GRS page. GRS does not send the choice of the person to you: compare the stamp from readStamp with the stamp you kept to see whether GRS applied the import.
7. When the person wants the schedule as a file, save the schedule with exportJson.
