import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'

async function start() {
  // `npm run dev` opens the UI in a normal browser tab, where there is no chrome.tabs API.
  // Install a fake one so the screens can be designed and tested outside the extension.
  if (import.meta.env.DEV && !(globalThis as { chrome?: typeof chrome }).chrome?.tabs) {
    await import('./dev/mockChrome')
  }
  const { default: App } = await import('./App.tsx')
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}

void start()
