import React from 'react';
import { LIWAN_PARTS } from '../data/liwanKnowledge';
import { ArchStyle, LiwanConfig, PartId, RoofStyle, RoomCount, StoneFinish, StoriesCount } from '../types/liwan';

interface FloorPlanInteractiveProps {
  config: LiwanConfig;
  onChange: (updater: (prev: LiwanConfig) => LiwanConfig) => void;
  selectedPartId: PartId | null;
  onSelectPart: (partId: PartId | null) => void;
}

export const FloorPlanInteractive: React.FC<FloorPlanInteractiveProps> = ({
  config,
  onChange,
  selectedPartId,
  onSelectPart,
}) => {
  const bays = config.roomsCount / 2; // 1, 2, or 3
  const bayDepthM = 3.5;
  const liwanWidthM = 4.4;
  const sideWidthM = 3.8;
  const totalWidthM = liwanWidthM + sideWidthM * 2;
  const totalDepthM = bays * bayDepthM;
  const areaSqm = Math.round(totalWidthM * totalDepthM * config.storiesCount);
  const courtyardAreaSqm = config.hasCourtyard ? Math.round((totalWidthM + 2.8) * 6.9) : 0;

  // SVG coordinate scaling (26 px per meter)
  const scale = 26;
  const wallPx = Math.max(8, config.wallThickness * scale);
  const liwanW = liwanWidthM * scale;
  const sideW = sideWidthM * scale;
  const houseW = liwanW + sideW * 2;
  const bayH = bayDepthM * scale;
  const houseH = bays * bayH;
  const yardH = config.hasCourtyard ? 6.8 * scale : 38;

  const svgW = 460;
  const svgH = houseH + yardH + 90;
  const originX = (svgW - houseW) / 2;
  const originY = 36;

  const isSelected = (id: PartId) => selectedPartId === id;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Right Column (RTL): Architectural Controls & Structural Disassembly Legend */}
      <div className="lg:col-span-5 space-y-6 rounded-xl border border-[#DFD8CC] bg-white p-6">
        <div className="border-b border-[#EAE5DB] pb-4">
          <p className="text-xs font-medium text-[#8C6239]">תכנון פרמטרי ופירוק אדריכלי</p>
          <h3 className="mt-1 text-2xl font-bold text-[#1A1917]">התאמת הבית לפי כמות חדרים וחומרים</h3>
          <p className="mt-1.5 text-sm leading-relaxed text-[#5E5A52]">
            כל שינוי בתוכנית הקומה או בסליידרים מעדכן בזמן אמת את המודל התלת־ממדי ואת שרטוט האדריכלות משמאל.
          </p>
        </div>

        {/* Stories & Rooms Count Selector */}
        <div className="space-y-3">
          <div className="flex items-center justify-between text-sm">
            <span className="font-semibold text-[#1A1917]">מספר קומות וחדרים</span>
            <span className="font-mono-num text-xs text-[#5E5A52]">
              שטח בנוי כולל: {areaSqm} מ״ר {config.hasCourtyard ? `· חצר: ${courtyardAreaSqm} מ״ר` : ''}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {([1, 2] as StoriesCount[]).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => onChange((prev) => ({ ...prev, storiesCount: st }))}
                className={`rounded-lg border px-3 py-2 text-right transition-colors cursor-pointer ${
                  config.storiesCount === st
                    ? 'border-[#1E3A5F] bg-[#1E3A5F] text-white'
                    : 'border-[#DFD8CC] bg-[#F8F7F4] text-[#2D2A25] hover:bg-[#EFECE6]'
                }`}
              >
                <div className="text-xs font-bold whitespace-nowrap">{st === 1 ? 'קומה אחת' : 'שתי קומות'}</div>
                <div className={`text-[11px] ${config.storiesCount === st ? 'text-white/80' : 'text-[#6B655B]'}`}>
                  {st === 1 ? 'מבנה אבן חד־מפלסי' : 'כולל מדרגות חיצוניות ומרפסת'}
                </div>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-2">
            {([2, 4, 6] as RoomCount[]).map((count) => (
              <button
                key={count}
                type="button"
                onClick={() => onChange((prev) => ({ ...prev, roomsCount: count }))}
                className={`rounded-lg border px-3 py-2.5 text-right transition-colors cursor-pointer ${
                  config.roomsCount === count
                    ? 'border-[#1E3A5F] bg-[#1E3A5F] text-white'
                    : 'border-[#DFD8CC] bg-[#F8F7F4] text-[#2D2A25] hover:bg-[#EFECE6]'
                }`}
              >
                <div className="text-sm font-bold whitespace-nowrap">
                  {count * config.storiesCount} חדרים
                </div>
                <div className={`text-[11px] ${config.roomsCount === count ? 'text-white/80' : 'text-[#6B655B]'}`}>
                  {count} בקומה {config.storiesCount === 2 ? '× 2 קומות' : ''}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Wall Thickness Slider */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <label htmlFor="plan-wall-thickness" className="font-semibold text-[#1A1917]">
              עובי קירות אבן (מסה תרמית)
            </label>
            <span className="font-mono-num text-xs font-medium text-[#1E3A5F]">
              {Math.round(config.wallThickness * 100)} ס״מ
            </span>
          </div>
          <input
            id="plan-wall-thickness"
            type="range"
            min={0.45}
            max={0.9}
            step={0.05}
            value={config.wallThickness}
            onChange={(e) => {
              const val = parseFloat(e.target.value);
              onChange((prev) => ({ ...prev, wallThickness: val }));
            }}
            className="arch-slider w-full"
          />
          <p className="text-xs text-[#6B655B]">
            קירות עבים במילוי אבני דבּש וסיד מבודדים את הפנים מחום הקיץ בשיעור של עד 8 מעלות.
          </p>
        </div>

        {/* Regional Stone Finish */}
        <div className="space-y-2">
          <span className="block text-sm font-semibold text-[#1A1917]">סוג האבן והחיפוי האזורי</span>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'jerusalem', label: 'אבן ירושלמית', sub: 'גיר זהוב' },
                { id: 'galilee', label: 'אבן גלילית', sub: 'גיר בהיר (נצרת)' },
                { id: 'ablaq', label: 'אבלאק מסורתי', sub: 'גיר ובזלת (דמשק/עכו)' },
              ] as Array<{ id: StoneFinish; label: string; sub: string }>
            ).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onChange((prev) => ({ ...prev, stoneFinish: s.id }))}
                className={`rounded-lg border px-2.5 py-2 text-right transition-colors cursor-pointer ${
                  config.stoneFinish === s.id
                    ? 'border-[#1E3A5F] bg-[#EFECE6] text-[#1A1917]'
                    : 'border-[#DFD8CC] bg-white text-[#4A463E] hover:bg-[#F8F7F4]'
                }`}
              >
                <div className="text-xs font-bold whitespace-nowrap truncate">{s.label}</div>
                <div className="text-[11px] text-[#6B655B] truncate">{s.sub}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Facade Arch Style & Roof Type */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <span className="block text-sm font-semibold text-[#1A1917]">צורת הקשת בחזית</span>
            <div className="flex flex-col gap-1.5">
              {(
                [
                  { id: 'triple', label: 'שלישיית קשתות (מנדלון)' },
                  { id: 'pointed', label: 'קשת מחודדת (איוואן)' },
                  { id: 'round', label: 'קשת עגולה עות׳מאנית' },
                ] as Array<{ id: ArchStyle; label: string }>
              ).map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => onChange((prev) => ({ ...prev, archStyle: a.id }))}
                  className={`rounded-lg border px-3 py-1.5 text-right text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    config.archStyle === a.id
                      ? 'border-[#1E3A5F] bg-[#1E3A5F] text-white'
                      : 'border-[#DFD8CC] bg-[#F8F7F4] text-[#3C3932] hover:bg-[#EFECE6]'
                  }`}
                >
                  {a.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-sm font-semibold text-[#1A1917]">סוג הקירוי והגג</span>
            <div className="flex flex-col gap-1.5">
              {(
                [
                  { id: 'flat_dome', label: 'גג אבן שטוח וכיפה' },
                  { id: 'marseille_tiles', label: 'רעפי מרסיי (מאה 19)' },
                ] as Array<{ id: RoofStyle; label: string }>
              ).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => onChange((prev) => ({ ...prev, roofStyle: r.id }))}
                  className={`rounded-lg border px-3 py-1.5 text-right text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    config.roofStyle === r.id
                      ? 'border-[#1E3A5F] bg-[#1E3A5F] text-white'
                      : 'border-[#DFD8CC] bg-[#F8F7F4] text-[#3C3932] hover:bg-[#EFECE6]'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Clickable Exploded Layer Directory */}
        <div className="border-t border-[#EAE5DB] pt-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[#1A1917]">שכבות המודל לפירוק וחקירה</span>
            <button
              type="button"
              onClick={() =>
                onChange((prev) => ({
                  ...prev,
                  explode: prev.explode > 0.3 ? 0 : 0.75,
                }))
              }
              className="text-xs font-semibold text-[#1E3A5F] hover:underline cursor-pointer"
            >
              {config.explode > 0.3 ? 'אחד בחזרה' : 'פרק מודל לשכבות'}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {(Object.keys(LIWAN_PARTS) as PartId[]).map((pid) => (
              <button
                key={pid}
                type="button"
                onClick={() => onSelectPart(selectedPartId === pid ? null : pid)}
                className={`rounded-lg border px-2.5 py-2 text-right text-xs transition-colors cursor-pointer ${
                  isSelected(pid)
                    ? 'border-[#1E3A5F] bg-[#1E3A5F] text-white'
                    : 'border-[#E6E0D5] bg-[#F8F7F4] text-[#2D2A25] hover:bg-[#EFECE6]'
                }`}
              >
                <div className="font-semibold truncate">{LIWAN_PARTS[pid].title}</div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Left Column (RTL): Synchronized Interactive Architectural Blueprint SVG */}
      <div className="lg:col-span-7 rounded-xl border border-[#DFD8CC] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAE5DB] pb-3">
          <div>
            <p className="text-xs text-[#8C6239]">תוכנית אדריכלית דו־ממדית מסונכרנת</p>
            <h3 className="text-xl font-bold text-[#1A1917]">
              חתך תוכנית קומה · {config.roomsCount * config.storiesCount} חדרים ({config.storiesCount === 2 ? '2 קומות' : 'קומה 1'})
            </h3>
          </div>
          <div className="font-mono-num text-xs text-[#5E5A52]">
            {totalWidthM.toFixed(1)}m × {totalDepthM.toFixed(1)}m · {areaSqm}m²
          </div>
        </div>

        <div className="mt-4 flex justify-center overflow-x-auto">
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="w-full max-w-[520px] select-none"
            role="img"
            aria-label="תוכנית אדריכלית של בית הליוואן"
          >
            {/* Subtle architectural blueprint grid */}
            <defs>
              <pattern id="archGrid" width="26" height="26" patternUnits="userSpaceOnUse">
                <path d="M 26 0 L 0 0 0 26" fill="none" stroke="#EFECE6" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width={svgW} height={svgH} fill="#FCFBF8" />
            <rect width={svgW} height={svgH} fill="url(#archGrid)" />

            {/* North Compass Indicator (Recommended Liwan facing North/Courtyard) */}
            <g transform={`translate(${svgW - 40}, 36)`}>
              <circle cx="0" cy="0" r="14" fill="none" stroke="#8C6239" strokeWidth="1" />
              <path d="M 0 -11 L 4 3 L 0 0 L -4 3 Z" fill="#1E3A5F" />
              <text x="0" y="26" textAnchor="middle" fontSize="10" fill="#5E5A52" fontWeight="600">
                צפון
              </text>
            </g>

            {/* Courtyard Zone */}
            {config.hasCourtyard && (
              <g
                className="cursor-pointer"
                onClick={() => onSelectPart('courtyard')}
              >
                <rect
                  x={originX - 34}
                  y={originY + houseH}
                  width={houseW + 68}
                  height={yardH}
                  fill={isSelected('courtyard') ? '#DCE8F5' : '#F4EFE4'}
                  stroke={isSelected('courtyard') ? '#1E3A5F' : '#8C8476'}
                  strokeWidth={wallPx * 0.55}
                />
                {/* Courtyard Entrance Gate Opening */}
                <rect
                  x={svgW / 2 - 24}
                  y={originY + houseH + yardH - wallPx * 0.45}
                  width={48}
                  height={wallPx * 0.9}
                  fill="#FCFBF8"
                />
                <text
                  x={svgW / 2}
                  y={originY + houseH + yardH - 12}
                  textAnchor="middle"
                  fontSize="10"
                  fill="#5E5A52"
                >
                  שער החצר
                </text>

                {/* Octagonal Fountain in Center */}
                <circle
                  cx={svgW / 2}
                  cy={originY + houseH + yardH * 0.52}
                  r={24}
                  fill="#B8DCE8"
                  stroke="#1E3A5F"
                  strokeWidth="2"
                />
                <circle
                  cx={svgW / 2}
                  cy={originY + houseH + yardH * 0.52}
                  r={7}
                  fill="#FFFFFF"
                  stroke="#1E3A5F"
                  strokeWidth="1.5"
                />
                <text
                  x={svgW / 2}
                  y={originY + houseH + yardH * 0.52 + 38}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="600"
                  fill="#1E3A5F"
                >
                  חצר פנימית ומזרקה (באחרה)
                </text>

                {/* Olive Tree Symbol */}
                <circle
                  cx={originX + 26}
                  cy={originY + houseH + yardH * 0.48}
                  r={20}
                  fill="#D4DFC8"
                  stroke="#5F734C"
                  strokeWidth="1.5"
                  strokeDasharray="4 2"
                />
                <text
                  x={originX + 26}
                  y={originY + houseH + yardH * 0.48 + 4}
                  textAnchor="middle"
                  fontSize="9"
                  fill="#3B4B2D"
                >
                  עץ זית
                </text>
              </g>
            )}

            {/* Flanking Rooms (Left & Right Wings) */}
            {[-1, 1].map((sideSign) => {
              const rx = sideSign === -1 ? originX : originX + sideW + liwanW;
              return Array.from({ length: bays }).map((_, b) => {
                const ry = originY + b * bayH;
                const roomNum = sideSign === -1 ? b * 2 + 1 : b * 2 + 2;
                return (
                  <g
                    key={`${sideSign}-${b}`}
                    className="cursor-pointer"
                    onClick={() => onSelectPart('side_rooms')}
                  >
                    <rect
                      x={rx}
                      y={ry}
                      width={sideW}
                      height={bayH}
                      fill={isSelected('side_rooms') ? '#E5EEF8' : '#FFFFFF'}
                      stroke="#1A1917"
                      strokeWidth={wallPx * 0.72}
                    />
                    {/* Cross-vault X diagonal dashed lines */}
                    <line
                      x1={rx + 6}
                      y1={ry + 6}
                      x2={rx + sideW - 6}
                      y2={ry + bayH - 6}
                      stroke="#C4BCB0"
                      strokeWidth="1"
                      strokeDasharray="4 4"
                    />
                    <line
                      x1={rx + sideW - 6}
                      y1={ry + 6}
                      x2={rx + 6}
                      y2={ry + bayH - 6}
                      stroke="#C4BCB0"
                      strokeWidth="1"
                      strokeDasharray="4 4"
                    />
                    {/* Doorway connecting to Central Liwan */}
                    <rect
                      x={sideSign === -1 ? rx + sideW - wallPx * 0.5 : rx - wallPx * 0.5}
                      y={ry + bayH / 2 - 14}
                      width={wallPx}
                      height={28}
                      fill="#FCFBF8"
                    />
                    <text
                      x={rx + sideW / 2}
                      y={ry + bayH / 2 + 4}
                      textAnchor="middle"
                      fontSize="12"
                      fontWeight="600"
                      fill="#2D2A25"
                    >
                      חדר {roomNum}
                    </text>
                  </g>
                );
              });
            })}

            {/* Central Liwan Hall */}
            <g
              className="cursor-pointer"
              onClick={() => onSelectPart('liwan_core')}
            >
              <rect
                x={originX + sideW}
                y={originY}
                width={liwanW}
                height={houseH}
                fill={isSelected('liwan_core') ? '#DCE8F5' : '#F4EFE4'}
                stroke="#1A1917"
                strokeWidth={wallPx * 0.72}
              />

              {/* Cross-vault bays inside Liwan */}
              {Array.from({ length: bays }).map((_, b) => {
                const by = originY + b * bayH;
                return (
                  <g key={`liwan-bay-${b}`}>
                    <line
                      x1={originX + sideW + 6}
                      y1={by + 6}
                      x2={originX + sideW + liwanW - 6}
                      y2={by + bayH - 6}
                      stroke="#B8AE9E"
                      strokeWidth="1"
                      strokeDasharray="4 4"
                    />
                    <line
                      x1={originX + sideW + liwanW - 6}
                      y1={by + 6}
                      x2={originX + sideW + 6}
                      y2={by + bayH - 6}
                      stroke="#B8AE9E"
                      strokeWidth="1"
                      strokeDasharray="4 4"
                    />
                  </g>
                );
              })}

              {/* Back Diwan seating */}
              <rect
                x={originX + sideW + 10}
                y={originY + 10}
                width={liwanW - 20}
                height={18}
                fill="#8B2E2E"
                opacity="0.25"
                stroke="#8B2E2E"
                strokeWidth="1"
              />
              <text
                x={originX + sideW + liwanW / 2}
                y={originY + 23}
                textAnchor="middle"
                fontSize="9"
                fill="#6B1D1D"
              >
                דיוואן ישיבה
              </text>

              {/* Triple-Arch / Open Front Threshold */}
              <rect
                x={originX + sideW + 10}
                y={originY + houseH - wallPx * 0.55}
                width={liwanW - 20}
                height={wallPx * 1.1}
                fill="#F4EFE4"
              />
              {config.archStyle === 'triple' && (
                <>
                  <circle cx={originX + sideW + liwanW * 0.34} cy={originY + houseH} r="4" fill="#1E3A5F" />
                  <circle cx={originX + sideW + liwanW * 0.66} cy={originY + houseH} r="4" fill="#1E3A5F" />
                </>
              )}

              <text
                x={originX + sideW + liwanW / 2}
                y={originY + houseH / 2 + 4}
                textAnchor="middle"
                fontSize="14"
                fontWeight="700"
                fill="#1E3A5F"
              >
                ליוואן מרכזי
              </text>
            </g>

            {/* Airflow Overlay Arrows in 2D Plan */}
            {config.showAirflow && (
              <g opacity="0.85">
                <path
                  d={`M ${svgW / 2 - 14} ${originY + houseH + 46} L ${svgW / 2 - 14} ${originY + 34}`}
                  stroke="#0284C7"
                  strokeWidth="2.5"
                  strokeDasharray="6 4"
                />
                <path
                  d={`M ${svgW / 2 + 14} ${originY + houseH + 46} L ${svgW / 2 + 14} ${originY + 34}`}
                  stroke="#0284C7"
                  strokeWidth="2.5"
                  strokeDasharray="6 4"
                />
                <polygon
                  points={`${svgW / 2 - 14},28 ${svgW / 2 - 19},38 ${svgW / 2 - 9},38`}
                  fill="#0284C7"
                />
                <polygon
                  points={`${svgW / 2 + 14},28 ${svgW / 2 + 9},38 ${svgW / 2 + 19},38`}
                  fill="#0284C7"
                />
              </g>
            )}

            {/* Exterior Stone Staircase & Balcony when 2 stories */}
            {config.storiesCount === 2 && (
              <g className="cursor-pointer" onClick={() => onSelectPart('foundation')}>
                <rect
                  x={originX + houseW + 4}
                  y={originY + 8}
                  width={22}
                  height={houseH - 4}
                  fill="#EDE6D8"
                  stroke="#8C6239"
                  strokeWidth="1.5"
                />
                {Array.from({ length: 10 }).map((_, i) => (
                  <line
                    key={`stair-${i}`}
                    x1={originX + houseW + 4}
                    y1={originY + 18 + i * ((houseH - 18) / 10)}
                    x2={originX + houseW + 26}
                    y2={originY + 18 + i * ((houseH - 18) / 10)}
                    stroke="#8C6239"
                    strokeWidth="1"
                  />
                ))}
                {/* Upper balcony footprint */}
                <rect
                  x={originX + sideW - 8}
                  y={originY + houseH}
                  width={liwanW + 16}
                  height={24}
                  fill="none"
                  stroke="#1E3A5F"
                  strokeWidth="1.5"
                  strokeDasharray="4 3"
                />
                <text
                  x={originX + houseW + 15}
                  y={originY - 2}
                  textAnchor="middle"
                  fontSize="9"
                  fill="#8C6239"
                  fontWeight="600"
                >
                  מדרגות אבן
                </text>
              </g>
            )}

            {/* Synchronized 3D Section Cut Line Indicator */}
            {config.sectionMode === 'longitudinal' && (() => {
              const cutXRatio = 1 - config.sectionPosition;
              const lineX = originX - 20 + (houseW + 40) * cutXRatio;
              return (
                <g>
                  <line
                    x1={lineX}
                    y1={originY - 22}
                    x2={lineX}
                    y2={originY + houseH + (config.hasCourtyard ? yardH + 14 : 20)}
                    stroke="#B45309"
                    strokeWidth="2"
                    strokeDasharray="7 4"
                  />
                  <text x={lineX - 6} y={originY - 12} textAnchor="end" fontSize="10" fontWeight="700" fill="#B45309">
                    A
                  </text>
                  <text
                    x={lineX - 6}
                    y={originY + houseH + (config.hasCourtyard ? yardH + 12 : 18)}
                    textAnchor="end"
                    fontSize="10"
                    fontWeight="700"
                    fill="#B45309"
                  >
                    A׳
                  </text>
                </g>
              );
            })()}

            {config.sectionMode === 'cross' && (() => {
              const cutYRatio = 1 - config.sectionPosition;
              const lineY = originY + 12 + (houseH - 24) * cutYRatio;
              return (
                <g>
                  <line
                    x1={originX - 28}
                    y1={lineY}
                    x2={originX + houseW + 28}
                    y2={lineY}
                    stroke="#B45309"
                    strokeWidth="2"
                    strokeDasharray="7 4"
                  />
                  <text x={originX - 32} y={lineY + 3} textAnchor="end" fontSize="10" fontWeight="700" fill="#B45309">
                    B
                  </text>
                  <text x={originX + houseW + 32} y={lineY + 3} textAnchor="start" fontSize="10" fontWeight="700" fill="#B45309">
                    B׳
                  </text>
                </g>
              );
            })()}

            {/* Architectural Dimension Scale Bar */}
            <g transform={`translate(${originX}, ${originY - 16})`}>
              <line x1="0" y1="0" x2={houseW} y2="0" stroke="#5E5A52" strokeWidth="1" />
              <line x1="0" y1="-4" x2="0" y2="4" stroke="#5E5A52" strokeWidth="1" />
              <line x1={houseW} y1="-4" x2={houseW} y2="4" stroke="#5E5A52" strokeWidth="1" />
              <text x={houseW / 2} y="-4" textAnchor="middle" fontSize="10" fill="#5E5A52">
                רוחב חזית: {totalWidthM.toFixed(1)} מטר
              </text>
            </g>
          </svg>
        </div>

        {/* Interactive Legend */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-6 border-t border-[#EAE5DB] pt-3 text-xs text-[#5E5A52]">
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-3 w-3 border-2 border-[#1A1917] bg-white" />
            <span>קירות אבן ({Math.round(config.wallThickness * 100)} ס״מ)</span>
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-3 w-3 border border-[#B8AE9E] bg-[#F4EFE4]" />
            <span>אולם הליוואן</span>
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-3 w-3 rounded-full border border-[#1E3A5F] bg-[#B8DCE8]" />
            <span>מזרקה / מיקרו־אקלים</span>
          </span>
          <span>לחץ על כל אזור בשרטוט להצגת פירוט הנדסי</span>
        </div>
      </div>
    </div>
  );
};
