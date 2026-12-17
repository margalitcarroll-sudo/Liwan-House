import React, { useState } from 'react';
import {
  CONCEPT_PRINCIPLES,
  FAMOUS_SITES,
  HISTORY_TIMELINE,
  SOURCES_LIST,
} from '../data/liwanKnowledge';

export const MonographSections: React.FC = () => {
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});

  return (
    <div className="space-y-24">
      {/* SECTION 01: WHAT IS A LIWAN HOUSE? */}
      <section id="what-is-liwan" className="scroll-mt-24 border-t border-[#E2DDD3] pt-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5">
            <p className="text-xs font-medium text-[#8C6239]">01 · הגדרה ומהות אדריכלית</p>
            <h2
              className="mt-2 text-3xl lg:text-4xl font-bold text-[#1A1917] leading-tight"
              style={{ textWrap: 'balance' }}
            >
              מהו בית הליוואן?
            </h2>
            <p className="mt-3 text-sm text-[#5E5A52]">
              מן המילה הפרסית־ערבית <span className="font-semibold text-[#1A1917]">איוואן (إيوان)</span> · אולם סף מקורה הפתוח אל החצר והאוויר
            </p>
          </div>

          <div className="lg:col-span-7 space-y-5 text-base leading-relaxed text-[#2D2A25] max-w-prose">
            <p className="first-letter:text-5xl first-letter:font-display first-letter:font-bold first-letter:float-right first-letter:ml-3 first-letter:mt-1 first-letter:text-[#1E3A5F]">
              בית הליוואן הוא הטיפוס המובהק והנפוץ ביותר של הבית הערבי המסורתי בלבנט (ארץ ישראל, לבנון, סוריה וירדן). בלב המבנה ניצב ה<strong>ליוואן</strong> — אולם מרכזי מוארך ומקורה בקמרון אבן, הסגור משלושה צדדים ופתוח במלואו מצדו האחד אל החצר או אל הנוף באמצעות קשת רחבה או שלישיית קשתות מפורסמת.
            </p>
            <p>
              בניגוד לבית המודרני שבו מסדרון צר מוביל אל חדרים סגורים, הליוואן הוא <strong>מרחב החיים הראשי של הבית</strong>: חדר אוכל משפחתי, סלון אירוח מוצל בקיץ וציר תנועה מרכזי שמשני צדדיו (או משלושה עבריו) מסודרים באופן סימטרי חדרי השינה והאחסון הפרטיים.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-b border-[#E2DDD3] py-5">
              <div>
                <div className="text-xs font-semibold text-[#8C6239]">אל־חוש (الحوش)</div>
                <div className="mt-1 text-sm font-bold text-[#1A1917]">החצר המשותפת</div>
                <p className="mt-1 text-xs text-[#5E5A52]">מוקד אור, עצי פרי, מזרקה ובור מים תת־קרקעי.</p>
              </div>
              <div>
                <div className="text-xs font-semibold text-[#8C6239]">אל־ליוואן (الليوان)</div>
                <div className="mt-1 text-sm font-bold text-[#1A1917]">האולם המרכזי</div>
                <p className="mt-1 text-xs text-[#5E5A52]">חלל חצי־פתוח מוצל לאירוח, ישיבה וצינון אוויר.</p>
              </div>
              <div>
                <div className="text-xs font-semibold text-[#8C6239]">אל־עקד (العقد)</div>
                <div className="mt-1 text-sm font-bold text-[#1A1917]">חדרי הקמרון הצולב</div>
                <p className="mt-1 text-xs text-[#5E5A52]">2 עד 6 חדרי אבן צדדיים הנפתחים אך ורק אל הליוואן.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 02: ORIGINS & HISTORY */}
      <section id="history-concept" className="scroll-mt-24 border-t border-[#E2DDD3] pt-16">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-[#8C6239]">02 · מקורות והתפתחות היסטורית</p>
          <h2
            className="mt-2 text-3xl lg:text-4xl font-bold text-[#1A1917]"
            style={{ textWrap: 'balance' }}
          >
            מאיפה זה בא? מסע בן 1,600 שנה מפרס ועד הגליל וירושלים
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[#5E5A52]">
            תצורת הליוואן אינה מקרית — היא התגבשה לאורך מאות שנים של התאמת טיפוס הארמון הפרסי לאקלים הים־תיכוני, לחומר האבן המקומי ולחיי המשפחה המורחבת.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {HISTORY_TIMELINE.map((era, idx) => (
            <article
              key={era.period}
              className="flex flex-col justify-between rounded-xl border border-[#DFD8CC] bg-white p-5"
            >
              <div>
                <div className="flex items-center justify-between text-xs text-[#5E5A52]">
                  <span className="font-mono-num font-semibold text-[#1E3A5F]">0{idx + 1}</span>
                  <span>{era.region}</span>
                </div>
                <p className="mt-2 text-xs font-medium text-[#8C6239]">{era.period}</p>
                <h3 className="mt-1.5 text-lg font-bold text-[#1A1917] leading-snug">{era.title}</h3>
                <p className="mt-2.5 text-sm leading-relaxed text-[#4A463E]">{era.description}</p>
              </div>
              <div className="mt-4 border-t border-[#EAE5DB] pt-3 text-xs text-[#5E5A52]">
                <strong className="font-semibold text-[#1A1917]">התמורה האדריכלית:</strong>{' '}
                {era.architecturalShift}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* SECTION 03: CONCEPT & ARCHITECTURAL GENIUS */}
      <section className="border-t border-[#E2DDD3] pt-16">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-[#8C6239]">03 · הקונספט והייחוד ההנדסי־חברתי</p>
          <h2
            className="mt-2 text-3xl lg:text-4xl font-bold text-[#1A1917]"
            style={{ textWrap: 'balance' }}
          >
            מה הופך את בית הליוואן למכונת אקלים ותרבות מבריקה?
          </h2>
        </div>

        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-6">
          {CONCEPT_PRINCIPLES.map((item) => (
            <div
              key={item.number}
              className="rounded-xl border border-[#DFD8CC] bg-white p-6 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between text-xs text-[#5E5A52]">
                  <span className="font-mono-num font-bold text-[#1E3A5F]">{item.number}</span>
                  <span>{item.subtitle}</span>
                </div>
                <h3 className="mt-2 text-xl font-bold text-[#1A1917]">{item.title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-[#3C3932]">{item.detail}</p>
              </div>
              <div className="mt-5 border-t border-[#EAE5DB] pt-3 flex items-center justify-between text-xs">
                <span className="text-[#6B655B]">מדד אדריכלי</span>
                <span className="font-mono-num font-semibold text-[#1E3A5F]">{item.metric}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 04: FAMOUS EXISTING REFERENCES & REAL-WORLD EXAMPLES */}
      <section id="famous-sites" className="scroll-mt-24 border-t border-[#E2DDD3] pt-16">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-[#8C6239]">04 · רפרנסים ואתרים מפורסמים עד היום</p>
          <h2
            className="mt-2 text-3xl lg:text-4xl font-bold text-[#1A1917]"
            style={{ textWrap: 'balance' }}
          >
            איפה אפשר לבקר ולראות בתי ליוואן אמיתיים כיום?
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[#5E5A52]">
            מנצרת וירושלים ועד יפו, עכו, בית לחם ודמשק — מאות בתי ליוואן עומדים על תילם ומשמשים כבתים חיים, גלריות, בתי מלון קטנים ומוזיאוני מורשת.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-8">
          {FAMOUS_SITES.map((site, idx) => (
            <article
              key={site.id}
              className="overflow-hidden rounded-xl border border-[#DFD8CC] bg-white flex flex-col"
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#E6E0D5]">
                {!imgErrors[site.id] ? (
                  <img
                    src={site.image}
                    alt={site.name}
                    referrerPolicy="no-referrer"
                    onError={() => setImgErrors((prev) => ({ ...prev, [site.id]: true }))}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center bg-[#EAE5DB] p-6 text-center">
                    <span className="font-display text-xl font-bold text-[#1E3A5F]">{site.name}</span>
                    <span className="mt-1 text-xs text-[#5E5A52]">{site.location}</span>
                  </div>
                )}
              </div>

              <div className="p-6 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#5E5A52]">
                    <span className="font-mono-num text-[#8C6239]">לוח {idx + 1}</span>
                    <span aria-hidden="true">·</span>
                    <span>{site.location}</span>
                    <span aria-hidden="true">·</span>
                    <span>{site.era}</span>
                  </div>
                  <h3 className="mt-2 text-xl font-bold text-[#1A1917] leading-snug">{site.name}</h3>
                  <p className="mt-1 text-xs font-medium text-[#1E3A5F]">{site.typology}</p>
                  <p className="mt-3 text-sm leading-relaxed text-[#3C3932]">{site.description}</p>
                </div>

                <div className="mt-5 border-t border-[#EAE5DB] pt-3.5 text-xs leading-relaxed text-[#5E5A52]">
                  <strong className="font-semibold text-[#1A1917]">מה כדאי לחפש במקום:</strong>{' '}
                  {site.whatToLookFor}
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* SECTION 05: BIBLIOGRAPHY & SOURCES */}
      <section id="sources" className="scroll-mt-24 border-t border-[#E2DDD3] pt-16 pb-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-4">
            <p className="text-xs font-medium text-[#8C6239]">05 · מקורות ומחקר</p>
            <h2 className="mt-2 text-3xl font-bold text-[#1A1917]">מקורות וביבליוגרפיה</h2>
            <p className="mt-3 text-sm leading-relaxed text-[#5E5A52]">
              המודל התלת־ממדי, יחסי המידות בתוכנית הקומה והניתוח האקלימי וההיסטורי מבוססים על מחקרי מפתח באדריכלות ורנקולרית בלבנט ועל תיקי שימור מוסדיים.
            </p>
          </div>

          <div className="lg:col-span-8 divide-y divide-[#E2DDD3] border-t border-b border-[#E2DDD3]">
            {SOURCES_LIST.map((src, index) => (
              <div key={src.title} className="py-4 flex flex-col sm:flex-row sm:items-baseline gap-2 sm:gap-5">
                <span className="font-mono-num text-xs font-semibold text-[#8C6239] shrink-0">
                  [{index + 1}]
                </span>
                <div className="space-y-1">
                  <div className="text-sm text-[#1A1917]">
                    <span className="font-bold">{src.authors}</span>{' '}
                    <span className="font-mono-num text-[#5E5A52]">({src.year}).</span>{' '}
                    <span className="italic font-medium">{src.title}</span>.{' '}
                    <span className="text-[#5E5A52]">{src.publication}.</span>
                  </div>
                  <p className="text-xs leading-relaxed text-[#5E5A52]">{src.note}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
