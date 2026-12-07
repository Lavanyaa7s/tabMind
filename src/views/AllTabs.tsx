import { AppWindow } from 'lucide-react'
import { Card, EmptyState, SectionTitle, plural } from '../components/ui'
import type { AppData } from '../hooks/useAppData'
import { CurrentGroups } from './Organise'

/** Every open tab, grouped by window and then by tab group. Tabs can be moved, regrouped or closed. */
export function AllTabs({ data }: { data: AppData }) {
  // Current window first, then the others in the order Chrome reports them.
  const windowIds = [...new Set(data.tabs.map((t) => t.windowId!))].sort(
    (a, b) => Number(b === data.currentWindowId) - Number(a === data.currentWindowId),
  )

  if (data.tabs.length === 0) {
    return (
      <Card>
        <EmptyState icon={<AppWindow size={20} />} title="No open tabs" />
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      <SectionTitle>
        All Tabs · {plural(data.tabs.length, 'tab')} in {plural(windowIds.length, 'window')}
      </SectionTitle>
      {windowIds.map((id, i) => {
        const label = id === data.currentWindowId ? 'this window' : `window ${i + 1}`
        return (
          <section key={id}>
            {windowIds.length > 1 && (
              <h3 className="mb-2 text-sm font-semibold text-slate-700 capitalize">
                {label} <span className="font-normal text-slate-400">· {plural(data.tabs.filter((t) => t.windowId === id).length, 'tab')}</span>
              </h3>
            )}
            <CurrentGroups data={data} windowId={id} label={label} />
          </section>
        )
      })}
    </div>
  )
}
