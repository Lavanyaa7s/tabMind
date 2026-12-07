import {
  ChevronDown,
  ExternalLink,
  FolderKanban,
  FolderPlus,
  MoreHorizontal,
  Pencil,
  Plus,
  Replace,
  Trash2,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Button, Card, EmptyState, Favicon, IconButton, SectionTitle, TextInput, formatDate, plural, useToast } from '../components/ui'
import type { AppData } from '../hooks/useAppData'
import { openSavedTabs, toSavedTabs } from '../lib/chromeTabs'
import { newId, saveWorkspaces } from '../lib/storage'
import { FREE_WORKSPACE_LIMIT, GROUP_COLORS, GROUP_HEX, type SavedTab, type Workspace } from '../lib/types'

export function Workspaces({ data }: { data: AppData }) {
  const toast = useToast()
  const { workspaces } = data.store
  const [creating, setCreating] = useState(false)
  const atLimit = workspaces.length >= FREE_WORKSPACE_LIMIT

  const windowTabs = () =>
    toSavedTabs(
      data.tabs.filter((t) => t.windowId === data.currentWindowId),
      data.groups,
    )

  const save = (next: Workspace[]) => saveWorkspaces(next)
  const patch = (id: string, fn: (w: Workspace) => Workspace) =>
    save(workspaces.map((w) => (w.id === id ? { ...fn(w), updatedAt: Date.now() } : w)))

  async function create(name: string, withTabs: boolean) {
    const now = Date.now()
    const ws: Workspace = {
      id: newId(),
      name,
      color: GROUP_COLORS[workspaces.length % GROUP_COLORS.length],
      tabs: withTabs ? windowTabs() : [],
      createdAt: now,
      updatedAt: now,
    }
    await save([...workspaces, ws])
    setCreating(false)
    toast(`Created workspace "${name}"`)
  }

  return (
    <div className="space-y-3">
      <SectionTitle
        action={
          <Button size="sm" variant="primary" disabled={atLimit || creating} onClick={() => setCreating(true)}>
            <Plus size={13} /> New workspace
          </Button>
        }
      >
        My workspaces · {workspaces.length}/{FREE_WORKSPACE_LIMIT}
      </SectionTitle>

      {atLimit && (
        <p className="rounded-lg bg-brand-50 px-3 py-2 text-xs text-brand-700">
          The free plan includes {FREE_WORKSPACE_LIMIT} workspaces. Delete one to create another.
        </p>
      )}

      {creating && (
        <NewWorkspaceForm
          existingNames={workspaces.map((w) => w.name.toLowerCase())}
          tabCount={windowTabs().length}
          onCancel={() => setCreating(false)}
          onCreate={create}
        />
      )}

      {workspaces.length === 0 && !creating && (
        <Card>
          <EmptyState icon={<FolderKanban size={20} />} title="No workspaces yet">
            Keep University, Freelance and Personal tabs apart. Create a workspace and open it whenever
            you switch context.
          </EmptyState>
        </Card>
      )}

      {workspaces.map((w) => (
        <WorkspaceCard
          key={w.id}
          ws={w}
          existingNames={workspaces.filter((o) => o.id !== w.id).map((o) => o.name.toLowerCase())}
          onOpen={async () => {
            const n = await openSavedTabs(w.tabs)
            toast(n ? `Opened ${plural(n, 'tab')} from "${w.name}"` : 'This workspace has no tabs yet', n ? 'success' : 'info')
          }}
          onRename={(name) => patch(w.id, (x) => ({ ...x, name }))}
          onAddCurrent={async () => {
            const known = new Set(w.tabs.map((t) => t.url))
            const added = windowTabs().filter((t) => !known.has(t.url))
            await patch(w.id, (x) => ({ ...x, tabs: [...x.tabs, ...added] }))
            toast(added.length ? `Added ${plural(added.length, 'tab')} to "${w.name}"` : 'All tabs in this window are already saved here', 'info')
          }}
          onReplaceCurrent={async () => {
            const tabs = windowTabs()
            await patch(w.id, (x) => ({ ...x, tabs }))
            toast(`"${w.name}" now has ${plural(tabs.length, 'tab')}`)
          }}
          onRemoveTab={(url) => patch(w.id, (x) => ({ ...x, tabs: x.tabs.filter((t) => t.url !== url) }))}
          onDelete={async () => {
            await save(workspaces.filter((x) => x.id !== w.id))
            toast(`Deleted "${w.name}"`, 'info')
          }}
        />
      ))}
    </div>
  )
}

