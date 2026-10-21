# Putting mentor.com online

The app runs on three free services:

| Part | Service | What it does |
|---|---|---|
| Database | **Aiven** (free MySQL) | Stores users, projects, Q&A, resources, notifications |
| Backend API | **Render** (free web service) | Runs `backend/` (Node.js + Express) |
| Frontend | **Vercel** (free) | Serves the React app from `frontend/` |

Both Render and Vercel deploy from the `main` branch and redeploy automatically on every push, so merge your pull requests into `main` first.

Plan about 30–40 minutes. Screens on these sites change from time to time, so labels may differ slightly from the ones below.

---

## 1. Database: Aiven

1. Go to **https://console.aiven.io** and sign up (signing in with GitHub is quickest).
2. Click **Create service** and choose **MySQL**, then the **Free** plan. Pick a region close to you (for example in India or Singapore) and click **Create**.
3. Wait until the service shows **Running** (a few minutes).
4. On the service's **Overview** page, note these connection details:
   - **Host**, **Port**, **User** (usually `avnadmin`) and **Password**
   - **CA certificate**: click to show or download it
5. Load the tables and demo data from your computer. Create a file `backend/.env.cloud` (git ignores it) containing:

   ```
   DB_HOST=the-host-from-aiven
   DB_PORT=the-port-from-aiven
   DB_USER=avnadmin
   DB_PASSWORD=the-password-from-aiven
   DB_SSL=true
   DB_SSL_CA="-----BEGIN CERTIFICATE-----
   ...paste the whole certificate here...
   -----END CERTIFICATE-----"
   ```

   Then, from the project folder, run:

   ```
   npm --prefix backend run db:setup -- --yes --env .env.cloud
   ```

   It should finish with `Done: 8 users and 5 projects loaded`.

## 2. Backend: Render

1. Go to **https://dashboard.render.com** and sign up with GitHub.
2. Click **New +** → **Web Service**, connect GitHub and choose the **Mentor.com** repository.
3. Fill in:
   - **Root Directory:** `backend`
   - **Runtime:** Node
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Instance Type:** Free
4. Under **Environment Variables**, add:

   | Key | Value |
   |---|---|
   | `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD` | the Aiven values |
   | `DB_NAME` | `mentor_com` |
   | `DB_SSL` | `true` |
   | `DB_SSL_CA` | the whole Aiven CA certificate |
   | `JWT_SECRET` | a long random value (Render's **Generate** button works) |
   | `FRONTEND_URL` | leave empty for now; filled in at step 4 |

5. Click **Create Web Service** and wait for **Live**.
6. Copy the address Render gives you (like `https://mentor-com-api.onrender.com`) and open `/api/health` on it. You should see `{"status":"ok"}`.

(Alternatively, **New +** → **Blueprint** reads the same settings from `render.yaml`.)

## 3. Frontend: Vercel

1. Go to **https://vercel.com** and sign up with GitHub.
2. Click **Add New…** → **Project** and import the **Mentor.com** repository.
3. Set **Root Directory** to `frontend`. Vercel detects **Vite** automatically.
4. Under **Environment Variables**, add `VITE_API_URL` = your Render address followed by `/api`, for example `https://mentor-com-api.onrender.com/api`.
5. Click **Deploy**. When it finishes, copy the site address (like `https://mentor-com.vercel.app`).

## 4. Connect the two

1. Back in Render, open your service → **Environment** and set `FRONTEND_URL` to the Vercel address (no slash at the end). Save; Render redeploys.
2. Open the Vercel address and log in with a demo account (listed at the top of `backend/seed.sql`).

---

## Good to know

- **The free Render service sleeps after about 15 minutes without visitors.** The first request after that takes up to a minute. Open the site a few minutes before a demo.
- **Uploaded files live on Render's disk, which is wiped when the service restarts or redeploys.** For important material, add resources as links, or upload files again before a demo. Moving uploads to cloud storage is listed as a future enhancement.
- **Changing code:** push to `main` and both sites redeploy on their own.
