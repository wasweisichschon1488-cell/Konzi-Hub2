import React, { useState, useMemo } from 'react';
import {
  Search,
  Calendar,
  MapPin,
  Tag,
  LayoutGrid,
  List,
  X,
  Check,
  Globe,
  Building2,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
} from 'lucide-react';
import { ConcertSource } from '../types/concert';
import { formatLocalDateIso } from '../utils/cities';

export type DateFilterType = 'all' | 'today' | 'tomorrow' | 'weekend' | 'week' | 'month' | 'custom';

interface FilterBarProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  excludedVenues: string[];
  onToggleExcludedVenue: (venue: string) => void;
  onEnableAllVenues: () => void;
  onDisableAllVenues: () => void;
  selectedGenre: string;
  onSelectGenre: (genre: string) => void;
  excludedSources: string[];
  onToggleExcludedSource: (sourceId: string) => void;
  onEnableAllSources: () => void;
  onDisableAllSources: () => void;
  sources: ConcertSource[];
  dateFilter: DateFilterType;
  onSelectDateFilter: (f: DateFilterType) => void;
  customDate: string;
  onSelectCustomDate: (d: string) => void;
  eventDateCounts?: Record<string, number>;
  selectedCity: string;
  onSelectCity: (city: string) => void;
  citiesList: { city: string; count: number }[];
  viewMode: 'grid' | 'list';
  onToggleViewMode: (mode: 'grid' | 'list') => void;
  sortBy: 'date-asc' | 'date-desc' | 'newest';
  onSelectSortBy: (sort: 'date-asc' | 'date-desc' | 'newest') => void;
  venuesWithCounts: { venue: string; count: number }[];
  totalFiltered: number;
  onResetFilters: () => void;
}

const POPULAR_GENRES = [
  'Alle',
  'Punk',
  'Hardcore',
  'Crust / D-Beat',
  'Grindcore',
  'Oi! / Streetpunk',
  'Metal',
  'Post-Punk',
  'Doom / Sludge',
  'Emo / Screamo',
  'Ska-Punk',
  'DIY / Soli',
];

const MONTH_NAMES_DE = [
  'Januar',
  'Februar',
  'März',
  'April',
  'Mai',
  'Juni',
  'Juli',
  'August',
  'September',
  'Oktober',
  'November',
  'Dezember',
];

const WEEKDAYS_DE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

function parseIsoMonthYear(isoDate: string): { year: number; month: number } {
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (match) {
    return { year: parseInt(match[1], 10), month: parseInt(match[2], 10) - 1 };
  }
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() };
}

function formatGermanShortDate(isoDate: string): string {
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return isoDate;
  return `${match[3]}.${match[2]}.${match[1]}`;
}

