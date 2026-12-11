# Asaas Multisites Hub Demo (`@asaas/multisites-hub`)

A standalone Asaas Foundation application scaffolded with `create-asaas-app` and configured as a **Multisites Fleet Control Plane Hub** (`@bunyaan/payload-multisites`, `role: 'hub'`) running on **port `3040`**.

It automatically registers the local [`dev/asaas-demo`](../asaas-demo) website (**port `3030`**, `role: 'agent'`) as a paired spoke on first boot in non-production environments.

---

## Quick Start (Hub + Spoke Side by Side)

From the monorepo root:

1. **Install dependencies (once):**
   ```bash
   pnpm install
   ```

2. **Start the Hub (`http://localhost:3040`):**
   ```bash
   pnpm --filter @asaas/multisites-hub dev
   ```

3. **Start the Spoke (`http://localhost:3030`) in a second terminal:**
   ```bash
   pnpm --filter @asaas/asaas-demo dev
   ```

> **Database note:** Both `.env` files default to local MongoDB databases (`mongodb://127.0.0.1/multisites-hub` and `mongodb://127.0.0.1/foundation-database`). If `DATABASE_URL` is cleared in `.env` during development, each app falls back automatically to an isolated in-memory `MongoMemoryServer`.

---

## Exploring the Hub Control Plane

1. Open **`http://localhost:3040/admin`** and create/sign in as your Hub Super Admin user.
2. Open **`http://localhost:3040/admin/multisites`** (or click **Network Command → Network Hub** in the Admin sidebar) to see the pre-registered **`Asaas Demo (Local Spoke)`** site (`siteId: asaas-demo`, `http://localhost:3030`).
3. Ensure `dev/asaas-demo` is running on port `3030`, then click **Refresh Fleet** (or trigger `POST /api/multisites/heartbeat-now` on the spoke) to inspect live health, KPIs, Events Feed, and Security Center.
4. To test **One-Click Admin SSO**, create a local `admin` user in `http://localhost:3030/admin` with the **same email address** as your Hub Super Admin user (Multisites strictly matches existing local admins by email and never auto-provisions new users).

---

## Enabling Bunyaan.io Realtime Cloud Live Updates (Strict Option B)

Live KPI tickers, incident banners, instant event streams, and presence pills activate when Bunyaan Realtime Cloud is connected on the Hub:

1. Create an application key in your Bunyaan.io Realtime Cloud dashboard.
2. On the Hub (`http://localhost:3040/admin`), open **Globals → Notification Settings → Cloud SaaS Config**:
   - Set **Mode** to `SaaS (Bunyaan Realtime Cloud)` (`saas`)
   - Paste your **SaaS API Key** (`saasApiKey`)
   - Click **Save**
3. Refresh `/admin/multisites` — the connection pill transitions to **`LIVE`**.

For full plugin documentation and production deployment checklists, see [`plugins/multisites/README.md`](../../plugins/multisites/README.md) and [`packages/create-asaas-app/template/docs/6.4-multisites-network-control-plane.md`](../../packages/create-asaas-app/template/docs/6.4-multisites-network-control-plane.md).
