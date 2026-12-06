import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ApiError } from './api/client'
import { AuthProvider } from './auth'
import { App } from './App'
import { ScopeProvider } from './lib/scope'
import { startAurora } from './lib/aurora'
import { arrive } from './lib/warp'
import '@fontsource-variable/funnel-sans'
import '@fontsource-variable/funnel-display'
import '@fontsource-variable/roboto-mono'
// Funnel has no Vietnamese letters with diacritics (U+1EA0–1EF9): Be Vietnam Pro fills them in.
import '@fontsource/be-vietnam-pro/400.css'
import '@fontsource/be-vietnam-pro/500.css'
import '@fontsource/be-vietnam-pro/600.css'
import '@fontsource/be-vietnam-pro/700.css'
import '@fontsource/be-vietnam-pro/800.css'
import './styles.css'

// The arrival half of an environment switch, before the app renders.
arrive()
// The moving gradient behind the page.
startAurora()

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Client errors (validation, not found, forbidden) are not retried.
      retry: (n, e) => !(e instanceof ApiError && e.status >= 400 && e.status < 500) && n < 2,
      refetchOnWindowFocus: true,
    },
  },
})

const root = document.getElementById('root')
if (!root) throw new Error('missing #root')
createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <ScopeProvider>
            <App />
          </ScopeProvider>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
)
