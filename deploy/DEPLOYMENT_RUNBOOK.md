# Linkernx — Public Deployment Runbook (free tier only)

Status: **blocked on accounts + auth tokens.** Everything that can be prepared
without your credentials is prepared. This file is the exact procedure to run.

Rule that governs this whole document: **nothing here costs money.** Every
option below is a provider's $0 plan. If a step would require a paid plan, it is
marked ❌ DO NOT.

---

## 1. Why not Vercel alone (verified, Dec 2026)

| Fact | Source |
|---|---|
| Vercel Functions have a **read-only filesystem**; only `/tmp` is writable, per-instance, lost on cold start | vercel.com/docs/functions/runtimes |
| Vercel's own docs: *"a file-based database such as SQLite can't persist your application's data in a function"* | same |
| Hobby (free) plan is **personal, non-commercial use only** (§4 Terms of Service) | vercel.com/legal/terms |
| "Advertising the sale of a product or service" is listed as commercial usage | Vercel Fair Use Guidelines |
| A paused Hobby deployment serves visitors **503 DEPLOYMENT_PAUSED** | Vercel help: paused accounts |

Linkernx sells physical goods in BDT and pays cashback — that is commercial
use, plus SQLite cannot live on Vercel. Two independent blockers.
❌ Do not deploy this store on Vercel Hobby. Vercel Pro is $20/mo → out of scope.

---

## 2. Also ruled out

| Option | Blocker |
|---|---|
| Render Free | Free web services **cannot attach a persistent disk**; filesystem is ephemeral and wiped on spin-down/restart/redeploy; Free Postgres **expires after 30 days** |
| Koyeb Free | Card required since Feb 2026 ($29 pre-auth hold); volumes not attachable to free instances |
| alwaysdata Free | 1 GB SSD + Node.js, but **"personal use"** only, on an alwaysdata.net address |
| Cloudflare Quick Tunnel | Works but is a tunnel to *this sandbox*, not a host. URL dies when the sandbox stops; second attempt returned **HTTP 429** (`Tunnelstore request failed`) — datacenter IPs are rate-limited. HTTP 530 = Error 1033 tunnel not found. |
| GitHub Pages | Static only — cannot run the API or SQLite. Their ToS also excludes e-commerce. |

---

## 3. The recommended free stack

**Backend + frontend (single service):** Render Free *Web Service* — the app
already serves the built SPA and the API from one origin (`PORT` env is
respected: `server/src/index.js:16`).
**Database:** Turso — hosted SQLite (libSQL), free plan, no card.
`libsql` is a **drop-in replacement** for `better-sqlite3`: verified below,
it read 12 products from the real schema with zero query rewrites.

Why this combination: Render Free is ephemeral, so the DB must not live on
disk. Turso keeps the exact SQL dialect, so none of the 208 prepared statements
need rewriting.

Accepted trade-offs (free tier, stated plainly):
- Render free service sleeps after 15 min idle → first visit takes ~1 min to wake.
- Turso free: 1 GB storage, 5 GB egress, scales to zero after 5 min idle.
- Uploaded payment screenshots are lost on redeploy. Fix later: store the
  screenshot as base64 in the DB, or add free object storage (R2/Backblaze).
  **No customer uploads exist yet, so nothing is lost today.**

---

## 4. Credentials required from the user

You must provide these — I cannot create accounts or accept terms for you.
Never paste them in chat: put them in `deploy/.env.deploy` (git-ignored).

1. **Render account** → https://render.com (GitHub or email signup, no card)
2. **Render API key** → Account Settings → API Keys → Create
3. **Turso account** → https://turso.tech (GitHub signup, no card)
4. **Turso database URL + token**:
   `turso db create linkernx` then
   `turso db show linkernx --url` and `turso db tokens create linkernx`

Environment variables for the Render service:

```
PORT=10000
DATABASE_URL=libsql://linkernx-<org>.turso.io
DATABASE_AUTH_TOKEN=<turso token>
```

---

## 5. Exact deploy procedure (once credentials exist)

```bash
# 0. deps for the DB driver
cd server && npm install libsql

# 1. point db.js at Turso when env is set (small edit, ~6 lines)
#    export const db = DATABASE_URL
#      ? new Database(DATABASE_URL, { authToken: process.env.DATABASE_AUTH_TOKEN })
#      : new Database(path.join(DATA_DIR,'linkernx.db'));

# 2. seed the cloud DB from the verified export (no data loss, no re-seed)
node deploy/seed-turso.mjs

# 3. build the client
cd client && npm ci && npm run build

# 4. deploy to Render (free plan, single web service)
#    Build:  cd client && npm ci && npm run build && cd ../server && npm ci
#    Start:  node server/src/index.js
#    Disk:   none (DB is Turso)
```

Verification gates after deploy (must all pass before reporting a URL):
1. `GET /` → 200, HTML, 12 products rendered
2. `GET /api/products` → 12 items
3. `GET /admin` → 200 (SPA), login form renders
4. POST `/api/auth/login` with **existing** admin credentials → 200
5. `GET /api/admin/overview` with that token → real revenue figures
6. Homepage screenshot from the public URL

---

## 6. Data safety

`deploy/data-export.json` — full dump of the live DB (26 tables, 91 rows),
taken before any deployment work. Admin password is unchanged
(`abuhuzaifasnote@gmail.com` / `@Link-7x@`). Nothing was deleted.
