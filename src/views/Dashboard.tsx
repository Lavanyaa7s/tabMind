import {
  AlertCircle,
  AppWindow,
  ArrowRight,
  Bookmark,
  Briefcase,
  CheckCircle2,
  Code2,
  Copy,
  Crown,
  Folder,
  FolderPlus,
  GraduationCap,
  History,
  Home,
  Layers,
  MoreHorizontal,
  MousePointer2,
  Play,
  Search,
  ShoppingBag,
  Sparkles,
  Trash2,
  Wand2,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Screen } from '../App'
import { SaveSessionDialog } from '../components/SaveSessionDialog'
import { Button, Card, Favicon, plural, timeAgo, useToast } from '../components/ui'
import type { AppData } from '../hooks/useAppData'
import { openSavedTabs } from '../lib/chromeTabs'
import { saveSessions } from '../lib/storage'
import { FREE_WORKSPACE_LIMIT, type Session, type Workspace } from '../lib/types'

export function Dashboard({ data, go }: { data: AppData; go: (s: Screen) => void }) {
  const toast = useToast()
  const [saving, setSaving] = useState(false)
  const { sessions, workspaces, settings } = data.store
  const windowCount = new Set(data.tabs.map((t) => t.windowId)).size
  const name = settings.displayName.trim()

  return (
    <div className="space-y-6 md:space-y-8">
      {/* Greeting */}
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 md:text-[28px]">
          {greeting()}
          {name && `, ${name}`} <span aria-hidden>👋</span>
        </h1>
        <p className="mt-1 text-sm text-slate-500 md:text-base">Let’s organise your browsing and stay focused.</p>
      </div>

      <Hero onOrganise={() => go('organise')} />

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        <Stat icon={AppWindow} value={data.tabs.length} label="Open Tabs" note={`Across ${plural(windowCount, 'window')}`} onClick={() => go('tabs')} />
        <Stat
          icon={Copy}
          value={data.duplicateCount}
          label="Duplicate Tabs"
          note={data.duplicateCount ? 'Needs attention' : 'All clear'}
          tone={data.duplicateCount ? 'bad' : 'good'}
          onClick={() => go('duplicates')}
        />
        <Stat icon={Layers} value={workspaces.length} label="Workspaces" note={`${workspaces.length} of ${FREE_WORKSPACE_LIMIT} free`} onClick={() => go('workspaces')} />
        <Stat
          icon={Bookmark}
          value={sessions.length}
          label="Saved Sessions"
          note={sessions[0] ? `Last saved ${timeAgo(sessions[0].savedAt)}` : 'None saved yet'}
          onClick={() => go('sessions')}
        />
      </div>

      {/* Quick actions */}
      <section>
        <Heading>Quick Actions</Heading>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <Action icon={Wand2} title="Organise Tabs" desc="Auto-group tabs by topic" primary onClick={() => go('organise')} />
          <Action icon={Copy} title="Find Duplicates" desc="Detect and close repeated tabs" onClick={() => go('duplicates')} />
          <Action icon={Bookmark} title="Save Session" desc="Save your current tabs for later" onClick={() => setSaving(true)} />
          <Action icon={History} title="Restore Session" desc="Continue where you left off" onClick={() => go('sessions')} />
          <Action icon={Search} title="Search Tabs" desc="Find any open tab instantly" onClick={() => go('search')} className="col-span-2 sm:col-span-1" />
        </div>
      </section>

      {/* Workspaces */}
      <section>
        <Heading action={<ViewAll onClick={() => go('workspaces')} />}>Your Workspaces</Heading>
        {workspaces.length === 0 ? (
          <button
            type="button"
            onClick={() => go('workspaces')}
            className="flex w-full items-center gap-3 rounded-2xl border-2 border-dashed border-slate-200 p-4 text-left text-sm text-slate-500 transition hover:border-brand-400 hover:text-accent"
          >
            <FolderPlus size={20} />
            Create your first workspace to keep University, Work and Personal tabs apart.
          </button>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 md:gap-4">
            {workspaces.slice(0, 3).map((w) => (
              <WorkspaceTile
                key={w.id}
                ws={w}
                onOpen={async () => {
                  const n = await openSavedTabs(w.tabs)
                  toast(n ? `Opened ${plural(n, 'tab')} from "${w.name}"` : 'This workspace has no tabs yet', n ? 'success' : 'info')
                }}
                onManage={() => go('workspaces')}
              />
            ))}
          </div>
        )}
      </section>

      {/* Recent sessions */}
      <section>
        <Heading action={sessions.length > 0 && <ViewAll onClick={() => go('sessions')} />}>Recent Sessions</Heading>
        <Card className="divide-y divide-slate-100">
          {sessions.length === 0 && (
            <div className="flex items-center gap-3 p-4 text-sm text-slate-500">
              <IconTile icon={Bookmark} />
              No saved sessions yet. Save your tabs to pick up where you left off.
            </div>
          )}
          {sessions.slice(0, 3).map((s) => (
            <SessionRow
              key={s.id}
              session={s}
              onRestore={async () => {
                const n = await openSavedTabs(s.tabs)
                toast(`Restored ${plural(n, 'tab')} in a new window`)
              }}
              onDelete={async () => {
                await saveSessions(sessions.filter((x) => x.id !== s.id))
                toast(`Deleted "${s.name}"`, 'info')
              }}
            />
          ))}
        </Card>
      </section>

      {/* Premium card: lives in the sidebar on wide screens */}
      <div className="flex items-center gap-3 rounded-2xl bg-gradient-to-br from-navy-900 to-navy-700 p-4 text-white md:hidden">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-400/15 text-amber-300">
          <Crown size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">Go Premium</p>
          <p className="text-xs text-white/60">AI summaries, unlimited workspaces, cloud sync.</p>
        </div>
        <button
          type="button"
          onClick={() => toast('Premium plans are coming soon', 'info')}
          className="rounded-full bg-brand-600 px-3 py-1.5 text-xs font-semibold hover:bg-brand-500"
        >
          Upgrade
        </button>
      </div>

      {saving && <SaveSessionDialog data={data} onClose={() => setSaving(false)} />}
    </div>
  )
}

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

