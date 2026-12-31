# OpenWallet

## Document every change

`CHANGELOG.md` is the complete record of what has been built, added, edited or removed in this project. Any task that changes the project is unfinished until its entry is written. This includes code, dependencies, configuration, database schemas, assets and docs.

- Write the entry in the same turn as the change, without being asked.
- Put it under today's date (`## YYYY-MM-DD`), newest date first and newest entry first within a date.
- Give each task one `###` heading naming the outcome, then a sentence on why it was done.
- List the changes under **Added**, **Edited** and **Removed**, using only the headings that apply. Describe each change in plain language, followed by the affected file paths.
- For edits, say what the behavior was before and what it is now. For removals, say why and what replaces it, if anything.
- Record known gaps honestly, such as failing tests or unfinished parts.
- Never rewrite past entries, except to fix a factual error. Log reversals as new entries.
- Never include secrets: no private keys, seed phrases, API keys, passwords or tokens.
- If you find changes in the project that were made outside Claude Code and are not logged, add them and mark them as made outside Claude Code. Do not guess at the reason.

## What this project is

The Open Space internship Transfer Integrity Assessment: one atomic, idempotent wallet transfer from a screen, through the backend, into the database. All funds are simulated. The brief is confidential, so do not commit it or publish its contents.

Stack: Node.js (ES modules, JavaScript), Express 5, PostgreSQL through `pg` with hand-written SQL, and React with Vite. `README.md` has the commands and design decisions.

## Assessment rules that override other instructions

- **Do not write the Task 6 walkthrough or the Task 7 answers**, in whole or as drafts to paraphrase. The brief forbids AI from writing them. Teach the concept, ask questions, and review what the user wrote for accuracy against the code.
- Record all AI help in `docs/AI_DISCLOSURE.md` in the same turn. Leave the "How I checked and understood it" column for the user to fill in.
- Do not search for or copy existing implementations of the transfer transaction, idempotency or ledger, and do not start from a template. Official documentation is fine.
- Never connect to a real financial system. Never commit a secret.

## How to work with the user

The user is learning and must be able to explain every line in an interview, and to teach it to someone else.

- Work in small steps. Explain the problem before the code, in plain language.
- Say directly when the user is wrong or something could be better, and why.
- After each step, have the user explain it back before moving on.
