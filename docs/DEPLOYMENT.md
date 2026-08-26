# Deployment

Three services, all on free tiers, about 30 minutes end to end.

| Piece | Host | Why |
| --- | --- | --- |
| Database | **Neon** | Free Postgres that does not expire |
| API | **Render** | Free Python web service, reads `render.yaml` |
| Frontend | **Vercel** | Next.js with no configuration |

**Why not Render's own Postgres:** its free database is deleted after 30
days. A submission someone opens in five weeks would be a dead link.
Neon's free tier has no such expiry.

---

## 1. Push to GitHub

All three hosts deploy from a repository.

```bash
git remote add origin https://github.com/YOUR_USERNAME/tally.git
```

```bash
git push -u origin main
```


---

## 2. Database — Neon

1. Sign up at **neon.tech** with GitHub
2. Create a project, region **Singapore** or **Mumbai** (closest to India)
3. Copy the connection string from the dashboard. It looks like:

```
postgresql://user:pass@ep-xxx.ap-southeast-1.aws.neon.tech/neondb?sslmode=require
```

Keep it somewhere — you need it twice.

**Seed it from your machine.** The seed script runs anywhere, so point it
at Neon rather than trying to run it on the server:

```bash
cd backend
```

Temporarily set `DATABASE_URL` in `backend/.env` to the Neon string, then:

```bash
.venv\Scripts\python.exe -m scripts.seed
```

It creates the schema, the rewards and all 9,813 transactions in Neon.
Expect it to take longer than locally — every batch is a network round
trip. Put your local DSN back in `.env` afterwards.

> `sslmode=require` in that URL is handled for you. asyncpg rejects the
> parameter, so `Settings.async_database_url` strips it and TLS is set
> through `connect_args` instead. Nothing to change.

---

## 3. API — Render

1. Sign up at **render.com** with GitHub
2. **New → Blueprint**, pick the repo. It finds `backend/render.yaml`
3. Set the two secrets when prompted:

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | the Neon string from step 2 |
| `CORS_ORIGINS` | leave blank for now — you need the Vercel URL first |

4. Deploy. First build takes 3–5 minutes.
5. Check it: `https://tally-api-xxxx.onrender.com/health` should return
   `{"status":"ok"}`, and `/docs` should list the endpoints.

**Free tier spins down after 15 minutes idle.** The first request then
takes ~50 seconds while the container wakes. For a reviewer that reads as
a broken app, so:

- Open the API URL yourself a minute before sharing the link, or
- Say so in your README — "the API is on a free tier and takes about a
  minute to wake on first load" — which is honest and costs nothing, or
- Pay $7/month for the starter plan for the review window

---

## 4. Frontend — Vercel

1. Sign up at **vercel.com** with GitHub
2. **Add New → Project**, pick the repo
3. **Set the root directory to `frontend`.** Vercel looks at the repo root
   by default and will not find a Next.js app there
4. Add one environment variable:

| Variable | Value |
| --- | --- |
| `NEXT_PUBLIC_API_URL` | `https://tally-api-xxxx.onrender.com/api/v1` |

Note the `/api/v1` — the client appends paths to it directly.

**This value is baked in at build time, not read at runtime.** Every route
in this app prerenders to static output, so `NEXT_PUBLIC_API_URL` is
substituted into the bundle during `next build`. Changing it later and
saving is not enough — you have to redeploy for the new value to reach the
browser. Set it before the first deploy and this never comes up.

5. Deploy. You get `https://tally-xxxx.vercel.app`

---

## 5. Close the loop — CORS

The API refuses browser requests from origins it does not know, so it has
to be told about the Vercel domain. This is the step everyone forgets, and
it presents as an app that loads but shows no data.

In Render → your service → **Environment**, set:

```
CORS_ORIGINS=https://tally-xxxx.vercel.app
```

No trailing slash. Save; Render redeploys automatically.

To allow preview deployments too, list them comma-separated:

```
CORS_ORIGINS=https://tally-xxxx.vercel.app,https://tally-git-main-you.vercel.app
```

---

## 6. Verify

Open the Vercel URL and check:

- [ ] The table loads and pagination says **1–25 of 9,813**
- [ ] A category filter changes the count
- [ ] Both charts render
- [ ] The rewards page lists six rewards **with photographs**
- [ ] A redemption completes and the header balance changes
- [ ] The browser console is clean

If the table is empty but the page renders, it is CORS. Open devtools →
Network and look for a blocked request; the error names the origin the API
would need to allow.

---

## Then update the README

Put the live link at the top. It is the first thing a reviewer looks for:

```markdown
**Live:** https://tally-xxxx.vercel.app
**API docs:** https://tally-api-xxxx.onrender.com/docs
```

---

## Faster alternative

If the Render cold start bothers you, **Railway** runs the API without
spin-down and includes Postgres, on a $5 starting credit. Same repository,
same start command — set the root directory to `backend` and the start
command to:

```
python -m uvicorn app.main:app --host 0.0.0.0 --port $PORT
```

Everything else in this guide is unchanged.
