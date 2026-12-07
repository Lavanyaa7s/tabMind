import { ChevronDown, History, RotateCcw, Save, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { SaveSessionDialog } from '../components/SaveSessionDialog'
import { Button, Card, EmptyState, Favicon, IconButton, SectionTitle, formatDate, plural, useToast } from '../components/ui'
import type { AppData } from '../hooks/useAppData'
import { openSavedTabs } from '../lib/chromeTabs'
import { saveSessions } from '../lib/storage'
import { GROUP_HEX, type Session } from '../lib/types'

export function Sessions({ data }: { data: AppData }) {
  const toast = useToast()
  const [saving, setSaving] = useState(false)
  const { sessions, workspaces } = data.store
  const wsName = (id?: string) => workspaces.find((w) => w.id === id)?.name

  return (
    <div className="space-y-3">
      <SectionTitle
        action={
          <Button size="sm" variant="primary" onClick={() => setSaving(true)}>
            <Save size={13} /> Save current session
          </Button>
        }
      >
        Saved sessions · {sessions.length}
      </SectionTitle>

      {sessions.length === 0 && (
        <Card>
          <EmptyState icon={<History size={20} />} title="No saved sessions">
            Save your open tabs, for example as “Final Year Project Research”, and bring them all back
            tomorrow with one click.
          </EmptyState>
        </Card>
      )}

      {sessions.map((s) => (
        <SessionCard
          key={s.id}
          session={s}
          workspaceName={wsName(s.workspaceId)}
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

      {saving && <SaveSessionDialog data={data} onClose={() => setSaving(false)} />}
    </div>
  )
}

function SessionCard({
  session: s,
  workspaceName,
  onRestore,
  onDelete,
}: {
  session: Session
  workspaceName?: string
  onRestore: () => void
  onDelete: () => void
}) {
  const [open, setOpen] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const groups = [...new Map(s.tabs.filter((t) => t.groupTitle).map((t) => [t.groupTitle!, t.groupColor])).entries()]

  return (
    <Card className="overflow-hidden">
      <div className="flex items-start gap-2 p-3">
        <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          <div className="flex items-center gap-1.5">
            <h3 className="truncate text-sm font-semibold text-slate-900">{s.name}</h3>
            <ChevronDown size={14} className={`shrink-0 text-slate-400 transition ${open ? 'rotate-180' : ''}`} />
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            {formatDate(s.savedAt)} · {plural(s.tabs.length, 'tab')}
            {workspaceName && <> · <span className="text-accent">{workspaceName}</span></>}
          </p>
          {groups.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1">
              {groups.map(([title, color]) => (
                <span key={title} className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                  <span className="h-1.5 w-1.5 rounded-full" style={{ background: color ? GROUP_HEX[color] : '#94a3b8' }} />
                  {title}
                </span>
              ))}
            </div>
          )}
        </button>
        <Button size="sm" variant="primary" onClick={onRestore}>
          <RotateCcw size={12} /> Restore
        </Button>
        <IconButton label="Delete session" className="hover:text-red-600 dark:hover:text-red-400" onClick={() => setConfirming(true)}>
          <Trash2 size={14} />
        </IconButton>
      </div>

      {confirming && (
        <div className="flex items-center gap-2 border-t border-red-100 bg-red-50 px-3 py-2 text-xs text-red-800">
          <span className="flex-1">Delete this saved session? Your open tabs won’t be affected.</span>
          <Button size="sm" onClick={() => setConfirming(false)}>
            Cancel
          </Button>
          <Button size="sm" variant="danger" onClick={onDelete}>
            Delete
          </Button>
        </div>
      )}

      {open && (
        <ul className="max-h-64 divide-y divide-slate-50 overflow-y-auto border-t border-slate-100">
          {s.tabs.map((t, i) => (
            <li key={i} className="flex items-center gap-2 px-3 py-1.5">
              <Favicon url={t.url} favIconUrl={t.favIconUrl} />
              <a href={t.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate text-xs text-slate-600 hover:text-accent" title={t.url}>
                {t.title}
              </a>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
