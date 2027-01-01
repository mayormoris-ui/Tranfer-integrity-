# OpenWallet change log

A record of everything built, added, edited or removed in this project, newest first.

Each entry says what changed, why, and which files were affected. Past entries are not rewritten; if something is later changed or undone, that gets its own entry.

## 2027-01-01

### Whole project reviewed again

The author asked for a full review and whether a PIN is needed before a transfer. No application code changed. The assessment does not ask for a PIN, so none was added.

**Edited**
- The AI disclosure now lists this review and the earlier guidance on Tasks 6 and 7 (`docs/AI_DISCLOSURE.md`)

**Known gaps**
- The sequence diagram has only a placeholder arrow, and the walkthrough and failure paths are empty (`docs/TRANSFER_LIFECYCLE.md`)
- The answer to Question 3 repeats the answer to Question 2, and Questions 4 and 10 do not fully match the code (`docs/ANSWERS.md`)
- The last column of the AI disclosure is not filled in

### Written answers and diagram started (made outside Claude Code)

**Edited**
- `docs/ANSWERS.md` had headings only. It now has text under all ten questions
- `docs/TRANSFER_LIFECYCLE.md` had headings only. It now has a diagram with five participants and a placeholder arrow. The starter syntax came from Claude Code

## 2026-12-31

### Transfer screen restyled

The author wanted a cleaner look, inspired by a digital wallet design on Behance. Only the look and layout changed, not how a transfer works.

**Edited**
- The screen was a white card on a grey page. It is now a phone-shaped dark green panel with a lime balance card, a large amount field and rounded buttons (`frontend/src/styles.css`, `frontend/src/App.jsx`, `frontend/src/components/`)
- The amount field now comes before the recipient (`frontend/src/components/TransferForm.jsx`)
- When the balance cannot be loaded, the screen now says so. It was previously left out (`frontend/src/components/TransferScreen.jsx`)
- Screenshots retaken with the new look (`docs/screenshots/`)

### Local database rebuilt from the migrations

The old hand-made tables did not work with the finished app, and the treasury's balance did not match its ledger.

**Edited**
- The local `transfer_integrity` database was erased and rebuilt with `npm run db:reset`. It held only the test users, the treasury and their starting balances. Every wallet now matches its ledger

### Transfer app completed

Finished the remaining build work for Tasks 1 to 5, at the author's request. The Task 6 walkthrough and Task 7 answers are not written, because the author must write them.

**Added**
- Four versioned migrations, and one command that erases, migrates and seeds the database (`backend/db/migrations/`, `backend/src/db/`)
- Ledger verification query and command (`backend/db/queries/verify-ledger.sql`, `backend/src/db/cli.js`)
- Database triggers that stop ledger entries being changed and make final statuses final (`backend/db/migrations/003_create_ledger_entries.sql`)
- Sign-in at `POST /api/auth/login` (`backend/src/routes/auth.routes.js`, `backend/src/controllers/auth.controller.js`, `backend/src/services/auth.service.js`)
- Status lookup at `GET /api/transfers/status` (`backend/src/services/status.service.js`)
- Request validation, readable references, one error format and the failure simulation (`backend/src/validators/`, `backend/src/utils/`, `backend/src/middleware/error.middleware.js`)
- React sign-in and transfer screen with recovery after a timeout or refresh (`frontend/`)
- Backend and frontend tests (`backend/tests/`, `frontend/tests/`)
- Screenshots of the confirmation step and each status (`docs/screenshots/`)
- Headings only for the two documents the author must write (`docs/TRANSFER_LIFECYCLE.md`, `docs/ANSWERS.md`)

