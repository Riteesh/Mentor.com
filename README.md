# mentor.com — Project Management Tool for Students

A web platform that guides MCA/BCA/B.Tech students through their academic project — topic selection, synopsis, development, report and viva — with mentor reviews, a Q&A forum, learning resources, a repository of completed projects, notifications and progress reports.

## Features

| Module | What it does |
|---|---|
| Authentication | Sign up as a student or mentor, log in with a JWT token, role-based access (student / mentor / admin) |
| Project management | A student's project moves through 5 stages (Topic → Synopsis → Development → Report → Viva); status and progress % follow the project state diagram |
| Mentor review | The assigned mentor approves a submitted stage or asks for changes with remarks |
| Q&A forum | Students ask questions; mentors and students answer; search and unanswered filter |
| Learning resources | Mentors and admin add links or upload files (PDF, Word, PowerPoint, ZIP, TXT, up to 10 MB), filtered by stage and type |
| Project repository | Showcase of completed projects by domain, plus sample project documents |
| Notifications | In-app alerts for submissions, reviews, mentor assignment, answers and new resources |
| Dashboards | Separate home pages for students, mentors and the admin |
| Admin | Platform totals, assign mentors to projects, manage users and resources |
| Reports | Student progress, mentor review, Q&A activity and project repository reports, printable to PDF |

## Tech stack

| Layer    | Technology                          |
| -------- | ----------------------------------- |
| Frontend | React 19, Vite, React Router, Axios |
| Backend  | Node.js, Express 5, JWT, bcrypt, Multer |
| Database | MySQL 8+                            |
| Testing  | Jest + Supertest (API), Vitest + React Testing Library (UI) |
| Hosting  | Vercel (frontend), Render (backend), Aiven (MySQL) — see [DEPLOY.md](DEPLOY.md) |

## Project structure

```
backend/
  app.js              Express app: middleware and route mounting
  server.js           starts the server
  routes/             one file per module: projects, questions, resources,
                      notifications, users, reports, mentors
  middleware/auth.js  token check (requireAuth) and role check (requireRole)
  projectState.js     stage rules and project status (state diagram)
  validation.js       input checks before anything is saved
  schema.sql          creates the 9 tables
  seed.sql            demo data (demo logins are listed at the top)
  scripts/setup-db.js loads schema + seed into any database
  tests/              API and unit tests
frontend/
  src/pages/          dashboard, Q&A, resources, repository, reports
  src/components/     project tracker, mentor reviews, notification bell, …
```

## Running locally

1. **Backend settings:** copy `backend/.env.example` to `backend/.env` and fill in `DB_PASSWORD` (your MySQL password).
2. **Database:** creates the tables and loads demo data (this resets the `mentor_com` database):
   ```
   npm --prefix backend install
   npm --prefix backend run db:setup -- --yes
   ```
3. **Backend:**
   ```
   npm --prefix backend run dev
   ```
   The API runs on http://localhost:5000.
4. **Frontend**, in a second terminal:
   ```
   npm --prefix frontend install
   npm --prefix frontend run dev
   ```
   Open http://localhost:5173 and log in with a demo account from `backend/seed.sql`.

## Tests

```
npm --prefix backend test
npm --prefix frontend test
```

## Deployment

Step-by-step instructions for Aiven, Render and Vercel are in [DEPLOY.md](DEPLOY.md).