// ---------------------------------------------------------------- Hero

function Hero({ onOrganise }: { onOrganise: () => void }) {
  return (
    <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-100 via-brand-100 to-brand-200 p-5 md:p-8">
      <div className="relative z-10 max-w-[65%] md:max-w-sm">
        <h2 className="text-xl font-bold tracking-tight text-slate-900 md:text-3xl">Too many tabs?</h2>
        <p className="mt-1.5 text-sm text-slate-600 md:text-base">Let TabMind organise, save, and bring order to your browsing.</p>
        <button
          type="button"
          onClick={onOrganise}
          className="mt-4 inline-flex items-center gap-2 rounded-full bg-surface px-4 py-2 text-sm font-semibold text-slate-900 shadow-sm transition hover:shadow-md md:mt-5 md:px-5 md:py-2.5 md:text-base"
        >
          <Wand2 size={17} className="text-accent" /> Organise Tabs
        </button>
      </div>
      <HeroArt />
    </div>
  )
}

/** Stacked browser windows with a cursor, drawn with CSS (no image assets). */
function HeroArt() {
  const win = 'absolute rounded-xl bg-white/55 ring-1 ring-white/70 backdrop-blur-sm shadow-xl shadow-brand-600/10 dark:bg-white/10 dark:ring-white/15'
  const dots = (
    <div className="flex gap-1 p-2">
      {[0, 1, 2].map((i) => (
        <span key={i} className="h-1.5 w-1.5 rounded-full bg-brand-500/50" />
      ))}
    </div>
  )
  return (
    <div aria-hidden className="pointer-events-none absolute top-1/2 -right-5 h-28 w-32 -translate-y-1/2 opacity-80 sm:right-6 sm:h-32 sm:w-40 sm:opacity-100 md:right-14 md:h-44 md:w-60">
      <div className={`${win} top-0 right-0 h-[45%] w-[70%] rotate-[-4deg]`}>{dots}</div>
      <div className={`${win} top-[14%] right-[8%] h-[50%] w-[74%] rotate-[-3deg]`}>{dots}</div>
      <div className={`${win} top-[32%] right-[16%] h-[62%] w-[80%] rotate-[-2deg] bg-white/75`}>
        {dots}
        <div className="space-y-1.5 px-3">
          <div className="h-2 w-4/5 rounded-full bg-brand-500/20" />
          <div className="h-2 w-3/5 rounded-full bg-brand-500/15" />
          <div className="h-2 w-2/3 rounded-full bg-brand-500/15" />
        </div>
      </div>
      <MousePointer2 className="absolute right-[12%] bottom-[2%] h-7 w-7 fill-brand-600 text-brand-600 drop-shadow md:h-9 md:w-9" />
    </div>
  )
}

