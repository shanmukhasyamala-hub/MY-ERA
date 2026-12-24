import React from 'react';
import {
  ArrowDownToLine,
  ArrowUpToLine,
  Maximize2,
  Minimize2,
  Palette,
  RotateCcw,
  RotateCw,
  Trash2,
} from 'lucide-react';

export type BoardFontStyle = 'handwritten' | 'sans' | 'bold';

export function normalizeAngle360(deg: number): number {
  if (!Number.isFinite(deg)) return 0;
  const normalized = ((deg % 360) + 360) % 360;
  const rounded = Math.round(normalized * 10) / 10;
  return rounded >= 360 ? 0 : rounded;
}

export function clampUnlimitedScale(scale: number): number {
  if (!Number.isFinite(scale)) return 1;
  return Math.max(0.1, Math.min(10, Number(scale.toFixed(2))));
}

export function getBoardFontStyleCss(style?: BoardFontStyle): {
  fontFamily: string;
  fontWeight: number;
} {
  if (style === 'sans') {
    return {
      fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif",
      fontWeight: 500,
    };
  }
  if (style === 'bold') {
    return {
      fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif",
      fontWeight: 800,
    };
  }
  return {
    fontFamily: "'Caveat', 'Segoe Script', cursive",
    fontWeight: 600,
  };
}

export const BOARD_TEXT_COLOR_SWATCHES = [
  { color: '#1A1A1A', label: 'Charcoal Ink' },
  { color: '#FFFFFF', label: 'Crisp White' },
  { color: '#F5F0E8', label: 'Warm Cream' },
  { color: '#BE185D', label: 'Rose Ink' },
  { color: '#DC2626', label: 'Crimson' },
  { color: '#D97706', label: 'Amber' },
  { color: '#FACC15', label: 'Bright Gold' },
  { color: '#059669', label: 'Emerald' },
  { color: '#0284C7', label: 'Sky Blue' },
  { color: '#7C3AED', label: 'Violet' },
];

export const BOARD_PILL_BG_OPTIONS = [
  { bg: 'transparent', label: 'Transparent' },
  { bg: 'rgba(255, 253, 248, 0.94)', label: 'Cream Pill' },
  { bg: 'rgba(15, 23, 42, 0.88)', label: 'Dark Pill' },
  { bg: 'rgba(254, 243, 199, 0.94)', label: 'Butter Pill' },
  { bg: 'rgba(252, 231, 243, 0.94)', label: 'Blush Pill' },
  { bg: 'rgba(224, 242, 254, 0.94)', label: 'Sky Pill' },
];

export interface BoardTextFormatProps {
  color: string;
  fontSize: number;
  fontFamily: BoardFontStyle;
  bgColor?: string;
  showBgToggle?: boolean;
  onChangeColor: (color: string) => void;
  onChangeFontSize: (fontSize: number) => void;
  onChangeFontFamily: (fontFamily: BoardFontStyle) => void;
  onChangeBgColor?: (bgColor: string) => void;
}

interface BoardFormatToolbarProps {
  title: string;
  rotation: number;
  scale: number;
  onChangeRotation: (deg: number, commit: boolean) => void;
  onChangeScale: (scale: number, commit: boolean) => void;
  onBringFront: () => void;
  onSendBack: () => void;
  onDelete?: () => void;
  extraActions?: React.ReactNode;
  textFormat?: BoardTextFormatProps;
}

