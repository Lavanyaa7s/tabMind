import { Download, Lock, ShieldCheck, Trash2 } from 'lucide-react'
import { AiSettings } from '../components/AiSettings'
import { useEffect, useState, type ReactNode } from 'react'
import { Button, Card, Modal, SectionTitle, TextInput, Toggle, plural, useToast } from '../components/ui'
import type { AppData } from '../hooks/useAppData'
import { clearAllData, saveSettings } from '../lib/storage'
import type { Settings } from '../lib/types'

export function SettingsView({ data }: { data: AppData }) {
  const toast = useToast()
  const { settings, workspaces, sessions } = data.store
  const [confirmClear, setConfirmClear] = useState(false)
  const [bytes, setBytes] = useState<number>()
  const [name, setName] = useState(settings.displayName)

  useEffect(() => {
    chrome.storage.local.getBytesInUse(null).then(setBytes).catch(() => setBytes(undefined))
  }, [data.store])

  const set = <K extends keyof Settings>(key: K, value: Settings[K]) =>
    saveSettings({ ...settings, [key]: value })

  function exportData() {
    const blob = new Blob([JSON.stringify({ app: 'TabMind', exportedAt: new Date().toISOString(), workspaces, sessions, settings }, null, 2)], {
      type: 'application/json',
    })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `tabmind-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  return (
    <div className="space-y-6">
      <section>
        <SectionTitle>Profile</SectionTitle>
        <Card className="p-3">
          <form
            className="flex items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              void set('displayName', name.trim())
              toast(name.trim() ? `Hi ${name.trim()}!` : 'Name removed', 'info')
            }}
          >
            <label className="min-w-0 flex-1">
              <span className="mb-1 block text-sm font-medium text-slate-800">Your name</span>
              <span className="mb-1.5 block text-xs text-slate-500">Used for the dashboard greeting. Stays on this device.</span>
              <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Alex" maxLength={30} />
            </label>
            <Button type="submit" variant="primary" disabled={name.trim() === settings.displayName}>
              Save
            </Button>
          </form>
        </Card>
      </section>

      <section>
        <SectionTitle>Organisation</SectionTitle>
        <Card className="divide-y divide-slate-100">
          <Row
            title="Automatic grouping"
            description="When a tab finishes loading, add it to a matching group (e.g. Development) that already exists in its window. TabMind never creates groups or closes tabs on its own."
          >
            <Toggle label="Automatic grouping" checked={settings.autoGroup} onChange={(v) => set('autoGroup', v)} />
          </Row>
        </Card>
      </section>

      <section>
        <SectionTitle>Duplicate detection</SectionTitle>
        <Card className="divide-y divide-slate-100">
          <Row title="Show count on toolbar icon" description="A small badge shows how many extra copies are open.">
            <Toggle label="Show duplicate badge" checked={settings.duplicateBadge} onChange={(v) => set('duplicateBadge', v)} />
          </Row>
          <Row title="Ignore #section links" description="page#intro and page#summary count as the same page.">
            <Toggle label="Ignore hash" checked={settings.duplicateIgnoreHash} onChange={(v) => set('duplicateIgnoreHash', v)} />
          </Row>
          <Row title="Ignore ?query parameters" description="Stricter matching: page?ref=a and page?ref=b count as the same. May group pages that differ, such as search results.">
            <Toggle label="Ignore query" checked={settings.duplicateIgnoreQuery} onChange={(v) => set('duplicateIgnoreQuery', v)} />
          </Row>
        </Card>
      </section>

      <section>
        <SectionTitle>AI grouping</SectionTitle>
        <AiSettings settings={settings} />
      </section>

      <section>
        <SectionTitle>Privacy</SectionTitle>
        <Card className="space-y-2.5 p-3 text-xs text-slate-600">
          <p className="flex gap-2">
            <Lock size={14} className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            Everything TabMind saves (workspaces, sessions, settings) stays in this browser on this device. There
            is no account and no server.
          </p>
          <p className="flex gap-2">
            <ShieldCheck size={14} className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            TabMind reads tab titles and addresses only. It never reads page content, passwords or anything you
            type into forms.
          </p>
          <details className="rounded-lg bg-slate-50 px-2.5 py-1.5">
            <summary className="cursor-pointer font-medium text-slate-700">Permissions and why they’re needed</summary>
            <ul className="mt-1.5 list-disc space-y-1 pl-4">
              <li><strong>tabs</strong>: see titles and addresses of open tabs to search, group and save them.</li>
              <li><strong>tabGroups</strong>: create and rename Chrome tab groups.</li>
              <li><strong>storage</strong>: keep your workspaces and sessions on this device.</li>
              <li><strong>sidePanel</strong>: show TabMind beside your pages.</li>
              <li><strong>favicon</strong>: show site icons from Chrome’s own cache.</li>
              <li><strong>Gemini API access</strong> (optional): only requested when you turn on AI grouping.</li>
            </ul>
          </details>
        </Card>
      </section>

      <section>
        <SectionTitle>Your data</SectionTitle>
        <Card className="p-3">
          <p className="text-xs text-slate-500">
            {plural(workspaces.length, 'workspace')} · {plural(sessions.length, 'saved session')}
            {bytes !== undefined && <> · {(bytes / 1024).toFixed(1)} KB used</>}
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <Button size="sm" onClick={exportData}>
              <Download size={13} /> Export backup
            </Button>
            <Button size="sm" className="text-red-600 dark:text-red-400" onClick={() => setConfirmClear(true)}>
              <Trash2 size={13} /> Clear all TabMind data
            </Button>
          </div>
        </Card>
      </section>

      <p className="pb-2 text-center text-[11px] text-slate-400">
        TabMind v{chrome.runtime.getManifest?.().version ?? '1.0.0'} · Too many tabs. Too much chaos. One Mind to organise everything.
      </p>

      {confirmClear && (
        <Modal title="Clear all TabMind data?" onClose={() => setConfirmClear(false)}>
          <p className="text-sm text-slate-600">
            This permanently deletes {plural(workspaces.length, 'workspace')}, {plural(sessions.length, 'saved session')} and
            your settings from this device. Your open tabs stay open. This can’t be undone. Consider exporting a backup
            first.
          </p>
          <div className="mt-4 flex justify-end gap-2">
            <Button onClick={() => setConfirmClear(false)}>Cancel</Button>
            <Button
              variant="danger"
              onClick={async () => {
                await clearAllData()
                setConfirmClear(false)
                toast('All TabMind data cleared', 'info')
              }}
            >
              Delete everything
            </Button>
          </div>
        </Modal>
      )}
    </div>
  )
}

function Row({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3 p-3">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-slate-800">{title}</p>
        <p className="mt-0.5 text-xs text-slate-500">{description}</p>
      </div>
      <div className="pt-0.5">{children}</div>
    </div>
  )
}
