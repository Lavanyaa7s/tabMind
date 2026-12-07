/// <reference types="chrome" />
/**
 * TabMind background service worker.
 *  - Opens the side panel when the toolbar icon is clicked.
 *  - Keeps the duplicate-count badge up to date.
 *  - Optional auto-grouping: adds newly loaded tabs to an existing TabMind group
 *    with a matching category in the same window. It never creates groups or
 *    closes tabs on its own.
 */
import { categoryFor } from './lib/categorize'
import { countExtraDuplicates, findDuplicates } from './lib/duplicates'
import { DEFAULT_SETTINGS, type Settings } from './lib/types'

const NO_GROUP = -1

async function getSettings(): Promise<Settings> {
  const { settings } = await chrome.storage.local.get('settings')
  return { ...DEFAULT_SETTINGS, ...((settings as Partial<Settings>) ?? {}) }
}

function enableSidePanelOnClick() {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(console.error)
}

chrome.runtime.onInstalled.addListener(enableSidePanelOnClick)
chrome.runtime.onStartup.addListener(enableSidePanelOnClick)

// ---- Duplicate badge -------------------------------------------------------

let badgeTimer: ReturnType<typeof setTimeout> | undefined

function scheduleBadgeUpdate() {
  clearTimeout(badgeTimer)
  badgeTimer = setTimeout(updateBadge, 300)
}

async function updateBadge() {
  const settings = await getSettings()
  if (!settings.duplicateBadge) {
    await chrome.action.setBadgeText({ text: '' })
    return
  }
  const tabs = await chrome.tabs.query({})
  const extra = countExtraDuplicates(findDuplicates(tabs, settings))
  await chrome.action.setBadgeBackgroundColor({ color: '#4f46e5' })
  await chrome.action.setBadgeText({ text: extra > 0 ? String(extra) : '' })
  await chrome.action.setTitle({
    title: extra > 0 ? `TabMind – ${extra} duplicate tab${extra === 1 ? '' : 's'}` : 'Open TabMind',
  })
}

chrome.tabs.onCreated.addListener(scheduleBadgeUpdate)
chrome.tabs.onRemoved.addListener(scheduleBadgeUpdate)
chrome.tabs.onReplaced.addListener(scheduleBadgeUpdate)
chrome.storage.onChanged.addListener((changes) => {
  if (changes.settings) scheduleBadgeUpdate()
})

// ---- Tab updates: badge + optional auto-grouping --------------------------

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (changeInfo.url) scheduleBadgeUpdate()
  if (changeInfo.status !== 'complete') return

  const settings = await getSettings()
  if (!settings.autoGroup) return
  if (tab.pinned || (tab.groupId !== undefined && tab.groupId !== NO_GROUP)) return

  const cat = categoryFor(tab)
  if (!cat) return
  const groups = await chrome.tabGroups.query({ windowId: tab.windowId, title: cat.name })
  const target = groups[0]
  if (target) {
    try {
      await chrome.tabs.group({ groupId: target.id, tabIds: [tabId] })
    } catch (e) {
      // Tab may have been closed or dragged meanwhile; nothing to do.
      console.debug('Auto-group skipped', e)
    }
  }
})

scheduleBadgeUpdate()
enableSidePanelOnClick()
