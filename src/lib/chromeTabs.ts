import type { GroupSuggestion } from './categorize'
import type { GroupColor, SavedTab } from './types'
import { isRestorableUrl } from './url'

export const NO_GROUP = -1 // chrome.tabGroups.TAB_GROUP_ID_NONE

/** Chrome typings want a non-empty array of tab ids. Callers must not pass an empty list. */
export const ids = (list: number[]) => list as [number, ...number[]]

export async function getAllTabs(): Promise<chrome.tabs.Tab[]> {
  return chrome.tabs.query({})
}

export async function getAllGroups(): Promise<chrome.tabGroups.TabGroup[]> {
  return chrome.tabGroups.query({})
}

export async function getCurrentWindowId(): Promise<number | undefined> {
  const w = await chrome.windows.getCurrent()
  return w.id
}

export async function focusTab(tab: chrome.tabs.Tab) {
  if (tab.id === undefined) return
  await chrome.tabs.update(tab.id, { active: true })
  if (tab.windowId !== undefined) await chrome.windows.update(tab.windowId, { focused: true })
}

export async function closeTabs(tabIds: number[]) {
  if (tabIds.length) await chrome.tabs.remove(tabIds)
}

async function updateGroup(groupId: number, title: string, color?: GroupColor) {
  await chrome.tabGroups.update(groupId, {
    title,
    ...(color ? { color: color as chrome.tabGroups.Color } : {}),
  })
}

export async function renameGroup(groupId: number, title: string) {
  await updateGroup(groupId, title)
}

/** Moves a tab into an existing group, out of any group, or into a brand-new named group. */
export async function moveTabToGroup(
  tab: chrome.tabs.Tab,
  target: { groupId: number } | { none: true } | { newGroup: string; color: GroupColor },
) {
  if (tab.id === undefined) return
  if ('none' in target) {
    await chrome.tabs.ungroup(tab.id)
  } else if ('groupId' in target) {
    // Groups belong to one window; move the tab there first if needed.
    const group = await chrome.tabGroups.get(target.groupId)
    if (group.windowId !== tab.windowId) {
      await chrome.tabs.move(tab.id, { windowId: group.windowId, index: -1 })
    }
    await chrome.tabs.group({ groupId: target.groupId, tabIds: [tab.id] })
  } else {
    const groupId = await chrome.tabs.group({ tabIds: [tab.id] })
    await updateGroup(groupId, target.newGroup, target.color)
  }
}

/**
 * Applies the accepted grouping suggestions.
 * Chrome groups can't span windows, so each suggestion is applied per window.
 * If a window already has a group with the same title, tabs are added to it.
 */
export async function applyGroupSuggestions(
  suggestions: GroupSuggestion[],
  tabs: chrome.tabs.Tab[],
): Promise<number> {
  const byId = new Map(tabs.map((t) => [t.id, t]))
  const existing = await getAllGroups()
  let grouped = 0

  for (const s of suggestions) {
    if (!s.accepted || s.tabIds.length === 0) continue
    const perWindow = new Map<number, number[]>()
    for (const id of s.tabIds) {
      const t = byId.get(id)
      if (!t || t.windowId === undefined) continue
      perWindow.set(t.windowId, [...(perWindow.get(t.windowId) ?? []), id])
    }
    for (const [windowId, tabIds] of perWindow) {
      const match = existing.find((g) => g.windowId === windowId && g.title === s.name)
      if (match) {
        await chrome.tabs.group({ groupId: match.id, tabIds: ids(tabIds) })
      } else {
        const groupId = await chrome.tabs.group({ tabIds: ids(tabIds), createProperties: { windowId } })
        await updateGroup(groupId, s.name, s.color)
      }
      grouped += tabIds.length
    }
  }
  return grouped
}

/** Converts live tabs into plain records that can be stored. */
export function toSavedTabs(
  tabs: chrome.tabs.Tab[],
  groups: chrome.tabGroups.TabGroup[],
): SavedTab[] {
  const groupById = new Map(groups.map((g) => [g.id, g]))
  return tabs
    .filter((t) => isRestorableUrl(t.url))
    .map((t) => {
      const g = t.groupId !== undefined && t.groupId !== NO_GROUP ? groupById.get(t.groupId) : undefined
      return {
        url: t.url!,
        title: t.title || t.url!,
        favIconUrl: t.favIconUrl?.startsWith('http') ? t.favIconUrl : undefined,
        ...(g ? { groupTitle: g.title || 'Group', groupColor: g.color as GroupColor } : {}),
      }
    })
}

/**
 * Opens saved tabs in a new window and recreates their tab groups.
 * Returns the number of tabs opened.
 */
export async function openSavedTabs(saved: SavedTab[]): Promise<number> {
  const tabs = saved.filter((t) => isRestorableUrl(t.url))
  if (tabs.length === 0) return 0
  const win = await chrome.windows.create({ url: tabs.map((t) => t.url), focused: true })
  const created = win?.tabs ?? []

  const groups = new Map<string, { color?: GroupColor; ids: number[] }>()
  tabs.forEach((t, i) => {
    const id = created[i]?.id
    if (!t.groupTitle || id === undefined) return
    const g = groups.get(t.groupTitle) ?? { color: t.groupColor, ids: [] }
    g.ids.push(id)
    groups.set(t.groupTitle, g)
  })
  for (const [title, g] of groups) {
    if (!g.ids.length) continue
    const groupId = await chrome.tabs.group({ tabIds: ids(g.ids), createProperties: { windowId: win!.id } })
    await updateGroup(groupId, title, g.color)
  }
  return tabs.length
}
