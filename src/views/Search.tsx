import { CornerDownLeft, Search as SearchIcon, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Card, EmptyState, Favicon, Highlight, IconButton, plural } from '../components/ui'
import type { AppData } from '../hooks/useAppData'
import { NO_GROUP, closeTabs, focusTab } from '../lib/chromeTabs'
import { GROUP_HEX, type GroupColor } from '../lib/types'
import { getDomain } from '../lib/url'

/**
 * Real-time search across every open tab.
 * Every word typed must appear in the title, URL or tab-group name (in any order).
 * Title matches rank above URL-only matches.
 */
export function SearchView({ data }: { data: AppData }) {
  // DEV ONLY: ?q= pre-fills the search (used for screenshots); stripped from the build.
  const [query, setQuery] = useState(import.meta.env.DEV ? (new URLSearchParams(location.search).get('q') ?? '') : '')
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLUListElement>(null)

  useEffect(() => inputRef.current?.focus(), [])

  const groupById = useMemo(() => new Map(data.groups.map((g) => [g.id, g])), [data.groups])
  const windowIds = useMemo(() => [...new Set(data.tabs.map((t) => t.windowId))], [data.tabs])
  const terms = useMemo(() => query.toLowerCase().split(/\s+/).filter(Boolean), [query])

  const results = useMemo(() => {
    const scored = data.tabs.map((t) => {
      const title = (t.title ?? '').toLowerCase()
      const url = (t.url ?? '').toLowerCase()
      const group = t.groupId !== undefined && t.groupId !== NO_GROUP ? (groupById.get(t.groupId)?.title ?? '').toLowerCase() : ''
      if (!terms.every((w) => title.includes(w) || url.includes(w) || group.includes(w))) return null
      let score = 0
      for (const w of terms) {
        if (title.startsWith(w)) score += 4
        else if (title.includes(w)) score += 3
        if (getDomain(url).includes(w)) score += 2
        else if (url.includes(w)) score += 1
      }
      return { tab: t, score }
    })
    const hits = scored.filter((x): x is { tab: chrome.tabs.Tab; score: number } => x !== null)
    if (terms.length) hits.sort((a, b) => b.score - a.score)
    return hits.map((h) => h.tab)
  }, [data.tabs, terms, groupById])

  useEffect(() => setActive(0), [query])
  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active])

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((i) => Math.min(i + 1, results.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => Math.max(i - 1, 0))
    } else if (e.key === 'Enter' && results[active]) {
      e.preventDefault()
      void focusTab(results[active])
    } else if (e.key === 'Escape') {
      setQuery('')
    }
  }

  return (
    <div className="space-y-3">
      <div className="relative">
        <SearchIcon size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Search titles, URLs or groups…"
          aria-label="Search open tabs"
          className="h-10 w-full rounded-xl border-0 bg-surface pr-9 pl-9 text-sm shadow-sm ring-1 ring-slate-200 placeholder:text-slate-400 focus:ring-2 focus:ring-brand-500 focus:outline-none"
        />
        {query && (
          <IconButton label="Clear search" className="absolute top-1/2 right-1.5 -translate-y-1/2" onClick={() => setQuery('')}>
            <X size={14} />
          </IconButton>
        )}
      </div>

      <div className="flex items-center justify-between text-xs text-slate-500">
        <span>
          {query ? `${plural(results.length, 'match')} in ${plural(data.tabs.length, 'open tab')}` : `${plural(data.tabs.length, 'open tab')}`}
        </span>
        <span className="hidden items-center gap-1 sm:flex">
          ↑↓ to move · <CornerDownLeft size={11} /> to open
        </span>
      </div>

      {results.length === 0 ? (
        <Card>
          <EmptyState icon={<SearchIcon size={20} />} title={query ? `No tabs match “${query}”` : 'No open tabs'}>
            Try part of the site name or a word from the page title.
          </EmptyState>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <ul ref={listRef} role="listbox" aria-label="Matching tabs" className="divide-y divide-slate-50">
            {results.map((t, i) => {
              const group = t.groupId !== undefined && t.groupId !== NO_GROUP ? groupById.get(t.groupId) : undefined
              const winNo = windowIds.indexOf(t.windowId) + 1
              return (
                <li
                  key={t.id}
                  data-index={i}
                  role="option"
                  aria-selected={i === active}
                  onMouseEnter={() => setActive(i)}
                  className={`group flex cursor-pointer items-center gap-2.5 px-3 py-2 ${i === active ? 'bg-brand-50' : ''}`}
                  onClick={() => focusTab(t)}
                >
                  <Favicon url={t.url} favIconUrl={t.favIconUrl} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-slate-800">
                      <Highlight text={t.title || t.url || 'Untitled'} terms={terms} />
                    </p>
                    <p className="truncate text-[11px] text-slate-400">
                      <Highlight text={(t.url ?? '').replace(/^https?:\/\/(www\.)?/, '')} terms={terms} />
                    </p>
                  </div>
                  {group && (
                    <span
                      className="max-w-20 shrink-0 truncate rounded-full px-1.5 py-0.5 text-[10px] font-semibold text-white"
                      style={{ background: GROUP_HEX[group.color as GroupColor] }}
                    >
                      {group.title || 'Group'}
                    </span>
                  )}
                  {windowIds.length > 1 && <span className="shrink-0 text-[10px] text-slate-400">W{winNo}</span>}
                  {t.active && t.windowId === data.currentWindowId && <span className="shrink-0 text-[10px] font-semibold text-accent">Current</span>}
                  <IconButton
                    label="Close tab"
                    className="h-6 w-6 opacity-0 group-hover:opacity-100 focus:opacity-100"
                    onClick={(e) => {
                      e.stopPropagation()
                      void closeTabs([t.id!])
                    }}
                  >
                    <X size={13} />
                  </IconButton>
                </li>
              )
            })}
          </ul>
        </Card>
      )}
    </div>
  )
}
