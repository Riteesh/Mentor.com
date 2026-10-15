# mentor.com — Project Management Tool for Students

A web platform that guides MCA/BCA/B.Tech students through their academic project — topic selection, synopsis, development, report and viva — with mentor reviews, a Q&A forum, learning resources and progress tracking.

## Tech stack

| Layer    | Technology                          |
| -------- | ----------------------------------- |
| Frontend | React 19, Vite, React Router, Axios |
| Backend  | Node.js, Express 5                  |
| Database | MySQL 8+                            |
| Testing  | Jest + Supertest (API), Vitest + React Testing Library (UI) |

## Project structure

```
backend/    Express REST API (app.js = routes, server.js = starts the server)
  schema.sql  creates the 9 tables
  seed.sql    demo data (demo logins are listed at the top of the file)
  tests/      API tests
frontend/   React app (src/), UI tests next to the components
```

## Running locally

1. **Database** — from the `backend` folder:
   ```
   mysql -u root -p < schema.sql
   mysql -u root -p < seed.sql
   ```
2. **Backend** — copy `backend/.env.example` to `backend/.env`, fill in `DB_PASSWORD`, then:
   ```
   cd backend
   npm install
   npm run dev
   ```
   The API runs on http://localhost:5000.
3. **Frontend** — in a second terminal:
   ```
   cd frontend
   npm install
   npm run dev
   ```
   Open http://localhost:5173.

## Tests

```
cd backend && npm test
cd frontend && npm test
```
