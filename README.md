# Designated Splitwise — Vercel-ready Next.js app

Mobile-first Splitwise for a friend group. Data lives in the browser (`localStorage`) — no backend, no signup, no tracking, no server bill.

---

## ⚡ Deploy to Vercel in 60 seconds

### Option A — One-click style (recommended)

1. Create a new GitHub repo (any name, e.g. `designated-splitwise`).
2. Drop these files into it and push.
3. Go to [vercel.com/new](https://vercel.com/new), import the repo, click **Deploy**.
4. Done. Live URL appears in ~45 seconds.

### Option B — From terminal

```bash
cd designated-splitwise
npm install
npx vercel               # follow prompts; "Set up and deploy?" → Y
npx vercel --prod        # promote to production
```

That's it. No env vars, no database, no auth setup.

---

## 🧪 Run locally first

```bash
npm install
npm run dev
# open http://localhost:3000 on your laptop
# or visit http://<your-laptop-ip>:3000 on your phone (same Wi-Fi)
```

---

## 📱 Use it like a real app on your phone

Once deployed:

**iOS (Safari)**: open the URL → tap the share icon → **Add to Home Screen**.
**Android (Chrome)**: open the URL → tap the ⋮ menu → **Install app**.

A `manifest.json` is included so it launches full-screen, no browser chrome.

---

## 🗂 Project structure

```
designated-splitwise/
├─ app/
│  ├─ layout.jsx        ← root layout, fonts, viewport
│  ├─ page.jsx          ← renders <SplitwiseApp />
│  └─ globals.css       ← Tailwind directives + base bg
├─ components/
│  └─ SplitwiseApp.jsx  ← the entire app, ~1200 lines
├─ public/
│  └─ manifest.json     ← PWA install metadata
├─ package.json
├─ next.config.js
├─ tailwind.config.js
├─ postcss.config.js
└─ README.md
```

One component file. Storage abstracted so it works in both the Claude artifact (uses `window.storage`) and on Vercel (falls back to `localStorage`).

---

## 🔧 What's inside

- **Home** — total spent, settlement preview, per-person balances, 6-month spending trend
- **Activity** — full expense log, filterable by date / category / person
- **People** — manage friends, optimised settlement plan, group settings
- **Add expense bottom sheet** — date, category icons, payer/split chips, equal *or* custom amounts, validation that custom shares sum to the total
- **Greedy minimum-transaction settlement optimiser** — same algorithm as the Google Sheets version
- **Persistence** — every change saved immediately to the device
- **No backend** — all state is local; share by exporting the URL, not the data

---

## ⚙️ Tech stack

| Layer | Choice |
|---|---|
| Framework | Next.js 14 (App Router) |
| Language | JSX (no TypeScript by choice — keep it lean) |
| Styling | Tailwind utilities + CSS variables for the design system |
| Icons | lucide-react |
| Charts | recharts |
| Fonts | Fraunces (display) + Geist (UI), via Google Fonts |
| Storage | `localStorage` (single key, JSON-serialised) |
| Hosting | Vercel (any static-Next host works) |

Zero runtime dependencies on a database, API, or auth provider. The page renders at the edge in milliseconds.

---

## 🔐 Privacy

Everything stays on the device. The app makes no network requests after the initial page load (fonts and the React bundle). Clearing browser storage wipes the data — there's no "account" to recover.

For multi-device sync, you'd need to add a backend. Vercel KV or Supabase are the obvious next steps.

---

## 🛠 Tweaks you'll probably want

- **Currency** — search `₹` in `components/SplitwiseApp.jsx` and replace.
- **Group colour** — top of the `<style>` block: change `--mint` for a different accent.
- **Categories** — `CATEGORIES` array near the top.
- **Sample data** — `SEED` constant; delete the demo expenses for a clean start.

---

## License

Yours. Do whatever.
