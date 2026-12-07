import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { getAllGroups, getAllTabs, getCurrentWindowId } from '../lib/chromeTabs'
import { countExtraDuplicates, findDuplicates } from '../lib/duplicates'
import { loadStore } from '../lib/storage'
import { DEFAULT_SETTINGS, type StoreData } from '../lib/types'

export interface AppData {
  loading: boolean
  tabs: chrome.tabs.Tab[]
  groups: chrome.tabGroups.TabGroup[]
  currentWindowId?: number
  store: StoreData
  duplicateSets: ReturnType<typeof findDuplicates>
  duplicateCount: number
  refresh: () => void
}

/**
 * Live view of open tabs, tab groups and stored data.
 * Re-reads whenever Chrome reports a tab/group change or storage changes,
 * so every screen stays in sync without manual reloads.
 */
export function useAppData(): AppData {
  const [loading, setLoading] = useState(true)
  const [tabs, setTabs] = useState<chrome.tabs.Tab[]>([])
  const [groups, setGroups] = useState<chrome.tabGroups.TabGroup[]>([])
  const [currentWindowId, setCurrentWindowId] = useState<number>()
  const [store, setStore] = useState<StoreData>({
    workspaces: [],
    sessions: [],
    settings: DEFAULT_SETTINGS,
  })
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const reloadTabs = useCallback(async () => {
    const [t, g, w] = await Promise.all([getAllTabs(), getAllGroups(), getCurrentWindowId()])
    setTabs(t)
    setGroups(g)
    setCurrentWindowId(w)
  }, [])

  const reloadStore = useCallback(async () => {
    setStore(await loadStore())
  }, [])

  const refresh = useCallback(() => {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => void reloadTabs(), 150)
  }, [reloadTabs])

  useEffect(() => {
    Promise.all([reloadTabs(), reloadStore()]).finally(() => setLoading(false))

    const tabEvents = [
      chrome.tabs.onCreated,
      chrome.tabs.onRemoved,
      chrome.tabs.onUpdated,
      chrome.tabs.onMoved,
      chrome.tabs.onAttached,
      chrome.tabs.onDetached,
      chrome.tabs.onActivated,
      chrome.tabs.onReplaced,
      chrome.tabGroups.onCreated,
      chrome.tabGroups.onRemoved,
      chrome.tabGroups.onUpdated,
    ] as unknown as chrome.events.Event<() => void>[]
    tabEvents.forEach((e) => e.addListener(refresh))

    const onStorage = () => void reloadStore()
    chrome.storage.onChanged.addListener(onStorage)

    return () => {
      tabEvents.forEach((e) => e.removeListener(refresh))
      chrome.storage.onChanged.removeListener(onStorage)
      clearTimeout(timer.current)
    }
  }, [refresh, reloadStore, reloadTabs])

  const duplicateSets = useMemo(
    () => findDuplicates(tabs, store.settings),
    [tabs, store.settings],
  )

  return {
    loading,
    tabs,
    groups,
    currentWindowId,
    store,
    duplicateSets,
    duplicateCount: countExtraDuplicates(duplicateSets),
    refresh,
  }
}
