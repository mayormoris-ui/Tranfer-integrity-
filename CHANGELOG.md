# OpenWallet change log

A record of everything built, added, edited or removed in this project, newest first.

Each entry says what changed, why, and which files were affected. Past entries are not rewritten; if something is later changed or undone, that gets its own entry.

## 2026-12-30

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
