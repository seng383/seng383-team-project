# seng383-team-project

AI-assisted child development platform – SENG 383 term project, team **383-G9**
(Batın Abiş, Mert Akdemir, Burak Tunahan Mazman).

Parents, specialists and children share one weekly schedule, one task list and one record of observations. An AI module summarizes the week for each reader by role; it only makes suggestions, people decide.

Requirements: [`docs/SRS.md`](docs/SRS.md) · Project plan: [`docs/PMP.md`](docs/PMP.md) · Jira: TF383

## Requirements

- Node.js 22 or newer (comes with npm)
- Nothing else: the database is a local SQLite file and the AI runs in mock mode by default

## Getting started

```bash
npm install
cp server/.env.example server/.env    # on Windows: copy server\.env.example server\.env
npm run seed
npm run dev
```

Then open http://localhost:5173. The login page should say "Sistem durumu: çalışıyor" and show the number of seeded users. Log in with a demo account: each role opens its own start screen, and `child@demo.test` sees the sample task "20 dakika kitap oku" that the seed stored in the database. `parent@demo.test` can link a specialist by email (try `coach@demo.test`) and unlink them; a specialist sees exactly the children linked to them, and an unlink takes effect on their next request. "Haftalık program" on the parent dashboard and in a linked specialist's list opens the child's week from Monday to Sunday, where both can add events (the seed fills the current week with events, tasks and specialist entries); the child sees their own week under "Takvimim", without the add button. "Görevler" next to it lets the parent or a linked specialist assign a task (title, development area and due date are required) and shows the status of each task they assigned, then the tasks others assigned; the child sees it under "Görevlerim" and marks it with "Yapıldı olarak işaretle". "Uzman notları" lets linked specialists add dated observation entries and edit their own entries (marked "düzenlendi"), while parents read all entries and children have no access. "Belgeler" lets parents and linked specialists upload PDF, JPEG or PNG files up to 10 MB, view them in the browser and download them with their original name. "İstatistikler" shows the weekly task completion rate in total and by development area (or a no-tasks message for an empty week). "YZ Özeti" generates a role-based weekly AI summary with the "Yapay zekâ tarafından oluşturuldu" label, source links, the decision-support disclaimer, and "Faydalı" / "Hatalı" feedback. The API runs on http://localhost:3001.

### JWT_SECRET

Login tokens are signed with `JWT_SECRET` from `server/.env`.

- Empty or missing during development and tests: the server makes a random secret at startup and logs one warning, so all logins end when it restarts. Set a value to stay logged in across restarts.
- With `NODE_ENV=production` it is required: the server refuses to start without it.

To generate a value:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Demo accounts

`npm run seed` creates synthetic users only. The password is `Demo1234` for all of them.

| Email | Role |
|---|---|
| parent@demo.test | Parent of Can |
| child@demo.test | Child (Can) |
| teacher@demo.test | Specialist, linked to Can |
| psychologist@demo.test | Specialist, linked to Can |
| coach@demo.test | Specialist, **not** linked (for access tests) |

Running the seed again resets the database to this state.

## Tests

```bash
npm test             # backend (Jest + Supertest) and frontend (Vitest); fails under 60 % branch coverage
npx playwright install chromium   # only once
npm run test:e2e     # end-to-end (Playwright), starts the servers itself
```

CI (GitHub Actions) runs all of these on every pull request to `main`.

## AI module

All calls to the AI provider (Gemini API) go through `server/src/ai/index.js`.

- `AI_MODE=mock` (default): returns a fixed summary, no network, no token needed. Tests and CI always use this.
- `AI_MODE=live`: set `GEMINI_API_KEY` (a key from https://aistudio.google.com/api-keys) and optionally `AI_MODEL` (default `gemini-3.6-flash`) in `server/.env`. On the free tier Google may use what is sent to improve its products, so use only the synthetic demo data.

Never commit `server/.env`.

## Project structure

```
client/   React (Vite) frontend
server/   Express API, SQLite database, seed script, AI module
e2e/      Playwright end-to-end tests
docs/     SRS, PMP and other documents
```

## How we work

- Every piece of work has a Jira issue (TF383-…). Put the key in the branch name and commit message, e.g. `TF383-21-login-api` and `TF383-21 Add login endpoint`, so it shows up in Jira.
- No direct pushes to `main`: open a pull request, get a review from a teammate and wait for CI to pass before merging.
