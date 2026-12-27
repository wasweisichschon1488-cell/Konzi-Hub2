import React, { useEffect, useState } from 'react';

interface KonziHubLogoProps {
  onClick: () => void;
}

type MorphStage = 'logo' | 'to-punk' | 'punk' | 'to-logo';

interface PunkVariant {
  id: string;
  topLine: string;
  bottomLine: string;
  small?: boolean;
}

const PUNK_VARIANTS: PunkVariant[] = [
  { id: 'classic', topLine: 'Besser als', bottomLine: 'Sex' },
  { id: 'liberty', topLine: 'Arschgaudi', bottomLine: 'rockt!' },
  { id: 'skull', topLine: 'Pups-', bottomLine: 'schnuppern!' },
  { id: 'chaotic', topLine: 'Durchfallsoße', bottomLine: 'Schlabbern!', small: true },
  { id: 'angry', topLine: 'Deutschrock', bottomLine: 'ist Scheiße!', small: true },
  { id: 'cyborg', topLine: 'KI ist die', bottomLine: 'Zukunft!' },
  { id: 'pogo', topLine: 'Pogo?', bottomLine: 'Logo!' },
  { id: 'pirate', topLine: 'Atombombe', bottomLine: 'Ahoi!' },
  { id: 'bandana', topLine: 'Was wir brauchen', bottomLine: 'ist ein neuer Krieg!', small: true },
];

