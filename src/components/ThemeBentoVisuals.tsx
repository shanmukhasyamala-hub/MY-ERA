import React from 'react';
import type { UniverseId } from '../types';

/**
 * Theme-authentic Quest Progress Dial matching all 10 screenshots:
 * - Vinyl Shop: spinning LP vinyl record dial
 * - Retro Arcade: segmented Boss HP pixel gauge + ring
 * - Parisian Bakery: golden braided brioche wreath
 * - Enchanted Studio: botanical sage ring with sprout leaf
 * - Alpine Chalet: antique brass summit dial
 * - Space Odyssey / Comic / Scrapbook / Treehouse / Cat & Mouse: themed circular progress dial
 */
export const ThemeQuestDial: React.FC<{
  universeId: UniverseId;
  pct: number;
  completed: number;
  total: number;
}> = ({ universeId, pct, completed, total }) => {
  const safePct = Math.max(0, Math.min(100, pct));

  if (universeId === 'vinyl-shop') {
    return (
      <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
        <svg viewBox="0 0 64 64" className="w-16 h-16 era-spin-vinyl" aria-hidden="true">
          <circle cx="32" cy="32" r="29" fill="#1b1410" stroke="#8c5a3c" strokeWidth="2" />
          <circle cx="32" cy="32" r="24" fill="none" stroke="#362820" strokeWidth="1" />
          <circle cx="32" cy="32" r="19" fill="none" stroke="#362820" strokeWidth="1" />
          <circle cx="32" cy="32" r="14" fill="#c84b18" stroke="#f8f0e2" strokeWidth="1.5" />
          <circle cx="32" cy="32" r="3.5" fill="#f8f0e2" />
        </svg>
        <span
          className="absolute -bottom-1 -right-1 px-1.5 py-0.5 text-[10px] font-bold era-mono tabular-nums rounded"
          style={{ backgroundColor: '#c84b18', color: '#ffffff' }}
        >
          {safePct}%
        </span>
      </div>
    );
  }

  const r = 24;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ - (safePct / 100) * circ;

  const ringStroke =
    universeId === 'parisian-bakery'
      ? '#c88c42'
      : universeId === 'comic-heroes'
        ? '#c81e3a'
        : universeId === 'cat-mouse-chase'
          ? '#d49400'
          : 'var(--era-accent)';

  return (
    <div className="relative w-15 h-15 shrink-0 flex items-center justify-center">
      <svg className="w-15 h-15 -rotate-90" viewBox="0 0 60 60" aria-hidden="true">
        <circle
          cx="30"
          cy="30"
          r={r}
          fill="none"
          stroke="var(--era-surface-alt)"
          strokeWidth={universeId === 'comic-heroes' ? '6.5' : '5.5'}
        />
        <circle
          cx="30"
          cy="30"
          r={r}
          fill="none"
          stroke={ringStroke}
          strokeWidth={universeId === 'comic-heroes' ? '6.5' : '5.5'}
          strokeLinecap={universeId === 'retro-arcade' ? 'butt' : 'round'}
          strokeDasharray={universeId === 'parisian-bakery' ? '8 3' : circ}
          strokeDashoffset={universeId === 'parisian-bakery' ? 0 : dashOffset}
          className="transition-all duration-300"
        />
        {universeId === 'parisian-bakery' && (
          <circle
            cx="30"
            cy="30"
            r={r}
            fill="none"
            stroke="#b54c5c"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={dashOffset}
            className="transition-all duration-300"
          />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span className="text-[11px] font-extrabold era-mono tabular-nums">
          {completed}/{total}
        </span>
        <span className="text-[9px] font-semibold era-mono tabular-nums opacity-75">
          {safePct}%
        </span>
      </div>
    </div>
  );
};

/**
 * Theme-authentic Money Budget Gauge + Live Sparkline matching the 10 screenshots:
 * - Cat & Mouse Chase: Interactive Swiss Cheese Wedge gauge
 * - Vinyl Shop: Vintage Cassette Tape reel tracker
 * - Retro Arcade: 16-block segmented neon pixel meter
 * - All themes: Live mini spending trend sparkline plotted from real transactions
 */
export const ThemeBudgetGauge: React.FC<{
  universeId: UniverseId;
  usedPct: number;
  isOverBudget: boolean;
  sparklinePoints: number[];
}> = ({ universeId, usedPct, isOverBudget, sparklinePoints }) => {
  const safeUsed = Math.max(0, Math.min(100, usedPct));
  const remainingPct = Math.max(0, 100 - safeUsed);

  // Build normalized SVG polyline points for live mini sparkline
  const sparkPath = React.useMemo(() => {
    const vals = sparklinePoints.length >= 2 ? sparklinePoints : [0, 0, 0, 0, 0, 0];
    const maxV = Math.max(...vals, 1);
    const w = 180;
    const h = 38;
    const step = w / Math.max(1, vals.length - 1);
    return vals
      .map((v, i) => {
        const x = Number((i * step).toFixed(1));
        const y = Number((h - 4 - (v / maxV) * (h - 10)).toFixed(1));
        return `${x},${y}`;
      })
      .join(' ');
  }, [sparklinePoints]);

  if (universeId === 'cat-mouse-chase') {
    return (
      <div className="flex items-center gap-3 pt-1">
        <svg viewBox="0 0 110 62" className="w-24 h-14 shrink-0" aria-hidden="true">
          <polygon
            points="8,50 100,24 100,54"
            fill="#facc15"
            stroke="#6e4726"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <polygon
            points="8,50 48,12 100,24"
            fill="#fde047"
            stroke="#6e4726"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <circle cx="52" cy="44" r="5" fill="#d97706" opacity="0.75" />
          <circle cx="78" cy="40" r="6" fill="#d97706" opacity="0.7" />
          <circle cx="34" cy="42" r="3.5" fill="#d97706" opacity="0.75" />
          <circle cx="62" cy="24" r="3" fill="#eab308" />
        </svg>
        <div className="flex-1 min-w-0 space-y-1">
          <p className="text-[11px] font-bold">
            {safeUsed}% Consumed · {remainingPct}% Cheese Left
          </p>
          <div className="h-2.5 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'rgba(110,71,38,0.16)' }}>
            <div
              className="h-full transition-all duration-300"
              style={{
                width: `${safeUsed}%`,
                backgroundColor: isOverBudget ? 'var(--era-danger)' : '#d99a00',
              }}
            />
          </div>
        </div>
      </div>
    );
  }

  if (universeId === 'vinyl-shop') {
    return (
      <div
        className="p-2.5 rounded-lg space-y-1.5"
        style={{
          backgroundColor: '#e8d7bd',
          border: '1.5px solid #8c5a3c',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-5 h-5 rounded-full border-2 border-[#3d281e] bg-[#2a1c15] inline-flex items-center justify-center">
              <span className="w-1.5 h-1.5 rounded-full bg-[#f8f0e2]" />
            </span>
            <div className="w-16 h-2.5 rounded-full overflow-hidden bg-[#2a1c15] border border-[#8c5a3c]">
              <div
                className="h-full transition-all"
                style={{
                  width: `${safeUsed}%`,
                  backgroundColor: isOverBudget ? '#bd3a3a' : '#c84b18',
                }}
              />
            </div>
            <span className="w-5 h-5 rounded-full border-2 border-[#3d281e] bg-[#2a1c15] inline-flex items-center justify-center">
              <span className="w-1.5 h-1.5 rounded-full bg-[#f8f0e2]" />
            </span>
          </div>
          <span className="text-[10px] font-bold era-mono tabular-nums text-[#2a1c15]">
            SIDE B · {safeUsed}% SPENT
          </span>
        </div>
      </div>
    );
  }

  if (universeId === 'retro-arcade') {
    const blocks = 16;
    const filled = Math.round((safeUsed / 100) * blocks);
    return (
      <div className="space-y-1.5">
        <div className="grid grid-cols-16 gap-0.5">
          {Array.from({ length: blocks }).map((_, idx) => (
            <span
              key={idx}
              className="h-2.5 block rounded-[1px]"
              style={{
                backgroundColor:
                  idx < filled
                    ? isOverBudget
                      ? '#fb7185'
                      : idx > 12
                        ? '#ff4d94'
                        : idx > 8
                          ? '#facc15'
                          : '#38bdf8'
                    : 'rgba(86, 212, 255, 0.16)',
              }}
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div
        className="h-2 w-full rounded-full overflow-hidden"
        style={{ backgroundColor: 'rgba(128, 128, 128, 0.22)' }}
      >
        <div
          className="h-full transition-all duration-300"
          style={{
            width: `${safeUsed}%`,
            backgroundColor: isOverBudget
              ? 'var(--era-danger)'
              : safeUsed >= 80
                ? 'var(--era-warning)'
                : 'var(--era-accent)',
          }}
        />
      </div>
      <svg viewBox="0 0 180 38" className="w-full h-9 overflow-visible" aria-hidden="true">
        <polyline
          fill="none"
          stroke="var(--era-accent)"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={sparkPath}
        />
      </svg>
    </div>
  );
};

/**
 * Theme-specific Habit Icon Badge (glowing planets in Space Odyssey, badges in Treehouse, etc.)
 */
export const ThemeHabitBadge: React.FC<{
  universeId: UniverseId;
  index: number;
  done: boolean;
}> = ({ universeId, index, done }) => {
  if (universeId === 'space-odyssey') {
    const planets = [
      { bg: '#22c55e', ring: '#38bdf8' },
      { bg: '#f97316', ring: '#fdba74' },
      { bg: '#eab308', ring: '#fde047' },
      { bg: '#3b82f6', ring: '#93c5fd' },
    ];
    const p = planets[index % planets.length];
    return (
      <span
        className="w-5 h-5 rounded-full shrink-0 inline-flex items-center justify-center"
        style={{
          background: `radial-gradient(circle at 30% 30%, ${p.ring}, ${p.bg})`,
          boxShadow: done ? `0 0 10px ${p.bg}` : 'none',
          opacity: done ? 1 : 0.72,
        }}
        aria-hidden="true"
      />
    );
  }

  if (universeId === 'alpine-chalet') {
    return (
      <span
        className="w-4 h-4 rounded-full shrink-0 border-2 inline-block"
        style={{
          borderColor: done ? '#e39a46' : 'var(--era-border-strong)',
          backgroundColor: done ? '#e39a46' : 'transparent',
        }}
        aria-hidden="true"
      />
    );
  }

  return null;
};

/**
 * Interactive Water Glasses / Arcade Flasks / Bakery Teacups Bar
 * Caps progress at 100% with bonus badge (never shows awkward 10/8 overflow) & editable daily goal.
 */
export const ThemeHydrationVisual: React.FC<{
  universeId: UniverseId;
  glasses: number;
  target: number;
  onSelectCount: (nextCount: number) => void;
  onChangeTarget?: (nextTarget: number) => void;
}> = ({ universeId, glasses, target, onSelectCount, onChangeTarget }) => {
  const safeTarget = Math.max(1, Math.min(24, Math.round(target || 8)));
  const cappedCount = Math.min(glasses, safeTarget);
  const bonusCount = Math.max(0, glasses - safeTarget);
  const goalComplete = glasses >= safeTarget;
  const pct = Math.min(100, Math.round((glasses / safeTarget) * 100));

  const unitLabel =
    universeId === 'retro-arcade' || universeId === 'storybook-treehouse'
      ? 'Flasks'
      : universeId === 'parisian-bakery'
        ? 'Cups'
        : 'Glasses';

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
          <span>
            Water:{' '}
            <strong className="era-mono tabular-nums">
              {cappedCount}/{safeTarget}
            </strong>{' '}
            {unitLabel}
          </span>
          {goalComplete && (
            <span
              className="px-1.5 py-0.5 text-[10px] font-bold era-mono"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--era-success) 18%, var(--era-surface))',
                color: 'var(--era-success)',
                border: '1px solid color-mix(in srgb, var(--era-success) 45%, transparent)',
                borderRadius: '4px',
              }}
            >
              {bonusCount > 0 ? `+${bonusCount} bonus` : 'Goal Complete!'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1" role="group" aria-label="Water intake controls">
          <button
            type="button"
            onClick={() => onSelectCount(Math.max(0, glasses - 1))}
            aria-label="Decrease water intake"
            className="w-6 h-6 text-xs font-bold flex items-center justify-center"
            style={{
              backgroundColor: 'var(--era-surface)',
              border: '1px solid var(--era-border-strong)',
              borderRadius: '6px',
            }}
          >
            −
          </button>
          <button
            type="button"
            onClick={() => onSelectCount(Math.min(30, glasses + 1))}
            aria-label="Log one more glass of water"
            className="w-6 h-6 text-xs font-bold flex items-center justify-center"
            style={{
              backgroundColor: goalComplete ? 'var(--era-success)' : 'var(--era-accent)',
              color: 'var(--era-accent-text)',
              borderRadius: '6px',
            }}
          >
            +
          </button>
        </div>
      </div>

      {/* Capped 100% Theme Progress Bar with Success/Accent Glow */}
      <div
        className="h-2 w-full rounded-full overflow-hidden"
        style={{ backgroundColor: 'var(--era-surface)' }}
      >
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{
            width: `${pct}%`,
            backgroundColor: goalComplete ? 'var(--era-success)' : 'var(--era-accent)',
            boxShadow: goalComplete
              ? '0 0 10px color-mix(in srgb, var(--era-success) 55%, transparent)'
              : 'none',
          }}
        />
      </div>

      {/* Direct Editable Daily Goal */}
      {onChangeTarget && (
        <div className="flex items-center justify-between text-[10px]" style={{ color: 'var(--era-text-muted)' }}>
          <span>Daily goal</span>
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => onChangeTarget(Math.max(1, safeTarget - 1))}
              aria-label="Decrease daily water goal"
              className="px-1.5 py-0.5 font-bold era-mono hover:opacity-80"
              style={{
                backgroundColor: 'var(--era-surface)',
                border: '1px solid var(--era-border)',
                borderRadius: '4px',
              }}
            >
              −
            </button>
            <span className="era-mono font-semibold px-1" style={{ color: 'var(--era-text-primary)' }}>
              {safeTarget}
            </span>
            <button
              type="button"
              onClick={() => onChangeTarget(Math.min(24, safeTarget + 1))}
              aria-label="Increase daily water goal"
              className="px-1.5 py-0.5 font-bold era-mono hover:opacity-80"
              style={{
                backgroundColor: 'var(--era-surface)',
                border: '1px solid var(--era-border)',
                borderRadius: '4px',
              }}
            >
              +
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
