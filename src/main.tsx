import {Component, type ReactNode} from 'react';
import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

const isDevPreviewHost =
  import.meta.env.DEV ||
  (typeof window !== 'undefined' && window.location.hostname.startsWith('ais-dev-'));

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  if (isDevPreviewHost) {
    // Unregister any leftover dev service worker so Android Chrome never serves stale chunks.
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => Promise.all(regs.map((r) => r.unregister())))
      .catch(() => {});
    if ('caches' in window) {
      caches
        .keys()
        .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
        .catch(() => {});
    }
  } else {
    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        void updateSW(true);
      },
      onRegisteredSW(_swUrl, registration) {
        if (registration) {
          registration.update().catch(() => {});
        }
      },
    });
  }
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class RootErrorBoundary extends Component<{children: ReactNode}, ErrorBoundaryState> {
  state: ErrorBoundaryState = {hasError: false};

  static getDerivedStateFromError(): ErrorBoundaryState {
    return {hasError: true};
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[100dvh] bg-[#061812] text-slate-100 flex flex-col items-center justify-center p-6 text-center gap-4">
          <h1 className="font-display text-2xl font-extrabold text-white">| Zero |</h1>
          <p className="text-sm text-slate-300 max-w-sm">
            A cached update interrupted loading this mode. Tap below to reload the latest version.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="min-h-[46px] px-6 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-sm"
          >
            Reload Game
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <RootErrorBoundary>
    <App />
  </RootErrorBoundary>
);