**Edited**
- Repeating a request with the same key previously moved the money again. It now returns the original response, and the same key with different details is refused (`backend/src/services/transfer.service.js`, `backend/src/services/idempotency.service.js`)
- Rejected transfers previously left no record. They are now stored as `FAILED` with a reason, and replayed (`backend/src/services/transfer.service.js`)
- The ledger writes moved out of the transfer service so that seeding uses the same code (`backend/src/services/ledger.service.js`)
- The request previously used `recipientWalletNumber` and `amountKobo`, and responses had their own format. Both now follow the brief (`backend/src/controllers/`, `backend/src/middleware/auth.middleware.js`)
- The amount limits, narration limit and currency were not enforced, and malformed JSON returned a stack trace. All of these now return `VALIDATION_ERROR`
- The treasury was a user with a password and a typed-in balance. It is now a system wallet with no owner that starts at zero and goes negative (`backend/src/seed/treasury.js`)
- The three seed scripts now run together as one transaction (`backend/src/seed/`)
- Table changes: `wallets` gained `wallet_type`, `transactions` gained `failure_reason`, and `ledger_entries.entry_type` became `direction`
- The server file previously built and started the app. Building it moved to `backend/src/app.js` so tests can run it, and `backend/src/server.js` now also checks for missing settings
- The top-level commands pointed to files that did not exist. They now run the backend and frontend commands (`package.json`, `backend/package.json`)
- The README was only a title. It now covers setup, API, schema, decisions and tests (`README.md`)
- The environment examples now list every variable (`backend/.env.example`, `frontend/.env.example`)
- The project instructions now name the full stack (`CLAUDE.md`)

**Removed**
- `TREASURY_PASSWORD`, because the treasury no longer signs in
- The `seed:treasury` and `seed:fund` commands, replaced by `db:reset` and `db:seed`

**Fixed after review**
- No test would have noticed if the wallet lock were removed. Tests now send different transfers at the same moment (`backend/tests/transfer.test.js`)
- In development, an outdated status check could clear a newer transfer's saved key. Outdated checks are now ignored (`frontend/src/useTransfer.js`)
- The server reported a successful start when its port was already in use. It now prints the error and stops (`backend/src/server.js`)
- Sign-in answered faster for unknown emails, which revealed which emails exist (`backend/src/services/auth.service.js`)

**Known gaps**
- The author's local database still has the old hand-made tables. The app will not work with it until `npm run db:reset` is run, which erases it
- The three test account passwords remain in the git history through an earlier `.env.example`. They are local test values that the README documents

### Idempotency key now required (made outside Claude Code)

**Edited**
- The transfer endpoint previously ignored the `Idempotency-Key` header. It now returns 400 when the key is missing or is not a version 4 UUID, and passes the key to the transfer service (`backend/src/controllers/transfer.controller.js`)
- The environment example previously contained the three test users' passwords. It now has placeholders only, and includes `TREASURY_PASSWORD` (`backend/.env.example`)

**Known gaps found in review**
- The transfer service does not use the key yet, so repeating a request with the same key still moves the money again

### Transfer endpoint added (made outside Claude Code)

Transfers can now be requested over HTTP. Previously the transfer service existed but nothing called it.

**Added**
- Transfer controller that takes the sender from the token, checks the recipient and amount, and turns known errors into status codes (`backend/src/controllers/transfer.controller.js`)
- `POST /api/transfers`, which requires a token (`backend/src/routes/transfer.routes.js`)

**Edited**
- The server now also mounts the transfer routes (`backend/src/server.js`)

**Known gaps found in review**
- The `Idempotency-Key` header is ignored, so sending the same request and key twice moves the money twice
- The path, field names, response data and error format differ from the brief
- A missing request body, or a narration over 255 characters, returns 500 instead of 400
- A narration that is not text, and a currency other than NGN, are accepted
- The gaps listed in the 2026-12-30 review are still open, except that a transfer endpoint now exists

## 2026-12-30

### Transfer logic and wallet funding written (made outside Claude Code)

**Added**
- Transfer service that moves money between two wallets in one database transaction. No endpoint calls it yet (`backend/src/services/transfer.service.js`)
- Treasury account and wallet that funds the test users (`backend/src/seed/treasury.js`)
- Funding script that gives Alice, Bob and Mallory their starting balances through transactions and ledger entries (`backend/src/seed/fund-wallets.js`)
- Seed commands (`backend/package.json`, `package.json`)
- README containing only a title (`README.md`)
- GitHub remote, with the first two commits pushed

