import React, { useEffect, useState } from 'react';

interface KonziHubLogoProps {
  onClick: () => void;
}

type MorphStage = 'logo' | 'to-punk' | 'punk' | 'to-logo';

export const KonziHubLogo: React.FC<KonziHubLogoProps> = ({ onClick }) => {
  const [stage, setStage] = useState<MorphStage>('logo');

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;

    if (stage === 'logo') {
      timer = setTimeout(() => setStage('to-punk'), 3600);
    } else if (stage === 'to-punk') {
      timer = setTimeout(() => setStage('punk'), 520);
    } else if (stage === 'punk') {
      timer = setTimeout(() => setStage('to-logo'), 3000);
    } else {
      timer = setTimeout(() => setStage('logo'), 520);
    }

    return () => clearTimeout(timer);
  }, [stage]);

  const isPunkVisible = stage === 'to-punk' || stage === 'punk';
  const isTransitioning = stage === 'to-punk' || stage === 'to-logo';

  return (
    <button
      onClick={onClick}
      className="relative text-left group cursor-pointer focus:outline-none flex items-center justify-center w-[142px] sm:w-[152px] h-11 select-none"
      aria-label="Konzi-Hub Startseite"
      title="Konzi-Hub – Startseite"
    >
      {/* Subtle morph energy glow at peak mutation */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 rounded-xl transition-all duration-500 ${
          isTransitioning
            ? 'bg-[#FF9000]/25 blur-md scale-110 opacity-100'
            : 'bg-[#FF9000]/0 blur-sm scale-90 opacity-0'
        }`}
      />

      {/* Layer 1: Konzi-Hub Wordmark */}
      <span
        className={`absolute inset-0 flex items-center justify-start font-display font-black text-2xl sm:text-[26px] tracking-tight whitespace-nowrap transition-all duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
          isPunkVisible
            ? 'opacity-0 scale-50 blur-[4px] -translate-y-1 pointer-events-none'
            : 'opacity-100 scale-100 blur-0 translate-y-0'
        }`}
      >
        <span
          className={`kh-brand-title text-white group-hover:text-neutral-200 transition-all duration-500 ${
            isPunkVisible ? 'translate-x-5 scale-x-50' : 'translate-x-0 scale-x-100'
          }`}
        >
          Konzi
        </span>
        <span
          className={`kh-brand-badge relative ml-1 bg-[#FF9000] group-hover:bg-[#FFA31A] text-black px-2 py-0.5 rounded-[5px] font-black tracking-tight leading-none transition-all duration-500 shadow-[0_0_10px_rgba(255,144,0,0.3)] ${
            isPunkVisible ? '-translate-x-6 -translate-y-2 scale-y-150 scale-x-75' : 'translate-x-0 translate-y-0 scale-100'
          }`}
        >
          Hub
          {/* Cute red bow shown only in Hello Kitty theme */}
          <svg
            viewBox="0 0 36 24"
            fill="none"
            className="kh-kitty-accent w-6 h-4 absolute -top-2.5 -right-2.5 pointer-events-none drop-shadow-sm"
            aria-hidden="true"
          >
            <path d="M17.5 11.5C13.5 5 5.5 2 3 7.5C1 12 2.5 19 8.5 19C12.5 19 15.5 15.5 17.5 13Z" fill="#FF1F5A" stroke="#7A0B2B" strokeWidth="2" strokeLinejoin="round" />
            <path d="M18.5 11.5C22.5 5 30.5 2 33 7.5C35 12 33.5 19 27.5 19C23.5 19 20.5 15.5 18.5 13Z" fill="#FF1F5A" stroke="#7A0B2B" strokeWidth="2" strokeLinejoin="round" />
            <circle cx="9.5" cy="11.5" r="2.2" fill="#FF85B3" />
            <circle cx="26.5" cy="11.5" r="2.2" fill="#FF85B3" />
            <circle cx="18" cy="12" r="4.8" fill="#FF1F5A" stroke="#7A0B2B" strokeWidth="2" />
            <circle cx="16.5" cy="10.5" r="1.4" fill="#FFD1E3" />
          </svg>
        </span>
      </span>

      {/* Layer 2: Punker mit Irokesen SVG */}
      <span
        aria-hidden="true"
        className={`absolute inset-0 flex items-center justify-center transition-all duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
          isPunkVisible
            ? 'opacity-100 scale-100 blur-0 translate-y-0'
            : 'opacity-0 scale-50 blur-[4px] translate-y-2 pointer-events-none'
        }`}
      >
        <span className={`inline-flex items-center gap-1.5 ${stage === 'punk' ? 'animate-punk-bob' : ''}`}>
          <svg
            viewBox="0 0 110 86"
            className="w-12 h-11 overflow-visible drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            {/* Glowing Orange Mohawk Spikes (Irokese) */}
            <g className={stage === 'punk' ? 'animate-mohawk-pulse' : ''}>
              <path
                d="M35 30 L18 14 L41 24 L31 4 L49 20 L49 1 L59 19 L70 3 L67 22 L86 11 L74 28 L93 25 L75 35 Z"
                fill="#FF9000"
                stroke="#FFA31A"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
              {/* Inner spike highlights */}
              <path
                d="M39 26 L26 16 L43 24 M50 20 L51 6 L57 20 M66 23 L80 14 L71 27"
                stroke="#FFD180"
                strokeWidth="1.2"
                strokeLinecap="round"
                opacity="0.7"
              />
            </g>

            {/* Shaved sides / skull base */}
            <path
              d="M36 33 C36 24, 74 24, 74 33 L73 43 L37 43 Z"
              fill="#1E1E1E"
              stroke="#3A3A3A"
              strokeWidth="1.5"
            />

            {/* Ear + Safety Pin / Ring */}
            <circle cx="34" cy="48" r="4.5" fill="#EAEAEA" stroke="#111" strokeWidth="1.5" />
            <circle cx="33" cy="52.5" r="2.6" stroke="#FF9000" strokeWidth="1.6" fill="none" />

            {/* Punk Face Silhouette */}
            <path
              d="M37 35 C37 30, 73 30, 73 35 L73 51 C73 59, 64 66, 55 66 C46 66, 37 59, 37 51 Z"
              fill="#FFFFFF"
              stroke="#111111"
              strokeWidth="1.8"
            />

            {/* Iconic Dark Punk Shades */}
            <path
              d="M38 41 L72 41 L70 49 C69 51, 61 51, 58 47 L55 44 L52 47 C49 51, 41 51, 40 49 Z"
              fill="#0B0B0B"
            />
            {/* Cool white glare on shades */}
            <path d="M42 43 L46 43 L43 47 L39 47 Z" fill="#FFFFFF" opacity="0.75" />
            <path d="M60 43 L64 43 L61 47 L57 47 Z" fill="#FFFFFF" opacity="0.75" />

            {/* Nose & Piercing */}
            <path d="M55 47 L53 53 L56 54" stroke="#111111" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="57.5" cy="53.5" r="1.5" fill="#FF9000" />

            {/* Rebellious Smirk */}
            <path
              d="M47 58 C51 60.5, 59 60, 64 56.5"
              stroke="#111111"
              strokeWidth="2"
              strokeLinecap="round"
            />

            {/* Leather Biker Jacket Collar + Studs (Nieten) */}
            <path
              d="M22 83 L32 66 L44 64 L55 75 L66 64 L78 66 L88 83 Z"
              fill="#111111"
              stroke="#FFFFFF"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            {/* Lapels */}
            <path d="M35 66 L47 79 L39 81 Z" fill="#242424" stroke="#FF9000" strokeWidth="1.2" />
            <path d="M75 66 L63 79 L71 81 Z" fill="#242424" stroke="#FF9000" strokeWidth="1.2" />
            {/* Collar Studs */}
            <circle cx="38" cy="70" r="1.8" fill="#FF9000" />
            <circle cx="42" cy="74" r="1.8" fill="#FFFFFF" />
            <circle cx="72" cy="70" r="1.8" fill="#FF9000" />
            <circle cx="68" cy="74" r="1.8" fill="#FFFFFF" />
          </svg>

          {/* Compact side tag */}
          <span className="font-display font-black text-[11px] sm:text-xs uppercase tracking-wider leading-[1.05] flex flex-col whitespace-nowrap">
            <span className="kh-text-primary text-white">Besser als</span>
            <span className="kh-accent-text text-[#FF9000] text-sm sm:text-[15px] leading-none">Sex</span>
          </span>
        </span>
      </span>
    </button>
  );
};
