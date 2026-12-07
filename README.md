# TabMind – Smart Tab Manager

> Too many tabs. Too much chaos. One Mind to organise everything.

A Chrome extension (Manifest V3) that groups your tabs by topic, finds duplicates, saves and restores
sessions, keeps separate workspaces and searches all open tabs. It's built with React, TypeScript,
Tailwind CSS and Lucide icons. Everything is stored locally, with no backend. The only data that ever
leaves the browser is for the optional Gemini AI grouping, and only after the user turns it on.

**Install:** [TabMind on the Chrome Web Store](https://chromewebstore.google.com/detail/headmgimhlnffeclnongjhmpmileekjh)
· [Privacy policy](PRIVACY.md)

## Run it from source

```bash
npm install
npm run build
```

1. Open `chrome://extensions`
2. Turn on **Developer mode** (top right)
3. Click **Load unpacked** and select the `dist/` folder
4. Click the TabMind icon in the toolbar. The side panel opens.

After changing code, run `npm run build` again and click the reload icon on the TabMind card.

## Design the UI without loading the extension

```bash
npm run dev
```

This opens the side panel UI in a normal browser tab with a **fake `chrome.*` API**
(`src/dev/mockChrome.ts`) filled with sample tabs. The fake is dev-only and never ends up in `dist/`.

## MVP features (v1.0)

| Feature | Where |
| --- | --- |
| Show open tabs, live counts | `views/Dashboard.tsx`, `hooks/useAppData.ts` |
| Duplicate detection (badge + review + close selected, never automatic) | `lib/duplicates.ts`, `views/Duplicates.tsx`, `background.ts` |
| Smart grouping: suggestions you accept/reject/rename/edit, then apply | `lib/categorize.ts`, `views/Organise.tsx` |
| Manage existing Chrome groups: rename, move tabs, new group, ungroup | `views/Organise.tsx` → *Current groups* |
| Workspaces: create, rename, delete, add/replace tabs, open (free plan: 3) | `views/Workspaces.tsx` |
| Sessions: save (this window / all), keeps groups, restore, delete, overwrite guard | `components/SaveSessionDialog.tsx`, `views/Sessions.tsx` |
| Real-time tab search with highlighting + keyboard navigation | `views/Search.tsx` |
| Optional AI grouping with Google Gemini (user's own key, consent prompt) | `lib/ai.ts`, `components/AiSettings.tsx` |
| Settings: auto-grouping, duplicate rules, privacy info, export, clear data | `views/Settings.tsx` |

## Project structure

```
public/manifest.json      MV3 manifest (permissions: tabs, tabGroups, storage, sidePanel, favicon)
src/background.ts         service worker: side panel on click, duplicate badge, optional auto-grouping
src/lib/                  Chrome-free logic + thin Chrome API wrappers
  categorize.ts           rule-based categories (domain patterns + title keywords)
  ai.ts                   optional Gemini grouping (sends tab titles + site names only)
  duplicates.ts           URL normalisation + duplicate sets
  chromeTabs.ts           grouping, saving, restoring, focusing tabs
  storage.ts, types.ts    chrome.storage.local data model
src/views/                one file per screen
src/components/           shared UI (buttons, cards, modal, toasts, favicon…)
scripts/make-icons.mjs    regenerates public/icons/*.png
```

## Suggested team split

- **Frontend:** `src/views/*`, `src/components/*`, `index.css`
- **Chrome integration:** `src/background.ts`, `src/lib/*`, `public/manifest.json`

## Not in v1.0 (planned)

- AI summaries of page content. Needs explicit consent, and a backend to hold the API key for a
  hosted version (today each user brings their own Gemini key).
- Content scripts (only needed for AI summaries)
- Cloud sync / accounts / premium billing (Node + Express + PostgreSQL)
- `chrome.sessions` (restore recently closed tabs)