// ---------------------------------------------------------------- Pieces

function Heading({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between">
      <h2 className="text-base font-bold tracking-tight text-slate-900 md:text-xl">{children}</h2>
      {action}
    </div>
  )
}

function ViewAll({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex items-center gap-1 text-sm font-semibold text-accent hover:underline">
      View All <ArrowRight size={14} />
    </button>
  )
}

function IconTile({ icon: Icon, className = 'bg-brand-50 text-accent' }: { icon: LucideIcon; className?: string }) {
  return (
    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${className}`}>
      <Icon size={19} />
    </span>
  )
}

function Stat({
  icon: Icon,
  value,
  label,
  note,
  tone,
  onClick,
}: {
  icon: LucideIcon
  value: number
  label: string
  note: string
  tone?: 'good' | 'bad'
  onClick: () => void
}) {
  const noteStyle =
    tone === 'bad' ? 'text-red-600 dark:text-red-400' : tone === 'good' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500'
  const NoteIcon = tone === 'bad' ? AlertCircle : tone === 'good' ? CheckCircle2 : null
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-2xl bg-surface p-4 text-left shadow-sm ring-1 ring-slate-200/70 transition hover:-translate-y-0.5 hover:shadow-md hover:ring-brand-400/50 md:p-5"
    >
      <Icon size={24} strokeWidth={1.75} className="text-accent" />
      <div className="mt-3 text-2xl leading-none font-bold text-slate-900 md:text-[28px]">{value}</div>
      <div className="mt-1 text-sm text-slate-700 md:text-base">{label}</div>
      <div className={`mt-1.5 flex items-center gap-1 truncate text-xs md:text-[13px] ${noteStyle}`}>
        {NoteIcon && <NoteIcon size={13} className="shrink-0" />}
        <span className="truncate">{note}</span>
      </div>
    </button>
  )
}

function Action({
  icon: Icon,
  title,
  desc,
  primary,
  className = '',
  onClick,
}: {
  icon: LucideIcon
  title: string
  desc: string
  primary?: boolean
  className?: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-col items-start rounded-2xl p-4 text-left transition hover:-translate-y-0.5 ${className} ${
        primary
          ? 'bg-gradient-to-br from-brand-600 to-brand-500 text-white shadow-lg shadow-brand-600/30 hover:shadow-xl'
          : 'bg-surface text-slate-900 shadow-sm ring-1 ring-slate-200/70 hover:shadow-md hover:ring-brand-400/50'
      }`}
    >
      <Icon size={22} strokeWidth={1.75} className={primary ? 'text-white' : 'text-accent'} />
      <span className="mt-3 text-sm font-semibold md:text-base">{title}</span>
      <span className={`mt-0.5 text-xs leading-snug md:text-[13px] ${primary ? 'text-white/80' : 'text-slate-500'}`}>{desc}</span>
    </button>
  )
}