function NewWorkspaceForm({
  existingNames,
  tabCount,
  onCancel,
  onCreate,
}: {
  existingNames: string[]
  tabCount: number
  onCancel: () => void
  onCreate: (name: string, withTabs: boolean) => void
}) {
  const [name, setName] = useState('')
  const [withTabs, setWithTabs] = useState(true)
  const trimmed = name.trim()
  const taken = existingNames.includes(trimmed.toLowerCase())
  return (
    <Card className="p-3">
      <form
        className="space-y-2.5"
        onSubmit={(e) => {
          e.preventDefault()
          if (trimmed && !taken) onCreate(trimmed, withTabs)
        }}
      >
        <TextInput autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Workspace name, e.g. University" maxLength={50} />
        {taken && <p className="text-xs text-red-600 dark:text-red-400">You already have a workspace with that name.</p>}
        <label className="flex items-center gap-2 text-xs text-slate-600">
          <input type="checkbox" className="accent-brand-600" checked={withTabs} onChange={(e) => setWithTabs(e.target.checked)} />
          Start with the {plural(tabCount, 'tab')} in this window
        </label>
        <div className="flex justify-end gap-2">
          <Button size="sm" onClick={onCancel}>
            Cancel
          </Button>
          <Button size="sm" type="submit" variant="primary" disabled={!trimmed || taken}>
            <FolderPlus size={13} /> Create
          </Button>
        </div>
      </form>
    </Card>
  )
}

