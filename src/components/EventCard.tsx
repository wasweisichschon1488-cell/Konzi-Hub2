import React from 'react';
import { ConcertEvent } from '../types/concert';
import { safeParseEventDate } from '../utils/cities';
import { Calendar, MapPin, Clock, Bookmark, ExternalLink, Sparkles } from 'lucide-react';

interface EventCardProps {
  event: ConcertEvent;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  onOpenDetails: () => void;
  onExportIcs: () => void;
  isNewlyDiscovered?: boolean;
}

export const EventCard: React.FC<EventCardProps> = ({
  event,
  isFavorite,
  onToggleFavorite,
  onOpenDetails,
  onExportIcs,
  isNewlyDiscovered,
}) => {
  const { dayOfWeek, dayNumber, monthName } = safeParseEventDate(event.date);

  return (
    <article
      onClick={onOpenDetails}
      className="kh-card group relative bg-[#151515] hover:bg-[#1b1b1b] border border-[#FF9000]/55 hover:border-[#FF9000] rounded-xl overflow-hidden transition-all duration-200 flex flex-col justify-between cursor-pointer shadow-[0_0_16px_rgba(255,144,0,0.18)] hover:shadow-[0_0_26px_rgba(255,144,0,0.42)]"
    >
      {/* Classic Windows 98 Titlebar (visible only in win98 theme) */}
      <div className="kh-win-titlebar">
        <span className="truncate">{event.sourceName} — {event.city}</span>
        <span className="kh-win-controls" aria-hidden="true">
          <span className="kh-win-ctrl-btn">_</span>
          <span className="kh-win-ctrl-btn">□</span>
          <span className="kh-win-ctrl-btn">×</span>
        </span>
      </div>

      {/* Top Banner / Flyer Thumbnail if present */}
      {event.flyerUrl && (
        <div className="relative h-36 w-full overflow-hidden bg-black">
          <img
            src={event.flyerUrl}
            alt={event.title}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 opacity-85 group-hover:opacity-100"
            onError={e => {
              (e.currentTarget as HTMLElement).style.display = 'none';
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent" />
        </div>
      )}

      <div className="p-4 sm:p-5 flex-1 flex flex-col">
        {/* Date Stamp + Source Label + Favorite Button */}
        <div className="flex items-start justify-between gap-3 mb-3">
          {/* Authentic Gig Date Stamp */}
          <div className="flex items-center gap-2.5">
            <div className="kh-date-box bg-black border border-[#FF9000]/65 group-hover:border-[#FF9000] px-2.5 py-1.5 rounded-lg text-center shrink-0 shadow-[0_0_10px_rgba(255,144,0,0.22)] transition-all">
              <span className="kh-date-box-dow block text-[10px] font-mono font-bold tracking-wider text-[#FF9000]">
                {dayOfWeek}
              </span>
              <span className="kh-date-box-day block font-display font-black text-xl leading-none text-white">
                {dayNumber}
              </span>
              <span className="kh-date-box-mon block text-[9px] font-mono uppercase text-neutral-400">
                {monthName}
              </span>
            </div>

            <div>
              {/* Unboxed Metadata: Source & New indicator */}
              <div className="kh-text-muted flex items-center gap-1.5 text-xs text-neutral-400">
                <span className="kh-text-secondary font-medium text-neutral-200">{event.sourceName}</span>
                {isNewlyDiscovered && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="kh-accent-text text-[#FF9000] font-semibold flex items-center gap-0.5">
                      <Sparkles className="w-3 h-3" />
                      <span>Neu</span>
                    </span>
                  </>
                )}
              </div>

              {/* Door Time & Price */}
              <div className="kh-text-muted flex items-center gap-2 text-xs font-mono text-neutral-400 mt-1">
                <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3 opacity-70" />
                  <span>{event.time}</span>
                </span>
                <span aria-hidden="true">·</span>
                <span className="kh-text-secondary text-neutral-200">{event.price}</span>
              </div>
            </div>
          </div>

          {/* Favorite Toggle */}
          <button
            onClick={e => {
              e.stopPropagation();
              onToggleFavorite();
            }}
            className={`p-2 rounded-lg border transition-all cursor-pointer ${
              isFavorite
                ? 'kh-btn-icon-active bg-[#FF9000]/20 border-[#FF9000] text-[#FF9000] shadow-[0_0_12px_rgba(255,144,0,0.38)]'
                : 'kh-btn-icon bg-black border-[#FF9000]/45 hover:border-[#FF9000] text-neutral-300 hover:text-[#FF9000] shadow-[0_0_8px_rgba(255,144,0,0.15)] hover:shadow-[0_0_14px_rgba(255,144,0,0.35)]'
            }`}
            title={isFavorite ? 'Aus Merkliste entfernen' : 'In Merkliste speichern'}
            aria-label="Merken"
          >
            <Bookmark className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} />
          </button>
        </div>

        {/* Title / Bands */}
        <h3
          onClick={onOpenDetails}
          className="kh-text-primary kh-card-hover-title font-display font-bold text-xl leading-tight text-white group-hover:text-[#FF9000] transition-colors cursor-pointer mb-2 line-clamp-2"
          title={event.title}
        >
          {event.title}
        </h3>

        {/* Venue & Location */}
        <div className="kh-text-secondary flex items-start gap-1.5 text-xs text-neutral-300 mb-3">
          <MapPin className="kh-accent-text w-3.5 h-3.5 text-[#FF9000] shrink-0 mt-0.5" />
          <span className="kh-text-primary font-semibold text-neutral-200">{event.venue}</span>
          <span className="kh-text-muted text-neutral-400">({event.city})</span>
        </div>

        {/* Description snippet if available */}
        {event.description && (
          <p className="kh-text-muted text-xs text-neutral-400 line-clamp-2 mb-4 leading-relaxed font-sans">
            {event.description}
          </p>
        )}

        {/* Unboxed Genre tags footer */}
        <div className="kh-card-divider mt-auto pt-3 border-t border-[#262626] flex items-center justify-between gap-2">
          <div className="kh-text-muted flex flex-wrap items-center gap-1.5 text-xs text-neutral-400">
            {event.genres.slice(0, 3).map((g, idx) => (
              <React.Fragment key={g}>
                {idx > 0 && <span aria-hidden="true" className="opacity-50">/</span>}
                <span className="kh-text-secondary text-neutral-300">{g}</span>
              </React.Fragment>
            ))}
          </div>

          {/* Quick Actions */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={e => {
                e.stopPropagation();
                onExportIcs();
              }}
              className="kh-btn-icon p-1.5 text-neutral-300 hover:text-[#FF9000] bg-black border border-[#FF9000]/45 hover:border-[#FF9000] shadow-[0_0_8px_rgba(255,144,0,0.15)] hover:shadow-[0_0_14px_rgba(255,144,0,0.38)] rounded-md transition-all cursor-pointer"
              title="In Kalender (.ics) exportieren"
              aria-label="Kalenderexport"
            >
              <Calendar className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={e => {
                e.stopPropagation();
                onOpenDetails();
              }}
              className="kh-btn-icon p-1.5 text-[#FF9000] hover:text-black bg-black hover:bg-[#FF9000] border border-[#FF9000]/60 hover:border-[#FF9000] shadow-[0_0_10px_rgba(255,144,0,0.2)] hover:shadow-[0_0_16px_rgba(255,144,0,0.48)] rounded-md transition-all cursor-pointer"
              title="Details anzeigen"
              aria-label="Details"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};
