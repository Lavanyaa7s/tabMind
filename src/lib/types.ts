export type GroupColor = `${chrome.tabGroups.Color}`

/** A tab as stored in a workspace or saved session (plain data, no live IDs). */
export interface SavedTab {
  url: string
  title: string
  favIconUrl?: string
  /** Name of the tab group the tab was in when saved, if any. */
  groupTitle?: string
  groupColor?: GroupColor
}

export interface Workspace {
  id: string
  name: string
  color: GroupColor
  tabs: SavedTab[]
  createdAt: number
  updatedAt: number
}

export interface Session {
  id: string
  name: string
  savedAt: number
  tabs: SavedTab[]
  /** Optional workspace this session was saved under. */
  workspaceId?: string
}

export interface Settings {
  /** When on, new tabs are added to an existing matching TabMind group in their window. */
  autoGroup: boolean
  /** Show the duplicate count on the toolbar icon. */
  duplicateBadge: boolean
  /** Treat example.com/page#a and example.com/page#b as duplicates. */
  duplicateIgnoreHash: boolean
  /** Treat example.com/page?x=1 and example.com/page?x=2 as duplicates. */
  duplicateIgnoreQuery: boolean
  /** AI features are off by default and must be explicitly enabled. */
  aiEnabled: boolean
  /** Optional first name for the dashboard greeting. Stored locally only. */
  displayName: string
  /** Gemini model id used for AI grouping. */
  aiModel: string
  /** User agreed to send tab titles + site names to Gemini without asking each time. */
  aiConsent: boolean
}

export interface StoreData {
  workspaces: Workspace[]
  sessions: Session[]
  settings: Settings
}

export const DEFAULT_SETTINGS: Settings = {
  autoGroup: false,
  duplicateBadge: true,
  duplicateIgnoreHash: true,
  duplicateIgnoreQuery: false,
  aiEnabled: false,
  displayName: '',
  aiModel: 'gemini-3.1-flash-lite',
  aiConsent: false,
}

/** Free plan limit from the monetisation spec. */
export const FREE_WORKSPACE_LIMIT = 3

export const GROUP_COLORS: GroupColor[] = [
  'blue',
  'red',
  'yellow',
  'green',
  'pink',
  'purple',
  'cyan',
  'orange',
  'grey',
]

/** Hex values matching Chrome's tab group colours, for rendering in the UI. */
export const GROUP_HEX: Record<GroupColor, string> = {
  grey: '#5f6368',
  blue: '#1a73e8',
  red: '#d93025',
  yellow: '#f9ab00',
  green: '#188038',
  pink: '#d01884',
  purple: '#a142f4',
  cyan: '#007b83',
  orange: '#fa903e',
}
