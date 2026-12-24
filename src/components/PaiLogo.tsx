import React from 'react';

interface PaiLogoProps {
  routeColor: string;
  compact?: boolean;
}

/** Custom geometric ไป + PAI TYPE wordmark tinted dynamically with active route color. */
export const PaiLogo: React.FC<PaiLogoProps> = ({ routeColor, compact = false }) => {
  return (
    <a
      href="#studio"
      className="group inline-flex items-center gap-2.5 select-none focus:outline-none"
      aria-label="PAI TYPE (ไป) home"
    >
      <span
        className="flex h-8 w-8 items-center justify-center rounded-lg border transition-transform duration-200 group-hover:scale-105"
        style={{
          borderColor: `${routeColor}4D`,
          backgroundColor: `${routeColor}14`,
        }}
      >
        <svg viewBox="0 0 36 36" className="h-5 w-5" fill="none" aria-hidden="true">
          {/* Geometric loopless ไป movement mark */}
          <path
            d="M7 27 C7 19 9 11 14 11 C17 11 17 15 17 19 L17 27 L27 27 L27 11"
            stroke={routeColor}
            strokeWidth="3.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="27" cy="6.5" r="2.1" fill={routeColor} />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span
          className="text-[13px] font-bold tracking-[0.14em] transition-colors"
          style={{ color: routeColor }}
        >
          PAI TYPE
        </span>
        {!compact && (
          <span
            className="mt-0.5 whitespace-nowrap font-mono text-[9px] tracking-[0.08em] opacity-70"
            style={{ color: routeColor }}
          >
            ไป · 1:1 THAILAND
          </span>
        )}
      </span>
    </a>
  );
};
