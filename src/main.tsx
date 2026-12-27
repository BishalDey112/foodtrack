import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { AuthGate } from './components/AuthGate'
import CloudSyncGate from './components/CloudSyncGate'
import { ThemeProvider } from './components/ThemeProvider'
import { PwaProvider } from './components/PwaActions'
import PublicCommunityPage from './pages/PublicCommunityPage'
import './styles.css'

const isPublicCommunityRoute = window.location.pathname.replace(/\/+$/, '') === '/community'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider><PwaProvider>{isPublicCommunityRoute ? <PublicCommunityPage /> : <AuthGate><CloudSyncGate><App /></CloudSyncGate></AuthGate>}</PwaProvider></ThemeProvider>
  </StrictMode>,
)
