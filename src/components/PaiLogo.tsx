import React from 'react';

interface PaiLogoProps {
  routeColor: string;
}

/** Minimal unboxed organic ไป mark tinted dynamically with the active route color. */
export const PaiLogo: React.FC<PaiLogoProps> = ({ routeColor }) => {
  return (
    <a
      href="#studio"
      className="group inline-flex items-center select-none focus:outline-none"
      aria-label="ไป home"
    >
      <svg
        viewBox="0 0 88 46"
        className="h-[34px] w-auto overflow-visible transition-transform duration-200 group-hover:scale-[1.03]"
        fill="none"
        aria-hidden="true"
      >
        {/* ไ (sara ai maimalai): vertical stem rising with authentic left-pointing top flourish */}
        <path
          d="M21 39 C21 31 20.5 22 22 14.5 C23.2 9.5 27.5 6.8 30 7.2 C25.5 7.4 16.5 7.8 9.5 6.8"
          stroke={routeColor}
          strokeWidth="3.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* ป (po pla): curved U-bowl with tall rising ascender */}
        <path
          d="M42 18.5 C42 26 42.2 33.5 47 37.5 C52 41 61 40.5 65.5 36.2 C69.5 32.5 70 25.5 70 19.5 L70 5.5"
          stroke={routeColor}
          strokeWidth="3.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </a>
  );
};
