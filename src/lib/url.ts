/** Hostname without a leading "www.", or "" when the URL can't be parsed. */
export function getDomain(url: string | undefined): string {
  if (!url) return ''
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

/** Pages TabMind should never group, save or treat as duplicates (new tab page, settings…). */
export function isInternalUrl(url: string | undefined): boolean {
  if (!url) return true
  return /^(chrome|chrome-extension|edge|about|devtools|view-source):/i.test(url)
}

/** Only http(s)/file URLs can be reopened by an extension. */
export function isRestorableUrl(url: string | undefined): boolean {
  return !!url && /^(https?|file|ftp):/i.test(url)
}

export interface NormaliseOptions {
  ignoreHash: boolean
  ignoreQuery: boolean
}

/** Canonical form of a URL used to compare tabs for duplicates. */
export function normaliseUrl(url: string, opts: NormaliseOptions): string {
  try {
    const u = new URL(url)
    u.hostname = u.hostname.toLowerCase().replace(/^www\./, '')
    if (opts.ignoreHash) u.hash = ''
    if (opts.ignoreQuery) u.search = ''
    let s = u.toString()
    // treat "/page" and "/page/" as the same
    if (s.endsWith('/') && u.pathname !== '/') s = s.slice(0, -1)
    return s
  } catch {
    return url
  }
}

/** Favicon served by Chrome itself (needs the "favicon" permission). */
export function faviconFor(pageUrl: string, size = 32): string {
  if (typeof chrome !== 'undefined' && chrome.runtime?.getURL) {
    const u = new URL(chrome.runtime.getURL('/_favicon/'))
    u.searchParams.set('pageUrl', pageUrl)
    u.searchParams.set('size', String(size))
    return u.toString()
  }
  return ''
}
