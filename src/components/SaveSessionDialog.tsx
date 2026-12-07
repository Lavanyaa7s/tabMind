import { AlertTriangle } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { AppData } from '../hooks/useAppData'
import { toSavedTabs } from '../lib/chromeTabs'
import { newId, saveSessions } from '../lib/storage'
import type { Session } from '../lib/types'
import { isRestorableUrl } from '../lib/url'
import { Button, Modal, TextInput, plural, useToast } from './ui'

function defaultName() {
  const d = new Date()
  return `Session – ${d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}, ${d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`
}

export function SaveSessionDialog({ data, onClose }: { data: AppData; onClose: () => void }) {
  const toast = useToast()
  const [name, setName] = useState(defaultName)
  const [scope, setScope] = useState<'window' | 'all'>('window')
  const [workspaceId, setWorkspaceId] = useState('')
  const [saving, setSaving] = useState(false)

  const tabsInScope = useMemo(
    () =>
      data.tabs.filter(
        (t) => isRestorableUrl(t.url) && (scope === 'all' || t.windowId === data.currentWindowId),
      ),
    [data.tabs, data.currentWindowId, scope],
  )

  const trimmed = name.trim()
  const existing = data.store.sessions.find(
    (s) => s.name.toLowerCase() === trimmed.toLowerCase(),
  )

  async function save(replace: boolean) {
    if (!trimmed || tabsInScope.length === 0) return
    setSaving(true)
    try {
      const session: Session = {
        id: replace && existing ? existing.id : newId(),
        name: trimmed,
        savedAt: Date.now(),
        tabs: toSavedTabs(tabsInScope, data.groups),
        ...(workspaceId ? { workspaceId } : {}),
      }
      const others = data.store.sessions.filter((s) => s.id !== session.id)
      await saveSessions([session, ...others])
      toast(`Saved "${trimmed}" (${plural(session.tabs.length, 'tab')})`)
      onClose()
    } catch (e) {
      toast(`Could not save session: ${(e as Error).message}`, 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal title="Save session" onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault()
          if (!existing) void save(false)
        }}
      >
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-slate-600">Session name</span>
          <TextInput
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Final Year Project Research"
            maxLength={80}
          />
        </label>

        <fieldset>
          <legend className="mb-1 text-xs font-medium text-slate-600">Tabs to save</legend>
          <div className="grid grid-cols-2 gap-2">
            {(['window', 'all'] as const).map((s) => (
              <label
                key={s}
                className={`flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm ring-1 ${scope === s ? 'bg-brand-50 text-brand-700 ring-brand-500' : 'ring-slate-200'}`}
              >
                <input
                  type="radio"
                  name="scope"
                  className="accent-brand-600"
                  checked={scope === s}
                  onChange={() => setScope(s)}
                />
                {s === 'window' ? 'This window' : 'All windows'}
              </label>
            ))}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {plural(tabsInScope.length, 'tab')} will be saved, including their tab groups.
          </p>
        </fieldset>

        {data.store.workspaces.length > 0 && (
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-600">Workspace (optional)</span>
            <select
              value={workspaceId}
              onChange={(e) => setWorkspaceId(e.target.value)}
              className="h-9 w-full rounded-lg border-0 bg-surface px-2 text-sm ring-1 ring-slate-200 focus:ring-2 focus:ring-brand-500"
            >
              <option value="">No workspace</option>
              {data.store.workspaces.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </label>
        )}

        {existing && (
          <div className="flex gap-2 rounded-lg bg-amber-50 p-2.5 text-xs text-amber-800 ring-1 ring-amber-200">
            <AlertTriangle size={14} className="mt-0.5 shrink-0" />
            <div>
              A session called <strong>{existing.name}</strong> already exists. Choose a different
              name, or replace it on purpose.
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <Button onClick={onClose}>Cancel</Button>
          {existing ? (
            <Button variant="danger" disabled={saving || tabsInScope.length === 0} onClick={() => save(true)}>
              Replace existing
            </Button>
          ) : (
            <Button type="submit" variant="primary" disabled={saving || !trimmed || tabsInScope.length === 0}>
              Save session
            </Button>
          )}
        </div>
      </form>
    </Modal>
  )
}
