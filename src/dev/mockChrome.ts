/**
 * DEV ONLY: a small in-memory fake of the chrome.* APIs TabMind uses, so the UI can be
 * built and tested with `npm run dev` in a normal browser tab. Never included in the
 * production build (main.tsx only imports it when import.meta.env.DEV is true).
 */
/* eslint-disable @typescript-eslint/no-explicit-any */

type Listener = (...args: any[]) => void
const makeEvent = () => {
  const ls = new Set<Listener>()
  return {
    addListener: (l: Listener) => ls.add(l),
    removeListener: (l: Listener) => ls.delete(l),
    fire: (...a: any[]) => ls.forEach((l) => l(...a)),
  }
}

const seed: [string, string][] = [
  ['https://github.com/facebook/react', 'GitHub - facebook/react: The library for web and native user interfaces'],
  ['https://firebase.google.com/docs/firestore', 'Cloud Firestore | Firebase Documentation'],
  ['https://stackoverflow.com/questions/1234/useeffect-runs-twice', 'reactjs - useEffect runs twice - Stack Overflow'],
  ['https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API', 'Fetch API - Web APIs | MDN'],
  ['https://scholar.google.com/scholar?q=tab+management', 'tab management - Google Scholar'],
  ['https://arxiv.org/abs/2301.00001', '[2301.00001] Understanding Browser Tab Overload'],
  ['https://en.wikipedia.org/wiki/Information_overload', 'Information overload - Wikipedia'],
  ['https://www.youtube.com/watch?v=abc123', 'Lo-fi beats to study to - YouTube'],
  ['https://www.netflix.com/browse', 'Home - Netflix'],
  ['https://shopee.com.my/product/123', 'Mechanical Keyboard RGB | Shopee Malaysia'],
  ['https://www.amazon.com/dp/B000', 'Amazon.com: Laptop Stand'],
  ['https://mail.google.com/mail/u/0/#inbox', 'Inbox (12) - Gmail'],
  ['https://www.notion.so/Final-Year-Project', 'Final Year Project – Notion'],
  ['https://github.com/facebook/react', 'GitHub - facebook/react: The library for web and native user interfaces'],
  ['https://en.wikipedia.org/wiki/Information_overload#Causes', 'Information overload - Wikipedia'],
  ['https://www.coursera.org/learn/machine-learning', 'Machine Learning | Coursera'],
  ['https://example.org/random-blog', 'A random blog post'],
]

let nextId = 100
let nextGroup = 1
const tabs: chrome.tabs.Tab[] = seed.map(([url, title], i) => ({
  id: nextId++,
  index: i,
  windowId: 1,
  url,
  title,
  // The real chrome://favicon API isn't available here, so use Google's public favicon service.
  favIconUrl: `https://www.google.com/s2/favicons?sz=64&domain=${new URL(url).hostname}`,
  active: i === 0,
  pinned: false,
  highlighted: false,
  incognito: false,
  selected: false,
  discarded: false,
  autoDiscardable: true,
  groupId: -1,
  frozen: false,
}) as unknown as chrome.tabs.Tab)
const groups: chrome.tabGroups.TabGroup[] = []
const store: Record<string, any> = {}

// ?demo in the URL fills storage with sample workspaces and sessions (for screenshots).
if (new URLSearchParams(location.search).has('demo')) {
  const day = 86_400_000
  const now = Date.now()
  const t = (i: number) => ({ url: seed[i][0], title: seed[i][1] })
  store.settings = { displayName: 'Lavanyaa', aiEnabled: true, aiConsent: true }
  store.geminiApiKey = 'demo'
  store.workspaces = [
    { id: 'w1', name: 'FYP Research', color: 'purple', tabs: [t(4), t(5), t(6), t(12)], createdAt: now - 6 * day, updatedAt: now - day },
    { id: 'w2', name: 'Web Development', color: 'blue', tabs: [t(0), t(1), t(2), t(3)], createdAt: now - 4 * day, updatedAt: now - 2 * 3_600_000 },
    { id: 'w3', name: 'Study', color: 'green', tabs: [t(15), t(7)], createdAt: now - 3 * day, updatedAt: now - 3 * day },
  ]
  store.sessions = [
    { id: 's1', name: 'Thesis writing – Monday', savedAt: now - 2 * 3_600_000, tabs: [t(4), t(5), t(6), t(12), t(11)] },
    { id: 's2', name: 'React bug hunt', savedAt: now - day, tabs: [t(0), t(2), t(3)] },
    { id: 's3', name: 'Weekend shopping', savedAt: now - 3 * day, tabs: [t(9), t(10)] },
  ]
}

