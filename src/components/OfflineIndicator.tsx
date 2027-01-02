import React from 'react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { WifiOff } from 'lucide-react';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      className="fixed bottom-4 left-4 z-50 flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-2xl border backdrop-blur-md max-w-md bg-amber-600 border-amber-500/30"
      id="offline-indicator-pwa"
    >
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-500/20 animate-pulse">
        <WifiOff className="h-4 w-4 text-amber-100" />
      </div>
      <div className="space-y-0.5">
        <p className="text-white text-xs md:text-sm font-black flex items-center gap-1.5">
          ઓફલાઇન મોડ (ઑફલાઇન ચાલુ છે)
        </p>
        <p className="text-amber-100/90 text-[10px] md:text-xs font-normal">
          તમારો બધો ડેટા સર્વર અને લોકલ સ્ટોરેજમાં સુરક્ષિત છે. નેટ આવતા જ ઓટોમેટીક ઓનલાઈન સિંક થઈ જશે!
        </p>
      </div>
    </div>
  );
};
