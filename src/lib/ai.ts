/**
 * Optional AI grouping via the Google Gemini API.
 *
 * Privacy: only each tab's title and website name (hostname) are sent, never the full
 * URL path, page content, cookies or history. Calls happen only after the user enables
 * AI in Settings, saves their own API key, and confirms the consent prompt.
 */
import { CATEGORIES, type GroupSuggestion } from './categorize'
import { GROUP_COLORS, type GroupColor } from './types'
import { getDomain } from './url'

export const GEMINI_ORIGIN = 'https://generativelanguage.googleapis.com/*'
export const DEFAULT_GEMINI_MODEL = 'gemini-3.1-flash-lite'
/** Shown as suggestions in Settings; any model id the user's key can access works. */
export const SUGGESTED_MODELS = ['gemini-3.1-flash-lite', 'gemini-3-flash-preview', 'gemini-3.8-flash', 'gemini-2.5-flash']
export const GET_KEY_URL = 'https://aistudio.google.com/apikey'

const KEY_STORAGE = 'geminiApiKey' // kept apart from settings so it's never exported in backups
const MAX_TABS = 150

// ---------------------------------------------------------------- key storage

export async function loadApiKey(): Promise<string> {
  const r = await chrome.storage.local.get(KEY_STORAGE)
  return (r[KEY_STORAGE] as string | undefined) ?? ''
}
export async function saveApiKey(key: string) {
  await chrome.storage.local.set({ [KEY_STORAGE]: key.trim() })
}
export async function removeApiKey() {
  await chrome.storage.local.remove(KEY_STORAGE)
}

// ---------------------------------------------------------------- permission

/** Host access for the Gemini API is optional; ask for it only when AI is turned on. Must run in a click handler. */
export async function requestGeminiAccess(): Promise<boolean> {
  if (!chrome.permissions?.request) return true // dev preview
  if (await chrome.permissions.contains({ origins: [GEMINI_ORIGIN] })) return true
  return chrome.permissions.request({ origins: [GEMINI_ORIGIN] })
}

// ---------------------------------------------------------------- API call

export class AiError extends Error {}

async function generate(key: string, model: string, prompt: string, schema?: object): Promise<string> {
  if (!key) throw new AiError('Add your Gemini API key in Settings first.')
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 45_000)
  let res: Response
  try {
    res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.2,
          ...(schema ? { responseMimeType: 'application/json', responseSchema: schema } : {}),
        },
      }),
    })
  } catch (e) {
    throw new AiError((e as Error).name === 'AbortError' ? 'Gemini took too long to answer. Try again.' : 'Could not reach Gemini. Check your internet connection.')
  } finally {
    clearTimeout(timer)
  }

  if (!res.ok) {
    let detail = ''
    try {
      detail = ((await res.json()) as { error?: { message?: string } }).error?.message ?? ''
    } catch {
      /* body wasn't JSON */
    }
    const byStatus: Record<number, string> = {
      400: /api key/i.test(detail) ? 'Your Gemini API key is not valid.' : `Gemini rejected the request: ${detail}`,
      401: 'Your Gemini API key is not valid.',
      403: 'This API key is not allowed to use Gemini. Check the key in Google AI Studio.',
      404: `Model "${model}" was not found. Pick another model in Settings.`,
      429: 'Gemini quota reached (free tier limits are low). Wait a minute and try again.',
    }
    throw new AiError(byStatus[res.status] ?? `Gemini error ${res.status}${detail ? `: ${detail}` : ''}`)
  }

  const body = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[]
    promptFeedback?: { blockReason?: string }
  }
  if (body.promptFeedback?.blockReason) throw new AiError(`Gemini declined this request (${body.promptFeedback.blockReason}).`)
  const text = body.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? ''
  if (!text) throw new AiError('Gemini returned an empty answer. Try again.')
  return text
}

/** Small request used by the "Test connection" button. */
export async function testConnection(key: string, model: string): Promise<void> {
  if (import.meta.env.DEV && key === 'demo') return
  await generate(key, model, 'Reply with the single word OK.')
}

// ---------------------------------------------------------------- grouping

