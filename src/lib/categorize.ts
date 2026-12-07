import type { GroupColor } from './types'
import { getDomain, isInternalUrl } from './url'

/**
 * Rule-based tab categorisation (no AI, runs fully offline).
 * Each category matches on domain patterns first, then on title keywords.
 */
export interface Category {
  name: string
  color: GroupColor
  domains: RegExp[]
  keywords: RegExp[]
}

export const CATEGORIES: Category[] = [
  {
    name: 'AI Tools',
    color: 'pink',
    domains: [
      /(^|\.)chatgpt\.com$/,
      /(^|\.)openai\.com$/,
      /(^|\.)claude\.ai$/,
      /(^|\.)gemini\.google\.com$/,
      /(^|\.)aistudio\.google\.com$/,
      /(^|\.)notebooklm\.google\.com$/,
      /(^|\.)perplexity\.ai$/,
      /(^|\.)copilot\.microsoft\.com$/,
      /(^|\.)poe\.com$/,
      /(^|\.)deepseek\.com$/,
      /(^|\.)huggingface\.co$/,
      /(^|\.)character\.ai$/,
      /(^|\.)midjourney\.com$/,
      /(^|\.)grok\.com$/,
    ],
    keywords: [/\b(chatgpt|claude|gemini|copilot|llm|prompt)\b/i],
  },
  {
    name: 'Development',
    color: 'blue',
    domains: [
      /(^|\.)github\.(com|io)$/,
      /(^|\.)gitlab\.com$/,
      /(^|\.)bitbucket\.org$/,
      /(^|\.)stackoverflow\.com$/,
      /(^|\.)stackexchange\.com$/,
      /(^|\.)developer\.mozilla\.org$/,
      /(^|\.)npmjs\.com$/,
      /(^|\.)pypi\.org$/,
      /(^|\.)vercel\.(com|app)$/,
      /(^|\.)netlify\.(com|app)$/,
      /(^|\.)firebase\.google\.com$/,
      /(^|\.)console\.firebase\.google\.com$/,
      /(^|\.)cloud\.google\.com$/,
      /(^|\.)console\.aws\.amazon\.com$/,
      /(^|\.)portal\.azure\.com$/,
      /(^|\.)codepen\.io$/,
      /(^|\.)codesandbox\.io$/,
      /(^|\.)replit\.com$/,
      /(^|\.)w3schools\.com$/,
      /(^|\.)geeksforgeeks\.org$/,
      /(^|\.)leetcode\.com$/,
      /(^|\.)docker\.com$/,
      /(^|\.)react\.dev$/,
      /(^|\.)tailwindcss\.com$/,
      /(^|\.)vitejs\.dev$/,
      /(^|\.)nodejs\.org$/,
      /(^|\.)supabase\.(com|co)$/,
      /^localhost$/,
      /^127\.0\.0\.1$/,
      /\.dev$/,
    ],
    keywords: [/\b(api|docs?|documentation|sdk|npm|typescript|javascript|react|python|java|debug|error|pull request|repository|commit)\b/i],
  },
  {
    name: 'Study',
    color: 'green',
    domains: [
      /\.edu(\.[a-z]{2})?$/,
      /\.ac\.[a-z]{2}$/,
      /(^|\.)coursera\.org$/,
      /(^|\.)udemy\.com$/,
      /(^|\.)edx\.org$/,
      /(^|\.)khanacademy\.org$/,
      /(^|\.)quizlet\.com$/,
      /(^|\.)chegg\.com$/,
      /(^|\.)duolingo\.com$/,
      /(^|\.)classroom\.google\.com$/,
      /(^|\.)instructure\.com$/,
      /(^|\.)blackboard\.com$/,
      /(^|\.)moodle/,
      /(^|\.)brilliant\.org$/,
      /(^|\.)codecademy\.com$/,
    ],
    keywords: [/\b(lecture|assignment|course|tutorial|lesson|syllabus|exam|quiz|semester|university|homework|student)\b/i],
  },
  {
    name: 'Research',
    color: 'purple',
    domains: [
      /(^|\.)scholar\.google\./,
      /(^|\.)arxiv\.org$/,
      /(^|\.)researchgate\.net$/,
      /(^|\.)wikipedia\.org$/,
      /(^|\.)jstor\.org$/,
      /(^|\.)sciencedirect\.com$/,
      /(^|\.)springer\.com$/,
      /(^|\.)link\.springer\.com$/,
      /(^|\.)ieeexplore\.ieee\.org$/,
      /(^|\.)acm\.org$/,
      /(^|\.)pubmed\.ncbi\.nlm\.nih\.gov$/,
      /(^|\.)ncbi\.nlm\.nih\.gov$/,
      /(^|\.)nature\.com$/,
      /(^|\.)semanticscholar\.org$/,
      /(^|\.)mendeley\.com$/,
      /(^|\.)zotero\.org$/,
    ],
    keywords: [/\b(journal|paper|study|research|thesis|abstract|citation|literature review|dataset)\b/i],
  },
  {
    name: 'Work',
    color: 'cyan',
    domains: [
      /(^|\.)mail\.google\.com$/,
      /(^|\.)outlook\.(live|office|office365)\.com$/,
      /(^|\.)slack\.com$/,
      /(^|\.)notion\.(so|site)$/,
      /(^|\.)trello\.com$/,
      /(^|\.)asana\.com$/,
      /(^|\.)atlassian\.(net|com)$/,
      /(^|\.)docs\.google\.com$/,
      /(^|\.)drive\.google\.com$/,
      /(^|\.)calendar\.google\.com$/,
      /(^|\.)meet\.google\.com$/,
      /(^|\.)teams\.microsoft\.com$/,
      /(^|\.)zoom\.us$/,
      /(^|\.)linkedin\.com$/,
      /(^|\.)figma\.com$/,
      /(^|\.)canva\.com$/,
      /(^|\.)clickup\.com$/,
      /(^|\.)monday\.com$/,
      /(^|\.)upwork\.com$/,
      /(^|\.)fiverr\.com$/,
      /(^|\.)sharepoint\.com$/,
      /(^|\.)office\.com$/,
    ],
    keywords: [/\b(invoice|meeting|proposal|client|report|dashboard|roadmap|sprint|inbox)\b/i],
  },
  {
    name: 'Shopping',
    color: 'orange',
    domains: [
      /(^|\.)amazon\.[a-z.]+$/,
      /(^|\.)ebay\.[a-z.]+$/,
      /(^|\.)shopee\.[a-z.]+$/,
      /(^|\.)lazada\.[a-z.]+$/,
      /(^|\.)aliexpress\.[a-z.]+$/,
      /(^|\.)alibaba\.com$/,
      /(^|\.)temu\.com$/,
      /(^|\.)shein\.com$/,
      /(^|\.)etsy\.com$/,
      /(^|\.)walmart\.com$/,
      /(^|\.)target\.com$/,
      /(^|\.)bestbuy\.com$/,
      /(^|\.)ikea\.com$/,
      /(^|\.)zalora\.[a-z.]+$/,
      /(^|\.)taobao\.com$/,
    ],
    keywords: [/\b(cart|checkout|buy|price|deal|sale|discount|shipping|order)\b/i],
  },
  {
    name: 'Entertainment',
    color: 'red',
    domains: [
      /(^|\.)youtube\.com$/,
      /(^|\.)youtu\.be$/,
      /(^|\.)netflix\.com$/,
      /(^|\.)twitch\.tv$/,
      /(^|\.)spotify\.com$/,
      /(^|\.)reddit\.com$/,
      /(^|\.)tiktok\.com$/,
      /(^|\.)instagram\.com$/,
      /(^|\.)facebook\.com$/,
      /(^|\.)x\.com$/,
      /(^|\.)twitter\.com$/,
      /(^|\.)disneyplus\.com$/,
      /(^|\.)primevideo\.com$/,
      /(^|\.)hulu\.com$/,
      /(^|\.)9gag\.com$/,
      /(^|\.)pinterest\.[a-z.]+$/,
      /(^|\.)soundcloud\.com$/,
      /(^|\.)crunchyroll\.com$/,
      /(^|\.)imdb\.com$/,
    ],
    keywords: [/\b(trailer|episode|season|music video|official video|watch|playlist|stream|meme)\b/i],
  },
]

