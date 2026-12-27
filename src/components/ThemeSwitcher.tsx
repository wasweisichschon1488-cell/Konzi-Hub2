import React from 'react';
import { Flame, Monitor } from 'lucide-react';
import { AppTheme } from '../utils/storage';

interface ThemeSwitcherProps {
  theme: AppTheme;
  onSelectTheme: (theme: AppTheme) => void;
}

const THEMES: { id: AppTheme; label: string; shortLabel: string; description: string }[] = [
  { id: 'konzihub', label: 'Konzi-Hub', shortLabel: 'Konzi-Hub', description: 'Original Dark & Orange' },
  { id: 'win98', label: 'Windows 98', shortLabel: 'Win 98', description: 'Retro Desktop 1998' },
  { id: 'hellokitty', label: 'Hello Kitty', shortLabel: 'Hello Kitty', description: 'Süß, bunt & knallig' },
];

export const HelloKittyBowSvg: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 36 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M17.5 11.5C13.5 5 5.5 2 3 7.5C1 12 2.5 19 8.5 19C12.5 19 15.5 15.5 17.5 13Z"
      fill="#FF1F5A"
      stroke="#7A0B2B"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    <path
      d="M18.5 11.5C22.5 5 30.5 2 33 7.5C35 12 33.5 19 27.5 19C23.5 19 20.5 15.5 18.5 13Z"
      fill="#FF1F5A"
      stroke="#7A0B2B"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    <circle cx="9.5" cy="11.5" r="2.2" fill="#FF85B3" />
    <circle cx="26.5" cy="11.5" r="2.2" fill="#FF85B3" />
    <circle cx="18" cy="12" r="4.8" fill="#FF1F5A" stroke="#7A0B2B" strokeWidth="2" />
    <circle cx="16.5" cy="10.5" r="1.4" fill="#FFD1E3" />
  </svg>
);

export const Win98LogoSvg: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect x="2" y="2" width="9" height="9" fill="#FF3B30" stroke="#000" strokeWidth="1" />
    <rect x="13" y="2" width="9" height="9" fill="#34C759" stroke="#000" strokeWidth="1" />
    <rect x="2" y="13" width="9" height="9" fill="#007AFF" stroke="#000" strokeWidth="1" />
    <rect x="13" y="13" width="9" height="9" fill="#FFCC00" stroke="#000" strokeWidth="1" />
  </svg>
);

export const ThemeSwitcher: React.FC<ThemeSwitcherProps> = ({ theme, onSelectTheme }) => {
  const currentIdx = THEMES.findIndex(t => t.id === theme);
  const currentTheme = THEMES[currentIdx] || THEMES[0];
  const nextTheme = THEMES[(currentIdx + 1) % THEMES.length];

  const handleCycleTheme = () => {
    onSelectTheme(nextTheme.id);
  };

  const renderIcon = (id: AppTheme) => {
    if (id === 'win98') return <Win98LogoSvg className="w-3.5 h-3.5 shrink-0" />;
    if (id === 'hellokitty') return <HelloKittyBowSvg className="w-4 h-3 shrink-0" />;
    return <Flame className="w-3.5 h-3.5 shrink-0 text-[#FF9000]" />;
  };

  return (
    <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2">
      {/* Main 1-Click Cycle Button */}
      <button
        type="button"
        onClick={handleCycleTheme}
        className="kh-theme-cycle-btn inline-flex items-center gap-2 px-3 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer transition-all"
        title={`Zum nächsten Theme wechseln: ${nextTheme.label}`}
      >
        {renderIcon(theme)}
        <span>Theme: {currentTheme.label}</span>
        <span className="opacity-70 font-normal hidden sm:inline">→ {nextTheme.shortLabel}</span>
      </button>

      {/* Quick Direct Select Buttons */}
      <div className="inline-flex items-center gap-1 kh-theme-pill-group" role="group" aria-label="Theme direkt wählen">
        {THEMES.map(t => {
          const isActive = t.id === theme;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onSelectTheme(t.id)}
              aria-pressed={isActive}
              title={`${t.label} – ${t.description}`}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-all ${
                isActive ? 'kh-theme-opt-active' : 'kh-theme-opt'
              }`}
            >
              {t.id === 'win98' ? (
                <Monitor className="w-3 h-3 shrink-0" />
              ) : t.id === 'hellokitty' ? (
                <HelloKittyBowSvg className="w-3.5 h-2.5 shrink-0" />
              ) : (
                <Flame className="w-3 h-3 shrink-0" />
              )}
              <span>{t.shortLabel}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