const PunkAvatarSvg: React.FC<{ variantId: string; isActive: boolean }> = ({ variantId, isActive }) => {
  const pulse = isActive ? 'animate-mohawk-pulse' : '';
  const cls = 'w-11 h-10 shrink-0 overflow-visible drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]';

  switch (variantId) {
    case 'liberty':
      return (
        <svg viewBox="0 0 110 86" className={cls} fill="none">
          <g className={pulse}>
            <path d="M24 38 L4 18 L34 29 L25 3 L48 25 L55 1 L62 25 L85 3 L76 29 L106 18 L86 38 Z" fill="#FF9000" stroke="#FFA31A" strokeWidth="1.3" strokeLinejoin="round" />
          </g>
          <circle cx="55" cy="48" r="19" fill="#FFFFFF" stroke="#111" strokeWidth="2" />
          <circle cx="47" cy="44" r="3.2" fill="#111" />
          <circle cx="63" cy="44" r="3.2" fill="#111" />
          <path d="M44 53 C48 61, 62 61, 66 53 Z" fill="#111" />
          <path d="M51 56 C52 65, 59 65, 60 56 Z" fill="#FF4F7B" stroke="#111" strokeWidth="1.2" />
          <path d="M24 83 L36 65 L55 72 L74 65 L86 83 Z" fill="#111" stroke="#FFF" strokeWidth="1.8" strokeLinejoin="round" />
          <circle cx="42" cy="72" r="2" fill="#FF9000" />
          <circle cx="68" cy="72" r="2" fill="#FF9000" />
        </svg>
      );

    case 'skull':
      return (
        <svg viewBox="0 0 110 86" className={cls} fill="none">
          <path d="M22 76 L88 26 M22 26 L88 76" stroke="#FF9000" strokeWidth="7" strokeLinecap="round" opacity="0.85" />
          <g className={pulse}>
            <path d="M36 28 L26 8 L46 22 L55 1 L64 22 L84 8 L74 28 Z" fill="#FF9000" stroke="#FFA31A" strokeWidth="1.2" strokeLinejoin="round" />
          </g>
          <path d="M34 45 C34 26, 76 26, 76 45 C76 56, 68 62, 66 66 L66 73 L44 73 L44 66 C42 62, 34 56, 34 45 Z" fill="#FFFFFF" stroke="#111" strokeWidth="2.2" />
          <circle cx="46" cy="45" r="5.5" fill="#111" />
          <circle cx="64" cy="45" r="5.5" fill="#111" />
          <circle cx="46" cy="45" r="2" fill="#FF9000" />
          <circle cx="64" cy="45" r="2" fill="#FF9000" />
          <path d="M55 52 L51 58 L59 58 Z" fill="#111" />
          <circle cx="55" cy="60.5" r="2.8" stroke="#FF9000" strokeWidth="1.8" fill="none" />
          <path d="M49 66 L49 72 M55 66 L55 72 M61 66 L61 72" stroke="#111" strokeWidth="2" />
        </svg>
      );

    case 'chaotic':
      return (
        <svg viewBox="0 0 110 86" className={cls} fill="none">
          <g className={pulse}>
            <path d="M30 34 L12 10 L40 24 L38 2 L54 21 L66 1 L66 23 L90 7 L78 30 L98 28 L76 39 Z" fill="#FF9000" stroke="#FFA31A" strokeWidth="1.2" strokeLinejoin="round" />
          </g>
          <path d="M35 34 C35 28, 75 28, 75 34 L74 56 C74 66, 36 66, 36 56 Z" fill="#FFF" stroke="#111" strokeWidth="2" />
          <circle cx="46" cy="44" r="5.5" fill="#FFF" stroke="#111" strokeWidth="2" />
          <circle cx="64" cy="44" r="4" fill="#FFF" stroke="#111" strokeWidth="2" />
          <circle cx="47" cy="44" r="2" fill="#111" />
          <circle cx="63" cy="44" r="1.8" fill="#111" />
          <path d="M40 53 L70 53 L67 62 L43 62 Z" fill="#111" />
          <path d="M45 53 L47 57 L50 53 L53 57 L56 53 L59 57 L62 53 L65 57" stroke="#FFF" strokeWidth="1.6" />
          <path d="M24 83 L34 65 L76 65 L86 83 Z" fill="#111" stroke="#FFF" strokeWidth="1.8" />
          <path d="M40 69 L50 75" stroke="#FF9000" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );

    case 'angry':
      return (
        <svg viewBox="0 0 110 86" className={cls} fill="none">
          <g className={pulse}>
            <path d="M34 31 L20 12 L42 23 L52 2 L61 23 L82 9 L74 30 Z" fill="#FF9000" stroke="#FFA31A" strokeWidth="1.2" strokeLinejoin="round" />
          </g>
          <path d="M36 33 C36 27, 74 27, 74 33 L73 53 C73 63, 64 67, 55 67 C46 67, 37 63, 37 53 Z" fill="#FFF" stroke="#111" strokeWidth="2" />
          <path d="M41 39 L52 44 M69 39 L58 44" stroke="#111" strokeWidth="3" strokeLinecap="round" />
          <circle cx="47" cy="47" r="2.6" fill="#111" />
          <circle cx="63" cy="47" r="2.6" fill="#111" />
          <path d="M44 59 C49 54, 61 54, 66 59" stroke="#111" strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="88" cy="24" r="11" fill="#111" stroke="#FF9000" strokeWidth="2.4" />
          <path d="M83 19 L93 29 M93 19 L83 29" stroke="#FF9000" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M24 83 L34 65 L76 65 L86 83 Z" fill="#111" stroke="#FFF" strokeWidth="1.8" />
        </svg>
      );

    case 'cyborg':
      return (
        <svg viewBox="0 0 110 86" className={cls} fill="none">
          <g className={pulse}>
            <path d="M36 30 L26 8 L46 23 L55 1 L64 23 L84 8 L74 30 Z" fill="#FF9000" stroke="#FFA31A" strokeWidth="1.2" strokeLinejoin="round" />
            <line x1="77" y1="38" x2="94" y2="18" stroke="#FFA31A" strokeWidth="2.2" />
            <circle cx="95" cy="16" r="3.5" fill="#FF9000" />
          </g>
          <path d="M36 34 C36 27, 74 27, 74 34 L74 52 C74 62, 64 67, 55 67 C46 67, 36 62, 36 52 Z" fill="#D8DEE6" stroke="#111" strokeWidth="2" />
          <rect x="38" y="40" width="34" height="10" rx="3" fill="#111" stroke="#FF9000" strokeWidth="1.8" />
          <line x1="42" y1="45" x2="68" y2="45" stroke="#FF9000" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M46 58 L64 58" stroke="#111" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M22 83 L34 66 L76 66 L88 83 Z" fill="#1F242B" stroke="#FF9000" strokeWidth="1.8" />
        </svg>
      );

    case 'pogo':
      return (
        <svg viewBox="0 0 110 86" className={cls} fill="none">
          <g className={pulse}>
            <path d="M12 36 L26 40 M10 50 L24 50 M84 40 L98 34 M86 52 L100 54" stroke="#FF9000" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M43 24 L37 7 L51 19 L58 3 L62 20 L76 11 L68 27 Z" fill="#FF9000" stroke="#FFA31A" strokeWidth="1.2" strokeLinejoin="round" />
          </g>
          <circle cx="55" cy="34" r="11" fill="#FFF" stroke="#111" strokeWidth="2" />
          <path d="M49 32 L61 32 L59 37 L51 37 Z" fill="#111" />
          <path d="M42 46 L68 46 L64 66 L46 66 Z" fill="#111" stroke="#FFF" strokeWidth="1.8" />
          <path d="M42 49 L25 32" stroke="#111" strokeWidth="6" strokeLinecap="round" />
          <circle cx="24" cy="29" r="4.5" fill="#FF9000" stroke="#111" strokeWidth="1.6" />
          <path d="M68 49 L85 38" stroke="#111" strokeWidth="6" strokeLinecap="round" />
          <path d="M48 66 L36 81 M62 66 L75 79" stroke="#111" strokeWidth="6" strokeLinecap="round" />
          <path d="M31 82 L41 82 M70 80 L81 80" stroke="#FF9000" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      );

    case 'pirate':
      return (
        <svg viewBox="0 0 110 86" className={cls} fill="none">
          <g className={pulse}>
            <path d="M34 30 L18 12 L42 23 L52 1 L62 22 L84 9 L75 30 Z" fill="#FF9000" stroke="#FFA31A" strokeWidth="1.2" strokeLinejoin="round" />
          </g>
          <path d="M36 33 C36 27, 74 27, 74 33 L73 52 C73 62, 64 67, 55 67 C46 67, 37 62, 37 52 Z" fill="#FFF" stroke="#111" strokeWidth="2" />
          <line x1="36" y1="36" x2="74" y2="51" stroke="#111" strokeWidth="2.4" />
          <circle cx="46" cy="45" r="6" fill="#111" />
          <circle cx="64" cy="44" r="2.8" fill="#111" />
          <path d="M46 57 C52 62, 61 60, 65 55" stroke="#111" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M84 12 L77 25 L85 25 L80 39 L94 21 L86 21 Z" fill="#FF9000" stroke="#111" strokeWidth="1.2" />
          <path d="M24 83 L34 65 L76 65 L86 83 Z" fill="#111" stroke="#FFF" strokeWidth="1.8" />
        </svg>
      );

    case 'bandana':
      return (
        <svg viewBox="0 0 110 86" className={cls} fill="none">
          <g className={pulse}>
            <path d="M32 30 L15 11 L40 22 L38 2 L55 20 L70 2 L67 23 L90 10 L76 31 Z" fill="#FF9000" stroke="#FFA31A" strokeWidth="1.2" strokeLinejoin="round" />
          </g>
          <path d="M36 34 C36 28, 74 28, 74 34 L74 52 C74 62, 64 67, 55 67 C46 67, 36 62, 36 52 Z" fill="#FFF" stroke="#111" strokeWidth="2" />
          <path d="M37 40 L73 40 L72 48 L38 48 Z" fill="#111" />
          <path d="M42 42 L45 42 L43 46 L40 46 Z M60 42 L63 42 L61 46 L58 46 Z" fill="#FFF" opacity="0.8" />
          <path d="M36 55 L74 55 L71 67 L55 74 L39 67 Z" fill="#111" stroke="#FF9000" strokeWidth="1.4" />
          <path d="M43 60 L67 60 M46 65 L64 65" stroke="#FFF" strokeWidth="1.3" opacity="0.7" />
          <path d="M22 83 L34 68 L76 68 L88 83 Z" fill="#111" stroke="#FFF" strokeWidth="1.8" />
          <circle cx="38" cy="75" r="2" fill="#FF9000" />
          <circle cx="72" cy="75" r="2" fill="#FF9000" />
        </svg>
      );

    case 'classic':
    default:
      return (
        <svg viewBox="0 0 110 86" className={cls} fill="none" xmlns="http://www.w3.org/2000/svg">
          <g className={pulse}>
            <path
              d="M35 30 L18 14 L41 24 L31 4 L49 20 L49 1 L59 19 L70 3 L67 22 L86 11 L74 28 L93 25 L75 35 Z"
              fill="#FF9000"
              stroke="#FFA31A"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <path
              d="M39 26 L26 16 L43 24 M50 20 L51 6 L57 20 M66 23 L80 14 L71 27"
              stroke="#FFD180"
              strokeWidth="1.2"
              strokeLinecap="round"
              opacity="0.7"
            />
          </g>
          <path d="M36 33 C36 24, 74 24, 74 33 L73 43 L37 43 Z" fill="#1E1E1E" stroke="#3A3A3A" strokeWidth="1.5" />
          <circle cx="34" cy="48" r="4.5" fill="#EAEAEA" stroke="#111" strokeWidth="1.5" />
          <circle cx="33" cy="52.5" r="2.6" stroke="#FF9000" strokeWidth="1.6" fill="none" />
          <path d="M37 35 C37 30, 73 30, 73 35 L73 51 C73 59, 64 66, 55 66 C46 66, 37 59, 37 51 Z" fill="#FFFFFF" stroke="#111111" strokeWidth="1.8" />
          <path d="M38 41 L72 41 L70 49 C69 51, 61 51, 58 47 L55 44 L52 47 C49 51, 41 51, 40 49 Z" fill="#0B0B0B" />
          <path d="M42 43 L46 43 L43 47 L39 47 Z" fill="#FFFFFF" opacity="0.75" />
          <path d="M60 43 L64 43 L61 47 L57 47 Z" fill="#FFFFFF" opacity="0.75" />
          <path d="M55 47 L53 53 L56 54" stroke="#111111" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="57.5" cy="53.5" r="1.5" fill="#FF9000" />
          <path d="M47 58 C51 60.5, 59 60, 64 56.5" stroke="#111111" strokeWidth="2" strokeLinecap="round" />
          <path d="M22 83 L32 66 L44 64 L55 75 L66 64 L78 66 L88 83 Z" fill="#111111" stroke="#FFFFFF" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M35 66 L47 79 L39 81 Z" fill="#242424" stroke="#FF9000" strokeWidth="1.2" />
          <path d="M75 66 L63 79 L71 81 Z" fill="#242424" stroke="#FF9000" strokeWidth="1.2" />
          <circle cx="38" cy="70" r="1.8" fill="#FF9000" />
          <circle cx="42" cy="74" r="1.8" fill="#FFFFFF" />
          <circle cx="72" cy="70" r="1.8" fill="#FF9000" />
          <circle cx="68" cy="74" r="1.8" fill="#FFFFFF" />
        </svg>
      );
  }
};