/** A tab that is still loading may only have pendingUrl set. */
export const tabUrl = (tab: { url?: string; pendingUrl?: string }) => tab.url || tab.pendingUrl || ''

export function categoryFor(tab: { url?: string; pendingUrl?: string; title?: string }): Category | undefined {
  const url = tabUrl(tab)
  if (isInternalUrl(url)) return undefined
  const domain = getDomain(url)
  // Domain rules are much more reliable than keywords, so check them across all categories first.
  for (const cat of CATEGORIES) {
    if (cat.domains.some((re) => re.test(domain))) return cat
  }
  const title = tab.title ?? ''
  for (const cat of CATEGORIES) {
    if (cat.keywords.some((re) => re.test(title))) return cat
  }
  return undefined
}

export interface GroupSuggestion {
  /** Local id used by the UI while the user edits suggestions. */
  id: string
  name: string
  color: GroupColor
  tabIds: number[]
  accepted: boolean
}

/**
 * Builds grouping suggestions for the given tabs.
 * Tabs are matched to a category; tabs that match nothing but share a domain with
 * at least one other tab get a domain group. Pinned and internal tabs are skipped.
 */
export function suggestGroups(tabs: chrome.tabs.Tab[]): GroupSuggestion[] {
  const byName = new Map<string, GroupSuggestion>()
  const leftovers = new Map<string, number[]>()

  for (const tab of tabs) {
    if (tab.id === undefined || tab.pinned || isInternalUrl(tabUrl(tab))) continue
    const cat = categoryFor(tab)
    if (cat) {
      const s = byName.get(cat.name) ?? {
        id: `cat-${cat.name}`,
        name: cat.name,
        color: cat.color,
        tabIds: [],
        accepted: true,
      }
      s.tabIds.push(tab.id)
      byName.set(cat.name, s)
    } else {
      const d = getDomain(tabUrl(tab))
      if (!d) continue
      leftovers.set(d, [...(leftovers.get(d) ?? []), tab.id])
    }
  }

  const fallbackColors: GroupColor[] = ['grey', 'pink', 'yellow', 'cyan', 'green']
  let i = 0
  for (const [domain, ids] of leftovers) {
    if (ids.length < 2) continue
    const name = prettyDomain(domain)
    byName.set(`domain-${domain}`, {
      id: `domain-${domain}`,
      name,
      color: fallbackColors[i++ % fallbackColors.length],
      tabIds: ids,
      accepted: true,
    })
  }

  // Known categories are kept even with one tab (a lone Google Scholar tab is still
  // "Research"); domain fallback groups above already require two tabs.
  return [...byName.values()].filter((s) => s.tabIds.length >= 1)
}

function prettyDomain(domain: string): string {
  const parts = domain.split('.')
  const core = parts.length > 2 ? parts[parts.length - 2] : parts[0]
  return core.charAt(0).toUpperCase() + core.slice(1)
}
