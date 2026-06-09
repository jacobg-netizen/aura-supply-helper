# AURA SOS Supplier Scout

An internal tool. Type a city/region, click **Search**, and get a ranked table of
local private security companies scored (1–10) as potential AURA SOS supplier partners.

- **Frontend:** Next.js (App Router) + Tailwind CSS
- **Backend:** `/api/search` route holds the Anthropic API key server-side and calls
  `claude-sonnet-4-6` with web search. The browser never sees the key.

---

## 1. Local setup

```bash
npm install
```

Add your Anthropic API key to `.env.local` (already created, gitignored):

```
ANTHROPIC_API_KEY=sk-ant-your-real-key
```

Get a key at <https://console.anthropic.com> → **Settings → API Keys**. Each search
costs a few cents (web search + model tokens).

Run it:

```bash
npm run dev
```

Open <http://localhost:3000>, type a region (e.g. `Metro Detroit, MI`), click Search.

---

## 2. Deploy to Vercel

1. **Push to GitHub.** Create a new repo and push this folder:
   ```bash
   git add .
   git commit -m "AURA SOS Supplier Scout"
   git branch -M main
   git remote add origin https://github.com/<you>/aura-sos-supplier-scout.git
   git push -u origin main
   ```
   (`.env.local` is gitignored — your key is NOT pushed.)

2. **Import into Vercel.** Go to <https://vercel.com> → **Add New → Project** →
   import the GitHub repo. Vercel auto-detects Next.js — accept the defaults.

3. **Add the API key as an environment variable.** In the import screen (or later
   under **Project → Settings → Environment Variables**), add:
   - **Name:** `ANTHROPIC_API_KEY`
   - **Value:** your real `sk-ant-...` key
   - **Environments:** Production, Preview, Development (all)

4. **Deploy.** Click Deploy. When it finishes you get a live URL like
   `https://aura-sos-supplier-scout.vercel.app`.

5. **If you add the key after the first deploy**, trigger a redeploy
   (**Deployments → ⋯ → Redeploy**) so the new variable is picked up.

That's it — share the live URL with your team. Each search runs server-side; the key
stays in Vercel and never reaches the browser.

---

## Notes

- The model and web-search settings live at the top of `app/api/search/route.ts`
  (`MODEL` constant). The scoring system prompt is the `SYSTEM_PROMPT` in that file.
- Searches can take up to a minute or two; the route is configured with
  `maxDuration = 300` (5 min) for Vercel.
