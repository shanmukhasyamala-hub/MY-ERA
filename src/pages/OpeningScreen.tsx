import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, X } from 'lucide-react';
import { useTheme } from '../hooks/useTheme';
import type { UniverseId } from '../types';

interface OpeningScreenProps {
  onStartJourney: () => void;
  onDirectSignIn: () => void;
}

interface WorldSwatch {
  id: UniverseId;
  label: string;
  dotColor: string;
}

const WORLD_SWATCHES: WorldSwatch[] = [
  { id: 'pastel-scrapbook', label: 'Pastel Scrapbook', dotColor: '#E4C3BF' },
  { id: 'enchanted-studio', label: 'Enchanted Studio', dotColor: '#A6B49B' },
  { id: 'storybook-treehouse', label: 'Storybook Treehouse', dotColor: '#BA9670' },
  { id: 'parisian-bakery', label: 'Parisian Bakery', dotColor: '#D9AA8B' },
  { id: 'alpine-chalet', label: 'Grand Alpine Chalet', dotColor: '#A98569' },
  { id: 'retro-arcade', label: 'Retro Arcade', dotColor: '#7D8B9D' },
  { id: 'space-odyssey', label: 'Space Odyssey', dotColor: '#66738E' },
  { id: 'comic-heroes', label: 'Comic Heroes', dotColor: '#C26D53' },
  { id: 'vinyl-shop', label: 'Vinyl Record Shop', dotColor: '#8E6D53' },
  { id: 'cat-mouse-chase', label: 'The Cat & Mouse Chase', dotColor: '#C8A367' },
];

const EDITORIAL_STORIES = [
  {
    chapter: '01',
    title: 'Keep the days that quietly mattered',
    body: 'Pin Polaroids, voice notes, handwritten captions, and pressed stickers onto living daily, weekly, and yearly scrapbook boards you can export anytime.',
  },
  {
    chapter: '02',
    title: 'Follow your rhythm without the noise',
    body: 'Track moods, small daily habits, study focus sessions, and secret diary reflections in a space that feels like an open notebook on a quiet desk.',
  },
  {
    chapter: '03',
    title: 'Stay grounded with your plans and money',
    body: 'Log everyday spending, watch your savings goals grow steadily, and switch between 10 handcrafted worlds whenever your season changes—without losing a single entry.',
  },
];

