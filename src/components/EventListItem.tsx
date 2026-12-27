import React from 'react';
import { ConcertEvent } from '../types/concert';
import { safeParseEventDate } from '../utils/cities';
import { MapPin, Bookmark, Calendar, ChevronRight, Sparkles } from 'lucide-react';

interface EventListItemProps {
  event: ConcertEvent;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  onOpenDetails: () => void;
  onExportIcs: () => void;
  isNewlyDiscovered?: boolean;
}

export const EventListItem: React.FC<EventListItemProps> = ({
  event,
  isFavorite,
  onToggleFavorite,
  onOpenDetails,
  onExportIcs,
  isNewlyDiscovered,
}) => {
  const { dayOfWeek, dateDisplay } = safeParseEventDate(event.date);

  return (
    <div
      onClick={onOpenDetails}
      className="kh-card group bg-[#151515] hover:bg-[#1b1b1b] border border-[#FF9000]/55 hover:border-[#FF9000] px-4 py-3 rounded-lg transition-all duration-200 cursor-pointer flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-[0_0_14px_rgba(255,144,0,0.16)] hover:shadow-[0_0_24px_rgba(255,144,0,0.4)]"
    >
      {/* Left: Date + Title + Bands */}
      <div className="flex items-start md:items-center gap-3 min-w-0">
        {/* Date block */}
        <div className="kh-date-box flex flex-col items-center justify-center w-14 shrink-0 bg-black border border-[#FF9000]/65 group-hover:border-[#FF9000] rounded py-1 px-1 text-center font-mono shadow-[0_0_10px_rgba(255,144,0,0.2)] transition-all">
          <span className="kh-date-box-dow text-[10px] uppercase font-bold text-[#FF9000] leading-tight">
            {dayOfWeek}
          </span>
          <span className="kh-date-box-day text-sm font-bold text-white leading-tight">
            {dateDisplay}
          </span>
        </div>

        {/* Info */}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h4 className="kh-text-primary kh-card-hover-title font-display font-bold text-base md:text-lg text-white group-hover:text-[#FF9000] transition-colors truncate">
              {event.title}
            </h4>
            {isNewlyDiscovered && (
              <span className="kh-badge-count shrink-0 flex items-center gap-0.5 text-[10px] font-mono text-[#FF9000] bg-[#FF9000]/15 border border-[#FF9000]/40 px-1 rounded">
                <Sparkles className="w-2.5 h-2.5" />
                Neu
              </span>
            )}
          </div>

          {/* Unboxed Metadata */}
          <div className="kh-text-muted flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-neutral-400 mt-0.5">
            <span className="kh-text-primary flex items-center gap-1 font-medium text-neutral-200">
              <MapPin className="kh-accent-text w-3 h-3 text-[#FF9000]" />
              <span>{event.venue}</span>
            </span>
            <span aria-hidden="true" className="opacity-50">·</span>
            <span>{event.city}</span>
            <span aria-hidden="true" className="opacity-50">·</span>
            <span className="font-mono">{event.time}</span>
            <span aria-hidden="true" className="opacity-50">·</span>
            <span className="kh-text-secondary text-neutral-200">{event.price}</span>
          </div>
        </div>
      </div>

      {/* Right: Genres + Source + Action buttons */}
      <div className="kh-card-divider flex items-center justify-between md:justify-end gap-3 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-[#262626]">
        <div className="flex items-center gap-2 text-xs">
          <span className="kh-text-muted text-neutral-500 font-mono hidden lg:inline">
            {event.sourceName}
          </span>
          <span className="kh-text-secondary text-neutral-400 hidden sm:inline">
            {event.genres.slice(0, 2).join(' / ')}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={e => {
              e.stopPropagation();
              onToggleFavorite();
            }}
            className={`p-1.5 rounded-md border transition-all cursor-pointer ${
              isFavorite
                ? 'kh-btn-icon-active bg-[#FF9000]/20 border-[#FF9000] text-[#FF9000] shadow-[0_0_10px_rgba(255,144,0,0.35)]'
                : 'kh-btn-icon bg-black border-[#FF9000]/45 hover:border-[#FF9000] text-neutral-300 hover:text-[#FF9000] shadow-[0_0_8px_rgba(255,144,0,0.14)] hover:shadow-[0_0_12px_rgba(255,144,0,0.35)]'
            }`}
            title="Merken"
          >
            <Bookmark className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} />
          </button>

          <button
            onClick={e => {
              e.stopPropagation();
              onExportIcs();
            }}
            className="kh-btn-icon p-1.5 bg-black border border-[#FF9000]/45 hover:border-[#FF9000] text-neutral-300 hover:text-[#FF9000] rounded-md transition-all cursor-pointer shadow-[0_0_8px_rgba(255,144,0,0.14)] hover:shadow-[0_0_12px_rgba(255,144,0,0.35)]"
            title="In Kalender (.ics)"
          >
            <Calendar className="w-4 h-4" />
          </button>

          <ChevronRight className="kh-accent-text w-4 h-4 text-[#FF9000]/75 group-hover:text-[#FF9000] group-hover:translate-x-0.5 transition-all" />
        </div>
      </div>
    </div>
  );
};