export const FilterBar: React.FC<FilterBarProps> = ({
  searchQuery,
  onSearchChange,
  excludedVenues,
  onToggleExcludedVenue,
  onEnableAllVenues,
  onDisableAllVenues,
  selectedGenre,
  onSelectGenre,
  excludedSources,
  onToggleExcludedSource,
  onEnableAllSources,
  onDisableAllSources,
  sources,
  dateFilter,
  onSelectDateFilter,
  customDate,
  onSelectCustomDate,
  eventDateCounts = {},
  selectedCity,
  onSelectCity,
  citiesList,
  viewMode,
  onToggleViewMode,
  sortBy,
  onSelectSortBy,
  venuesWithCounts,
  totalFiltered,
  onResetFilters,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isGenreOpen, setIsGenreOpen] = useState(false);
  const [isSourcesOpen, setIsSourcesOpen] = useState(false);
  const [isVenuesOpen, setIsVenuesOpen] = useState(false);
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState<{ year: number; month: number }>(() =>
    parseIsoMonthYear(customDate)
  );
  const [showAllVenues, setShowAllVenues] = useState(false);
  const [venueFilterText, setVenueFilterText] = useState('');

  const todayIso = useMemo(() => formatLocalDateIso(new Date()), []);

  const calendarCells = useMemo(() => {
    const { year, month } = calendarMonth;
    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const leadingEmpty = (firstDay.getDay() + 6) % 7; // Monday = 0 ... Sunday = 6

    const cells: Array<{ day: number | null; iso: string | null }> = [];
    for (let i = 0; i < leadingEmpty; i++) {
      cells.push({ day: null, iso: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = formatLocalDateIso(new Date(year, month, d));
      cells.push({ day: d, iso });
    }
    return cells;
  }, [calendarMonth]);

  const handleShiftMonth = (delta: number) => {
    setCalendarMonth(prev => {
      const shifted = new Date(prev.year, prev.month + delta, 1);
      return { year: shifted.getFullYear(), month: shifted.getMonth() };
    });
  };

  const excludedVenueSet = useMemo(
    () => new Set(excludedVenues.map(v => v.toLowerCase())),
    [excludedVenues]
  );

  const visibleVenues = useMemo(() => {
    const q = venueFilterText.trim().toLowerCase();
    const filtered = q
      ? venuesWithCounts.filter(v => v.venue.toLowerCase().includes(q))
      : venuesWithCounts;

    if (q || showAllVenues) return filtered;

    // Show top 16 venues + ensure any deactivated venue remains visible to re-enable with 1 click
    const top = filtered.slice(0, 16);
    const topSet = new Set(top.map(v => v.venue.toLowerCase()));
    const extraExcluded = filtered.filter(
      v => excludedVenueSet.has(v.venue.toLowerCase()) && !topSet.has(v.venue.toLowerCase())
    );
    return [...extraExcluded, ...top];
  }, [venuesWithCounts, venueFilterText, showAllVenues, excludedVenueSet]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    excludedVenues.length > 0 ||
    selectedGenre !== 'Alle' ||
    excludedSources.length > 0 ||
    dateFilter !== 'all' ||
    selectedCity !== 'all';

  const activeSummaryParts: string[] = [];
  if (selectedCity !== 'all') activeSummaryParts.push(selectedCity);
  if (selectedGenre !== 'Alle') activeSummaryParts.push(selectedGenre);
  if (excludedSources.length > 0) activeSummaryParts.push(`${excludedSources.length} Quellen aus`);
  if (excludedVenues.length > 0) activeSummaryParts.push(`${excludedVenues.length} Orte aus`);
  if (dateFilter !== 'all') activeSummaryParts.push(dateFilter === 'custom' && customDate ? customDate : dateFilter);
  if (searchQuery.trim()) activeSummaryParts.push(`"${searchQuery.trim()}"`);

  // Top cities for 1-click switching
  const quickCities = citiesList.slice(0, 7);

  return (
    <div className="kh-panel bg-[#151515] border border-[#FF9000]/45 rounded-xl mb-6 overflow-hidden shadow-[0_0_14px_rgba(255,144,0,0.12)]">
      {/* Compact Always-Visible Toggle Header */}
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
        className="kh-panel-header px-4 py-3 flex flex-wrap items-center justify-between gap-3 cursor-pointer select-none hover:bg-[#1b1b1b] transition-colors"
      >
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <div className="kh-text-primary flex items-center gap-2 font-bold text-white uppercase tracking-wide">
            <SlidersHorizontal className="kh-accent-text w-4 h-4 text-[#FF9000]" />
            <span>Suche, Filter &amp; Sortierung</span>
          </div>

          {activeSummaryParts.length > 0 && (
            <span className="kh-badge-count text-[11px] font-mono text-[#FF9000] bg-[#FF9000]/10 border border-[#FF9000]/30 px-2 py-0.5 rounded">
              {activeSummaryParts.join(' · ')}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 ml-auto text-xs">
          <span className="kh-text-muted text-neutral-400 font-mono hidden sm:inline">
            <strong className="kh-text-primary text-white">{totalFiltered}</strong> Konzerte
          </span>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                onResetFilters();
              }}
              className="kh-accent-text flex items-center gap-1 text-xs text-[#FF9000] hover:text-[#FFA31A] underline underline-offset-2 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Zurücksetzen</span>
            </button>
          )}

          <button
            type="button"
            onClick={e => {
              e.stopPropagation();
              setIsExpanded(prev => !prev);
            }}
            className="kh-btn-secondary flex items-center gap-1 px-2.5 py-1 rounded bg-black border border-[#FF9000]/60 hover:border-[#FF9000] text-neutral-100 hover:text-[#FF9000] font-semibold transition-all cursor-pointer shadow-[0_0_10px_rgba(255,144,0,0.2)] hover:shadow-[0_0_14px_rgba(255,144,0,0.4)]"
          >
            <span>{isExpanded ? 'Einklappen' : 'Aufklappen'}</span>
            {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Collapsible Body */}
      {isExpanded && (
        <div className="kh-panel-body p-4 pt-3 border-t border-[#242424] space-y-4">
          {/* 1. Main Search Row + Sort + View Mode */}
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            {/* Search Input */}
            <div className="relative flex-1">
              <Search className="kh-text-muted absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => onSearchChange(e.target.value)}
                placeholder="Band, Veranstaltungsort, Stadt, Straße, Soli-Zweck..."
                className="kh-input w-full pl-10 pr-9 py-2 bg-black border border-[#2e2e2e] rounded-lg text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-[#FF9000] transition-colors"
              />
              {searchQuery && (
                <button
                  onClick={() => onSearchChange('')}
                  className="kh-text-muted absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-white cursor-pointer"
                  aria-label="Suche leeren"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Sort & View Mode Toggle */}
            <div className="flex items-center gap-2 shrink-0 justify-end">
              <div className="kh-select-wrap flex items-center gap-1.5 bg-black px-2.5 py-1 rounded-lg border border-[#2e2e2e]">
                <ArrowUpDown className="kh-accent-text w-3.5 h-3.5 text-[#FF9000]" />
                <select
                  value={sortBy}
                  onChange={e => onSelectSortBy(e.target.value as 'date-asc' | 'date-desc' | 'newest')}
                  aria-label="Sortierung wählen"
                  className="text-xs bg-transparent text-white focus:outline-none cursor-pointer"
                >
                  <option value="date-asc" className="bg-[#1b1b1b] text-white">Nächste Termine zuerst</option>
                  <option value="date-desc" className="bg-[#1b1b1b] text-white">Spätere Termine zuerst</option>
                  <option value="newest" className="bg-[#1b1b1b] text-white">Zuletzt entdeckt (Neu!)</option>
                </select>
              </div>

              <div className="kh-select-wrap flex items-center gap-1 bg-black p-1 rounded-lg border border-[#2e2e2e]">
                <button
                  onClick={() => onToggleViewMode('grid')}
                  className={`p-1.5 rounded transition-colors cursor-pointer ${
                    viewMode === 'grid'
                      ? 'kh-btn-primary bg-[#FF9000] text-black'
                      : 'kh-text-muted text-neutral-400 hover:text-white'
                  }`}
                  title="Flyer-Rasteransicht"
                  aria-label="Rasteransicht"
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
                <button
                  onClick={() => onToggleViewMode('list')}
                  className={`p-1.5 rounded transition-colors cursor-pointer ${
                    viewMode === 'list'
                      ? 'kh-btn-primary bg-[#FF9000] text-black'
                      : 'kh-text-muted text-neutral-400 hover:text-white'
                  }`}
                  title="Konzert-Listenansicht"
                  aria-label="Listenansicht"
                >
                  <List className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* 2. City Switcher Row (Dropdown + Quick-Select Cities) */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="kh-text-secondary text-xs font-semibold text-neutral-300 flex items-center gap-1 mr-1">
              <Building2 className="kh-accent-text w-3.5 h-3.5 text-[#FF9000]" />
              <span>Stadt:</span>
            </span>

            {/* All Cities Dropdown */}
            <select
              value={selectedCity}
              onChange={e => onSelectCity(e.target.value)}
              aria-label="Alle Städte durchsuchen"
              className={`kh-input text-xs px-2.5 py-1.5 rounded-md border focus:outline-none focus:border-[#FF9000] cursor-pointer font-medium ${
                selectedCity !== 'all'
                  ? 'bg-black border-[#FF9000] text-[#FF9000]'
                  : 'bg-black border-[#2e2e2e] text-white'
              }`}
            >
              <option value="all" className="bg-[#1b1b1b] text-white">
                Alle Städte ({citiesList.length})
              </option>
              {citiesList.map(c => (
                <option key={c.city} value={c.city} className="bg-[#1b1b1b] text-white">
                  {c.city} ({c.count})
                </option>
              ))}
            </select>

            {/* Quick City Buttons */}
            <button
              onClick={() => onSelectCity('all')}
              className={`px-2.5 py-1 text-xs rounded-md font-medium border transition-all cursor-pointer whitespace-nowrap ${
                selectedCity === 'all'
                  ? 'kh-btn-primary bg-[#FF9000] border-[#FF9000] text-black font-bold shadow-[0_0_12px_rgba(255,144,0,0.45)]'
                  : 'kh-btn-secondary bg-black hover:bg-[#242424] text-neutral-200 border-[#FF9000]/40 hover:border-[#FF9000] shadow-[0_0_8px_rgba(255,144,0,0.12)]'
              }`}
            >
              Alle Regionen
            </button>

            {quickCities.map(c => (
              <button
                key={c.city}
                onClick={() => onSelectCity(selectedCity === c.city ? 'all' : c.city)}
                className={`px-2.5 py-1 text-xs rounded-md font-medium border transition-all cursor-pointer whitespace-nowrap ${
                  selectedCity.toLowerCase() === c.city.toLowerCase()
                    ? 'kh-btn-primary bg-[#FF9000] border-[#FF9000] text-black font-bold shadow-[0_0_12px_rgba(255,144,0,0.45)]'
                    : 'kh-btn-secondary bg-black hover:bg-[#242424] text-neutral-200 border-[#FF9000]/40 hover:border-[#FF9000] shadow-[0_0_8px_rgba(255,144,0,0.12)]'
                }`}
              >
                {c.city}
              </button>
            ))}
          </div>

          {/* 3. Date Segmented Controls + Clickable Kalender */}
          <div className="space-y-2.5 pt-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="kh-text-secondary text-xs font-semibold text-neutral-300 flex items-center gap-1 mr-2">
                <Calendar className="kh-accent-text w-3.5 h-3.5 text-[#FF9000]" />
                <span>Tag:</span>
              </span>

              {[
                { key: 'all', label: 'Alle Termine' },
                { key: 'today', label: 'Heute' },
                { key: 'tomorrow', label: 'Morgen' },
                { key: 'weekend', label: 'Dieses Wochenende' },
                { key: 'week', label: 'Nächste 7 Tage' },
                { key: 'month', label: 'Dieser Monat' },
              ].map(item => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    onSelectDateFilter(item.key as DateFilterType);
                    setIsCalendarOpen(false);
                  }}
                  className={`px-3 py-1 text-xs rounded-md font-medium border transition-all cursor-pointer whitespace-nowrap ${
                    dateFilter === item.key
                      ? 'kh-btn-primary bg-[#FF9000] border-[#FF9000] text-black font-bold shadow-[0_0_12px_rgba(255,144,0,0.45)]'
                      : 'kh-btn-secondary bg-black hover:bg-[#242424] text-neutral-200 border-[#FF9000]/40 hover:border-[#FF9000] shadow-[0_0_8px_rgba(255,144,0,0.12)]'
                  }`}
                >
                  {item.label}
                </button>
              ))}

              {/* Kalender Toggle Button */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setIsCalendarOpen(prev => {
                      const next = !prev;
                      if (next) {
                        setCalendarMonth(parseIsoMonthYear(customDate));
                      }
                      return next;
                    });
                  }}
                  aria-expanded={isCalendarOpen}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs rounded-md font-medium border transition-all cursor-pointer whitespace-nowrap ${
                    dateFilter === 'custom' && customDate
                      ? 'kh-btn-primary bg-[#FF9000] border-[#FF9000] text-black font-bold shadow-[0_0_12px_rgba(255,144,0,0.45)]'
                      : isCalendarOpen
                      ? 'kh-btn-primary bg-[#242424] border-[#FF9000] text-[#FF9000] font-bold shadow-[0_0_12px_rgba(255,144,0,0.3)]'
                      : 'kh-btn-secondary bg-black hover:bg-[#242424] text-neutral-200 border-[#FF9000]/40 hover:border-[#FF9000] shadow-[0_0_8px_rgba(255,144,0,0.12)]'
                  }`}
                  title="Klickbaren Kalender öffnen, um einen Tag auszuwählen"
                >
                  <Calendar className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {dateFilter === 'custom' && customDate
                      ? `Kalender (${formatGermanShortDate(customDate)})`
                      : 'Kalender'}
                  </span>
                  {isCalendarOpen ? (
                    <ChevronUp className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                  )}
                </button>

                {dateFilter === 'custom' && customDate && (
                  <button
                    type="button"
                    onClick={() => {
                      onSelectCustomDate('');
                      onSelectDateFilter('all');
                    }}
                    className="kh-btn-icon p-1 rounded-md bg-black border border-[#FF9000]/40 hover:border-[#FF9000] text-neutral-400 hover:text-[#FF9000] transition-colors cursor-pointer"
                    title="Datum-Auswahl aufheben"
                    aria-label="Datum-Auswahl aufheben"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Interactive Clickable Calendar Panel */}
            {isCalendarOpen && (
              <div className="kh-calendar-box bg-black border border-[#FF9000]/60 rounded-xl p-3.5 max-w-sm shadow-[0_0_20px_rgba(255,144,0,0.2)]">
                {/* Month / Year Navigation */}
                <div className="flex items-center justify-between gap-2 mb-3">
                  <button
                    type="button"
                    onClick={() => handleShiftMonth(-1)}
                    className="kh-btn-icon p-1.5 rounded-md bg-[#151515] hover:bg-[#242424] border border-[#2e2e2e] hover:border-[#FF9000] text-neutral-200 hover:text-[#FF9000] transition-colors cursor-pointer"
                    aria-label="Vorheriger Monat"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  <div className="flex items-center gap-2">
                    <span className="kh-text-primary text-sm font-bold text-white tracking-wide">
                      {MONTH_NAMES_DE[calendarMonth.month]} {calendarMonth.year}
                    </span>
                    <button
                      type="button"
                      onClick={() => setCalendarMonth(parseIsoMonthYear(todayIso))}
                      className="kh-btn-secondary text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#151515] hover:bg-[#242424] border border-[#FF9000]/40 text-[#FF9000] cursor-pointer transition-colors"
                      title="Zu aktuellem Monat springen"
                    >
                      Heute
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleShiftMonth(1)}
                    className="kh-btn-icon p-1.5 rounded-md bg-[#151515] hover:bg-[#242424] border border-[#2e2e2e] hover:border-[#FF9000] text-neutral-200 hover:text-[#FF9000] transition-colors cursor-pointer"
                    aria-label="Nächster Monat"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                {/* Weekday Headers */}
                <div className="grid grid-cols-7 gap-1 mb-1.5 text-center">
                  {WEEKDAYS_DE.map(wd => (
                    <div
                      key={wd}
                      className="kh-text-muted text-[10px] font-mono font-semibold uppercase text-neutral-500 py-0.5"
                    >
                      {wd}
                    </div>
                  ))}
                </div>

                {/* Clickable Day Grid */}
                <div className="grid grid-cols-7 gap-1">
                  {calendarCells.map((cell, idx) => {
                    if (!cell.day || !cell.iso) {
                      return <div key={`empty-${idx}`} className="h-9" />;
                    }

                    const iso = cell.iso;
                    const count = eventDateCounts[iso] || 0;
                    const isSelected = dateFilter === 'custom' && customDate === iso;
                    const isToday = iso === todayIso;

                    return (
                      <button
                        key={iso}
                        type="button"
                        onClick={() => {
                          onSelectCustomDate(iso);
                          onSelectDateFilter('custom');
                          setIsCalendarOpen(false);
                        }}
                        title={
                          count > 0
                            ? `${formatGermanShortDate(iso)} · ${count} ${count === 1 ? 'Konzert' : 'Konzerte'}`
                            : `${formatGermanShortDate(iso)} · Keine Termine gelistet`
                        }
                        className={`relative h-9 rounded-md text-xs border flex flex-col items-center justify-center transition-all cursor-pointer ${
                          isSelected
                            ? 'kh-cal-day-selected bg-[#FF9000] border-[#FF9000] text-black font-bold shadow-[0_0_12px_rgba(255,144,0,0.5)]'
                            : isToday
                            ? 'kh-cal-day-has-events bg-[#1a1a1a] border-[#FF9000]/80 text-[#FF9000] font-bold hover:bg-[#242424]'
                            : count > 0
                            ? 'kh-cal-day-has-events bg-[#151515] hover:bg-[#242424] border-[#FF9000]/35 hover:border-[#FF9000] text-white font-medium'
                            : 'kh-cal-day bg-[#0c0c0c] hover:bg-[#181818] border-[#222222] hover:border-[#FF9000]/40 text-neutral-500 hover:text-neutral-200'
                        }`}
                      >
                        <span className="leading-none">{cell.day}</span>
                        {count > 0 && (
                          <span
                            className={`kh-cal-dot mt-1 w-1.5 h-1.5 rounded-full ${
                              isSelected
                                ? 'bg-black'
                                : 'bg-[#FF9000] shadow-[0_0_6px_rgba(255,144,0,0.85)]'
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Calendar Legend & Close */}
                <div className="kh-card-divider mt-3 pt-2 border-t border-[#1f1f1f] flex items-center justify-between text-[11px] kh-text-muted text-neutral-400">
                  <span className="flex items-center gap-1.5">
                    <span className="kh-cal-dot w-2 h-2 rounded-full bg-[#FF9000] shadow-[0_0_6px_rgba(255,144,0,0.85)] inline-block" />
                    <span>Konzerte an diesem Tag</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsCalendarOpen(false)}
                    className="kh-accent-text text-neutral-400 hover:text-[#FF9000] underline underline-offset-2 cursor-pointer"
                  >
                    Schließen
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 4. Collapsible Genre Section */}
          <div className="kh-subpanel rounded-lg border border-[#2a2a2a] bg-black/50 overflow-hidden">
            <button
              type="button"
              onClick={() => setIsGenreOpen(prev => !prev)}
              aria-expanded={isGenreOpen}
              className="w-full px-3 py-2 flex items-center justify-between gap-2 text-xs hover:bg-black/5 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <Tag className="kh-accent-text w-3.5 h-3.5 text-[#FF9000]" />
                <span className="kh-text-primary font-semibold text-neutral-200">Genre</span>
                <span
                  className={`text-[11px] font-mono px-1.5 py-0.5 rounded ${
                    selectedGenre !== 'Alle'
                      ? 'kh-badge-count bg-[#FF9000]/20 text-[#FF9000] border border-[#FF9000]/40 font-bold'
                      : 'kh-text-muted text-neutral-400'
                  }`}
                >
                  {selectedGenre}
                </span>
              </div>
              <span className="kh-text-muted flex items-center gap-1 text-[11px] text-neutral-400">
                <span>{isGenreOpen ? 'Einklappen' : 'Auswählen'}</span>
                {isGenreOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </span>
            </button>

            {isGenreOpen && (
              <div className="kh-card-divider px-3 pb-3 pt-2 border-t border-[#242424] flex flex-wrap items-center gap-1.5">
                {POPULAR_GENRES.map(g => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => onSelectGenre(g)}
                    className={`px-2.5 py-1 text-xs rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      selectedGenre === g
                        ? 'kh-btn-primary bg-[#FF9000] text-black font-bold'
                        : 'kh-btn-secondary bg-black hover:bg-[#242424] text-neutral-400 hover:text-white border border-[#2e2e2e]'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 5. Collapsible Sources Multi-Toggle (All active by default, click to deactivate) */}
          <div className="kh-subpanel rounded-lg border border-[#2a2a2a] bg-black/50 overflow-hidden">
            <div
              onClick={() => setIsSourcesOpen(prev => !prev)}
              role="button"
              tabIndex={0}
              aria-expanded={isSourcesOpen}
              onKeyDown={e => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setIsSourcesOpen(prev => !prev);
                }
              }}
              className="w-full px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs hover:bg-black/5 transition-colors cursor-pointer select-none"
            >
              <div className="flex items-center gap-2">
                <Globe className="kh-accent-text w-3.5 h-3.5 text-[#FF9000]" />
                <span className="kh-text-primary font-semibold text-neutral-200">Quellen</span>
                <span
                  className={`text-[11px] font-mono px-1.5 py-0.5 rounded ${
                    excludedSources.length > 0
                      ? 'kh-badge-count bg-[#FF9000]/20 text-[#FF9000] border border-[#FF9000]/40 font-bold'
                      : 'kh-text-muted text-neutral-400'
                  }`}
                >
                  {sources.length - excludedSources.length}/{sources.length} aktiv
                </span>
              </div>

              <div className="flex items-center gap-3">
                {excludedSources.length > 0 && (
                  <button
                    type="button"
                    onClick={e => {
                      e.stopPropagation();
                      onEnableAllSources();
                    }}
                    className="kh-accent-text text-[11px] text-[#FF9000] hover:text-[#FFA31A] font-semibold underline underline-offset-2 cursor-pointer"
                  >
                    Alle aktivieren
                  </button>
                )}
                <span className="kh-text-muted flex items-center gap-1 text-[11px] text-neutral-400">
                  <span>{isSourcesOpen ? 'Einklappen' : 'Anpassen'}</span>
                  {isSourcesOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </span>
              </div>
            </div>

            {isSourcesOpen && (
              <div className="kh-card-divider px-3 pb-3 pt-2 border-t border-[#242424] space-y-2">
                <div className="kh-text-muted flex items-center justify-between text-[11px] text-neutral-400">
                  <span>Klicke auf eine Quelle zum Deaktivieren oder Aktivieren:</span>
                  {excludedSources.length < sources.length && (
                    <button
                      type="button"
                      onClick={onDisableAllSources}
                      className="kh-text-secondary text-neutral-400 hover:text-white underline underline-offset-2 cursor-pointer"
                    >
                      Alle abwählen
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {sources.map(src => {
                    const isActive = !excludedSources.includes(src.id);
                    return (
                      <button
                        key={src.id}
                        type="button"
                        onClick={() => onToggleExcludedSource(src.id)}
                        title={isActive ? `${src.name} deaktivieren` : `${src.name} wieder aktivieren`}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs border transition-all cursor-pointer ${
                          isActive
                            ? 'kh-btn-toggle-on bg-[#FF9000]/15 border-[#FF9000]/65 text-white hover:border-[#FF9000] shadow-[0_0_8px_rgba(255,144,0,0.16)]'
                            : 'kh-btn-toggle-off bg-black/60 border-[#262626] text-neutral-500 line-through hover:text-neutral-300 hover:border-neutral-600'
                        }`}
                      >
                        {isActive ? (
                          <Check className="kh-accent-text w-3 h-3 text-[#FF9000] shrink-0" />
                        ) : (
                          <X className="w-3 h-3 opacity-50 shrink-0" />
                        )}
                        <span className="font-medium">{src.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* 6. Collapsible Venues Multi-Toggle (All active by default, click to deactivate) */}
          <div className="kh-subpanel rounded-lg border border-[#2a2a2a] bg-black/50 overflow-hidden">
            <div
              onClick={() => setIsVenuesOpen(prev => !prev)}
              role="button"
              tabIndex={0}
              aria-expanded={isVenuesOpen}
              onKeyDown={e => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setIsVenuesOpen(prev => !prev);
                }
              }}
              className="w-full px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs hover:bg-black/5 transition-colors cursor-pointer select-none"
            >
              <div className="flex items-center gap-2">
                <MapPin className="kh-accent-text w-3.5 h-3.5 text-[#FF9000]" />
                <span className="kh-text-primary font-semibold text-neutral-200">Veranstaltungsorte</span>
                <span
                  className={`text-[11px] font-mono px-1.5 py-0.5 rounded ${
                    excludedVenues.length > 0
                      ? 'kh-badge-count bg-[#FF9000]/20 text-[#FF9000] border border-[#FF9000]/40 font-bold'
                      : 'kh-text-muted text-neutral-400'
                  }`}
                >
                  {venuesWithCounts.length - excludedVenues.length}/{venuesWithCounts.length} aktiv
                </span>
              </div>

              <div className="flex items-center gap-3">
                {excludedVenues.length > 0 && (
                  <button
                    type="button"
                    onClick={e => {
                      e.stopPropagation();
                      onEnableAllVenues();
                    }}
                    className="kh-accent-text text-[11px] text-[#FF9000] hover:text-[#FFA31A] font-semibold underline underline-offset-2 cursor-pointer"
                  >
                    Alle aktivieren
                  </button>
                )}
                <span className="kh-text-muted flex items-center gap-1 text-[11px] text-neutral-400">
                  <span>{isVenuesOpen ? 'Einklappen' : 'Anpassen'}</span>
                  {isVenuesOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </span>
              </div>
            </div>

            {isVenuesOpen && (
              <div className="kh-card-divider px-3 pb-3 pt-2 border-t border-[#242424] space-y-2.5">
                <div className="kh-text-muted flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span>Klicke auf einen Ort zum Aus- oder Einblenden:</span>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={venueFilterText}
                      onChange={e => setVenueFilterText(e.target.value)}
                      placeholder="Ort suchen..."
                      className="kh-input px-2.5 py-1 rounded bg-black border border-[#2e2e2e] focus:border-[#FF9000] outline-none text-xs text-white placeholder-neutral-500 w-36 sm:w-44"
                    />

                    {excludedVenues.length < venuesWithCounts.length && venuesWithCounts.length > 0 && (
                      <button
                        type="button"
                        onClick={onDisableAllVenues}
                        className="kh-text-secondary text-neutral-400 hover:text-white underline underline-offset-2 cursor-pointer"
                      >
                        Alle abwählen
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {visibleVenues.map(({ venue, count }) => {
                    const isActive = !excludedVenueSet.has(venue.toLowerCase());
                    return (
                      <button
                        key={venue}
                        type="button"
                        onClick={() => onToggleExcludedVenue(venue)}
                        title={isActive ? `${venue} ausblenden` : `${venue} wieder einblenden`}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs border transition-all cursor-pointer ${
                          isActive
                            ? 'kh-btn-toggle-on bg-[#FF9000]/15 border-[#FF9000]/55 text-white hover:border-[#FF9000] shadow-[0_0_8px_rgba(255,144,0,0.14)]'
                            : 'kh-btn-toggle-off bg-black/60 border-[#262626] text-neutral-500 line-through hover:text-neutral-300 hover:border-neutral-600'
                        }`}
                      >
                        {isActive ? (
                          <Check className="kh-accent-text w-3 h-3 text-[#FF9000] shrink-0" />
                        ) : (
                          <X className="w-3 h-3 opacity-50 shrink-0" />
                        )}
                        <span className="font-medium">{venue}</span>
                        <span className="text-[10px] font-mono opacity-75">({count})</span>
                      </button>
                    );
                  })}

                  {venuesWithCounts.length > 16 && !venueFilterText.trim() && (
                    <button
                      type="button"
                      onClick={() => setShowAllVenues(prev => !prev)}
                      className="kh-btn-secondary px-2.5 py-1 rounded-md text-xs font-semibold bg-black border border-dashed border-[#FF9000]/45 text-[#FF9000] hover:border-[#FF9000] transition-colors cursor-pointer"
                    >
                      {showAllVenues ? 'Weniger anzeigen' : `+ Alle ${venuesWithCounts.length} Orte anzeigen`}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Results Counter & Reset Filter */}
          <div className="flex items-center justify-end gap-3 text-xs pt-1">
            <span className="kh-text-muted text-neutral-400 font-mono">
              <strong className="kh-text-primary text-white">{totalFiltered}</strong> Konzerte gefunden
            </span>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                className="kh-accent-text flex items-center gap-1 text-xs text-[#FF9000] hover:text-[#FFA31A] underline underline-offset-2 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Filter zurücksetzen</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