const GROUPS_SCHEMA = {
  type: 'OBJECT',
  properties: {
    groups: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          name: { type: 'STRING' },
          tabIds: { type: 'ARRAY', items: { type: 'INTEGER' } },
        },
        required: ['name', 'tabIds'],
      },
    },
  },
  required: ['groups'],
}

function buildPrompt(tabs: { id: number; site: string; title: string }[]): string {
  const known = CATEGORIES.map((c) => c.name).join(', ')
  return [
    'You organise browser tabs into tab groups for a student or professional.',
    'Group the tabs below by what the person is doing (topic or task), not just by website.',
    `Prefer these group names when they fit: ${known}. Otherwise invent a short, specific name (1-3 words, Title Case), e.g. "Trip Planning", "FYP Research".`,
    'Rules:',
    '- Use between 2 and 8 groups.',
    '- Put every tab in exactly one group. A group may contain a single tab if nothing else fits.',
    '- Use only the tab ids listed. Never invent ids.',
    '- Pages titled like "Just a moment..." or "Loading" belong with the website they are on.',
    '',
    'Tabs (id | website | title):',
    ...tabs.map((t) => `${t.id} | ${t.site} | ${t.title.replace(/\s+/g, ' ').slice(0, 140)}`),
  ].join('\n')
}

/**
 * Asks Gemini to group tabs. Returns suggestions in the same shape as the rule-based
 * ones, so the user still reviews, edits and applies them.
 */
export async function aiGroupTabs(key: string, model: string, tabs: chrome.tabs.Tab[]): Promise<GroupSuggestion[]> {
  const input = tabs
    .filter((t) => t.id !== undefined)
    .slice(0, MAX_TABS)
    .map((t) => ({ id: t.id!, site: getDomain(t.url || t.pendingUrl) || 'unknown', title: t.title || 'Untitled' }))
  if (input.length === 0) throw new AiError('There are no tabs to group here.')

  const raw = import.meta.env.DEV && key === 'demo' ? demoAnswer(input) : await generate(key, model, buildPrompt(input), GROUPS_SCHEMA)

  let parsed: { groups?: { name?: unknown; tabIds?: unknown }[] }
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new AiError('Gemini answered in an unexpected format. Try again.')
  }

  // Validate: keep only real ids, each tab once, non-empty names.
  const valid = new Set(input.map((t) => t.id))
  const used = new Set<number>()
  const usedColors = new Set<GroupColor>()
  const out: GroupSuggestion[] = []
  for (const g of parsed.groups ?? []) {
    const name = typeof g.name === 'string' ? g.name.trim().slice(0, 40) : ''
    const ids = (Array.isArray(g.tabIds) ? g.tabIds : []).filter(
      (id): id is number => typeof id === 'number' && valid.has(id) && !used.has(id),
    )
    if (!name || ids.length === 0) continue
    ids.forEach((id) => used.add(id))
    const known = CATEGORIES.find((c) => c.name.toLowerCase() === name.toLowerCase())
    const color = known?.color && !usedColors.has(known.color) ? known.color : (GROUP_COLORS.find((c) => !usedColors.has(c)) ?? 'grey')
    usedColors.add(color)
    out.push({ id: `ai-${out.length}-${name}`, name, color, tabIds: ids, accepted: true })
  }
  if (out.length === 0) throw new AiError('Gemini did not suggest any groups. Try again.')
  return out
}

/** DEV ONLY: fake answer for the "demo" key so the flow can be tried without a real key. */
function demoAnswer(tabs: { id: number; site: string; title: string }[]): string {
  const pick = (re: RegExp) => tabs.filter((t) => re.test(t.site + ' ' + t.title)).map((t) => t.id)
  return JSON.stringify({
    groups: [
      { name: 'FYP Research', tabIds: pick(/scholar|arxiv|wikipedia|overload/i) },
      { name: 'Coding', tabIds: pick(/github|stackoverflow|mozilla|firebase/i) },
      { name: 'Downtime', tabIds: pick(/youtube|netflix/i) },
      { name: 'Shopping', tabIds: pick(/shopee|amazon/i) },
    ],
  })
}