/** Picks an icon and tint from the workspace name. */
function workspaceStyle(name: string): { icon: LucideIcon; tint: string } {
  const n = name.toLowerCase()
  if (/uni|study|school|class|course|fyp|assign|lecture/.test(n)) return { icon: GraduationCap, tint: 'bg-brand-50 text-accent' }
  if (/dev|code|project|github|program/.test(n)) return { icon: Code2, tint: 'bg-blue-500/10 text-blue-600 dark:text-blue-400' }
  if (/shop|buy|cart|deal/.test(n)) return { icon: ShoppingBag, tint: 'bg-pink-500/10 text-pink-600 dark:text-pink-400' }
  if (/work|job|client|freelance|office/.test(n)) return { icon: Briefcase, tint: 'bg-amber-500/10 text-amber-600' }
  if (/research|paper|thesis/.test(n)) return { icon: Sparkles, tint: 'bg-violet-500/10 text-violet-600' }
  if (/home|personal|life/.test(n)) return { icon: Home, tint: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' }
  return { icon: Folder, tint: 'bg-slate-100 text-slate-600' }
}

function WorkspaceTile({ ws, onOpen, onManage }: { ws: Workspace; onOpen: () => void; onManage: () => void }) {
  const { icon, tint } = workspaceStyle(ws.name)
  const shown = ws.tabs.slice(0, 3)
  const extra = ws.tabs.length - shown.length
  return (
    <Card className="p-4 md:p-5">
      <div className="flex items-start gap-3">
        <IconTile icon={icon} className={tint} />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-semibold text-slate-900 md:text-base">{ws.name}</h3>
          <p className="text-xs text-slate-500 md:text-sm">{plural(ws.tabs.length, 'tab')}</p>
        </div>
        <Menu
          items={[
            { label: 'Open workspace', icon: Play, onClick: onOpen, disabled: ws.tabs.length === 0 },
            { label: 'Manage', icon: Layers, onClick: onManage },
          ]}
        />
      </div>
      <div className="mt-4 flex items-center gap-2">
        {shown.map((t) => (
          <span key={t.url} title={t.title} className="flex h-9 w-9 items-center justify-center rounded-full bg-surface shadow-sm ring-1 ring-slate-200/80">
            <Favicon url={t.url} favIconUrl={t.favIconUrl} size={18} />
          </span>
        ))}
        {extra > 0 && (
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">+{extra}</span>
        )}
        {ws.tabs.length === 0 && <span className="text-xs text-slate-400">No tabs saved yet</span>}
      </div>
    </Card>
  )
}

function SessionRow({ session: s, onRestore, onDelete }: { session: Session; onRestore: () => void; onDelete: () => void }) {
  const [confirming, setConfirming] = useState(false)
  if (confirming) {
    return (
      <div className="flex items-center gap-2 bg-red-50 px-4 py-3 text-sm text-red-800">
        <span className="flex-1">Delete “{s.name}”? Your open tabs won’t be affected.</span>
        <Button size="sm" onClick={() => setConfirming(false)}>
          Cancel
        </Button>
        <Button size="sm" variant="danger" onClick={onDelete}>
          Delete
        </Button>
      </div>
    )
  }
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <IconTile icon={Bookmark} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-slate-900 md:text-base">{s.name}</p>
        <p className="truncate text-xs text-slate-500 md:text-sm">
          {plural(s.tabs.length, 'tab')} • Saved {timeAgo(s.savedAt)}
        </p>
      </div>
      <button
        type="button"
        onClick={onRestore}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium text-slate-800 ring-1 ring-slate-200 transition hover:bg-brand-50 hover:ring-brand-400 md:px-4 md:py-2"
      >
        <Play size={14} /> Restore
      </button>
      <Menu items={[{ label: 'Delete session', icon: Trash2, onClick: () => setConfirming(true), danger: true }]} />
    </div>
  )
}

interface MenuItem {
  label: string
  icon: LucideIcon
  onClick: () => void
  danger?: boolean
  disabled?: boolean
}

function Menu({ items }: { items: MenuItem[] }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])
  return (
    <div className="relative shrink-0" ref={ref}>
      <button
        type="button"
        aria-label="More actions"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex h-8 w-8 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
      >
        <MoreHorizontal size={18} />
      </button>
      {open && (
        <div className="absolute top-9 right-0 z-20 w-44 overflow-hidden rounded-xl bg-surface py-1 text-sm shadow-lg ring-1 ring-slate-200">
          {items.map(({ label, icon: Icon, onClick, danger, disabled }) => (
            <button
              key={label}
              type="button"
              disabled={disabled}
              onClick={() => {
                setOpen(false)
                onClick()
              }}
              className={`flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-slate-50 disabled:opacity-40 ${danger ? 'text-red-600 dark:text-red-400' : 'text-slate-700'}`}
            >
              <Icon size={15} />
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
