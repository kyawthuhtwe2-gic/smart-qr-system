import { Component } from 'react';

const RELOAD_KEY = 'chunk-reload-at';

function isChunkError(error) {
  const msg = String(error?.message || error);
  return /dynamically imported module|Loading chunk|ChunkLoadError|Importing a module script failed/i.test(msg);
}

export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error) {
    console.error(error);
    if (isChunkError(error)) {
      // Stale chunk after deploy: reload once (guard against loop).
      let last = 0;
      try { last = Number(sessionStorage.getItem(RELOAD_KEY)) || 0; } catch { /* ignore */ }
      if (Date.now() - last > 10000) {
        try { sessionStorage.setItem(RELOAD_KEY, String(Date.now())); } catch { /* ignore */ }
        window.location.reload();
      }
    }
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div style={{ padding: 40, textAlign: 'center' }}>
        <h4>Something went wrong</h4>
        <p className="text-muted">Page failed to load. Try reloading.</p>
        <button className="btn btn-primary" onClick={() => window.location.reload()}>
          Reload
        </button>
      </div>
    );
  }
}