function WorkspaceCard({
  ws,
  existingNames,
  onOpen,
  onRename,
  onAddCurrent,
  onReplaceCurrent,
  onRemoveTab,
  onDelete,
}: {
  ws: Workspace
  existingNames: string[]
  onOpen: () => void
  onRename: (name: string) => void
  onAddCurrent: () => void
  onReplaceCurrent: () => void
  onRemoveTab: (url: string) => void
  onDelete: () => void
}) {
  const [expanded, setExpanded] = useState(false)
  const [menu, setMenu] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const [confirm, setConfirm] = useState<'delete' | 'replace' | null>(null)
  const [name, setName] = useState(ws.name)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menu) return
    const close = (e: MouseEvent) => !menuRef.current?.contains(e.target as Node) && setMenu(false)
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [menu])

  const nameTaken = existingNames.includes(name.trim().toLowerCase())
  const preview: SavedTab[] = expanded ? ws.tabs : ws.tabs.slice(0, 3)

  return (
    <Card className="overflow-hidden">
      <div className="flex items-start gap-2.5 p-3" style={{ boxShadow: `inset 3px 0 0 ${GROUP_HEX[ws.color]}` }}>
        <div className="min-w-0 flex-1">
          {renaming ? (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (name.trim() && !nameTaken) {
                  onRename(name.trim())
                  setRenaming(false)
                }
              }}
              className="flex gap-1.5"
            >
              <TextInput autoFocus value={name} onChange={(e) => setName(e.target.value)} className="h-7" aria-label="Workspace name" maxLength={50} />
              <Button size="sm" type="submit" variant="primary" disabled={!name.trim() || nameTaken}>
                Save
              </Button>
              <IconButton
                label="Cancel rename"
                onClick={() => {
                  setName(ws.name)
                  setRenaming(false)
                }}
              >
                <X size={14} />
              </IconButton>
            </form>
          ) : (
            <h3 className="truncate text-sm font-semibold text-slate-900">{ws.name}</h3>
          )}
          <p className="mt-0.5 text-xs text-slate-500">
            {plural(ws.tabs.length, 'tab')} · Updated {formatDate(ws.updatedAt)}
          </p>
        </div>
        <Button size="sm" variant="primary" onClick={onOpen} disabled={ws.tabs.length === 0}>
          <ExternalLink size={12} /> Open
        </Button>
        <div className="relative" ref={menuRef}>
          <IconButton label="More actions" onClick={() => setMenu((m) => !m)}>
            <MoreHorizontal size={16} />
          </IconButton>
          {menu && (
            <div className="absolute top-8 right-0 z-20 w-56 overflow-hidden rounded-lg bg-surface py-1 text-sm shadow-lg ring-1 ring-slate-200">
              <MenuItem icon={<Plus size={14} />} onClick={() => { setMenu(false); onAddCurrent() }}>
                Add tabs from this window
              </MenuItem>
              <MenuItem icon={<Replace size={14} />} onClick={() => { setMenu(false); setConfirm('replace') }}>
                Replace with this window
              </MenuItem>
              <MenuItem icon={<Pencil size={14} />} onClick={() => { setMenu(false); setRenaming(true) }}>
                Rename
              </MenuItem>
              <MenuItem icon={<Trash2 size={14} />} danger onClick={() => { setMenu(false); setConfirm('delete') }}>
                Delete workspace
              </MenuItem>
            </div>
          )}
        </div>
      </div>

      {confirm && (
        <div className="flex items-center gap-2 border-t border-red-100 bg-red-50 px-3 py-2 text-xs text-red-800">
          <span className="flex-1">
            {confirm === 'delete'
              ? `Delete "${ws.name}" and its ${plural(ws.tabs.length, 'saved tab')}?`
              : `Replace the ${plural(ws.tabs.length, 'saved tab')} with this window's tabs?`}
          </span>
          <Button size="sm" onClick={() => setConfirm(null)}>
            Cancel
          </Button>
          <Button
            size="sm"
            variant="danger"
            onClick={() => {
              setConfirm(null)
              if (confirm === 'delete') onDelete()
              else onReplaceCurrent()
            }}
          >
            {confirm === 'delete' ? 'Delete' : 'Replace'}
          </Button>
        </div>
      )}

      {ws.tabs.length > 0 && (
        <ul className="divide-y divide-slate-50 border-t border-slate-100">
          {preview.map((t) => (
            <li key={t.url} className="group flex items-center gap-2 px-3 py-1.5">
              <Favicon url={t.url} favIconUrl={t.favIconUrl} />
              <a href={t.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate text-xs text-slate-600 hover:text-accent" title={t.url}>
                {t.title}
              </a>
              {expanded && (
                <IconButton label="Remove from workspace" className="h-5 w-5 opacity-0 group-hover:opacity-100 focus:opacity-100" onClick={() => onRemoveTab(t.url)}>
                  <X size={12} />
                </IconButton>
              )}
            </li>
          ))}
          {ws.tabs.length > 3 && (
            <li>
              <button type="button" onClick={() => setExpanded((e) => !e)} className="flex w-full items-center justify-center gap-1 py-1.5 text-xs font-medium text-accent hover:bg-slate-50">
                {expanded ? 'Show less' : `Show all ${ws.tabs.length}`}
                <ChevronDown size={12} className={expanded ? 'rotate-180' : ''} />
              </button>
            </li>
          )}
          {ws.tabs.length <= 3 && !expanded && (
            <li>
              <button type="button" onClick={() => setExpanded(true)} className="w-full py-1 text-[11px] text-slate-400 hover:text-slate-600">
                Edit tabs
              </button>
            </li>
          )}
        </ul>
      )}
    </Card>
  )
}

function MenuItem({ icon, danger, children, onClick }: { icon: ReactNode; danger?: boolean; children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={`flex w-full items-center gap-2 px-3 py-1.5 text-left hover:bg-slate-50 ${danger ? 'text-red-600 dark:text-red-400' : 'text-slate-700'}`}>
      {icon}
      {children}
    </button>
  )
}
