# ML Learning OS

A lifelong machine-learning roadmap tracker — hierarchical topics with roll-up progress, spaced-repetition revisions, projects, emerging-tech watchlist, analytics, XP/streaks, and a Pomodoro timer. Single-page React app, all data in `localStorage`.

**Live:** https://asainikhil99.github.io/ml-learning-os/

## Run locally

```bash
npm install
npm run dev
```

## Deploy

Pushing to `main` triggers the GitHub Actions workflow in `.github/workflows/deploy.yml`, which builds with Vite and publishes `dist/` to GitHub Pages.

One-time setup: repo **Settings → Pages → Source: GitHub Actions**.

## Notes

- Data lives in the browser's `localStorage` under the key `ml-learning-os-v1`. Use **Backup JSON** in the sidebar before clearing browser data or switching machines; **Import backup** restores it.
- Persistence is isolated to `hydrate()` / `persist()` in `src/App.jsx` — point those two functions at Firebase or Supabase to go multi-device.
- Shortcuts: `⌘K` search · `N` add topic · `T` toggle theme.

## Stack

React 18 · Vite · Recharts · Lucide icons · hand-rolled markdown renderer + tree view
