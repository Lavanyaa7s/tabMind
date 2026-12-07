import {
  AppWindow,
  Bell,
  Bookmark,
  ChevronDown,
  Crown,
  Home,
  Layers,
  Maximize2,
  Search,
  Settings as SettingsIcon,
  type LucideIcon,
} from 'lucide-react'
import { useState } from 'react'
import { ToastProvider, useToast } from './components/ui'
import { useAppData, type AppData } from './hooks/useAppData'
import { AllTabs } from './views/AllTabs'
import { Dashboard } from './views/Dashboard'
import { Duplicates } from './views/Duplicates'
import { Organise } from './views/Organise'
import { SearchView } from './views/Search'
import { Sessions } from './views/Sessions'
import { SettingsView } from './views/Settings'
import { Workspaces } from './views/Workspaces'

export type Screen =
  | 'dashboard'
  | 'workspaces'
  | 'sessions'
  | 'tabs'
  | 'search'
  | 'settings'
  | 'organise'
  | 'duplicates'

const NAV: { id: Screen; label: string; short: string; icon: LucideIcon }[] = [
  { id: 'dashboard', label: 'Dashboard', short: 'Home', icon: Home },
  { id: 'workspaces', label: 'Workspaces', short: 'Spaces', icon: Layers },
  { id: 'sessions', label: 'Sessions', short: 'Sessions', icon: Bookmark },
  { id: 'tabs', label: 'All Tabs', short: 'Tabs', icon: AppWindow },
  { id: 'search', label: 'Search', short: 'Search', icon: Search },
]
const SETTINGS = { id: 'settings' as Screen, label: 'Settings', short: 'Settings', icon: SettingsIcon }

/** The same page runs in the side panel and, with ?view=full, as a full browser tab. */
const IS_FULL_PAGE = new URLSearchParams(location.search).get('view') === 'full'

export default function App() {
  return (
    <ToastProvider>
      <Shell />
    </ToastProvider>
  )
}

