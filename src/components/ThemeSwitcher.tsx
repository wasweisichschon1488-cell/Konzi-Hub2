import React from 'react';
import { Flame, Monitor, Terminal } from 'lucide-react';
import { AppTheme } from '../utils/storage';

interface ThemeSwitcherProps {
  theme: AppTheme;
  onSelectTheme: (theme: AppTheme) => void;
}

const THEMES: { id: AppTheme; label: string; shortLabel: string; description: string }[] = [
  { id: 'konzihub', label: 'Konzi-Hub', shortLabel: 'Konzi-Hub', description: 'Original Dark & Orange' },
  { id: 'win98', label: 'Windows 98', shortLabel: 'Win 98', description: 'Retro Desktop 1998' },
  { id: 'hellokitty', label: 'Hello Kitty', shortLabel: 'Hello Kitty', description: 'Süß, bunt & knallig' },
  { id: 'winxp', label: 'Windows XP', shortLabel: 'Win XP', description: 'Luna Blau & Bliss Wiese' },
  { id: 'matrix', label: 'Matrix', shortLabel: 'Matrix', description: 'Grüner Code auf Schwarz' },
  { id: 'punk80s', label: '80s Punk', shortLabel: '80s Punk', description: 'Fanzine, Neon & Anarchie' },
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

export const WinXpLogoSvg: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M2 5.5C5 3.5 8 4 11.5 5.8V11.5C8 9.8 5 9.2 2 11V5.5Z" fill="#F1511B" />
    <path d="M12.5 6.2C16 8 19 8.2 22 6.2V11.8C19 13.7 16 13.5 12.5 11.8V6.2Z" fill="#80CC28" />
    <path d="M2 12.5C5 10.7 8 11.2 11.5 13V18.8C8 17 5 16.5 2 18.2V12.5Z" fill="#00ADEF" />
    <path d="M12.5 13.4C16 15.2 19 15.5 22 13.5V19C19 21 16 20.8 12.5 19V13.4Z" fill="#FBBC09" />
  </svg>
);

export const AnarchySvg: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="9" stroke="#FF007F" strokeWidth="2.2" />
    <path d="M7.5 19.5L12 3.5L16.5 19.5" stroke="#FFE600" strokeWidth="2.3" strokeLinecap="square" strokeLinejoin="miter" />
    <path d="M4.5 14L19.5 12.5" stroke="#FFE600" strokeWidth="2.2" strokeLinecap="square" />
  </svg>
);

export const ThemeSwitcher: React.FC<ThemeSwitcherProps> = ({ theme, onSelectTheme }) => {
  const currentIdx = THEMES.findIndex(t => t.id === theme);
  const currentTheme = THEMES[currentIdx] || THEMES[0];
  const nextTheme = THEMES[(currentIdx + 1) % THEMES.length];

  const handleCycleTheme = () => {
    onSelectTheme(nextTheme.id);
  };

  const renderIcon = (id: AppTheme, compact = false, active = false) => {
    if (id === 'win98') return compact ? <Monitor className="w-3 h-3 shrink-0" /> : <Win98LogoSvg className="w-3.5 h-3.5 shrink-0" />;
    if (id === 'hellokitty') return <HelloKittyBowSvg className={compact ? 'w-3.5 h-2.5 shrink-0' : 'w-4 h-3 shrink-0'} />;
    if (id === 'winxp') return <WinXpLogoSvg className={compact ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0'} />;
    if (id === 'matrix') return <Terminal className={compact ? `w-3 h-3 shrink-0 ${active ? '' : 'text-[#00FF41]'}` : 'w-3.5 h-3.5 shrink-0'} />;
    if (id === 'punk80s') return <AnarchySvg className={compact ? 'w-3.5 h-3.5 shrink-0' : 'w-4 h-4 shrink-0'} />;
    return <Flame className={compact ? `w-3 h-3 shrink-0 ${active ? '' : 'text-[#FF9000]'}` : 'w-3.5 h-3.5 shrink-0 text-[#FF9000]'} />;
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
        {renderIcon(theme, false, true)}
        <span>Theme: {currentTheme.label}</span>
        <span className="opacity-70 font-normal hidden sm:inline">→ {nextTheme.shortLabel}</span>
      </button>

      {/* Quick Direct Select Buttons */}
      <div className="inline-flex flex-wrap items-center justify-center gap-1 kh-theme-pill-group" role="group" aria-label="Theme direkt wählen">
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
              {renderIcon(t.id, true, isActive)}
              <span>{t.shortLabel}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
