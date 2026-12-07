import { ArrowLeft, CheckCircle2, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Button, Card, EmptyState, Favicon, IconButton, plural, useToast } from '../components/ui'
import type { AppData } from '../hooks/useAppData'
import { closeTabs, focusTab } from '../lib/chromeTabs'
import { getDomain } from '../lib/url'

/**
 * Lists duplicate tabs. Extra copies are pre-selected, but nothing is closed
 * until the user presses the close button.
 */
export function Duplicates({ data, back }: { data: AppData; back: () => void }) {
  const toast = useToast()
  const sets = data.duplicateSets
  const extras = useMemo(() => sets.flatMap((s) => s.tabs.slice(1).map((t) => t.id!)), [sets])
  const [selected, setSelected] = useState<Set<number>>(() => new Set(extras))

  // Keep selection valid as tabs open/close; new extras start selected.
  const extrasKey = extras.join(',')
  useEffect(() => {
    setSelected((prev) => {
      const live = new Set(sets.flatMap((s) => s.tabs.map((t) => t.id!)))
      const next = new Set([...prev].filter((id) => live.has(id)))
      for (const id of extras) if (!prev.has(id)) next.add(id)
      return next
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [extrasKey])

  const toggle = (id: number) =>
    setSelected((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })

  async function closeSelected() {
    const ids = [...selected]
    await closeTabs(ids)
    toast(`Closed ${plural(ids.length, 'duplicate tab')}`)
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <IconButton label="Back to dashboard" onClick={back}>
          <ArrowLeft size={16} />
        </IconButton>
        <h2 className="text-base font-semibold text-slate-900">Duplicate tabs</h2>
      </div>

      {sets.length === 0 ? (
        <Card>
          <EmptyState icon={<CheckCircle2 size={20} />} title="No duplicate tabs">
            Every open tab is unique. Nice and tidy.
          </EmptyState>
        </Card>
      ) : (
        <>
          <p className="text-xs text-slate-500">
            Found <strong className="text-amber-600">{plural(data.duplicateCount, 'extra tab')}</strong> across{' '}
            {plural(sets.length, 'page')}. The tab marked <em>Keep</em> is your active or oldest copy. Untick
            anything you want to keep open.
          </p>
          {sets.map((set) => (
            <Card key={set.key} className="overflow-hidden">
              <div className="flex items-center gap-2 border-b border-slate-100 px-3 py-2">
                <Favicon url={set.tabs[0].url} favIconUrl={set.tabs[0].favIconUrl} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-800">{set.tabs[0].title}</p>
                  <p className="truncate text-[11px] text-slate-400">{getDomain(set.tabs[0].url)}</p>
                </div>
                <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                  ×{set.tabs.length}
                </span>
              </div>
              <ul className="divide-y divide-slate-50">
                {set.tabs.map((t, i) => (
                  <li key={t.id} className="flex items-center gap-2 px-3 py-1.5">
                    <input
                      type="checkbox"
                      className="accent-red-600"
                      checked={selected.has(t.id!)}
                      onChange={() => toggle(t.id!)}
                      aria-label={`Close copy ${i + 1}`}
                    />
                    <button type="button" onClick={() => focusTab(t)} className="min-w-0 flex-1 truncate text-left text-xs text-slate-600 hover:text-accent" title="Go to this tab">
                      {t.url}
                    </button>
                    {i === 0 && <span className="rounded bg-emerald-50 px-1.5 text-[10px] font-semibold text-emerald-700">Keep</span>}
                    {t.active && <span className="rounded bg-brand-50 px-1.5 text-[10px] font-semibold text-brand-700">Active</span>}
                    {t.pinned && <span className="rounded bg-slate-100 px-1.5 text-[10px] font-semibold text-slate-600">Pinned</span>}
                  </li>
                ))}
              </ul>
            </Card>
          ))}
          <div className="sticky -bottom-3 -mx-3 -mb-3 flex items-center gap-2 border-t border-slate-200 bg-slate-50/95 px-3 py-2.5 backdrop-blur md:-bottom-6 md:-mx-8 md:-mb-6 md:px-8">
            <button type="button" className="text-xs font-medium text-slate-500 hover:text-slate-800" onClick={() => setSelected(new Set())}>
              Clear selection
            </button>
            <Button className="ml-auto" variant="danger" disabled={selected.size === 0} onClick={closeSelected}>
              <Trash2 size={14} /> Close {plural(selected.size, 'tab')}
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
