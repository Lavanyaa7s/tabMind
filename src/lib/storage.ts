import { DEFAULT_SETTINGS, type Session, type Settings, type StoreData, type Workspace } from './types'

/**
 * Everything TabMind keeps lives in chrome.storage.local on this device.
 * Nothing is sent to any server.
 */
const KEYS = ['workspaces', 'sessions', 'settings'] as const

export async function loadStore(): Promise<StoreData> {
  const raw = (await chrome.storage.local.get([...KEYS])) as Partial<StoreData>
  return {
    workspaces: raw.workspaces ?? [],
    sessions: raw.sessions ?? [],
    settings: { ...DEFAULT_SETTINGS, ...(raw.settings ?? {}) },
  }
}

export async function saveWorkspaces(workspaces: Workspace[]) {
  await chrome.storage.local.set({ workspaces })
}

export async function saveSessions(sessions: Session[]) {
  await chrome.storage.local.set({ sessions })
}

export async function saveSettings(settings: Settings) {
  await chrome.storage.local.set({ settings })
}

export async function clearAllData() {
  await chrome.storage.local.clear()
}

export function newId(): string {
  return crypto.randomUUID()
}