export const BoardFormatToolbar: React.FC<BoardFormatToolbarProps> = ({
  title,
  rotation,
  scale,
  onChangeRotation,
  onChangeScale,
  onBringFront,
  onSendBack,
  onDelete,
  extraActions,
  textFormat,
}) => {
  const displayDeg = Math.round(normalizeAngle360(rotation));
  const displayPct = Math.round(scale * 100);

  return (
    <div
      data-export-hide="true"
      data-pdf-hide="true"
      data-no-drag="true"
      onPointerDown={(e) => e.stopPropagation()}
      className="sticky top-2 z-50 mx-auto mb-3 w-fit max-w-full flex flex-col items-center gap-1.5"
    >
      {/* Row 1: Transform Controls (360° Rotate, Unlimited Resize, Layering, Actions) */}
      <div
        className="w-fit max-w-full flex flex-wrap items-center gap-1.5 px-2.5 py-1.5 rounded-xl shadow-xl"
        style={{
          backgroundColor: 'rgba(15, 23, 42, 0.95)',
          color: '#F8FAFC',
          border: '1px solid rgba(255, 255, 255, 0.22)',
        }}
      >
        <span className="text-[11px] font-bold px-1 max-w-[130px] truncate text-[#FDE68A]">
          {title}
        </span>

        <span className="w-px h-4 bg-white/20" />

        {/* Full 0°-360° Rotation Controls */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onChangeRotation(normalizeAngle360(rotation - 15), true)}
            title="Rotate counter-clockwise (-15°)"
            className="p-1 rounded hover:bg-white/15"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <input
            type="range"
            min={0}
            max={359}
            step={1}
            value={displayDeg}
            aria-label="Rotation angle slider (0 to 360 degrees)"
            onChange={(e) => onChangeRotation(Number(e.target.value), false)}
            onMouseUp={(e) => onChangeRotation(Number((e.target as HTMLInputElement).value), true)}
            onTouchEnd={(e) => onChangeRotation(Number((e.target as HTMLInputElement).value), true)}
            className="w-16 sm:w-20 accent-[#38BDF8] cursor-pointer"
          />
          <div className="inline-flex items-center bg-white/10 rounded px-1">
            <input
              type="number"
              min={0}
              max={360}
              value={displayDeg}
              aria-label="Rotation degrees"
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isFinite(v)) onChangeRotation(normalizeAngle360(v), true);
              }}
              className="w-10 bg-transparent text-center text-[11px] era-mono font-bold outline-none text-white"
            />
            <span className="text-[10px] opacity-75">°</span>
          </div>
          <button
            type="button"
            onClick={() => onChangeRotation(normalizeAngle360(rotation + 15), true)}
            title="Rotate clockwise (+15°)"
            className="p-1 rounded hover:bg-white/15"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
          {displayDeg !== 0 && (
            <button
              type="button"
              onClick={() => onChangeRotation(0, true)}
              title="Reset straight to 0°"
              className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-white/10 hover:bg-white/20"
            >
              0°
            </button>
          )}
        </div>

        <span className="w-px h-4 bg-white/20" />

        {/* Unlimited Scale / Resize Controls (10% to 1000%, no restrictive cap) */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onChangeScale(clampUnlimitedScale(scale - 0.15), true)}
            title="Scale down"
            className="p-1 rounded hover:bg-white/15"
          >
            <Minimize2 className="w-3.5 h-3.5" />
          </button>
          <div className="inline-flex items-center bg-white/10 rounded px-1">
            <input
              type="number"
              min={10}
              max={1000}
              step={5}
              value={displayPct}
              aria-label="Scale percentage"
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isFinite(v) && v >= 10) {
                  onChangeScale(clampUnlimitedScale(v / 100), true);
                }
              }}
              className="w-11 bg-transparent text-center text-[11px] era-mono font-bold outline-none text-white"
            />
            <span className="text-[10px] opacity-75">%</span>
          </div>
          <button
            type="button"
            onClick={() => onChangeScale(clampUnlimitedScale(scale + 0.15), true)}
            title="Scale up"
            className="p-1 rounded hover:bg-white/15"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>

        <span className="w-px h-4 bg-white/20" />

        {/* Layering */}
        <button
          type="button"
          onClick={onBringFront}
          title="Bring to front"
          className="inline-flex items-center gap-1 px-1.5 py-1 rounded text-[11px] font-semibold hover:bg-white/15"
        >
          <ArrowUpToLine className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={onSendBack}
          title="Send backward"
          className="inline-flex items-center gap-1 px-1.5 py-1 rounded text-[11px] font-semibold hover:bg-white/15"
        >
          <ArrowDownToLine className="w-3.5 h-3.5" />
        </button>

        {extraActions}

        {onDelete && (
          <>
            <span className="w-px h-4 bg-white/20" />
            <button
              type="button"
              onClick={onDelete}
              title="Delete item"
              className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold text-[#FCA5A5] hover:bg-red-500/25"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </>
        )}
      </div>

      {/* Row 2: Text Color Picker, Font Size, Font Style, Optional Pill Background */}
      {textFormat && (
        <div
          className="w-fit max-w-full flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-xl shadow-xl"
          style={{
            backgroundColor: 'rgba(15, 23, 42, 0.96)',
            color: '#F8FAFC',
            border: '1px solid rgba(56, 189, 248, 0.45)',
          }}
        >
          {/* Preset Swatches + Full HTML Color Input */}
          <div className="flex items-center gap-1">
            {BOARD_TEXT_COLOR_SWATCHES.map((sw) => {
              const active = textFormat.color.toLowerCase() === sw.color.toLowerCase();
              return (
                <button
                  key={sw.color}
                  type="button"
                  title={sw.label}
                  aria-label={`Text color ${sw.label}`}
                  onClick={() => textFormat.onChangeColor(sw.color)}
                  className="w-4 h-4 rounded-full transition-transform shrink-0"
                  style={{
                    backgroundColor: sw.color,
                    border: active ? '2px solid #38BDF8' : '1.5px solid rgba(255,255,255,0.55)',
                    transform: active ? 'scale(1.22)' : 'scale(1)',
                  }}
                />
              );
            })}
            <label
              title="Pick any custom text color"
              className="relative ml-0.5 w-5 h-5 rounded-full flex items-center justify-center cursor-pointer border border-white/55 overflow-hidden"
              style={{
                background:
                  'conic-gradient(#EF4444, #FACC15, #22C55E, #38BDF8, #8B5CF6, #EC4899, #EF4444)',
              }}
            >
              <Palette className="w-3 h-3 text-slate-900 pointer-events-none drop-shadow" />
              <input
                type="color"
                aria-label="Custom text color picker"
                value={/^#[0-9a-fA-F]{6}$/.test(textFormat.color) ? textFormat.color : '#1A1A1A'}
                onChange={(e) => textFormat.onChangeColor(e.target.value)}
                className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
              />
            </label>
          </div>

          <span className="w-px h-4 bg-white/20" />

          {/* Font Size (- / numeric px / +) — No restrictive cap */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => textFormat.onChangeFontSize(Math.max(8, textFormat.fontSize - 2))}
              title="Decrease font size"
              className="px-1.5 py-0.5 rounded text-xs font-bold bg-white/10 hover:bg-white/20"
            >
              −
            </button>
            <div className="inline-flex items-center bg-white/10 rounded px-1">
              <input
                type="number"
                min={8}
                max={400}
                value={Math.round(textFormat.fontSize)}
                aria-label="Font size in pixels"
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (Number.isFinite(v) && v >= 8) textFormat.onChangeFontSize(Math.round(v));
                }}
                className="w-10 bg-transparent text-center text-[11px] era-mono font-bold outline-none text-white"
              />
              <span className="text-[10px] opacity-75">px</span>
            </div>
            <button
              type="button"
              onClick={() => textFormat.onChangeFontSize(textFormat.fontSize + 2)}
              title="Increase font size"
              className="px-1.5 py-0.5 rounded text-xs font-bold bg-white/10 hover:bg-white/20"
            >
              +
            </button>
          </div>

          <span className="w-px h-4 bg-white/20" />

          {/* Font Style Toggle: Handwritten / Clean Sans / Bold */}
          <div className="flex items-center gap-1">
            {(
              [
                { id: 'handwritten', label: 'Handwritten' },
                { id: 'sans', label: 'Clean Sans' },
                { id: 'bold', label: 'Bold' },
              ] as const
            ).map((opt) => {
              const active = textFormat.fontFamily === opt.id;
              const css = getBoardFontStyleCss(opt.id);
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => textFormat.onChangeFontFamily(opt.id)}
                  className="px-2 py-0.5 rounded text-[11px] transition-colors"
                  style={{
                    fontFamily: css.fontFamily,
                    fontWeight: css.fontWeight,
                    backgroundColor: active ? '#38BDF8' : 'rgba(255, 255, 255, 0.1)',
                    color: active ? '#0F172A' : '#E2E8F0',
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Optional Background Toggle (Transparent vs Tinted Pill) */}
          {textFormat.showBgToggle && textFormat.onChangeBgColor && (
            <>
              <span className="w-px h-4 bg-white/20" />
              <div className="flex items-center gap-1">
                <span className="text-[10px] uppercase tracking-wider opacity-70 mr-0.5">BG</span>
                {BOARD_PILL_BG_OPTIONS.map((opt) => {
                  const active = (textFormat.bgColor || 'transparent') === opt.bg;
                  return (
                    <button
                      key={opt.label}
                      type="button"
                      title={opt.label}
                      aria-label={`Background ${opt.label}`}
                      onClick={() => textFormat.onChangeBgColor?.(opt.bg)}
                      className="w-4 h-4 rounded-sm transition-transform"
                      style={{
                        backgroundColor: opt.bg === 'transparent' ? 'transparent' : opt.bg,
                        backgroundImage:
                          opt.bg === 'transparent'
                            ? 'linear-gradient(135deg, transparent 43%, #EF4444 45%, #EF4444 55%, transparent 57%)'
                            : undefined,
                        border: active
                          ? '2px solid #38BDF8'
                          : '1px solid rgba(255, 255, 255, 0.55)',
                        transform: active ? 'scale(1.18)' : 'scale(1)',
                      }}
                    />
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
