'use client';

/**
 * Temporary New Year 2027 celebration logo for the top header.
 * Owner approved 2026-12-31. Manual switch only: stays until owner
 * says to restore the plain logo (no date auto-revert).
 * Pure SVG/CSS, no image or library, so slow connections are unaffected.
 * Fixed height (h-7) matches the existing text-xl header logo, so the
 * header does not grow or shift on mobile or desktop.
 * Movement: character sits on F, jumps letter by letter across
 * F-r-i-a-n-z-o, jumps back to F and says Hi. Runs once, about
 * 4 seconds, then stops. Reduced-motion users see no movement.
 * Character is a small boy, yellow party hat, blue shirt.
 */
const SHOW_CELEBRATION_LOGO = true;

export default function NewYear2027Logo() {
  if (!SHOW_CELEBRATION_LOGO) {
    return <span className="text-xl font-bold tracking-tight text-blue-600">Frianzo</span>;
  }

  return (
    <span
      className="relative inline-flex h-7 shrink-0 items-end whitespace-nowrap leading-none"
      role="img"
      aria-label="Frianzo Happy New Year 2027"
    >
      <style>{`
        .ny-arm{transform-box:fill-box;transform-origin:bottom left;animation:ny-wave .8s ease-in-out 5}
        .ny-jump{animation:ny-jump 4s ease-in-out 1 forwards;will-change:transform}
        .ny-hi{opacity:0;animation:ny-hi 2.4s ease-in-out 3.5s 1 forwards}
        .ny-dot{animation:ny-dot 1s ease-in-out 4}
        @keyframes ny-wave{0%,100%{transform:rotate(0deg)}50%{transform:rotate(-28deg)}}
        @keyframes ny-jump{
          0%,10%{transform:translate(0,0)}
          15%{transform:translate(6px,-7px)}20%{transform:translate(11px,0)}
          25%{transform:translate(14px,-7px)}30%{transform:translate(17px,0)}
          35%{transform:translate(21px,-7px)}40%{transform:translate(25px,0)}
          45%{transform:translate(31px,-7px)}50%{transform:translate(36px,0)}
          55%{transform:translate(42px,-7px)}60%{transform:translate(47px,0)}
          65%{transform:translate(52px,-7px)}70%{transform:translate(57px,0)}
          80%{transform:translate(28px,-12px)}90%,100%{transform:translate(0,0)}
        }
        @keyframes ny-hi{0%{opacity:0;transform:translateY(2px)}15%,80%{opacity:1;transform:translateY(0)}100%{opacity:0}}
        @keyframes ny-dot{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.4;transform:scale(1.6)}}
        @media (prefers-reduced-motion:reduce){.ny-arm,.ny-jump,.ny-hi,.ny-dot{animation:none}.ny-hi{display:none}}
      `}</style>

      {/* Confetti sparkles */}
      <span aria-hidden="true" className="ny-dot pointer-events-none absolute -top-1 left-8 h-1 w-1 rounded-full bg-amber-400" />
      <span aria-hidden="true" className="ny-dot pointer-events-none absolute -top-0.5 right-6 h-1 w-1 rounded-full bg-pink-500" />
      <span aria-hidden="true" className="ny-dot pointer-events-none absolute top-1 right-1 h-1 w-1 rounded-full bg-emerald-400" />

      <span className="relative text-xl font-bold tracking-tight text-blue-600">
        {/* Hi bubble, shown when the character lands back on the F */}
        <span
          aria-hidden="true"
          className="ny-hi pointer-events-none absolute -top-[13px] left-[19px] rounded-full bg-white px-1 py-px text-[9px] font-extrabold leading-none text-blue-600 shadow"
        >
          Hi!
        </span>
        {/* Cute boy character: sits on F, jumps across the letters, back to F */}
        <span aria-hidden="true" className="ny-jump pointer-events-none absolute -top-[10px] left-[1px] block h-[18px] w-[18px]">
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          width={18}
          height={18}
          className="block h-[18px] w-[18px]"
        >
          <g>
            {/* Party hat */}
            <path d="M12 1 L15 7 L9 7 Z" fill="#f59e0b" />
            <circle cx="12" cy="1.6" r="1.4" fill="#ec4899" />
            {/* Head */}
            <circle cx="12" cy="11" r="5" fill="#fde68a" />
            <circle cx="10.2" cy="10.6" r="0.8" fill="#1e293b" />
            <circle cx="13.8" cy="10.6" r="0.8" fill="#1e293b" />
            <path d="M10 13.2 Q12 14.8 14 13.2" stroke="#1e293b" strokeWidth="0.9" fill="none" strokeLinecap="round" />
            <circle cx="8.6" cy="12.4" r="1" fill="#fda4af" opacity="0.8" />
            <circle cx="15.4" cy="12.4" r="1" fill="#fda4af" opacity="0.8" />
            {/* Body */}
            <path d="M8 21 Q8 16 12 16 Q16 16 16 21 Z" fill="#2563eb" />
            {/* Waving arm */}
            <g className="ny-arm">
              <path d="M15.5 17.5 L20 13" stroke="#fde68a" strokeWidth="2.2" strokeLinecap="round" />
              <circle cx="20.4" cy="12.6" r="1.5" fill="#fde68a" />
            </g>
            {/* Other arm */}
            <path d="M8.5 17.5 L5 20" stroke="#fde68a" strokeWidth="2.2" strokeLinecap="round" />
          </g>
        </svg>
        </span>
        Frianzo
      </span>

      <span aria-hidden="true" className="ml-1 pb-[13px] text-[10px] font-extrabold tracking-tight">
        <span className="text-amber-500">2</span>
        <span className="text-blue-500">0</span>
        <span className="text-pink-500">2</span>
        <span className="text-emerald-500">7</span>
      </span>
    </span>
  );
}