function Shell() {
  const data = useAppData()
  // DEV ONLY: ?screen=organise opens a given screen (used for screenshots); stripped from the build.
  const [screen, setScreen] = useState<Screen>(
    import.meta.env.DEV ? ((new URLSearchParams(location.search).get('screen') as Screen | null) ?? 'dashboard') : 'dashboard',
  )
  // Sub-screens highlight the nav item they belong to.
  const activeNav: Screen = screen === 'organise' || screen === 'duplicates' ? 'dashboard' : screen

  return (
    <div className="flex h-full">
      <Sidebar active={activeNav} go={setScreen} />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar data={data} go={setScreen} />
        <MobileNav active={activeNav} go={setScreen} />

        <main className="min-h-0 flex-1 overflow-y-auto px-3 py-3 md:px-8 md:py-6">
          <div className="mx-auto max-w-5xl">
            {data.loading ? (
              <p className="py-10 text-center text-sm text-slate-400">Loading your tabs…</p>
            ) : (
              <>
                {screen === 'dashboard' && <Dashboard data={data} go={setScreen} />}
                {screen === 'workspaces' && <Workspaces data={data} />}
                {screen === 'sessions' && <Sessions data={data} />}
                {screen === 'tabs' && <AllTabs data={data} />}
                {screen === 'search' && <SearchView data={data} />}
                {screen === 'settings' && <SettingsView data={data} />}
                {screen === 'organise' && <Organise data={data} back={() => setScreen('dashboard')} />}
                {screen === 'duplicates' && <Duplicates data={data} back={() => setScreen('dashboard')} />}
              </>
            )}
          </div>
        </main>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- Wide layout: sidebar

function Logo({ light }: { light?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <img src="./icons/icon48.png" alt="" className="h-9 w-9 rounded-xl shadow-lg shadow-brand-600/30" />
      <span className={`text-xl font-bold tracking-tight ${light ? 'text-white' : 'text-slate-900'}`}>
        Tab<span className={light ? 'text-brand-400' : 'text-accent'}>Mind</span>
      </span>
    </div>
  )
}

function Sidebar({ active, go }: { active: Screen; go: (s: Screen) => void }) {
  const toast = useToast()
  const item = ({ id, label, icon: Icon }: (typeof NAV)[number]) => {
    const on = active === id
    return (
      <button
        key={id}
        type="button"
        onClick={() => go(id)}
        aria-current={on ? 'page' : undefined}
        className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-[15px] font-medium transition ${
          on
            ? 'bg-gradient-to-r from-brand-600 to-brand-500 text-white shadow-lg shadow-black/30'
            : 'text-white/75 hover:bg-white/5 hover:text-white'
        }`}
      >
        <Icon size={19} strokeWidth={on ? 2.25 : 1.75} />
        {label}
      </button>
    )
  }
  return (
    <aside className="hidden w-60 shrink-0 flex-col bg-gradient-to-b from-navy-900 via-navy-900 to-navy-800 px-4 py-6 md:flex">
      <div className="px-2">
        <Logo light />
      </div>
      <nav className="mt-9 space-y-1.5" aria-label="Main">
        {NAV.map(item)}
        <div className="!my-4 mx-2 h-px bg-white/10" />
        {item(SETTINGS)}
      </nav>

      <div className="mt-auto rounded-2xl bg-white/[0.04] p-4 ring-1 ring-white/10">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-400/15 text-amber-300">
          <Crown size={18} />
        </span>
        <p className="mt-3 text-base font-semibold text-white">Go Premium</p>
        <p className="mt-1 text-xs leading-relaxed text-white/60">Unlock AI summaries, unlimited workspaces and cloud sync.</p>
        <button
          type="button"
          onClick={() => toast('Premium plans are coming soon', 'info')}
          className="mt-3.5 inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-brand-600 to-brand-500 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-black/30 transition hover:brightness-110"
        >
          Upgrade Now →
        </button>
      </div>
    </aside>
  )
}

// ---------------------------------------------------------------- Top bar (both layouts)

function TopBar({ data, go }: { data: AppData; go: (s: Screen) => void }) {
  const name = data.store.settings.displayName.trim()
  return (
    <header className="flex shrink-0 items-center gap-1.5 border-b border-slate-200/70 bg-surface px-3 py-2.5 md:border-0 md:bg-transparent md:px-8 md:pt-5 md:pb-0">
      <div className="md:hidden">
        <Logo />
      </div>
      <div className="flex-1" />
      {!IS_FULL_PAGE && (
        <button
          type="button"
          title="Open TabMind in a full tab"
          aria-label="Open TabMind in a full tab"
          onClick={() => chrome.tabs.create({ url: chrome.runtime.getURL('index.html?view=full') })}
          className="flex h-9 w-9 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
        >
          <Maximize2 size={17} />
        </button>
      )}
      <button
        type="button"
        onClick={() => go('duplicates')}
        title={data.duplicateCount ? `${data.duplicateCount} duplicate tabs need attention` : 'No notifications'}
        aria-label="Notifications"
        className="relative flex h-9 w-9 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
      >
        <Bell size={19} />
        {data.duplicateCount > 0 && <span className="absolute top-1.5 right-2 h-2.5 w-2.5 rounded-full bg-fuchsia-500 ring-2 ring-surface" />}
      </button>
      <button
        type="button"
        onClick={() => go('settings')}
        aria-label="Profile and settings"
        className="flex items-center gap-1 rounded-full p-0.5 pr-1.5 transition hover:bg-slate-100"
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-brand-600 to-indigo-600 text-sm font-semibold text-white md:h-10 md:w-10 md:text-base">
          {name ? name.charAt(0).toUpperCase() : 'T'}
        </span>
        <ChevronDown size={15} className="text-slate-500" />
      </button>
    </header>
  )
}

// ---------------------------------------------------------------- Narrow layout: tab bar

function MobileNav({ active, go }: { active: Screen; go: (s: Screen) => void }) {
  return (
    <nav className="flex shrink-0 border-b border-slate-200/70 bg-surface px-1 md:hidden" aria-label="Main">
      {[...NAV, SETTINGS].map(({ id, short, icon: Icon }) => {
        const on = active === id
        return (
          <button
            key={id}
            type="button"
            onClick={() => go(id)}
            aria-current={on ? 'page' : undefined}
            className={`relative flex flex-1 flex-col items-center gap-0.5 px-0.5 pt-1.5 pb-2 text-[10.5px] font-medium transition-colors ${on ? 'text-accent' : 'text-slate-500 hover:text-slate-800'}`}
          >
            <Icon size={18} strokeWidth={on ? 2.25 : 1.75} />
            {short}
            {on && <span className="absolute inset-x-2.5 bottom-0 h-0.5 rounded-full bg-brand-600" />}
          </button>
        )
      })}
    </nav>
  )
}
