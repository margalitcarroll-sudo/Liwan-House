import React, { useEffect, useState } from 'react';
import { Check, Share2 } from 'lucide-react';
import { FloorPlanInteractive } from './components/FloorPlanInteractive';
import { LiwanViewport } from './components/LiwanViewport';
import { MonographSections } from './components/MonographSections';
import {
  DEFAULT_LIWAN_CONFIG,
  LiwanConfig,
  PartId,
  decodeConfigFromSearch,
  encodeConfigToUrl,
} from './types/liwan';

export default function App() {
  const [config, setConfig] = useState<LiwanConfig>(() => {
    if (typeof window !== 'undefined') {
      return decodeConfigFromSearch(window.location.search);
    }
    return DEFAULT_LIWAN_CONFIG;
  });

  const [selectedPartId, setSelectedPartId] = useState<PartId | null>(null);
  const [copied, setCopied] = useState(false);

  // Keep URL query string synchronized so anyone who copies the browser URL shares the exact 3D house
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const nextUrl = encodeConfigToUrl(config);
      window.history.replaceState(null, '', nextUrl);
    } catch {
      // Ignore history errors in restricted sandboxes
    }
  }, [config]);

  const handleShareLink = async () => {
    const shareUrl = encodeConfigToUrl(config);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const temp = document.createElement('input');
        temp.value = shareUrl;
        document.body.appendChild(temp);
        temp.select();
        document.execCommand('copy');
        document.body.removeChild(temp);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2600);
    } catch {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2600);
    }
  };

  const handleReset = () => {
    setConfig(DEFAULT_LIWAN_CONFIG);
    setSelectedPartId(null);
  };

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#1A1917]">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-[#E2DDD3] bg-[#F8F7F4]/95">
        <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-8 px-6 py-3.5">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#top"
            className="font-display text-xl font-bold tracking-tight text-[#1A1917] whitespace-nowrap shrink-0"
          >
            בית הליוואן · אטלס תלת־ממדי
          </a>

          {/* Zone 2: 4 Clean Navigation Links */}
          <nav
            aria-label="ניווט ראשי"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#5E5A52]"
          >
            <a
              href="#model-studio"
              className="hover:text-[#1A1917] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              המודל והתוכנית
            </a>
            <a
              href="#what-is-liwan"
              className="hover:text-[#1A1917] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              מה זה ליוואן
            </a>
            <a
              href="#history-concept"
              className="hover:text-[#1A1917] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              היסטוריה וקונספט
            </a>
            <a
              href="#famous-sites"
              className="hover:text-[#1A1917] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              מקומות מפורסמים
            </a>
            <a
              href="#sources"
              className="hover:text-[#1A1917] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              מקורות
            </a>
          </nav>

          {/* Zone 3: 1 Primary Action Button (Shareable Link) */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={handleShareLink}
              className="inline-flex items-center gap-2 rounded-lg bg-[#1E3A5F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#162D4A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Share2 className="h-3.5 w-3.5" />}
              <span>{copied ? 'הקישור הועתק לשיתוף' : 'שתף קישור לדגם'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main id="top" className="mx-auto max-w-[1360px] px-6 pt-8 pb-16 space-y-16">
        {/* Hero Editorial Lead + Full 3D Viewport */}
        <section id="model-studio" className="scroll-mt-20 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
            <div className="max-w-3xl">
              <p className="text-xs font-medium text-[#8C6239]">
                אדריכלות מסורתית בלבנט · מבנה קמרונות ואבן גזית
              </p>
              <h1
                className="mt-1.5 text-3xl sm:text-4xl lg:text-5xl font-bold text-[#1A1917] leading-tight"
                style={{ textWrap: 'balance' }}
              >
                בית הליוואן הערבי המסורתי בתלת־ממד
              </h1>
              <p className="mt-2.5 text-base text-[#5E5A52] leading-relaxed">
                סובבו את המודל, פרקו את שכבות האבן והקמרונות הצולבים, שנו את מספר החדרים בתוכנית, בדקו את תנועת השמש והאוורור — והעתיקו קישור ישיר לשליחה לכל חבר או תלמיד.
              </p>
            </div>

            <div className="flex items-center gap-4 text-xs text-[#5E5A52] shrink-0 font-mono-num">
              <span>{config.storiesCount === 2 ? '2 קומות' : 'קומה 1'}</span>
              <span aria-hidden="true">·</span>
              <span>{config.roomsCount * config.storiesCount} חדרים</span>
              <span aria-hidden="true">·</span>
              <span>גובה קמרון {config.vaultHeight.toFixed(1)} מ׳</span>
              <span aria-hidden="true">·</span>
              <span>עובי קיר {Math.round(config.wallThickness * 100)} ס״מ</span>
            </div>
          </div>

          {/* 3D Interactive Viewport */}
          <LiwanViewport
            config={config}
            onChange={setConfig}
            selectedPartId={selectedPartId}
            onSelectPart={setSelectedPartId}
            onReset={handleReset}
          />
        </section>

        {/* Synchronized Interactive 2D Floor Plan & Parametric Controls */}
        <section id="floor-plan" className="scroll-mt-24">
          <FloorPlanInteractive
            config={config}
            onChange={setConfig}
            selectedPartId={selectedPartId}
            onSelectPart={setSelectedPartId}
          />
        </section>

        {/* Educational & Historical Monograph Sections */}
        <MonographSections />
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-[#E2DDD3] bg-[#EFECE6]/50">
        <div className="mx-auto flex max-w-[1360px] flex-col sm:flex-row items-center justify-between gap-4 px-6 py-6 text-xs text-[#5E5A52]">
          <span>אטלס תלת־ממדי לבית הליוואן המסורתי · אדריכלות, אקלים ומורשת בנויה</span>
          <button
            type="button"
            onClick={handleShareLink}
            className="font-semibold text-[#1E3A5F] hover:underline cursor-pointer"
          >
            {copied ? 'קישור למצב המודל הנוכחי הועתק' : 'העתק קישור ישיר לתצורה הנוכחית'}
          </button>
        </div>
      </footer>
    </div>
  );
}
