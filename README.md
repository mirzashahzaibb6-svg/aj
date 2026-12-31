# Ajaia Docs
Lightweight collaborative document editor (Next.js, TipTap, Postgres).

## Run locally
1. Node 20+. `npm install`
2. Copy `.env.example` to `.env.local` and set `DATABASE_URL` (a free Neon database works). The table is created on first request.
3. `npm run dev`, then open http://localhost:3000
4. Tests: `npm test`

## Deploy
Push to GitHub, import into Vercel, add `DATABASE_URL`.

## Demo accounts
ali@demo.test, sara@demo.test, john@demo.test

## Scope
- Uploads: `.txt` and `.md` only, 500 KB max.
- Auth is mocked (user picker plus a request header). It is not secure and is for demo only.
- No real-time sync: if two people edit at once, the last save wins.
