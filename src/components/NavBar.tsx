import React, { useEffect, useState } from 'react';
import { PaiLogo } from './PaiLogo';
import type { UILang, UIStrings } from '../data/i18n';
import { hexToRgba } from '../data/palettes';

interface NavBarProps {
  routeColor: string;
  terrainColor: string;
  lang: UILang;
  onToggleLang: () => void;
  onOpenLicense: () => void;
  t: UIStrings;
}

export const NavBar: React.FC<NavBarProps> = ({
  routeColor,
  terrainColor,
  lang,
  onToggleLang,
  onOpenLicense,
  t,
}) => {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 48);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header
      className="fixed inset-x-0 top-0 z-40 transition-all duration-300"
      style={{
        backgroundColor: scrolled ? hexToRgba(terrainColor, 0.84) : 'transparent',
        backdropFilter: scrolled ? 'blur(14px)' : 'none',
        borderBottom: scrolled ? `1px solid ${hexToRgba(routeColor, 0.12)}` : '1px solid transparent',
      }}
    >
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-4 sm:px-8">
        <PaiLogo routeColor={routeColor} />

        <nav className="flex items-center gap-2 sm:gap-6" aria-label="Primary navigation">
          <a
            href="#studio"
            className="hidden text-[12px] font-medium tracking-[0.02em] opacity-75 transition hover:opacity-100 sm:inline-block"
            style={{ color: routeColor }}
          >
            {t.nav.studio}
          </a>
          <a
            href="#destinations"
            className="hidden text-[12px] font-medium tracking-[0.02em] opacity-75 transition hover:opacity-100 md:inline-block"
            style={{ color: routeColor }}
          >
            {t.nav.destinations}
          </a>
          <a
            href="#atlas"
            className="text-[12px] font-medium tracking-[0.02em] opacity-75 transition hover:opacity-100"
            style={{ color: routeColor }}
          >
            {t.nav.atlas}
          </a>
          <a
            href="#system"
            className="hidden text-[12px] font-medium tracking-[0.02em] opacity-75 transition hover:opacity-100 sm:inline-block"
            style={{ color: routeColor }}
          >
            {t.nav.system}
          </a>
          <button
            type="button"
            onClick={onOpenLicense}
            className="hidden cursor-pointer text-[12px] font-medium tracking-[0.02em] opacity-75 transition hover:opacity-100 sm:inline-block"
            style={{ color: routeColor }}
          >
            {t.nav.license}
          </button>

          <button
            type="button"
            onClick={onToggleLang}
            className="ml-1 cursor-pointer text-[11px] font-medium tracking-[0.06em] opacity-65 transition hover:opacity-100"
            style={{ color: routeColor }}
            aria-label="Toggle language"
          >
            <span className="whitespace-nowrap">{lang === 'en' ? 'TH' : 'EN'}</span>
          </button>
        </nav>
      </div>
    </header>
  );
};
