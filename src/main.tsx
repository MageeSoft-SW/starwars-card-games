import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { PeerConnectionProvider } from './contexts/PeerConnectionContext.tsx'
import ErrorBoundary from './components/ErrorBoundary'
import { AppThemeProvider } from './theme/ThemeProvider'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppThemeProvider>
      <PeerConnectionProvider>
        <ErrorBoundary>
          <App />
        </ErrorBoundary>
      </PeerConnectionProvider>
    </AppThemeProvider>
  </StrictMode>,
)
