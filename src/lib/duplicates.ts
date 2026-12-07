import type { Settings } from './types'
import { isInternalUrl, normaliseUrl } from './url'

export interface DuplicateSet {
  key: string
  /** All tabs sharing this URL, the one to keep first. */
  tabs: chrome.tabs.Tab[]
}

/**
 * Groups tabs with the same normalised URL.
 * Within a set, the tab to keep is: the active tab, else a pinned tab, else the oldest (lowest id).
 */
export function findDuplicates(
  tabs: chrome.tabs.Tab[],
  settings: Pick<Settings, 'duplicateIgnoreHash' | 'duplicateIgnoreQuery'>,
): DuplicateSet[] {
  const map = new Map<string, chrome.tabs.Tab[]>()
  for (const tab of tabs) {
    if (!tab.url || isInternalUrl(tab.url)) continue
    const key = normaliseUrl(tab.url, {
      ignoreHash: settings.duplicateIgnoreHash,
      ignoreQuery: settings.duplicateIgnoreQuery,
    })
    map.set(key, [...(map.get(key) ?? []), tab])
  }
  const sets: DuplicateSet[] = []
  for (const [key, group] of map) {
    if (group.length < 2) continue
    group.sort((a, b) => keepScore(b) - keepScore(a) || (a.id ?? 0) - (b.id ?? 0))
    sets.push({ key, tabs: group })
  }
  return sets
}

function keepScore(t: chrome.tabs.Tab): number {
  return (t.active ? 2 : 0) + (t.pinned ? 1 : 0)
}

/** Number of extra tabs that could be closed (total minus one kept per set). */
export function countExtraDuplicates(sets: DuplicateSet[]): number {
  return sets.reduce((n, s) => n + s.tabs.length - 1, 0)
}
