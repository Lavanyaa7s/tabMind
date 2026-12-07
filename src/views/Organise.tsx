import { AlertTriangle, ArrowLeft, Check, Loader2, Pencil, Plus, RefreshCw, Sparkles, Ungroup, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Button, Card, EmptyState, Favicon, IconButton, Modal, TextInput, plural, useToast } from '../components/ui'
import type { AppData } from '../hooks/useAppData'
import { AiError, aiGroupTabs, loadApiKey, requestGeminiAccess } from '../lib/ai'
import { suggestGroups, tabUrl, type GroupSuggestion } from '../lib/categorize'
import { saveSettings } from '../lib/storage'
import { isInternalUrl } from '../lib/url'
import { NO_GROUP, applyGroupSuggestions, closeTabs, ids as asIds, moveTabToGroup, renameGroup } from '../lib/chromeTabs'
import { GROUP_COLORS, GROUP_HEX, type GroupColor } from '../lib/types'

type Tab = 'suggest' | 'groups'

export function Organise({ data, back }: { data: AppData; back: () => void }) {
  const [tab, setTab] = useState<Tab>('suggest')
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <IconButton label="Back to dashboard" onClick={back}>
          <ArrowLeft size={16} />
        </IconButton>
        <h2 className="text-base font-semibold text-slate-900">Organise tabs</h2>
      </div>
      <div className="grid grid-cols-2 rounded-lg bg-slate-200/60 p-0.5 text-sm font-medium">
        {(
          [
            ['suggest', 'Smart suggestions'],
            ['groups', 'Current groups'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`rounded-md py-1.5 transition ${tab === id ? 'bg-surface text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === 'suggest' ? <Suggestions data={data} onApplied={() => setTab('groups')} /> : <CurrentGroups data={data} />}
    </div>
  )
}

// ---------------------------------------------------------------- Suggestions

function Suggestions({ data, onApplied }: { data: AppData; onApplied: () => void }) {
  const toast = useToast()
  const [scope, setScope] = useState<'window' | 'all'>('window')
  const [includeGrouped, setIncludeGrouped] = useState(false)
  const [suggestions, setSuggestions] = useState<GroupSuggestion[]>([])
  const [applying, setApplying] = useState(false)

  const candidates = useMemo(
    () =>
      data.tabs.filter(
        (t) =>
          (scope === 'all' || t.windowId === data.currentWindowId) &&
          (includeGrouped || t.groupId === undefined || t.groupId === NO_GROUP),
      ),
    [data.tabs, data.currentWindowId, scope, includeGrouped],
  )
  const tabById = useMemo(() => new Map(data.tabs.map((t) => [t.id!, t])), [data.tabs])
  const settings = data.store.settings

  // Edited suggestions are never overwritten automatically.
  const [dirty, setDirty] = useState(false)
  const [stale, setStale] = useState(false)
  const [source, setSource] = useState<'rules' | 'ai'>('rules')
  const [aiBusy, setAiBusy] = useState(false)
  const [consentOpen, setConsentOpen] = useState(false)
  const [hasKey, setHasKey] = useState(false)
  useEffect(() => {
    loadApiKey().then((k) => setHasKey(!!k))
  }, [settings.aiEnabled])

  const scan = useCallback(() => {
    setSuggestions(suggestGroups(candidates))
    setDirty(false)
    setStale(false)
    setSource('rules')
  }, [candidates])

  // Re-scan when tabs open, close or finish loading, unless the user has started editing.
  const signature = candidates.map((t) => `${t.id}:${tabUrl(t)}`).join('|')
  useEffect(() => {
    if (dirty) setStale(true)
    else scan()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature])

  const eligible = candidates.filter((t) => t.id !== undefined && !t.pinned && !isInternalUrl(tabUrl(t)))

  async function runAi(consented = settings.aiConsent) {
    if (!consented) {
      setConsentOpen(true)
      return
    }
    if (!(await requestGeminiAccess())) {
      toast('TabMind needs permission to contact Gemini. Turn AI on again in Settings.', 'error')
      return
    }
    setAiBusy(true)
    try {
      const result = await aiGroupTabs(await loadApiKey(), settings.aiModel, eligible)
      setSuggestions(result)
      setDirty(true)
      setStale(false)
      setSource('ai')
      toast(`Gemini suggested ${plural(result.length, 'group')}. Review, then Apply.`, 'info')
    } catch (e) {
      toast(e instanceof AiError ? e.message : `AI grouping failed: ${(e as Error).message}`, 'error')
    } finally {
      setAiBusy(false)
    }
  }

  const update = (id: string, patch: Partial<GroupSuggestion>) => {
    setDirty(true)
    setSuggestions((all) => all.map((s) => (s.id === id ? { ...s, ...patch } : s)))
  }

  const moveTab = (tabId: number, toId: string) => {
    setDirty(true)
    setSuggestions((all) =>
      all.map((s) => {
        const without = s.tabIds.filter((id) => id !== tabId)
        return s.id === toId ? { ...s, tabIds: [...without, tabId] } : { ...s, tabIds: without }
      }),
    )
  }

  const addGroup = () => {
    setDirty(true)
    const used = new Set(suggestions.map((s) => s.color))
    setSuggestions((all) => [
      ...all,
      {
        id: `custom-${Date.now()}`,
        name: 'New group',
        color: GROUP_COLORS.find((c) => !used.has(c)) ?? 'grey',
        tabIds: [],
        accepted: true,
      },
    ])
  }

  // Ungrouped candidate tabs not in any suggestion can be pulled into a group too.
  const assigned = new Set(suggestions.flatMap((s) => s.tabIds))
  const unassigned = candidates.filter((t) => t.id !== undefined && !assigned.has(t.id) && !t.pinned && /^https?:|^file:/.test(t.url ?? ''))

  const accepted = suggestions.filter((s) => s.accepted && s.tabIds.length > 0)
  const acceptedTabs = accepted.reduce((n, s) => n + s.tabIds.length, 0)

  async function apply() {
    setApplying(true)
    try {
      const n = await applyGroupSuggestions(accepted, data.tabs)
      toast(`Grouped ${plural(n, 'tab')} into ${plural(accepted.length, 'group')}`)
      onApplied()
    } catch (e) {
      toast(`Grouping failed: ${(e as Error).message}`, 'error')
    } finally {
      setApplying(false)
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-slate-600">
        <select
          value={scope}
          onChange={(e) => setScope(e.target.value as 'window' | 'all')}
          className="h-7 rounded-md border-0 bg-surface px-2 ring-1 ring-slate-200"
          aria-label="Which tabs to organise"
        >
          <option value="window">This window</option>
          <option value="all">All windows</option>
        </select>
        <label className="flex items-center gap-1.5">
          <input type="checkbox" className="accent-brand-600" checked={includeGrouped} onChange={(e) => setIncludeGrouped(e.target.checked)} />
          Include already-grouped tabs
        </label>
        <button type="button" onClick={scan} className="ml-auto inline-flex items-center gap-1 font-medium text-accent hover:underline">
          <RefreshCw size={12} /> Re-scan
        </button>
      </div>

      {settings.aiEnabled && hasKey ? (
        <button
          type="button"
          onClick={() => runAi()}
          disabled={aiBusy || eligible.length === 0}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand-600 to-fuchsia-500 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-brand-600/25 transition hover:brightness-110 disabled:opacity-60"
        >
          {aiBusy ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
          {aiBusy ? 'Asking Gemini…' : `Group ${plural(eligible.length, 'tab')} with AI`}
        </button>
      ) : (
        <p className="rounded-lg bg-brand-50 px-3 py-2 text-xs text-brand-700">
          <Sparkles size={12} className="mr-1 inline" />
          Want smarter, task-based groups? Turn on <strong>AI grouping</strong> in Settings and add a free Gemini API key.
        </p>
      )}

      {stale && (
        <div className="flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 ring-1 ring-amber-200">
          <AlertTriangle size={14} className="shrink-0" />
          <span className="flex-1">Your tabs changed since these suggestions were made.</span>
          <button type="button" onClick={scan} className="font-semibold underline">
            Re-scan
          </button>
        </div>
      )}

      {suggestions.length === 0 ? (
        <Card>
          <EmptyState icon={<Sparkles size={20} />} title="Nothing to group right now">
            Open a few more tabs, or create a group yourself with “New group”.
          </EmptyState>
        </Card>
      ) : (
        <p className="text-xs text-slate-500">
          {source === 'ai' && (
            <span className="mr-1 inline-flex items-center gap-1 rounded-full bg-fuchsia-500/10 px-1.5 py-0.5 font-semibold text-fuchsia-600 dark:text-fuchsia-400">
              <Sparkles size={10} /> Suggested by Gemini
            </span>
          )}
          Review each suggestion. Rename it, move tabs between groups, or reject it. Nothing changes until you
          press <strong>Apply</strong>.
        </p>
      )}

      {consentOpen && (
        <AiConsent
          count={eligible.length}
          onCancel={() => setConsentOpen(false)}
          onConfirm={async (remember) => {
            setConsentOpen(false)
            if (remember) await saveSettings({ ...settings, aiConsent: true })
            void runAi(true)
          }}
        />
      )}

      {suggestions.map((s) => (
        <Card key={s.id} className={`overflow-hidden transition ${s.accepted ? '' : 'opacity-60'}`}>
          <div className="flex items-center gap-2 border-b border-slate-100 p-2.5" style={{ boxShadow: `inset 3px 0 0 ${GROUP_HEX[s.color]}` }}>
            <ColorPicker value={s.color} onChange={(color) => update(s.id, { color })} />
            <input
              value={s.name}
              onChange={(e) => update(s.id, { name: e.target.value })}
              aria-label="Group name"
              className="min-w-0 flex-1 rounded-md border-0 bg-transparent px-1.5 py-1 text-sm font-semibold text-slate-800 hover:bg-slate-50 focus:bg-surface focus:ring-2 focus:ring-brand-500 focus:outline-none"
            />
            <span className="text-xs text-slate-400">{s.tabIds.length}</span>
            <div className="flex rounded-md ring-1 ring-slate-200">
              <button
                type="button"
                onClick={() => update(s.id, { accepted: true })}
                className={`flex h-6 w-7 items-center justify-center rounded-l-md ${s.accepted ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:bg-slate-50'}`}
                aria-label="Accept suggestion"
                title="Accept"
              >
                <Check size={13} />
              </button>
              <button
                type="button"
                onClick={() => update(s.id, { accepted: false })}
                className={`flex h-6 w-7 items-center justify-center rounded-r-md ${!s.accepted ? 'bg-gray-500 text-white' : 'text-slate-400 hover:bg-slate-50'}`}
                aria-label="Reject suggestion"
                title="Reject"
              >
                <X size={13} />
              </button>
            </div>
          </div>
          <ul className="divide-y divide-slate-50">
            {s.tabIds.length === 0 && <li className="px-3 py-2 text-xs text-slate-400">Move tabs here using the menu next to any tab.</li>}
            {s.tabIds.map((id) => {
              const t = tabById.get(id)
              if (!t) return null
              return (
                <li key={id} className="flex items-center gap-2 px-3 py-1.5">
                  <Favicon url={t.url} favIconUrl={t.favIconUrl} />
                  <span className="min-w-0 flex-1 truncate text-xs text-slate-700" title={t.url}>
                    {t.title}
                  </span>
                  <MoveSelect suggestions={suggestions} currentId={s.id} onMove={(to) => moveTab(id, to)} />
                </li>
              )
            })}
          </ul>
        </Card>
      ))}

      {unassigned.length > 0 && suggestions.length > 0 && (
        <details className="rounded-xl bg-surface ring-1 ring-slate-200/70">
          <summary className="cursor-pointer px-3 py-2 text-xs font-medium text-slate-600">
            {plural(unassigned.length, 'tab')} not in any suggestion
          </summary>
          <ul className="divide-y divide-slate-50 border-t border-slate-100">
            {unassigned.map((t) => (
              <li key={t.id} className="flex items-center gap-2 px-3 py-1.5">
                <Favicon url={t.url} favIconUrl={t.favIconUrl} />
                <span className="min-w-0 flex-1 truncate text-xs text-slate-700">{t.title}</span>
                <MoveSelect suggestions={suggestions} onMove={(to) => moveTab(t.id!, to)} />
              </li>
            ))}
          </ul>
        </details>
      )}

      <div className="sticky -bottom-3 -mx-3 -mb-3 flex items-center gap-2 border-t border-slate-200 bg-slate-50/95 px-3 py-2.5 backdrop-blur md:-bottom-6 md:-mx-8 md:-mb-6 md:px-8">
        <Button size="sm" variant="ghost" onClick={addGroup}>
          <Plus size={14} /> New group
        </Button>
        <Button className="ml-auto" variant="primary" disabled={applying || accepted.length === 0} onClick={apply}>
          <Sparkles size={14} />
          Apply {accepted.length > 0 && `(${plural(acceptedTabs, 'tab')})`}
        </Button>
      </div>
    </div>
  )
}

function AiConsent({ count, onCancel, onConfirm }: { count: number; onCancel: () => void; onConfirm: (remember: boolean) => void }) {
  const [remember, setRemember] = useState(false)
  return (
    <Modal title="Send tabs to Gemini?" onClose={onCancel}>
      <div className="space-y-3 text-sm text-slate-600">
        <p>
          To suggest groups, TabMind will send the <strong>titles and website names</strong> of {plural(count, 'tab')} to
          Google’s Gemini API, using your own API key.
        </p>
        <ul className="space-y-1 rounded-lg bg-slate-50 p-3 text-xs">
          <li>✅ Sent: page titles and site names (e.g. “github.com”)</li>
          <li>🚫 Not sent: full web addresses, page content, passwords, form data or browsing history</li>
          <li>ℹ️ Google handles the request under its Gemini API terms. On the free tier, Google may use requests to improve its products.</li>
        </ul>
        <label className="flex items-center gap-2 text-xs">
          <input type="checkbox" className="accent-brand-600" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
          Don’t ask again (you can change this in Settings)
        </label>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <Button onClick={onCancel}>Cancel</Button>
        <Button variant="primary" onClick={() => onConfirm(remember)}>
          <Sparkles size={14} /> Send to Gemini
        </Button>
      </div>
    </Modal>
  )
}

function MoveSelect({
  suggestions,
  currentId,
  onMove,
}: {
  suggestions: GroupSuggestion[]
  currentId?: string
  onMove: (toId: string) => void
}) {
  return (
    <select
      value=""
      onChange={(e) => e.target.value && onMove(e.target.value)}
      aria-label="Move tab to group"
      className="h-6 max-w-24 rounded border-0 bg-slate-50 px-1 text-[11px] text-slate-500 ring-1 ring-slate-200 hover:text-slate-800"
    >
      <option value="">Move…</option>
      {suggestions
        .filter((o) => o.id !== currentId)
        .map((o) => (
          <option key={o.id} value={o.id}>
            {o.name || 'Untitled'}
          </option>
        ))}
      {currentId && <option value="__none__">Remove from group</option>}
    </select>
  )
}

function ColorPicker({ value, onChange }: { value: GroupColor; onChange: (c: GroupColor) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="relative">
      <button
        type="button"
        aria-label="Change group colour"
        onClick={() => setOpen((o) => !o)}
        className="h-4 w-4 rounded-full ring-2 ring-surface ring-offset-1 ring-offset-slate-200"
        style={{ background: GROUP_HEX[value] }}
      />
      {open && (
        <div className="absolute top-6 left-0 z-10 grid grid-cols-5 gap-1.5 rounded-lg bg-surface p-2 shadow-lg ring-1 ring-slate-200">
          {GROUP_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={c}
              onClick={() => {
                onChange(c)
                setOpen(false)
              }}
              className={`h-5 w-5 rounded-full ${c === value ? 'ring-2 ring-slate-800 ring-offset-1' : ''}`}
              style={{ background: GROUP_HEX[c] }}
            />
          ))}
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------- Current Chrome groups

export function CurrentGroups({ data, windowId = data.currentWindowId, label = "this window" }: { data: AppData; windowId?: number; label?: string }) {
  const toast = useToast()
  const windowTabs = data.tabs.filter((t) => t.windowId === windowId)
  const windowGroups = data.groups.filter((g) => g.windowId === windowId)
  const ungrouped = windowTabs.filter((t) => t.groupId === undefined || t.groupId === NO_GROUP)

  async function move(tab: chrome.tabs.Tab, value: string) {
    try {
      if (value === 'none') await moveTabToGroup(tab, { none: true })
      else if (value === 'new') {
        const used = new Set(windowGroups.map((g) => g.color as GroupColor))
        await moveTabToGroup(tab, { newGroup: 'New group', color: GROUP_COLORS.find((c) => !used.has(c)) ?? 'grey' })
      } else await moveTabToGroup(tab, { groupId: Number(value) })
    } catch (e) {
      toast(`Could not move tab: ${(e as Error).message}`, 'error')
    }
  }

  async function ungroupAll() {
    const ids = windowTabs.filter((t) => t.groupId !== NO_GROUP).map((t) => t.id!)
    if (ids.length) await chrome.tabs.ungroup(asIds(ids))
    toast(`Removed all groups in ${label} (tabs stay open)`, 'info')
  }

  const renderTab = (t: chrome.tabs.Tab) => (
    <li key={t.id} className="flex items-center gap-2 px-3 py-1.5">
      <Favicon url={t.url} favIconUrl={t.favIconUrl} />
      <span className="min-w-0 flex-1 truncate text-xs text-slate-700" title={t.url}>
        {t.title}
      </span>
      <select
        value=""
        onChange={(e) => e.target.value && move(t, e.target.value)}
        aria-label="Move tab to group"
        className="h-6 max-w-24 rounded border-0 bg-slate-50 px-1 text-[11px] text-slate-500 ring-1 ring-slate-200"
      >
        <option value="">Move…</option>
        {windowGroups
          .filter((g) => g.id !== t.groupId)
          .map((g) => (
            <option key={g.id} value={g.id}>
              {g.title || 'Untitled group'}
            </option>
          ))}
        <option value="new">+ New group</option>
        {t.groupId !== NO_GROUP && <option value="none">Remove from group</option>}
      </select>
      <IconButton label="Close tab" className="h-6 w-6 hover:text-red-600 dark:hover:text-red-400" onClick={() => closeTabs([t.id!])}>
        <X size={13} />
      </IconButton>
    </li>
  )

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs text-slate-500">
        <span>
          {plural(windowGroups.length, 'group')} in {label}
        </span>
        {windowGroups.length > 0 && (
          <button type="button" onClick={ungroupAll} className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-red-600 dark:hover:text-red-400">
            <Ungroup size={12} /> Ungroup all
          </button>
        )}
      </div>

      {windowGroups.map((g) => {
        const tabs = windowTabs.filter((t) => t.groupId === g.id)
        return (
          <Card key={g.id} className="overflow-hidden">
            <div className="flex items-center gap-2 border-b border-slate-100 p-2.5" style={{ boxShadow: `inset 3px 0 0 ${GROUP_HEX[g.color as GroupColor]}` }}>
              <span className="h-3 w-3 rounded-full" style={{ background: GROUP_HEX[g.color as GroupColor] }} />
              <GroupName group={g} />
              <span className="text-xs text-slate-400">{tabs.length}</span>
            </div>
            <ul className="divide-y divide-slate-50">{tabs.map(renderTab)}</ul>
          </Card>
        )
      })}

      {ungrouped.length > 0 && (
        <Card className="overflow-hidden">
          <div className="border-b border-slate-100 p-2.5 text-sm font-semibold text-slate-600">
            Ungrouped <span className="font-normal text-slate-400">({ungrouped.length})</span>
          </div>
          <ul className="divide-y divide-slate-50">{ungrouped.map(renderTab)}</ul>
        </Card>
      )}
    </div>
  )
}

function GroupName({ group }: { group: chrome.tabGroups.TabGroup }) {
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState(group.title ?? '')
  useEffect(() => setValue(group.title ?? ''), [group.title])

  if (!editing) {
    return (
      <button type="button" onClick={() => setEditing(true)} className="group flex min-w-0 flex-1 items-center gap-1.5 text-left">
        <span className="truncate text-sm font-semibold text-slate-800">{group.title || 'Untitled group'}</span>
        <Pencil size={12} className="shrink-0 text-slate-300 group-hover:text-slate-500" />
      </button>
    )
  }
  const commit = async () => {
    setEditing(false)
    if (value.trim() !== (group.title ?? '')) await renameGroup(group.id, value.trim())
  }
  return (
    <form
      className="flex-1"
      onSubmit={(e) => {
        e.preventDefault()
        void commit()
      }}
    >
      <TextInput autoFocus value={value} onChange={(e) => setValue(e.target.value)} onBlur={commit} className="h-7" aria-label="Group name" />
    </form>
  )
}
