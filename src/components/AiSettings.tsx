import { CheckCircle2, ExternalLink, Eye, EyeOff, KeyRound, Loader2, Sparkles, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { AiError, GET_KEY_URL, SUGGESTED_MODELS, loadApiKey, removeApiKey, requestGeminiAccess, saveApiKey, testConnection } from '../lib/ai'
import { saveSettings } from '../lib/storage'
import type { Settings } from '../lib/types'
import { Button, Card, TextInput, Toggle, useToast } from './ui'

/** Settings card for optional Gemini-powered grouping. */
export function AiSettings({ settings }: { settings: Settings }) {
  const toast = useToast()
  const [savedKey, setSavedKey] = useState('')
  const [keyInput, setKeyInput] = useState('')
  const [showKey, setShowKey] = useState(false)
  const [model, setModel] = useState(settings.aiModel)
  const [testing, setTesting] = useState(false)
  const [tested, setTested] = useState(false)

  useEffect(() => {
    loadApiKey().then(setSavedKey)
  }, [])
  useEffect(() => setModel(settings.aiModel), [settings.aiModel])

  async function toggle(on: boolean) {
    if (on && !(await requestGeminiAccess())) {
      toast('Permission to contact Gemini was not granted', 'error')
      return
    }
    await saveSettings({ ...settings, aiEnabled: on })
  }

  async function saveKey() {
    await saveApiKey(keyInput)
    setSavedKey(keyInput.trim())
    setKeyInput('')
    setTested(false)
    toast('API key saved on this device')
  }

  async function test() {
    setTesting(true)
    setTested(false)
    try {
      if (model.trim() !== settings.aiModel) await saveSettings({ ...settings, aiModel: model.trim() })
      await testConnection(savedKey, model.trim())
      setTested(true)
      toast('Gemini is connected')
    } catch (e) {
      toast(e instanceof AiError ? e.message : (e as Error).message, 'error')
    } finally {
      setTesting(false)
    }
  }

  const masked = savedKey ? `${savedKey.slice(0, 4)}••••••••${savedKey.slice(-4)}` : ''

  return (
    <Card className="divide-y divide-slate-100">
      <div className="flex items-start gap-3 p-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
          <Sparkles size={16} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-slate-800">Group tabs with Gemini AI</p>
          <p className="mt-0.5 text-xs text-slate-500">
            Adds a “Group with AI” button to Organise tabs. Gemini groups tabs by what you’re doing, not just by
            website. Off by default.
          </p>
        </div>
        <Toggle label="AI grouping" checked={settings.aiEnabled} onChange={toggle} />
      </div>

      {settings.aiEnabled && (
        <>
          <div className="space-y-2 p-3">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-sm font-medium text-slate-800">
                <KeyRound size={14} /> Gemini API key
              </span>
              <a href={GET_KEY_URL} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline">
                Get a free key <ExternalLink size={11} />
              </a>
            </div>
            {savedKey && (
              <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600">
                <span className="flex-1 font-mono">{masked}</span>
                {tested && <CheckCircle2 size={14} className="text-emerald-600 dark:text-emerald-400" />}
                <button
                  type="button"
                  onClick={async () => {
                    await removeApiKey()
                    setSavedKey('')
                    setTested(false)
                    toast('API key removed', 'info')
                  }}
                  className="inline-flex items-center gap-1 text-slate-500 hover:text-red-600 dark:hover:text-red-400"
                >
                  <Trash2 size={12} /> Remove
                </button>
              </div>
            )}
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                if (keyInput.trim()) void saveKey()
              }}
            >
              <div className="relative flex-1">
                <TextInput
                  type={showKey ? 'text' : 'password'}
                  value={keyInput}
                  onChange={(e) => setKeyInput(e.target.value)}
                  placeholder={savedKey ? 'Paste a new key to replace it' : 'Paste your key (starts with AIza…)'}
                  autoComplete="off"
                  spellCheck={false}
                  className="pr-9"
                  aria-label="Gemini API key"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((s) => !s)}
                  aria-label={showKey ? 'Hide key' : 'Show key'}
                  className="absolute top-1/2 right-2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
              <Button type="submit" variant="primary" disabled={!keyInput.trim()}>
                Save
              </Button>
            </form>
            <p className="text-[11px] text-slate-500">
              Stored only in this browser and never included in backups. Use a key you created for TabMind, so you can
              delete it in Google AI Studio at any time.
            </p>
          </div>

          <div className="space-y-2 p-3">
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-slate-800">Model</span>
              <TextInput list="gemini-models" value={model} onChange={(e) => setModel(e.target.value)} onBlur={() => model.trim() && model.trim() !== settings.aiModel && saveSettings({ ...settings, aiModel: model.trim() })} spellCheck={false} />
              <datalist id="gemini-models">
                {SUGGESTED_MODELS.map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>
            </label>
            <div className="flex items-center gap-2">
              <Button size="sm" onClick={test} disabled={!savedKey || testing || !model.trim()}>
                {testing ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle2 size={13} />} Test connection
              </Button>
              <span className="text-[11px] text-slate-500">Flash-Lite is the fastest and has a free tier.</span>
            </div>
          </div>

          <div className="flex items-start gap-3 p-3">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-slate-800">Ask before sending</p>
              <p className="mt-0.5 text-xs text-slate-500">
                Show what will be sent (tab titles and site names only) before each AI request.
              </p>
            </div>
            <Toggle label="Ask before sending" checked={!settings.aiConsent} onChange={(ask) => saveSettings({ ...settings, aiConsent: !ask })} />
          </div>
        </>
      )}
    </Card>
  )
}
