import React, { useState } from 'react';
import { ConcertSource, ScanResult } from '../types/concert';
import { CheckCircle2, AlertTriangle, Loader2, Sparkles, Clock, Globe, ChevronDown, ChevronUp } from 'lucide-react';

interface ScannerBannerProps {
  sources: ConcertSource[];
  lastScan: ScanResult | null;
  isScanning: boolean;
  totalEvents: number;
  excludedSources: string[];
  onToggleExcludedSource: (sourceId: string) => void;
  onOpenSourcesModal: () => void;
  onTriggerScan: () => void;
}

export const ScannerBanner: React.FC<ScannerBannerProps> = ({
  sources,
  lastScan,
  isScanning,
  totalEvents,
  excludedSources,
  onToggleExcludedSource,
  onOpenSourcesModal,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const activeSources = sources.filter(s => s.enabled);
  const onlineCount = activeSources.filter(s => s.status === 'online').length;
  const timeFormatted = lastScan?.timestamp
    ? new Date(lastScan.timestamp).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })
    : 'Gerade eben';

  return (
    <section
      aria-label="Konzertquellen Status"
      className="kh-banner bg-[#111111] border-t border-[#262626] px-4 sm:px-6 lg:px-8 py-3 mt-6"
    >
      <div className="max-w-7xl mx-auto">
        {/* Compact Collapsible Bar */}
        <div
          onClick={() => setIsExpanded(prev => !prev)}
          role="button"
          tabIndex={0}
          aria-expanded={isExpanded}
          onKeyDown={e => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setIsExpanded(prev => !prev);
            }
          }}
          className="flex flex-wrap items-center justify-between gap-3 cursor-pointer select-none group"
        >
          {/* Left Side: Summary & Status */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
            <div className="flex items-center gap-2">
              <span className="kh-text-primary font-semibold text-white">
                {totalEvents.toLocaleString('de-DE')} Termine gebündelt
              </span>
            </div>

            <span className="kh-text-muted text-neutral-600 hidden sm:inline" aria-hidden="true">·</span>

            <div className="kh-text-muted flex items-center gap-1.5 text-neutral-400 font-mono">
              <Clock className="w-3.5 h-3.5 opacity-70" />
              <span>Letzter Scan: {timeFormatted}</span>
            </div>

            <span className="kh-text-muted text-neutral-600 hidden sm:inline" aria-hidden="true">·</span>

            <span className="kh-text-secondary text-neutral-300 font-mono">
              {onlineCount}/{activeSources.length} Quellen online
            </span>

            {lastScan && lastScan.newEventsCount > 0 && (
              <>
                <span className="kh-text-muted text-neutral-600 hidden sm:inline" aria-hidden="true">·</span>
                <div className="kh-accent-text flex items-center gap-1 text-[#FF9000] font-semibold">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{lastScan.newEventsCount} neue Konzerte entdeckt!</span>
                </div>
              </>
            )}
          </div>

          {/* Right Side: Manage + Collapse Toggle */}
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                onOpenSourcesModal();
              }}
              className="kh-btn-secondary flex items-center gap-1 text-xs text-neutral-300 hover:text-[#FF9000] px-2.5 py-1 rounded border border-dashed border-[#383838] hover:border-[#FF9000]/60 transition-colors cursor-pointer"
            >
              <Globe className="w-3 h-3" />
              <span>Quellen verwalten</span>
            </button>

            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                setIsExpanded(prev => !prev);
              }}
              className="kh-btn-secondary flex items-center gap-1 text-xs font-semibold text-neutral-200 group-hover:text-[#FF9000] bg-[#1b1b1b] border border-[#2e2e2e] px-2.5 py-1 rounded transition-colors cursor-pointer"
            >
              <span>{isExpanded ? 'Quellen einklappen' : 'Quellen anzeigen'}</span>
              {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Expanded Source Chips (1-click toggle to deactivate/reactivate) */}
        {isExpanded && (
          <div className="kh-card-divider mt-3 pt-3 border-t border-[#242424] space-y-2">
            <p className="kh-text-muted text-[11px] font-mono text-neutral-500">
              Alle Quellen aktiv — zum Ausblenden einfach anklicken:
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {activeSources.map(src => {
                const isSrcScanning = isScanning && src.status === 'scanning';
                const isError = src.status === 'error';
                const isExcluded = excludedSources.includes(src.id);

                return (
                  <button
                    key={src.id}
                    type="button"
                    onClick={() => onToggleExcludedSource(src.id)}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs border transition-all cursor-pointer ${
                      isExcluded
                        ? 'kh-btn-toggle-off bg-black/50 border-[#262626] text-neutral-500 line-through opacity-70 hover:opacity-100 hover:text-neutral-300'
                        : isError
                        ? 'bg-rose-950/30 border-rose-800/50 text-rose-300 hover:border-rose-500'
                        : isSrcScanning
                        ? 'kh-btn-primary bg-[#FF9000]/15 border-[#FF9000]/50 text-[#FF9000]'
                        : 'kh-btn-toggle-on bg-[#1b1b1b] border-[#FF9000]/45 hover:border-[#FF9000] text-neutral-200 shadow-[0_0_8px_rgba(255,144,0,0.12)]'
                    }`}
                    title={`${src.name} ${isExcluded ? 'wieder aktivieren' : 'deaktivieren'} — ${src.description}`}
                  >
                    {isSrcScanning ? (
                      <Loader2 className="kh-accent-text w-3 h-3 animate-spin text-[#FF9000]" />
                    ) : isError ? (
                      <AlertTriangle className="w-3 h-3 text-rose-400" />
                    ) : (
                      <CheckCircle2 className={`w-3 h-3 ${isExcluded ? 'opacity-50' : 'kh-accent-text text-[#FF9000]'}`} />
                    )}
                    <span className="font-medium">{src.name}</span>
                    {src.eventCount !== undefined && src.eventCount > 0 && (
                      <span className="text-[10px] font-mono opacity-75">({src.eventCount})</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
