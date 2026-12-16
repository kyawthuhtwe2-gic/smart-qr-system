import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import 'bootstrap/dist/css/bootstrap.min.css';
import './styles/theme.css';
import App from './App';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import ErrorBoundary from './components/common/ErrorBoundary';

// Stale chunk after a new deploy: reload once to fetch fresh index.html.
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  let last = 0;
  try { last = Number(sessionStorage.getItem('chunk-reload-at')) || 0; } catch { /* ignore */ }
  if (Date.now() - last > 10000) {
    try { sessionStorage.setItem('chunk-reload-at', String(Date.now())); } catch { /* ignore */ }
    window.location.reload();
  }
});

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <ThemeProvider>
        <ToastProvider>
          <BrowserRouter>
            <AuthProvider>
              <App />
            </AuthProvider>
          </BrowserRouter>
        </ToastProvider>
      </ThemeProvider>
    </ErrorBoundary>
  </StrictMode>,
);
