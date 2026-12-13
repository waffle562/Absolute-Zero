import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-3 left-3 sm:bottom-4 sm:left-4 z-40 inline-flex items-center gap-2 rounded-xl bg-[#082018]/95 border border-amber-400/50 px-3 py-2 text-xs font-semibold text-amber-200 shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
      <span>Offline — Duel &amp; Same-Device ready</span>
    </div>
  );
};
