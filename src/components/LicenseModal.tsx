import React, { useEffect } from 'react';
import { Lock, ShieldCheck, X } from 'lucide-react';
import type { UIStrings } from '../data/i18n';

interface LicenseModalProps {
  open: boolean;
  triggeredBySvg: boolean;
  routeColor: string;
  onClose: () => void;
  onExportPngFallback?: () => void;
  t: UIStrings;
}

export const LicenseModal: React.FC<LicenseModalProps> = ({
  open,
  triggeredBySvg,
  routeColor,
  onClose,
  onExportPngFallback,
  t,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t.license.title}
    >
      <div
        className="pai-modal-in w-full max-w-[540px] overflow-hidden rounded-2xl border border-white/15 bg-[#101814] text-[#F4F5F0] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-white/10 px-6 py-5">
          <div>
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[9.5px] font-medium tracking-[0.1em]"
              style={{
                backgroundColor: `${routeColor}1F`,
                color: routeColor,
              }}
            >
              {triggeredBySvg ? <Lock className="h-3 w-3" /> : <ShieldCheck className="h-3 w-3" />}
              {t.license.badge}
            </span>
            <h2 className="mt-2.5 text-xl font-semibold tracking-tight">{t.license.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/15 text-white/70 transition hover:bg-white/10 hover:text-white"
            aria-label={t.license.close}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 px-6 py-5 text-sm leading-relaxed text-white/80">
          <div className="rounded-xl border border-white/10 bg-white/[0.04] p-4 font-medium text-white">
            All Rights Reserved — Free for Personal &amp; Non-Commercial Social Use. Commercial,
            Print, and Brand Licensing available on request.
          </div>

          {triggeredBySvg && (
            <div
              className="rounded-xl border p-3.5 text-xs leading-relaxed"
              style={{
                borderColor: `${routeColor}44`,
                backgroundColor: `${routeColor}12`,
                color: '#F4F5F0',
              }}
            >
              <strong style={{ color: routeColor }}>SVG Vector Export Locked (V1):</strong>{' '}
              {t.license.svgNote}
            </div>
          )}

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-white/55">
              {t.license.commercialTitle}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-white/70">
              {t.license.commercialBody}
            </p>
          </div>

          <div className="border-t border-white/10 pt-4">
            <h3 className="font-mono text-[10px] uppercase tracking-[0.1em] text-white/45">
              {t.license.attributionTitle}
            </h3>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[10.5px]">
              <a
                href="https://www.openstreetmap.org/copyright"
                target="_blank"
                rel="noopener noreferrer"
                className="underline-offset-4 hover:underline"
                style={{ color: routeColor }}
              >
                © OpenStreetMap contributors (ODbL)
              </a>
              <a
                href="https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9"
                target="_blank"
                rel="noopener noreferrer"
                className="underline-offset-4 hover:underline"
                style={{ color: routeColor }}
              >
                Esri World Imagery
              </a>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-white/10 px-6 py-4">
          {triggeredBySvg && onExportPngFallback && (
            <button
              type="button"
              onClick={() => {
                onExportPngFallback();
                onClose();
              }}
              className="cursor-pointer rounded-full px-4 py-2 text-xs font-semibold text-[#111613] transition hover:opacity-90"
              style={{ backgroundColor: routeColor }}
            >
              {t.license.continuePng}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-full border border-white/20 px-4 py-2 text-xs font-medium text-white transition hover:bg-white/10"
          >
            {t.license.close}
          </button>
        </div>
      </div>
    </div>
  );
};