const ev = {
  tabCreated: makeEvent(),
  tabRemoved: makeEvent(),
  tabUpdated: makeEvent(),
  groupUpdated: makeEvent(),
  storage: makeEvent(),
}
const noop = makeEvent()
const changed = () => ev.tabUpdated.fire()
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x))

const api = {
  runtime: {
    getURL: (p: string) => location.origin + p,
    getManifest: () => ({ version: '1.0.0-dev' }),
  },
  windows: {
    getCurrent: async () => ({ id: 1 }),
    update: async () => ({}),
    create: async ({ url }: { url: string[] }) => {
      const windowId = 2 + Math.floor(Math.random() * 1000)
      const created = url.map((u, i) => {
        const t = { id: nextId++, index: i, windowId, url: u, title: u, active: i === 0, pinned: false, groupId: -1 } as unknown as chrome.tabs.Tab
        tabs.push(t)
        return t
      })
      changed()
      return { id: windowId, tabs: created }
    },
  },
  tabs: {
    query: async () => clone(tabs),
    update: async (id: number, props: any) => {
      if (props.active) tabs.forEach((t) => (t.active = t.id === id))
      changed()
    },
    create: async ({ url }: { url: string }) => {
      window.open(url, "_blank")
      return {}
    },
    remove: async (ids: number | number[]) => {
      for (const id of [ids].flat()) {
        const i = tabs.findIndex((t) => t.id === id)
        if (i >= 0) tabs.splice(i, 1)
      }
      changed()
    },
    move: async () => {},
    group: async ({ tabIds, groupId, createProperties }: any) => {
      let gid = groupId
      if (gid === undefined) {
        gid = nextGroup++
        const winId = createProperties?.windowId ?? tabs.find((t) => t.id === [tabIds].flat()[0])?.windowId ?? 1
        groups.push({ id: gid, windowId: winId, title: '', color: 'grey', collapsed: false } as unknown as chrome.tabGroups.TabGroup)
      }
      for (const id of [tabIds].flat()) {
        const t = tabs.find((x) => x.id === id)
        if (t) t.groupId = gid
      }
      pruneGroups()
      changed()
      return gid
    },
    ungroup: async (ids: number | number[]) => {
      for (const id of [ids].flat()) {
        const t = tabs.find((x) => x.id === id)
        if (t) t.groupId = -1
      }
      pruneGroups()
      changed()
    },
    onCreated: ev.tabCreated,
    onRemoved: ev.tabRemoved,
    onUpdated: ev.tabUpdated,
    onMoved: noop,
    onAttached: noop,
    onDetached: noop,
    onActivated: noop,
    onReplaced: noop,
  },
  tabGroups: {
    query: async () => clone(groups),
    get: async (id: number) => clone(groups.find((g) => g.id === id)),
    update: async (id: number, props: any) => {
      Object.assign(groups.find((g) => g.id === id) ?? {}, props)
      changed()
    },
    onCreated: noop,
    onRemoved: noop,
    onUpdated: ev.groupUpdated,
  },
  permissions: {
    contains: async () => true,
    request: async () => true,
  },
  storage: {
    local: {
      get: async (keys: string | string[]) => {
        const out: Record<string, any> = {}
        for (const k of [keys].flat()) if (k in store) out[k] = clone(store[k])
        return out
      },
      set: async (items: Record<string, any>) => {
        Object.assign(store, clone(items))
        ev.storage.fire(items)
      },
      clear: async () => {
        Object.keys(store).forEach((k) => delete store[k])
        ev.storage.fire({})
      },
      getBytesInUse: async () => JSON.stringify(store).length,
    },
    onChanged: ev.storage,
  },
}

function pruneGroups() {
  for (let i = groups.length - 1; i >= 0; i--) {
    if (!tabs.some((t) => t.groupId === groups[i].id)) groups.splice(i, 1)
  }
}

;(globalThis as any).chrome = api
console.info('[TabMind] Running with mock chrome.* APIs (dev only)')