**Known gaps found in review**
- The treasury's starting balance is written directly, so its balance does not match its ledger entries
- Transfers have no idempotency, so repeating one moves the money again
- The transfer limits and the 100-character narration limit are not enforced
- Malformed JSON returns an HTML page with a stack trace
- The seed commands in the top-level `package.json` point to files that do not exist there
- `TREASURY_PASSWORD` is missing from `backend/.env.example`
- There are still no migrations, sign-in, transfer endpoints, frontend or automated tests

### Seed script and database tables written (made outside Claude Code)

**Added**
- Database tables `users`, `wallets`, `transactions`, `ledger_entries` and `idempotency_keys`, with constraints, created directly in the local database

**Edited**
- The seed script was a placeholder. It now creates Alice, Bob and Mallory with hashed passwords and one empty wallet each, inside one database transaction (`backend/src/seed/seed.js`)

**Known gaps**
- There are no migration files, so the tables exist only in the local database and cannot be recreated from the repository
- The seed script does not fund the wallets yet, and had not been run when this was written

### Server startup fixed and first commit made

Two file names did not match their imports, so the server could not start.

**Edited**
- Renamed `backend/src/routes/wallet.route.js` to `backend/src/routes/wallet.routes.js`. The server previously crashed on startup because it imported the second name
- Renamed `backend/src/config/DB.js` to `backend/src/config/db.js`. The old name worked on Windows but would have failed on Linux, where capitals matter
- The git repository now has its first commit. It is still not on GitHub

### Git repository created

The project needs version history, and the assessment is submitted as a GitHub repository.

**Added**
- Local git repository on branch `main`. Nothing is committed yet, and it is not on GitHub yet

**Edited**
- Ignore rules previously covered dependencies, `.env`, logs and system files. They now also cover every other `.env` variant except `.env.example`, build and coverage output, local Claude Code settings and the confidential brief (`.gitignore`)

**Known gaps**
- The server does not start: `backend/src/server.js` imports `wallet.routes.js`, but the file is named `wallet.route.js`
- The database file is named `DB.js` but imported as `db.js`, which fails on Linux

### Database connection, sign-in check and wallet lookup started (made outside Claude Code)

**Added**
- PostgreSQL connection pool (`backend/src/config/DB.js`)
- Bearer token check for protected routes (`backend/src/middleware/auth.middleware.js`)
- `GET /api/wallets/me`, which looks up the signed-in user's wallet (`backend/src/routes/wallet.route.js`, `backend/src/controllers/wallet.controller.js`, `backend/src/services/wallet.service.js`)
- Placeholder seed script (`backend/src/seed/seed.js`)
- Environment variable example file (`backend/.env.example`)
- Ignore rules (`.gitignore`)
- `bcrypt` and `jsonwebtoken` in the backend, and `bcrypt` in a new root package (`backend/package.json`, `backend/package-lock.json`, `package.json`, `package-lock.json`)

**Edited**
- The server port was hardcoded to 5000. It now comes from `PORT`, with 5000 as the fallback (`backend/src/server.js`)
- The server now also mounts the wallet routes and has a database health check at `GET /health/db` (`backend/src/server.js`)

### Assessment rules and AI disclosure added

The project is an internship assessment that limits how AI may be used and requires that use to be disclosed.

**Added**
- AI disclosure file, with the "How I checked" column left for the author to complete (`docs/AI_DISCLOSURE.md`)

**Edited**
- Project instructions previously covered only change logging. They now also cover the project's purpose, the assessment rules and the teaching approach (`CLAUDE.md`)

## 2026-12-29

### Backend started (made outside Claude Code)

**Added**
- Express 5 server on port 5000 with one test route, `GET /` (`backend/src/server.js`)
- Package setup with `express`, `pg`, `cors`, `dotenv` and `nodemon` (`backend/package.json`, `backend/package-lock.json`)
- Empty folders for `config`, `controllers`, `middleware`, `routes`, `services` and `utils` (`backend/src/`)

### Project documentation set up

The project folder was empty at this point, so this is the first entry.

**Added**
- Change log, to keep a full history of the project (`CHANGELOG.md`)
- Project instructions requiring Claude Code to log every change (`CLAUDE.md`)
