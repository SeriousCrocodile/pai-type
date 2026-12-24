import React from 'react';
import { PaiLogo } from './PaiLogo';
import type { UIStrings } from '../data/i18n';
import { hexToRgba, isLightHex } from '../data/palettes';

interface FooterProps {
  routeColor: string;
  terrainColor: string;
  onOpenLicense: () => void;
  t: UIStrings;
}

export const Footer: React.FC<FooterProps> = ({ routeColor, terrainColor, onOpenLicense, t }) => {
  const light = isLightHex(terrainColor);
  const fg = light ? '#141816' : '#F4F5F0';

  return (
    <footer
      className="border-t px-4 py-14 sm:px-8"
      style={{
        backgroundColor: terrainColor,
        borderColor: hexToRgba(routeColor, 0.16),
        color: fg,
      }}
    >
      <div className="mx-auto flex max-w-[1440px] flex-col gap-8 md:flex-row md:items-end md:justify-between">
        <div className="space-y-3">
          <PaiLogo routeColor={routeColor} />
          <p className="max-w-md text-sm opacity-65">{t.footer.tagline}</p>
        </div>

        <div className="flex flex-col items-start gap-2.5 md:items-end">
          <div className="flex flex-wrap items-center gap-4 text-xs opacity-80">
            <a href="#studio" className="hover:opacity-100" style={{ color: routeColor }}>
              {t.nav.studio}
            </a>
            <a href="#destinations" className="hover:opacity-100" style={{ color: routeColor }}>
              {t.nav.destinations}
            </a>
            <a href="#atlas" className="hover:opacity-100" style={{ color: routeColor }}>
              {t.nav.atlas}
            </a>
            <a href="#system" className="hover:opacity-100" style={{ color: routeColor }}>
              {t.nav.system}
            </a>
            <button
              type="button"
              onClick={onOpenLicense}
              className="cursor-pointer hover:opacity-100"
              style={{ color: routeColor }}
            >
              {t.nav.license}
            </button>
          </div>
          <p className="font-mono text-[10px] opacity-55">{t.footer.rights}</p>
          <div className="flex flex-wrap gap-3 font-mono text-[10px] opacity-50">
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noopener noreferrer"
              className="underline-offset-4 hover:underline"
            >
              © OpenStreetMap contributors (ODbL)
            </a>
            <span>·</span>
            <a
              href="https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9"
              target="_blank"
              rel="noopener noreferrer"
              className="underline-offset-4 hover:underline"
            >
              Esri World Imagery
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
};