export const KonziHubLogo: React.FC<KonziHubLogoProps> = ({ onClick }) => {
  const [stage, setStage] = useState<MorphStage>('logo');
  const [variantIdx, setVariantIdx] = useState<number>(() =>
    Math.floor(Math.random() * PUNK_VARIANTS.length)
  );

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;

    if (stage === 'logo') {
      timer = setTimeout(() => {
        setVariantIdx(prev => {
          if (PUNK_VARIANTS.length <= 1) return 0;
          let next = prev;
          while (next === prev) {
            next = Math.floor(Math.random() * PUNK_VARIANTS.length);
          }
          return next;
        });
        setStage('to-punk');
      }, 3400);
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
  const currentVariant = PUNK_VARIANTS[variantIdx] || PUNK_VARIANTS[0];

  return (
    <button
      onClick={onClick}
      className="relative text-left group cursor-pointer focus:outline-none flex items-center justify-center w-[158px] sm:w-[172px] h-11 select-none shrink-0"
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

      {/* Layer 2: Random Rotating Punker SVG + Slogan */}
      <span
        aria-hidden="true"
        className={`absolute inset-0 flex items-center justify-start transition-all duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
          isPunkVisible
            ? 'opacity-100 scale-100 blur-0 translate-y-0'
            : 'opacity-0 scale-50 blur-[4px] translate-y-2 pointer-events-none'
        }`}
      >
        <span className={`inline-flex items-center gap-1.5 min-w-0 ${stage === 'punk' ? 'animate-punk-bob' : ''}`}>
          <PunkAvatarSvg variantId={currentVariant.id} isActive={stage === 'punk'} />

          {/* Compact two-line slogan */}
          <span className="font-display font-black uppercase tracking-wide leading-[1.02] flex flex-col whitespace-nowrap">
            <span
              className={`kh-text-primary text-white ${
                currentVariant.small ? 'text-[10px] sm:text-[11px]' : 'text-[11px] sm:text-xs'
              }`}
            >
              {currentVariant.topLine}
            </span>
            <span
              className={`kh-accent-text text-[#FF9000] leading-none ${
                currentVariant.small ? 'text-[11.5px] sm:text-[12.5px]' : 'text-sm sm:text-[15px]'
              }`}
            >
              {currentVariant.bottomLine}
            </span>
          </span>
        </span>
      </span>
    </button>
  );
};
