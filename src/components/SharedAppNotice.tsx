import React, { useCallback, useEffect, useState } from 'react';
import { ExternalLink, RefreshCw } from 'lucide-react';

interface SharedStatus {
  checked: boolean;
  checking: boolean;
  live: boolean;
  status: number;
  sharedUrl: string | null;
}

interface SharedAppNoticeProps {
  roomCode?: string;
  onLiveUrlDetected?: (sharedBaseUrl: string) => void;
}

export function SharedAppNotice({ roomCode, onLiveUrlDetected }: SharedAppNoticeProps) {
  const isPrivateDevPreview =
    typeof window !== 'undefined' && window.location.hostname.startsWith('ais-dev-');

  const [state, setState] = useState<SharedStatus>({
    checked: false,
    checking: false,
    live: false,
    status: 0,
    sharedUrl: null,
  });

  const checkStatus = useCallback(async () => {
    if (!isPrivateDevPreview) return;
    setState((prev) => ({ ...prev, checking: true }));
    try {
      const res = await fetch('/api/lan/shared-status');
      const data = (await res.json()) as {
        live?: boolean;
        status?: number;
        sharedUrl?: string | null;
      };
      const live = Boolean(data.live);
      const sharedUrl = data.sharedUrl ?? null;
      setState({
        checked: true,
        checking: false,
        live,
        status: data.status ?? 0,
        sharedUrl,
      });
      if (live && sharedUrl && onLiveUrlDetected) {
        try {
          onLiveUrlDetected(new URL(sharedUrl).origin);
        } catch {
          // Ignore malformed URL
        }
      }
    } catch {
      setState((prev) => ({ ...prev, checked: true, checking: false, live: false }));
    }
  }, [isPrivateDevPreview, onLiveUrlDetected]);

  useEffect(() => {
    void checkStatus();
  }, [checkStatus]);

  if (!isPrivateDevPreview) return null;

  const targetHref = state.sharedUrl
    ? roomCode
      ? `${new URL(state.sharedUrl).origin}/?room=${encodeURIComponent(roomCode)}`
      : state.sharedUrl
    : null;

  if (state.live && targetHref) {
    return (
      <div className="rounded-xl bg-emerald-950/60 border border-emerald-400/55 px-4 py-3 text-xs text-emerald-100 space-y-2">
        <div>
          <strong>Shared App URL Ready:</strong> You are currently on the private preview (
          <code className="font-mono-num">ais-dev-</code>). Use the public Shared App URL below so other phones
          on your Wi-Fi can join without seeing &ldquo;Page not found&rdquo;.
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={targetHref}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 transition-all"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Open Shared App URL
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-amber-500/15 border border-amber-400/60 px-4 py-3 text-xs text-amber-100 space-y-2">
      <div>
        <strong>Private Preview Notice:</strong> You are on the private developer preview (
        <code className="font-mono-num">ais-dev-</code>).{' '}
        {state.checked
          ? 'Your public Shared App URL is not published yet (currently returns 404 Page not found).'
          : 'Checking if your public Shared App URL is published…'}
      </div>
      <div className="text-[11px] text-amber-200/90 leading-relaxed">
        To play across separate phones via the Shared App URL, click the <strong>Share</strong> button in the
        top-right corner of AI Studio to publish the app first, then click <strong>Recheck Shared Link</strong>{' '}
        below. (Duel, Same-Device 3–6, and CPU bots work right here immediately.)
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={state.checking}
          onClick={() => void checkStatus()}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] disabled:opacity-60 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 transition-all"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${state.checking ? 'animate-spin' : ''}`} />
          {state.checking ? 'Checking…' : 'Recheck Shared Link'}
        </button>
      </div>
    </div>
  );
}
