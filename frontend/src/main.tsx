import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ReactLenis } from 'lenis/react'
import 'lenis/dist/lenis.css'
import './index.css'
import App from './App.tsx'
import { AuthProvider } from './features/auth/AuthContext'
import { ToastProvider } from './components/ui'

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
})

// Momentum scroll costs real CPU/battery per frame — skip it on touch
// devices and for prefers-reduced-motion, since those overlap heavily with
// the low-bandwidth texnikum-staff audience this platform is built for.
const smoothScrollEnabled = window.matchMedia('(pointer: fine) and (prefers-reduced-motion: no-preference)').matches

const routedApp = (
  <BrowserRouter>
    <AuthProvider>
      <ToastProvider>
        <App />
      </ToastProvider>
    </AuthProvider>
  </BrowserRouter>
)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      {/* Rendering ReactLenis at all — even with root={false} — spins up a
          Lenis instance scoped to an injected wrapper div, so touch/reduced-
          motion visitors skip the component entirely rather than getting a
          disabled instance. */}
      {smoothScrollEnabled ? (
        <ReactLenis root options={{ lerp: 0.1, duration: 1.1 }}>
          {routedApp}
        </ReactLenis>
      ) : (
        routedApp
      )}
    </QueryClientProvider>
  </StrictMode>,
)