export const OpeningScreen: React.FC<OpeningScreenProps> = ({
  onStartJourney,
  onDirectSignIn,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const { universeId, setUniverse } = useTheme();
  const [storiesOpen, setStoriesOpen] = useState(false);
  const [valleyImgError, setValleyImgError] = useState(false);
  const [eucalyptusImgError, setEucalyptusImgError] = useState(false);
  const [stampsImgError, setStampsImgError] = useState(false);
  const worldsBarRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!storiesOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setStoriesOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [storiesOpen]);

  const handleSelectWorld = (id: UniverseId) => {
    setUniverse(id, { silent: true });
  };

  return (
    <div
      className="relative min-h-screen w-full flex flex-col justify-between overflow-x-hidden selection:bg-[#5B6E4E]/20 selection:text-[#2C241E]"
      style={{
        backgroundColor: '#F5F0E6',
        color: '#2C241E',
        fontFamily: "'DM Sans', 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif",
      }}
    >
      {/* Subtle unbleached oatmeal linen paper grain & fiber texture */}
      <div
        className="pointer-events-none fixed inset-0 z-0"
        aria-hidden="true"
        style={{
          backgroundImage: `
            radial-gradient(circle at 18% 22%, rgba(255, 252, 245, 0.55) 0%, transparent 52%),
            radial-gradient(circle at 82% 76%, rgba(226, 214, 195, 0.28) 0%, transparent 55%),
            url("data:image/svg+xml,%3Csvg viewBox='0 0 260 260' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.048'/%3E%3C/svg%3E")
          `,
        }}
      />

      {/* Minimal Top Header */}
      <header
        className="relative z-20 w-full border-b"
        style={{ borderColor: 'rgba(44, 36, 30, 0.12)' }}
      >
        <div className="max-w-[1200px] mx-auto px-6 sm:px-10 h-[72px] flex items-center justify-between gap-6">
          <span
            className="text-[22px] sm:text-[24px] font-semibold tracking-[0.03em] whitespace-nowrap shrink-0 select-none"
            style={{
              fontFamily: "'Playfair Display', Georgia, 'Times New Roman', serif",
              color: '#2C241E',
            }}
          >
            MY ERA
          </span>

          <nav
            aria-label="Primary"
            className="flex items-center gap-7 sm:gap-9 text-[15px] font-normal"
          >
            <button
              type="button"
              onClick={onStartJourney}
              className="text-[#2C241E]/85 hover:text-[#2C241E] transition-colors whitespace-nowrap shrink-0 cursor-pointer underline-offset-4 hover:underline"
            >
              Worlds
            </button>
            <button
              type="button"
              onClick={() => setStoriesOpen(true)}
              className="text-[#2C241E]/85 hover:text-[#2C241E] transition-colors whitespace-nowrap shrink-0 cursor-pointer underline-offset-4 hover:underline"
            >
              Stories
            </button>
          </nav>

          <button
            type="button"
            onClick={onDirectSignIn}
            className="text-[15px] font-normal text-[#6B5F55] hover:text-[#2C241E] transition-colors whitespace-nowrap shrink-0 cursor-pointer py-2 px-1"
          >
            Sign in
          </button>
        </div>
      </header>

      {/* Centered Asymmetric Editorial Split Hero */}
      <main className="relative z-10 flex-1 flex items-center w-full">
        <div className="max-w-[1160px] mx-auto w-full px-6 sm:px-10 py-10 sm:py-12 lg:py-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-12 lg:gap-6">
            {/* Left Column: Editorial Headline, Subtext & Earthy Olive CTA */}
            <motion.div
              className="lg:col-span-5 flex flex-col items-start text-left"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            >
              <h1
                className="font-semibold tracking-[-0.015em] leading-[1.09] text-[#2C241E]"
                style={{
                  fontFamily: "'Playfair Display', Georgia, 'Times New Roman', serif",
                  fontSize: 'clamp(2.55rem, 4.4vw, 3.85rem)',
                  textWrap: 'balance',
                }}
              >
                <span className="block">A quiet home for</span>
                <span className="block">your everyday.</span>
              </h1>

              <p
                className="mt-6 text-[17px] sm:text-[18px] leading-[1.58] max-w-[425px]"
                style={{ color: '#4B4139' }}
              >
                Keep your memories, moods, plans, and money in one grounded place—shaped
                around 10 worlds you can switch anytime.
              </p>

              <motion.button
                type="button"
                onClick={onStartJourney}
                whileHover={prefersReducedMotion ? undefined : { y: -1 }}
                whileTap={prefersReducedMotion ? undefined : { scale: 0.985 }}
                className="group mt-9 inline-flex items-center gap-2.5 rounded-full px-7 py-3.5 text-[15.5px] font-medium text-[#FAF8F4] transition-colors duration-200 cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: '#5B6E4E',
                  boxShadow: '0 4px 14px rgba(44, 36, 30, 0.13)',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#4D5F41';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = '#5B6E4E';
                }}
              >
                <span>Open MY ERA</span>
                <ArrowRight
                  className="w-[17px] h-[17px] stroke-[1.9] transition-transform duration-200 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </motion.button>
            </motion.div>

            {/* Right Column: Tactile Lived-In Flat-Lay Collage */}
            <motion.div
              className="lg:col-span-7 flex items-center justify-center lg:justify-end"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            >
              <div className="relative w-full max-w-[530px] aspect-[530/435] select-none">
                {/* 1. Torn-Edge Handwritten Note with Brass Pushpin (Top Right) */}
                <div
                  className="absolute z-10"
                  style={{
                    right: '2.5%',
                    top: '13.5%',
                    width: '36.5%',
                    transform: 'rotate(7.2deg)',
                  }}
                >
                  <div className="relative w-full">
                    {/* Deckle / torn-paper sheet SVG */}
                    <svg
                      viewBox="0 0 216 142"
                      className="w-full h-auto block"
                      style={{
                        filter:
                          'drop-shadow(0 9px 18px rgba(44, 36, 30, 0.11)) drop-shadow(0 2px 4px rgba(44, 36, 30, 0.06))',
                      }}
                      aria-hidden="true"
                    >
                      <path
                        d="M5,7 L28,5 L52,8 L77,5 L104,7 L133,4 L161,7 L189,5 L210,8 L212,26 L209,47 L212,68 L210,93 L212,116 L209,134 L189,131 L167,136 L146,133 L123,137 L98,133 L73,137 L51,132 L28,135 L6,131 L4,111 L7,88 L4,62 L7,36 Z"
                        fill="#F8F5EE"
                        stroke="rgba(44, 36, 30, 0.06)"
                        strokeWidth="1"
                      />
                    </svg>

                    {/* 3D Brass Pushpin */}
                    <div
                      className="absolute left-1/2 -translate-x-1/2"
                      style={{ top: '2px' }}
                      aria-hidden="true"
                    >
                      {/* Cast shadow under pin */}
                      <div
                        className="absolute rounded-full"
                        style={{
                          width: '18px',
                          height: '18px',
                          left: '2.5px',
                          top: '4px',
                          background: 'rgba(44, 36, 30, 0.24)',
                          filter: 'blur(2.5px)',
                        }}
                      />
                      {/* Metallic brass head */}
                      <div
                        className="relative rounded-full"
                        style={{
                          width: '17px',
                          height: '17px',
                          background:
                            'radial-gradient(circle at 34% 30%, #F1DCA8 0%, #C5A05D 46%, #886733 82%, #5D431D 100%)',
                          boxShadow: 'inset 0 1px 1.5px rgba(255,250,235,0.75)',
                        }}
                      />
                    </div>

                    {/* Handwritten ink text */}
                    <div
                      className="absolute inset-0 flex flex-col items-center justify-center text-center px-3 pt-4 pb-2"
                      style={{
                        fontFamily: "'Caveat', cursive",
                        color: '#2C241E',
                        transform: 'rotate(-1deg)',
                      }}
                    >
                      <p className="text-[19px] sm:text-[23px] leading-[1.12] font-semibold tracking-[0.005em]">
                        Take a breath.
                      </p>
                      <p className="text-[19px] sm:text-[23px] leading-[1.12] font-semibold tracking-[0.005em]">
                        Remember today.
                      </p>
                    </div>
                  </div>
                </div>

                {/* 2. Vintage Postage Stamps tucked behind Savings Progress card */}
                <div
                  className="absolute z-10 pointer-events-none"
                  style={{
                    right: '0.5%',
                    top: '44.5%',
                    width: '30%',
                  }}
                  aria-hidden="true"
                >
                  {!stampsImgError ? (
                    <img
                      src="/landing/vintage-stamps.png"
                      alt=""
                      referrerPolicy="no-referrer"
                      onError={() => setStampsImgError(true)}
                      className="w-full h-auto block"
                      style={{
                        filter: 'drop-shadow(0 6px 12px rgba(44, 36, 30, 0.11))',
                      }}
                    />
                  ) : (
                    <div
                      className="w-24 h-24 rounded-sm border border-dashed"
                      style={{
                        backgroundColor: '#EFE4D4',
                        borderColor: 'rgba(194, 109, 83, 0.45)',
                      }}
                    />
                  )}
                </div>

                {/* 3. Tilted Polaroid Photo with Cream Masking Tape (Center-Left Anchor) */}
                <div
                  className="absolute z-20"
                  style={{
                    left: '16.5%',
                    top: '6%',
                    width: '47.5%',
                    transform: 'rotate(-7.1deg)',
                  }}
                >
                  <div
                    className="relative w-full"
                    style={{
                      background: 'linear-gradient(165deg, #F4F2EC 0%, #ECEAE2 100%)',
                      padding: '13px 13px 40px 13px',
                      borderRadius: '2px',
                      boxShadow:
                        '0 16px 32px rgba(44, 36, 30, 0.14), 0 3px 8px rgba(44, 36, 30, 0.08)',
                      border: '1px solid rgba(44, 36, 30, 0.05)',
                    }}
                  >
                    {/* Translucent cream masking tape centered at top */}
                    <div
                      className="absolute left-1/2 -translate-x-1/2 pointer-events-none"
                      style={{
                        top: '-13px',
                        width: '38%',
                        height: '25px',
                        background:
                          'linear-gradient(180deg, rgba(235, 224, 199, 0.88) 0%, rgba(226, 213, 186, 0.82) 100%)',
                        boxShadow: '0 2px 4px rgba(44, 36, 30, 0.07)',
                        clipPath:
                          'polygon(2% 4%, 98% 0%, 100% 24%, 98% 48%, 100% 76%, 97% 100%, 3% 96%, 0% 74%, 2% 46%, 0% 22%)',
                      }}
                      aria-hidden="true"
                    />

                    {/* Valley Photograph */}
                    <div
                      className="relative w-full aspect-square overflow-hidden"
                      style={{ backgroundColor: '#D8CEBE' }}
                    >
                      {!valleyImgError ? (
                        <img
                          src="/landing/valley-photo.png"
                          alt="Friends smiling together in a sunlit mountain valley"
                          referrerPolicy="no-referrer"
                          onError={() => setValleyImgError(true)}
                          className="w-full h-full object-cover block"
                        />
                      ) : (
                        <div
                          className="w-full h-full flex items-center justify-center text-xs"
                          style={{
                            background: 'linear-gradient(135deg, #C7B99E 0%, #8A9679 100%)',
                            color: '#FAF8F4',
                          }}
                        >
                          First day in the valley
                        </div>
                      )}
                      <div
                        className="pointer-events-none absolute inset-0"
                        style={{ boxShadow: 'inset 0 0 0 1px rgba(44, 36, 30, 0.08)' }}
                        aria-hidden="true"
                      />
                    </div>

                    {/* Handwritten Polaroid Caption */}
                    <p
                      className="mt-2.5 text-center text-[19px] sm:text-[22px] leading-none font-semibold tracking-[0.01em]"
                      style={{
                        fontFamily: "'Caveat', cursive",
                        color: '#342C25',
                      }}
                    >
                      First day in the valley
                    </p>
                  </div>
                </div>

                {/* 4. Pressed Eucalyptus Botanical Die-Cut Sticker (Overlapping Bottom-Left of Polaroid) */}
                <div
                  className="absolute z-30 pointer-events-none"
                  style={{
                    left: '2.5%',
                    top: '29.5%',
                    width: '34.5%',
                  }}
                  aria-hidden="true"
                >
                  {!eucalyptusImgError ? (
                    <img
                      src="/landing/eucalyptus-sticker.png"
                      alt=""
                      referrerPolicy="no-referrer"
                      onError={() => setEucalyptusImgError(true)}
                      className="w-full h-auto block"
                      style={{
                        filter:
                          'drop-shadow(0 8px 14px rgba(44, 36, 30, 0.13)) drop-shadow(0 2px 4px rgba(44, 36, 30, 0.07))',
                      }}
                    />
                  ) : null}
                </div>

                {/* 5. Warm Paper "Savings progress" Card (Overlapping Bottom-Right of Polaroid) */}
                <div
                  className="absolute z-30"
                  style={{
                    right: '11%',
                    bottom: '6.5%',
                    width: '45.5%',
                    transform: 'rotate(7.4deg)',
                  }}
                >
                  <div
                    className="w-full px-5 sm:px-6 pt-8 sm:pt-10 pb-6 sm:pb-7"
                    style={{
                      background: 'linear-gradient(155deg, #F4EBDD 0%, #EFE3D0 100%)',
                      borderRadius: '14px',
                      boxShadow:
                        '0 15px 30px rgba(44, 36, 30, 0.14), 0 3px 8px rgba(44, 36, 30, 0.07)',
                      border: '1px solid rgba(44, 36, 30, 0.06)',
                    }}
                  >
                    <p
                      className="text-[15px] sm:text-[17.5px] font-medium tracking-[-0.01em]"
                      style={{ color: '#2C241E' }}
                    >
                      Savings progress
                    </p>
                    <div
                      className="mt-3.5 h-[7px] w-full rounded-full overflow-hidden"
                      style={{ backgroundColor: '#DFCEB7' }}
                      role="progressbar"
                      aria-label="Savings progress"
                      aria-valuenow={68}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    >
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: '68%',
                          backgroundColor: '#C26D53',
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </main>

      {/* Bottom Theme Preview Bar: Explore worlds */}
      <footer
        ref={worldsBarRef}
        className="relative z-20 w-full border-t"
        style={{
          borderColor: 'rgba(44, 36, 30, 0.12)',
          backgroundColor: 'rgba(245, 240, 230, 0.72)',
        }}
      >
        <div className="max-w-[1200px] mx-auto px-6 sm:px-10 py-4 flex items-center gap-4 sm:gap-5">
          <span
            className="text-[14px] font-normal whitespace-nowrap shrink-0"
            style={{ color: '#6B5F55' }}
          >
            Explore worlds
          </span>

          <div
            className="flex items-center gap-2.5 sm:gap-3 overflow-x-auto py-0.5 flex-1"
            style={{ scrollbarWidth: 'none' }}
            role="list"
            aria-label="Explore worlds"
          >
            {WORLD_SWATCHES.map((world) => {
              const isSelected = universeId === world.id;
              return (
                <button
                  key={world.id}
                  type="button"
                  onClick={() => handleSelectWorld(world.id)}
                  aria-pressed={isSelected}
                  className="inline-flex items-center gap-2.5 rounded-full px-4 py-2 text-[14px] font-normal whitespace-nowrap shrink-0 transition-all duration-150 cursor-pointer"
                  style={{
                    backgroundColor: isSelected ? '#ECEEE7' : '#FAF6EE',
                    border: isSelected
                      ? '1px solid #5B6E4E'
                      : '1px solid rgba(44, 36, 30, 0.16)',
                    color: '#2C241E',
                    boxShadow: isSelected
                      ? '0 1px 4px rgba(91, 110, 78, 0.14)'
                      : '0 1px 2px rgba(44, 36, 30, 0.03)',
                  }}
                >
                  <span
                    className="w-[10px] h-[10px] rounded-full shrink-0"
                    style={{ backgroundColor: world.dotColor }}
                    aria-hidden="true"
                  />
                  <span>{world.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </footer>

      {/* Quiet Editorial "Stories" Modal (triggered by Stories link in header) */}
      <AnimatePresence>
        {storiesOpen && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            style={{ backgroundColor: 'rgba(44, 36, 30, 0.36)', backdropFilter: 'blur(3px)' }}
            onClick={() => setStoriesOpen(false)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="landing-stories-title"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[540px] rounded-2xl p-6 sm:p-8 border"
              style={{
                backgroundColor: '#F5F0E6',
                borderColor: 'rgba(44, 36, 30, 0.15)',
                boxShadow: '0 24px 48px rgba(44, 36, 30, 0.18)',
                color: '#2C241E',
              }}
            >
              <div className="flex items-start justify-between gap-4 pb-4 border-b" style={{ borderColor: 'rgba(44, 36, 30, 0.12)' }}>
                <div>
                  <h2
                    id="landing-stories-title"
                    className="text-2xl font-semibold tracking-[-0.01em]"
                    style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                  >
                    Everyday stories in MY ERA
                  </h2>
                  <p className="mt-1 text-sm" style={{ color: '#6B5F55' }}>
                    One calm personal studio shaped around how you actually live.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setStoriesOpen(false)}
                  aria-label="Close stories"
                  className="p-2 rounded-full text-[#6B5F55] hover:text-[#2C241E] hover:bg-[#2C241E]/5 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="divide-y" style={{ borderColor: 'rgba(44, 36, 30, 0.1)' }}>
                {EDITORIAL_STORIES.map((story) => (
                  <div key={story.chapter} className="py-4 flex items-start gap-4">
                    <span
                      className="text-sm font-medium pt-0.5 tabular-nums shrink-0"
                      style={{ color: '#C26D53' }}
                    >
                      {story.chapter}.
                    </span>
                    <div>
                      <h3 className="text-[15.5px] font-semibold text-[#2C241E]">
                        {story.title}
                      </h3>
                      <p className="mt-1 text-[14px] leading-relaxed" style={{ color: '#52473E' }}>
                        {story.body}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-5 pt-4 border-t flex items-center justify-between gap-4" style={{ borderColor: 'rgba(44, 36, 30, 0.12)' }}>
                <button
                  type="button"
                  onClick={() => {
                    setStoriesOpen(false);
                    onDirectSignIn();
                  }}
                  className="text-sm text-[#6B5F55] hover:text-[#2C241E] transition-colors cursor-pointer"
                >
                  Already have an account? Sign in
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStoriesOpen(false);
                    onStartJourney();
                  }}
                  className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium text-[#FAF8F4] transition-colors cursor-pointer whitespace-nowrap"
                  style={{ backgroundColor: '#5B6E4E' }}
                >
                  <span>Open MY ERA</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
