import React from 'react';
import type { UniverseId } from '../types';

export type StickerSilhouette =
  | 'circle'
  | 'stamp'
  | 'pill'
  | 'starburst'
  | 'shield'
  | 'heart'
  | 'ticket'
  | 'cloud'
  | 'diamond'
  | 'rounded';

export interface VisionStickerDef {
  id: string;
  universeId: UniverseId;
  label: string;
  featured?: boolean; // Signature stickers from the official reference sheet
  keywords: string;
  // For catalog extra stickers (30 per theme) rendered in crisp die-cut SVG
  glyph?: string;
  sublabel?: string;
  silhouette?: StickerSilhouette;
  bg?: string;
  accent?: string;
  ink?: string;
}

export const UNIVERSE_DISPLAY_ORDER: Array<{ id: UniverseId; name: string }> = [
  { id: 'pastel-scrapbook', name: 'Pastel Scrapbook' },
  { id: 'retro-arcade', name: 'Retro Arcade' },
  { id: 'space-odyssey', name: 'Space Odyssey' },
  { id: 'enchanted-studio', name: 'Enchanted Studio' },
  { id: 'comic-heroes', name: 'Comic Heroes' },
  { id: 'storybook-treehouse', name: 'Storybook Treehouse' },
  { id: 'vinyl-shop', name: 'Vinyl Record Shop' },
  { id: 'parisian-bakery', name: 'Parisian Corner Bakery' },
  { id: 'alpine-chalet', name: 'Grand Alpine Chalet' },
  { id: 'cat-mouse-chase', name: 'The Cat & Mouse Chase' },
];

type ExtraSeed = [string, string, StickerSilhouette, string, string];

function expandExtras(
  universeId: UniverseId,
  palette: { bg: string; alt: string; accent: string; ink: string },
  seeds: ExtraSeed[]
): VisionStickerDef[] {
  return seeds.map(([slug, label, silhouette, glyph, sublabel], idx) => ({
    id: `${universeId}-${slug}`,
    universeId,
    label,
    keywords: `${label.toLowerCase()} ${slug.replace(/-/g, ' ')} ${sublabel.toLowerCase()}`,
    glyph,
    sublabel,
    silhouette,
    bg: idx % 2 === 0 ? palette.bg : palette.alt,
    accent: palette.accent,
    ink: palette.ink,
  }));
}

/* ============================================================================
   350+ OFFICIAL THEME STICKERS (5 Signature + 30 Extra Per Theme × 10 Themes)
   ============================================================================ */

const PASTEL_EXTRAS: ExtraSeed[] = [
  ['ribbon-loop', 'Pink Ribbon', 'pill', '🎀', 'SWEET'],
  ['love-letter', 'Love Letter', 'stamp', '💌', 'NOTE'],
  ['pastel-heart', 'Blush Heart', 'heart', '🩷', 'LOVE'],
  ['dream-cloud', 'Dream Cloud', 'cloud', '☁️', 'SOFT'],
  ['diary-book', 'Mini Journal', 'rounded', '📓', 'DIARY'],
  ['fountain-pen', 'Calligraphy Pen', 'pill', '✒️', 'INK'],
  ['pastel-star', 'Pastel Star', 'starburst', '⭐', 'WISH'],
  ['sparkles', 'Golden Sparkles', 'circle', '✨', 'GLOW'],
  ['butterfly', 'Meadow Butterfly', 'circle', '🦋', 'FREE'],
  ['pink-tulip', 'Pink Tulip', 'stamp', '🌷', 'BLOOM'],
  ['strawberry', 'Sweet Berry', 'heart', '🍓', 'FRESH'],
  ['airmail-stamp', 'Floral Stamp', 'stamp', '📮', 'POST'],
  ['cinema-ticket', 'Scrap Ticket', 'ticket', '🎟️', 'ADMIT'],
  ['scented-candle', 'Cozy Candle', 'rounded', '🕯️', 'WARM'],
  ['pearl-charm', 'Pearl Charm', 'circle', '🫧', 'PEARL'],
  ['cherry-blossom', 'Sakura Petal', 'circle', '🌸', 'SPRING'],
  ['pressed-rose', 'Pressed Rose', 'stamp', '🌹', 'PETAL'],
  ['teacup', 'Rose Teacup', 'rounded', '🫖', 'TEA'],
  ['camera', 'Instant Camera', 'rounded', '📷', 'SNAP'],
  ['bookmark', 'Silk Bookmark', 'ticket', '🔖', 'READ'],
  ['wax-seal', 'Blush Seal', 'circle', '🏵️', 'SEAL'],
  ['macaron', 'Sweet Macaron', 'pill', '🧁', 'TREAT'],
  ['washi-roll', 'Washi Tape Roll', 'rounded', '🩹', 'CRAFT'],
  ['sunbeam', 'Morning Sun', 'starburst', '☀️', 'DAY'],
  ['crescent', 'Sleepy Moon', 'cloud', '🌙', 'DREAM'],
  ['vintage-key', 'Diary Key', 'shield', '🗝️', 'SECRET'],
  ['rainbow', 'Pastel Rainbow', 'cloud', '🌈', 'HOPE'],
  ['clover', 'Lucky Clover', 'circle', '🍀', 'LUCK'],
  ['music-box', 'Soft Melody', 'pill', '🎵', 'TUNE'],
  ['gift-bow', 'Wrapped Dream', 'rounded', '🎁', 'GIFT'],
];

const ARCADE_EXTRAS: ExtraSeed[] = [
  ['pixel-sword', 'Pixel Sword', 'shield', '⚔️', 'ATK+9'],
  ['health-potion', 'Mana Potion', 'rounded', '🧪', 'HP+50'],
  ['game-pad', 'Retro Controller', 'pill', '🎮', 'P1'],
  ['gold-coin', 'Bonus Coin', 'circle', '🪙', '+100'],
  ['power-shroom', 'Power Shroom', 'circle', '🍄', '1-UP'],
  ['mix-cassette', 'Synth Cassette', 'ticket', '📼', '8-BIT'],
  ['neon-bolt', 'Neon Lightning', 'starburst', '⚡', 'TURBO'],
  ['crt-monitor', 'CRT Screen', 'rounded', '🖥️', '60HZ'],
  ['one-up', '1UP Badge', 'shield', '🟢', '1-UP'],
  ['floppy-disk', 'Save Floppy', 'rounded', '💾', 'SAVE'],
  ['arcade-phones', 'Neon Headset', 'circle', '🎧', 'CHIP'],
  ['pixel-dice', 'Critical Dice', 'diamond', '🎲', 'ROLL'],
  ['arcade-trophy', 'Champ Trophy', 'shield', '🏆', 'WIN'],
  ['cyber-shield', 'Aegis Shield', 'shield', '🛡️', 'DEF+8'],
  ['pixel-crown', 'High Crown', 'starburst', '👑', 'KING'],
  ['laser-ray', 'Laser Blaster', 'pill', '🔫', 'PEW!'],
  ['pixel-ghost', 'Arcade Ghost', 'cloud', '👾', 'WAVE'],
  ['alien-invader', 'Space Invader', 'diamond', '👽', 'BOSS'],
  ['pixel-gem', 'Power Gem', 'diamond', '💎', 'RARE'],
  ['pixel-fire', 'Combo Flame', 'starburst', '🔥', 'X10'],
  ['speed-boot', 'Dash Boots', 'pill', '👟', 'FAST'],
  ['retro-key', 'Dungeon Key', 'ticket', '🔑', 'GATE'],
  ['pixel-bomb', 'Mega Bomb', 'circle', '💣', 'BOOM'],
  ['warp-portal', 'Warp Portal', 'circle', '🌀', 'WARP'],
  ['robot-buddy', 'Mecha Buddy', 'rounded', '🤖', 'BOT'],
  ['score-100', 'Max Score', 'ticket', '💯', 'MAX'],
  ['insert-coin', 'Insert Coin', 'ticket', '🎰', 'PLAY'],
  ['pixel-rocket', 'Star Fighter', 'shield', '🚀', 'LVL 9'],
  ['sound-wave', 'Chiptune Wave', 'pill', '🔊', 'SFX'],
  ['finish-flag', 'Stage Clear', 'stamp', '🏁', 'CLEAR'],
];

const SPACE_EXTRAS: ExtraSeed[] = [
  ['shooting-star', 'Shooting Star', 'starburst', '🌠', 'WISH'],
  ['blue-comet', 'Ice Comet', 'pill', '☄️', 'ORBIT'],
  ['galaxy-swirl', 'Spiral Galaxy', 'circle', '🌌', 'DEEP'],
  ['constellation', 'Star Chart', 'stamp', '✨', 'MAP'],
  ['telescope', 'Observatory', 'rounded', '🔭', 'GAZE'],
  ['ufo-saucer', 'Classic UFO', 'cloud', '🛸', 'BEAM'],
  ['moon-phase', 'Lunar Phase', 'pill', '🌗', 'CYCLE'],
  ['star-compass', 'Astro Compass', 'circle', '🧭', 'NORTH'],
  ['space-shuttle', 'Orbiter', 'shield', '🚀', 'LAUNCH'],
  ['nebula-heart', 'Nebula Heart', 'heart', '💜', 'NOVA'],
  ['alien-flora', 'Lunar Sprout', 'circle', '🪴', 'BIO'],
  ['meteor-rock', 'Meteorite', 'diamond', '🪨', 'DUST'],
  ['solar-flare', 'Golden Sun', 'starburst', '☀️', 'SOLAR'],
  ['earth-globe', 'Blue Marble', 'circle', '🌍', 'HOME'],
  ['radar-dish', 'Deep Radar', 'rounded', '📡', 'PING'],
  ['full-moon', 'Harvest Moon', 'circle', '🌕', 'LUNA'],
  ['star-cluster', 'Pleiades', 'diamond', '💫', 'DRIFT'],
  ['mission-flag', 'Lunar Flag', 'stamp', '🚩', 'LAND'],
  ['gravity-ring', 'Zero-G Ring', 'circle', '🪐', 'FLOAT'],
  ['astro-boots', 'Moon Boots', 'rounded', '🥾', 'STEP'],
  ['cosmic-eye', 'Starlight Eye', 'diamond', '👁️', 'SEE'],
  ['eclipse', 'Total Eclipse', 'circle', '🌑', 'UMBRA'],
  ['aurora', 'Solar Aurora', 'cloud', '🌠', 'GLOW'],
  ['star-ticket', 'Orbit Pass', 'ticket', '🎫', 'MARS'],
  ['crystal-orb', 'Stardust Orb', 'circle', '🔮', 'ETHER'],
  ['capsule', 'Crew Capsule', 'shield', '🛰️', 'CREW'],
  ['oxygen-tank', 'Star Pack', 'rounded', '🎒', 'EVA'],
  ['pulsar', 'Pulsar Beam', 'starburst', '✴️', 'PULSE'],
  ['milky-way', 'Milky Way', 'pill', '🌌', 'ARC'],
  ['horizon-tag', 'Mission Log', 'ticket', '📋', 'LOG 1'],
];

const ENCHANTED_EXTRAS: ExtraSeed[] = [
  ['paint-brushes', 'Sable Brushes', 'pill', '🖌️', 'ART'],
  ['sketchbook', 'Linen Sketchbook', 'rounded', '📖', 'STUDY'],
  ['fountain-pen', 'Brass Nib Pen', 'pill', '✒️', 'WRITE'],
  ['ink-bottle', 'Sepia Inkwell', 'rounded', '🫙', 'INK'],
  ['forest-shroom', 'Chanterelle', 'circle', '🍄', 'WOODS'],
  ['herbal-tea', 'Chamomile Cup', 'rounded', '🍵', 'BREW'],
  ['quartz-crystal', 'Raw Quartz', 'diamond', '💎', 'LIGHT'],
  ['dried-lavender', 'Lavender Bundle', 'stamp', '🪻', 'SCENT'],
  ['brass-scissors', 'Tailor Shears', 'pill', '✂️', 'CRAFT'],
  ['botanic-seal', 'Leaf Wax Seal', 'circle', '🏵️', 'SEAL'],
  ['loupe-glass', 'Botanist Loupe', 'circle', '🔍', 'STUDY'],
  ['field-compass', 'Brass Compass', 'circle', '🧭', 'FIND'],
  ['luna-moth', 'Luna Moth', 'cloud', '🦋', 'DUSK'],
  ['oak-acorn', 'Woodland Acorn', 'shield', '🌰', 'SEED'],
  ['olive-sprig', 'Olive Branch', 'stamp', '🌿', 'PEACE'],
  ['pressed-leaf', 'Autumn Maple', 'stamp', '🍁', 'PRESS'],
  ['apothecary', 'Herb Vial', 'rounded', '🧪', 'ELIXIR'],
  ['candle-holder', 'Taper Candle', 'rounded', '🕯️', 'GLOW'],
  ['vintage-frame', 'Gilded Frame', 'stamp', '🖼️', 'WORK'],
  ['quill-scroll', 'Parchment Scroll', 'ticket', '📜', 'LORE'],
  ['honey-bee', 'Garden Bee', 'circle', '🐝', 'POLLEN'],
  ['sunflower', 'Pressed Sun', 'circle', '🌻', 'WARM'],
  ['book-stack', 'Atelier Tomes', 'rounded', '📚', 'READ'],
  ['brass-key', 'Studio Key', 'shield', '🗝️', 'OPEN'],
  ['watercolor', 'Pigment Pan', 'pill', '🎨', 'TINT'],
  ['tea-kettle', 'Copper Kettle', 'rounded', '🫖', 'STEAM'],
  ['feather-pen', 'Goose Quill', 'pill', '🪶', 'DRAFT'],
  ['pocket-watch', 'Atelier Watch', 'circle', '⏱️', 'TIME'],
  ['moon-herb', 'Night Bloom', 'cloud', '🌙', 'MUSE'],
  ['studio-tag', 'Atelier Stamp', 'ticket', '🏷️', 'NO.01'],
];

const COMIC_EXTRAS: ExtraSeed[] = [
  ['boom-burst', 'BOOM! Burst', 'starburst', '💥', 'BOOM!'],
  ['zap-bolt', 'ZAP! Bolt', 'starburst', '⚡', 'ZAP!'],
  ['level-up', 'LEVEL UP!', 'shield', '⬆️', 'LVL+'],
  ['hero-cape', 'Hero Cape', 'shield', '🦸', 'FLY'],
  ['hero-shield', 'Power Shield', 'shield', '🛡️', 'GUARD'],
  ['speech-bubble', 'Action Bubble', 'cloud', '💬', 'HEY!'],
  ['thought-cloud', 'Master Plan', 'cloud', '💭', 'IDEA!'],
  ['star-emblem', 'Hero Star', 'starburst', '⭐', 'STAR'],
  ['megaphone', 'Shout Out', 'pill', '📣', 'LOUD!'],
  ['hero-trophy', 'Victory Cup', 'shield', '🏆', 'CHAMPS'],
  ['golden-wings', 'Speed Wings', 'cloud', '🪽', 'SOAR'],
  ['fist-bump', 'Power Fist', 'starburst', '👊', 'SMASH'],
  ['comic-arrow', 'Action Arrow', 'pill', '➡️', 'GO!'],
  ['comic-clock', 'Crunch Time', 'circle', '⏰', 'NOW!'],
  ['jet-rocket', 'Jet Pack', 'shield', '🚀', 'ZOOM!'],
  ['wham-bang', 'WHAM! Burst', 'starburst', '💢', 'WHAM!'],
  ['spotlight', 'Signal Beam', 'circle', '🔦', 'CALL'],
  ['comic-crown', 'Super Crown', 'starburst', '👑', 'EPIC'],
  ['fire-trail', 'Blaze Trail', 'starburst', '🔥', 'HOT!'],
  ['bullseye', 'Direct Hit', 'circle', '🎯', 'BULL'],
  ['diamond-core', 'Power Core', 'diamond', '💎', 'MAX'],
  ['comic-heart', 'Hero Heart', 'heart', '❤️', 'BRAVE'],
  ['comic-book', 'Issue #1', 'stamp', '📕', '#001'],
  ['stopwatch', 'Turbo Timer', 'circle', '⏱️', 'FAST'],
  ['victory-v', 'Victory Sign', 'pill', '✌️', 'WIN!'],
  ['magnet', 'Hero Magnet', 'rounded', '🧲', 'PULL'],
  ['comic-ticket', 'Premiere Pass', 'ticket', '🎟️', 'HERO'],
  ['spark-ring', 'Energy Ring', 'circle', '💫', 'ZING!'],
  ['muscle-flex', 'Power Boost', 'pill', '💪', 'STRONG'],
  ['exclamation', 'Plot Twist!', 'starburst', '❗', 'WAIT!'],
];

const TREEHOUSE_EXTRAS: ExtraSeed[] = [
  ['woodland-owl', 'Wise Owl', 'circle', '🦉', 'HOOT'],
  ['red-fox', 'Forest Fox', 'circle', '🦊', 'TRAIL'],
  ['pinecone', 'Cedar Pinecone', 'stamp', '🌲', 'PINE'],
  ['maple-leaf', 'Maple Leaf', 'stamp', '🍁', 'FALL'],
  ['wooden-key', 'Treehouse Key', 'shield', '🗝️', 'LOFT'],
  ['trail-compass', 'Trail Compass', 'circle', '🧭', 'EAST'],
  ['storybook', 'Open Storybook', 'rounded', '📖', 'TALE'],
  ['feather-quill', 'Robin Feather', 'pill', '🪶', 'INK'],
  ['honey-jar', 'Wild Honey', 'rounded', '🍯', 'GOLD'],
  ['birdhouse', 'Cedar Birdhouse', 'rounded', '🏡', 'NEST'],
  ['garden-snail', 'Mossy Snail', 'circle', '🐌', 'SLOW'],
  ['campfire', 'Cozy Campfire', 'starburst', '🔥', 'WARM'],
  ['rain-boots', 'Muddy Boots', 'rounded', '🥾', 'WALK'],
  ['forest-scroll', 'Treasure Map', 'ticket', '🗺️', 'MAP'],
  ['songbird', 'Bluebird', 'circle', '🐦', 'SING'],
  ['squirrel', 'Acorn Squirrel', 'circle', '🐿️', 'CLIMB'],
  ['fern-leaf', 'Woodland Fern', 'stamp', '🌿', 'MOSS'],
  ['wild-berries', 'Forest Berries', 'heart', '🫐', 'PICK'],
  ['rope-knot', 'Twine Knot', 'pill', '🪢', 'TIE'],
  ['chamomile', 'Wild Daisy', 'circle', '🌼', 'FIELD'],
  ['butterfly', 'Meadow Wing', 'circle', '🦋', 'GLIDE'],
  ['tea-mug', 'Spruce Mug', 'rounded', '☕', 'COZY'],
  ['deer-antler', 'Forest Stag', 'shield', '🦌', 'WILD'],
  ['firefly-jar', 'Firefly Jar', 'rounded', '✨', 'GLOW'],
  ['wood-badge', 'Scout Patch', 'shield', '🏕️', 'CAMP'],
  ['tree-ring', 'Oak Ring', 'circle', '🪵', 'ROOTS'],
  ['raindrop', 'Morning Dew', 'heart', '💧', 'FRESH'],
  ['apple-basket', 'Orchard Apple', 'circle', '🍎', 'CRISP'],
  ['moon-owl', 'Starry Canopy', 'cloud', '🌙', 'NIGHT'],
  ['post-card', 'Forest Post', 'ticket', '📮', 'SEND'],
];

const VINYL_EXTRAS: ExtraSeed[] = [
  ['vintage-mic', 'Studio Mic', 'rounded', '🎙️', 'LIVE'],
  ['guitar-pick', 'Tour Pick', 'shield', '🎸', 'ROCK'],
  ['electric-gtr', 'Electric Guitar', 'pill', '🎸', 'RIFF'],
  ['piano-keys', 'Ivory Keys', 'ticket', '🎹', 'JAZZ'],
  ['music-notes', 'Eighth Notes', 'circle', '🎵', 'BEAT'],
  ['megaphone', 'Stage Bullhorn', 'pill', '📣', 'LOUD'],
  ['boombox', 'Retro Boombox', 'rounded', '📻', 'FM'],
  ['studio-lamp', 'Warm Lamp', 'circle', '💡', 'VIBE'],
  ['shades', 'Tour Shades', 'pill', '🕶️', 'COOL'],
  ['tube-amp', 'Tube Amplifier', 'rounded', '🔊', '11/10'],
  ['vinyl-crate', 'Record Crate', 'stamp', '📦', 'DIG'],
  ['stage-star', 'Headliner Star', 'starburst', '⭐', 'MAIN'],
  ['band-badge', 'VIP Pass', 'ticket', '🪪', 'VIP'],
  ['retro-radio', 'Hi-Fi Tuner', 'rounded', '📻', 'MONO'],
  ['drum-kit', 'Snare & Kick', 'circle', '🥁', 'GROOVE'],
  ['saxophone', 'Midnight Sax', 'shield', '🎷', 'SOUL'],
  ['violin-bow', 'Strings', 'pill', '🎻', 'SOLO'],
  ['metronome', 'Tempo Click', 'diamond', '⏱️', '120BPM'],
  ['vinyl-heart', 'Love Vinyl', 'heart', '🖤', 'SPIN'],
  ['backstage', 'Backstage Tag', 'ticket', '🎟️', 'CREW'],
  ['eq-bars', 'Sound Levels', 'rounded', '🎛️', 'MIX'],
  ['encore', 'Encore Flame', 'starburst', '🔥', 'ENCORE'],
  ['record-needle', 'Diamond Stylus', 'diamond', '💎', 'HI-FI'],
  ['coffee-gig', 'Late Espresso', 'rounded', '☕', 'NIGHT'],
  ['spotlight', 'Stage Beam', 'circle', '🔦', 'SHOW'],
  ['tour-van', 'Tour Bus', 'pill', '🚐', 'ROAD'],
  ['poster-pin', 'Gig Poster', 'stamp', '🪧', 'TONITE'],
  ['treble-clef', 'Treble Clef', 'circle', '🎼', 'NOTE'],
  ['a-side-tag', 'A-Side 45RPM', 'pill', '💿', 'SIDE A'],
  ['b-side-tag', 'B-Side Cut', 'pill', '📀', 'SIDE B'],
];

const PARISIAN_EXTRAS: ExtraSeed[] = [
  ['baguette', 'Warm Baguette', 'pill', '🥖', 'PAIN'],
  ['macaron-stack', 'Macaron Tower', 'circle', '🧁', 'DOUX'],
  ['porcelain-cup', 'Porcelain Cup', 'rounded', '🫖', 'THÉ'],
  ['red-beret', 'Velvet Beret', 'cloud', '👒', 'CHIC'],
  ['paris-bike', 'Café Bicycle', 'pill', '🚲', 'RUE'],
  ['menu-card', 'Menu du Jour', 'stamp', '📜', 'CAFÉ'],
  ['rose-wax', 'Rose Wax Seal', 'circle', '🏵️', 'PARIS'],
  ['silk-ribbon', 'Satin Ribbon', 'pill', '🎀', 'JOLI'],
  ['pastry-whisk', 'Baker Whisk', 'rounded', '🥄', 'CHEF'],
  ['cake-slice', 'Fraisier Cake', 'heart', '🍰', 'SUCRÉ'],
  ['jam-jar', 'Apricot Jam', 'rounded', '🫙', 'MATIN'],
  ['sugar-cube', 'Café Sugar', 'diamond', '🧊', 'DOUX'],
  ['lace-doily', 'Lace Doily', 'circle', '❄️', 'FINE'],
  ['perfume', 'Eau de Parfum', 'rounded', '🧴', 'FLEUR'],
  ['cafe-chair', 'Bistro Table', 'stamp', '🪑', 'TERRACE'],
  ['eclair', 'Choc Éclair', 'pill', '🍫', 'CHOC'],
  ['bouquet', 'Market Peonies', 'circle', '💐', 'FLEURS'],
  ['champagne', 'Toast Glass', 'shield', '🥂', 'SANTÉ'],
  ['vintage-clock', 'Bistro Clock', 'circle', '🕰️', 'MIDI'],
  ['fountain-pen', 'Postcard Pen', 'pill', '✒️', 'ÉCRIRE'],
  ['love-paris', 'Mon Amour', 'heart', '💗', 'AMOUR'],
  ['pretzel-bun', 'Brioche Bun', 'circle', '🥐', 'CHAUD'],
  ['cherry-tart', 'Cherry Tart', 'circle', '🍒', 'TARTE'],
  ['metro-ticket', 'Métro Ticket', 'ticket', '🎫', 'LIGNE 1'],
  ['parisian-cat', 'Bistro Cat', 'circle', '🐈', 'CHAT'],
  ['lamp-post', 'Street Lamp', 'stamp', '🏮', 'SOIR'],
  ['golden-star', 'Étoile Star', 'starburst', '✨', 'RÊVE'],
  ['bookshop', 'Seine Book', 'rounded', '📕', 'LIVRE'],
  ['umbrella', 'Rainy Paris', 'cloud', '☂️', 'PLUIE'],
  ['cafe-sign', 'Ouvert Sign', 'ticket', '🏷️', 'OUVERT'],
];

const ALPINE_EXTRAS: ExtraSeed[] = [
  ['trail-lantern', 'Brass Lantern', 'rounded', '🏮', 'GLOW'],
  ['lodge-fire', 'Hearth Fire', 'starburst', '🔥', 'WARM'],
  ['spruce-tree', 'Alpine Spruce', 'shield', '🌲', 'PINE'],
  ['hot-cocoa', 'Spiced Cocoa', 'rounded', '☕', 'COZY'],
  ['wool-mittens', 'Wool Mittens', 'heart', '🧤', 'KNIT'],
  ['plaid-scarf', 'Tartan Scarf', 'pill', '🧣', 'PLAID'],
  ['ski-goggles', 'Alpine Goggles', 'pill', '🥽', 'SLOPE'],
  ['snow-globe', 'Winter Globe', 'circle', '❄️', 'SNOW'],
  ['topo-map', 'Summit Map', 'stamp', '🗺️', 'ROUTE'],
  ['rucksack', 'Canvas Pack', 'rounded', '🎒', 'GEAR'],
  ['steel-thermos', 'Camp Thermos', 'rounded', '🫖', 'HOT'],
  ['cabin-key', 'Chalet Key', 'shield', '🗝️', 'LODGE'],
  ['binoculars', 'Peak Optics', 'pill', '🔭', 'VIEW'],
  ['wood-sled', 'Timber Sled', 'pill', '🛷', 'RIDE'],
  ['antler-crest', 'Stag Crest', 'shield', '🦌', 'ALPS'],
  ['skis', 'Cross-Country', 'pill', '🎿', 'SKI'],
  ['cable-car', 'Gondola Lift', 'ticket', '🚡', 'PEAK'],
  ['firewood', 'Birch Logs', 'rounded', '🪵', 'FIRE'],
  ['snowflake', 'Frost Crystal', 'circle', '❄️', 'ZERO°'],
  ['climbing-axe', 'Ice Pick', 'shield', '⛏️', 'CLIMB'],
  ['altitude', '3200m Marker', 'ticket', '🚩', '3200M'],
  ['mountain-sun', 'Alpenglow', 'starburst', '🌄', 'DAWN'],
  ['pine-wreath', 'Lodge Wreath', 'circle', '🌿', 'CEDAR'],
  ['bear-track', 'Grizzly Track', 'circle', '🐾', 'WILD'],
  ['wool-beanie', 'Summit Beanie', 'cloud', '🧶', 'WOOL'],
  ['lodge-pass', 'Lift Ticket', 'ticket', '🎫', 'PASS'],
  ['camp-tent', 'Basecamp Tent', 'shield', '⛺', 'CAMP'],
  ['starry-peak', 'Alpine Night', 'circle', '🌌', 'CLEAR'],
  ['swiss-bell', 'Alpine Bell', 'circle', '🔔', 'CHIME'],
  ['leather-tag', 'Trail Tag', 'ticket', '🏷️', 'NORTH'],
];

const CAT_MOUSE_EXTRAS: ExtraSeed[] = [
  ['yarn-ball', 'Ball of Yarn', 'circle', '🧶', 'PLAY'],
  ['milk-bottle', 'Fresh Milk', 'rounded', '🥛', 'YUM!'],
  ['brass-bell', 'Collar Bell', 'circle', '🔔', 'DING!'],
  ['fishbone', 'Cartoon Fish', 'pill', '🐟', 'SNACK'],
  ['red-bowtie', 'Dapper Bowtie', 'pill', '🎀', 'DAPPER'],
  ['dust-cloud', 'Zoom Cloud', 'cloud', '💨', 'ZOOMS!'],
  ['stopwatch', 'Chase Timer', 'circle', '⏱️', 'GO!'],
  ['vintage-case', 'Travel Case', 'rounded', '🧳', 'TRIP'],
  ['biplane', 'Toy Biplane', 'stamp', '✈️', 'FLY!'],
  ['toon-heart', 'Cartoon Heart', 'heart', '❤️', 'LOVE'],
  ['toon-star', 'Gold Star', 'starburst', '⭐', 'WIN!'],
  ['bang-mark', 'Surprise !', 'starburst', '❗', 'WHOA!'],
  ['question-mark', 'Mystery ?', 'circle', '❓', 'HMM?'],
  ['cheese-wheel', 'Giant Cheese', 'circle', '🧀', 'PRIZE'],
  ['bandage', 'Toon Bandage', 'pill', '🩹', 'OOPS!'],
  ['alarm-clock', 'Ringing Clock', 'circle', '⏰', 'RING!'],
  ['trophy-cup', 'Grand Prize', 'shield', '🏆', '#1'],
  ['lightning', 'Zippy Bolt', 'starburst', '⚡', 'ZIP!'],
  ['footprints', 'Tiny Tracks', 'pill', '🐾', 'CLUE'],
  ['key-hole', 'Mouse Door', 'shield', '🚪', 'HOME'],
  ['paper-plane', 'Sketch Plane', 'stamp', '🛩️', 'SOAR'],
  ['pencil-sketch', 'Animator Pen', 'pill', '✏️', 'DRAW'],
  ['party-horn', 'Celebration', 'starburst', '🎉', 'YAY!'],
  ['bowtie-cat', 'Cat Whiskers', 'cloud', '🐱', 'MEOW'],
  ['cheese-flag', 'Cheese Flag', 'stamp', '🚩', 'GOAL'],
  ['mail-letter', 'Air Postcard', 'stamp', '✉️', 'MAIL'],
  ['comic-note', 'Music Whistle', 'circle', '🎶', 'WHISTL'],
  ['lucky-coin', 'Cartoon Coin', 'circle', '🪙', 'SAVE'],
  ['target-ring', 'Bullseye', 'circle', '🎯', 'AIM!'],
  ['the-end', "That's All!", 'ticket', '🎬', 'FIN!'],
];

export const THEME_STICKERS_BY_UNIVERSE: Record<UniverseId, VisionStickerDef[]> = {
  'pastel-scrapbook': [
    { id: 'ps-polaroid', universeId: 'pastel-scrapbook', label: 'Mini Polaroid', featured: true, keywords: 'polaroid photo frame paperclip' },
    { id: 'ps-daisy', universeId: 'pastel-scrapbook', label: 'White Daisy', featured: true, keywords: 'daisy flower petal botanical' },
    { id: 'ps-bow', universeId: 'pastel-scrapbook', label: 'Pink Ribbon Bow', featured: true, keywords: 'bow ribbon pink satin cute' },
    { id: 'ps-coffee', universeId: 'pastel-scrapbook', label: 'Steaming Coffee', featured: true, keywords: 'coffee cup latte morning cafe' },
    { id: 'ps-washi', universeId: 'pastel-scrapbook', label: 'Floral Washi Tape', featured: true, keywords: 'washi tape floral scrapbook' },
    ...expandExtras('pastel-scrapbook', { bg: '#FFF7F8', alt: '#FBF5EA', accent: '#E58A9E', ink: '#4A3A34' }, PASTEL_EXTRAS),
  ],
  'retro-arcade': [
    { id: 'ra-joystick', universeId: 'retro-arcade', label: 'Arcade Joystick', featured: true, keywords: 'joystick arcade controller retro' },
    { id: 'ra-heart', universeId: 'retro-arcade', label: '8-Bit Pixel Heart', featured: true, keywords: 'pixel heart life hp 8bit' },
    { id: 'ra-cabinet', universeId: 'retro-arcade', label: 'Arcade Cabinet', featured: true, keywords: 'arcade cabinet machine neon rainbow' },
    { id: 'ra-star', universeId: 'retro-arcade', label: 'Pixel Power Star', featured: true, keywords: 'pixel star gold bonus' },
    { id: 'ra-ticket', universeId: 'retro-arcade', label: 'High Score Ticket', featured: true, keywords: 'high score ticket arcade prize' },
    ...expandExtras('retro-arcade', { bg: '#161E38', alt: '#211842', accent: '#EC4899', ink: '#F8FAFC' }, ARCADE_EXTRAS),
  ],
  'space-odyssey': [
    { id: 'so-helmet', universeId: 'space-odyssey', label: 'Astronaut Helmet', featured: true, keywords: 'astronaut helmet visor space' },
    { id: 'so-moon', universeId: 'space-odyssey', label: 'Crescent Moon', featured: true, keywords: 'crescent moon stars gold celestial' },
    { id: 'so-planet', universeId: 'space-odyssey', label: 'Ringed Planet', featured: true, keywords: 'planet saturn rings cosmos purple' },
    { id: 'so-rocket', universeId: 'space-odyssey', label: 'Retro Rocket', featured: true, keywords: 'rocket ship launch blast off' },
    { id: 'so-satellite', universeId: 'space-odyssey', label: 'Orbit Satellite', featured: true, keywords: 'satellite solar panels orbit' },
    ...expandExtras('space-odyssey', { bg: '#132342', alt: '#1B2D52', accent: '#E6C98B', ink: '#F8FAFC' }, SPACE_EXTRAS),
  ],
  'enchanted-studio': [
    { id: 'es-easel', universeId: 'enchanted-studio', label: 'Botanical Easel', featured: true, keywords: 'easel canvas painting art studio' },
    { id: 'es-palette', universeId: 'enchanted-studio', label: 'Paint Palette', featured: true, keywords: 'palette brush paint watercolor' },
    { id: 'es-plant', universeId: 'enchanted-studio', label: 'Potted Monstera', featured: true, keywords: 'plant monstera pot botanical green' },
    { id: 'es-fern', universeId: 'enchanted-studio', label: 'Pressed Fern', featured: true, keywords: 'fern leaf botanical herbarium' },
    { id: 'es-lantern', universeId: 'enchanted-studio', label: 'Brass Lantern', featured: true, keywords: 'lantern brass light cozy glow' },
    ...expandExtras('enchanted-studio', { bg: '#F7EFE0', alt: '#EEF2E4', accent: '#6B8259', ink: '#3B2C1E' }, ENCHANTED_EXTRAS),
  ],
  'comic-heroes': [
    { id: 'ch-pow', universeId: 'comic-heroes', label: 'POW! Starburst', featured: true, keywords: 'pow action comic burst pop art' },
    { id: 'ch-bolt', universeId: 'comic-heroes', label: 'Lightning Bolt', featured: true, keywords: 'lightning bolt flash yellow energy' },
    { id: 'ch-red-mask', universeId: 'comic-heroes', label: 'Red Hero Mask', featured: true, keywords: 'mask red superhero hero' },
    { id: 'ch-blue-mask', universeId: 'comic-heroes', label: 'Blue Hero Mask', featured: true, keywords: 'mask blue superhero hero' },
    { id: 'ch-burst', universeId: 'comic-heroes', label: 'Action Explosion', featured: true, keywords: 'explosion burst boom comic' },
    ...expandExtras('comic-heroes', { bg: '#FEF08A', alt: '#E0F2FE', accent: '#EF4444', ink: '#141414' }, COMIC_EXTRAS),
  ],
  'storybook-treehouse': [
    { id: 'st-treehouse', universeId: 'storybook-treehouse', label: 'Woodland Treehouse', featured: true, keywords: 'treehouse cabin ladder oak tree' },
    { id: 'st-signpost', universeId: 'storybook-treehouse', label: 'Wooden Signpost', featured: true, keywords: 'signpost wood trail adventure' },
    { id: 'st-mushroom', universeId: 'storybook-treehouse', label: 'Red Toadstool', featured: true, keywords: 'mushroom toadstool red forest' },
    { id: 'st-acorn', universeId: 'storybook-treehouse', label: 'Woodland Acorn', featured: true, keywords: 'acorn oak nut autumn' },
    { id: 'st-lantern', universeId: 'storybook-treehouse', label: 'Forest Lantern', featured: true, keywords: 'lantern warm light woods' },
    ...expandExtras('storybook-treehouse', { bg: '#F8F2E2', alt: '#EEF2E4', accent: '#7A9462', ink: '#3B2D20' }, TREEHOUSE_EXTRAS),
  ],
  'vinyl-shop': [
    { id: 'vn-turntable', universeId: 'vinyl-shop', label: 'Retro Turntable', featured: true, keywords: 'turntable record player vinyl music' },
    { id: 'vn-disc', universeId: 'vinyl-shop', label: '12" Vinyl Disc', featured: true, keywords: 'vinyl record disc lp 33rpm' },
    { id: 'vn-cassette', universeId: 'vinyl-shop', label: 'Mixtape Cassette', featured: true, keywords: 'cassette tape analog mixtape' },
    { id: 'vn-ticket', universeId: 'vinyl-shop', label: 'Concert Ticket', featured: true, keywords: 'concert ticket live show gig' },
    { id: 'vn-headphones', universeId: 'vinyl-shop', label: 'Studio Headphones', featured: true, keywords: 'headphones audio studio listen' },
    ...expandExtras('vinyl-shop', { bg: '#EFE8D6', alt: '#F7E98C', accent: '#E05A47', ink: '#1E1A16' }, VINYL_EXTRAS),
  ],
  'parisian-bakery': [
    { id: 'pb-croissant', universeId: 'parisian-bakery', label: 'Golden Croissant', featured: true, keywords: 'croissant pastry bakery french' },
    { id: 'pb-coffee', universeId: 'parisian-bakery', label: 'Café au Lait', featured: true, keywords: 'coffee cafe latte espresso cup' },
    { id: 'pb-awning', universeId: 'parisian-bakery', label: 'Striped Bakery', featured: true, keywords: 'bakery storefront awning striped cafe' },
    { id: 'pb-eiffel', universeId: 'parisian-bakery', label: 'Eiffel Postcard', featured: true, keywords: 'eiffel tower paris postcard stamp' },
    { id: 'pb-lavender', universeId: 'parisian-bakery', label: 'Lavender Sprig', featured: true, keywords: 'lavender flower purple botanical' },
    ...expandExtras('parisian-bakery', { bg: '#FAF5EA', alt: '#FBF0F1', accent: '#C98E92', ink: '#433227' }, PARISIAN_EXTRAS),
  ],
  'alpine-chalet': [
    { id: 'ac-cabin', universeId: 'alpine-chalet', label: 'Snowy Log Cabin', featured: true, keywords: 'cabin chalet snow winter lodge' },
    { id: 'ac-peaks', universeId: 'alpine-chalet', label: 'Alpine Peaks', featured: true, keywords: 'mountain peaks snow alpine summit' },
    { id: 'ac-pinecone', universeId: 'alpine-chalet', label: 'Rustic Pinecone', featured: true, keywords: 'pinecone forest woodland pine' },
    { id: 'ac-boots', universeId: 'alpine-chalet', label: 'Hiking Boots', featured: true, keywords: 'boots hiking trail mountain expedition' },
    { id: 'ac-compass', universeId: 'alpine-chalet', label: 'Brass Compass', featured: true, keywords: 'compass brass north explore' },
    ...expandExtras('alpine-chalet', { bg: '#F2E9D6', alt: '#E7D8BE', accent: '#8F4E29', ink: '#2F1F12' }, ALPINE_EXTRAS),
  ],
  'cat-mouse-chase': [
    { id: 'cm-cat', universeId: 'cat-mouse-chase', label: 'Smiling Cat', featured: true, keywords: 'cat kitty smiling cartoon calico' },
    { id: 'cm-cheese', universeId: 'cat-mouse-chase', label: 'Swiss Cheese Wedge', featured: true, keywords: 'cheese swiss wedge yellow snack' },
    { id: 'cm-mouse', universeId: 'cat-mouse-chase', label: 'Traveler Mouse', featured: true, keywords: 'mouse suitcase travel cartoon adventure' },
    { id: 'cm-magnifier', universeId: 'cat-mouse-chase', label: 'Magnifying Glass', featured: true, keywords: 'magnifying glass detective clue' },
    { id: 'cm-paw', universeId: 'cat-mouse-chase', label: 'Cute Paw Print', featured: true, keywords: 'paw print cat track' },
    ...expandExtras('cat-mouse-chase', { bg: '#FFFDF4', alt: '#FEF0B8', accent: '#D94236', ink: '#2B2118' }, CAT_MOUSE_EXTRAS),
  ],
};

export const ALL_THEME_STICKERS: VisionStickerDef[] = Object.values(THEME_STICKERS_BY_UNIVERSE).flat();

const STICKER_LOOKUP = new Map<string, VisionStickerDef>(
  ALL_THEME_STICKERS.map((s) => [s.id, s])
);

export function getStickerDef(stickerId?: string): VisionStickerDef | undefined {
  if (!stickerId) return undefined;
  return STICKER_LOOKUP.get(stickerId);
}

/* ============================================================================
   BESPOKE DIE-CUT INLINE SVG RENDERER FOR SIGNATURE REFERENCE STICKERS (50)
   ============================================================================ */

function renderSignatureSvg(id: string): React.ReactNode | null {
  switch (id) {
    // --- PASTEL SCRAPBOOK ---
    case 'ps-polaroid':
      return (
        <g>
          <rect x="14" y="14" width="72" height="76" rx="4" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="8" />
          <rect x="14" y="14" width="72" height="76" rx="3" fill="#FFFDF9" stroke="#D8C8B8" strokeWidth="1.6" />
          <rect x="21" y="21" width="58" height="48" fill="#F8DDE2" stroke="#E5C5CB" strokeWidth="1" />
          <path d="M62 8 V24 C62 28 69 28 69 24 V11 C69 8 65 8 65 11 V22" stroke="#9CA3AF" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        </g>
      );
    case 'ps-daisy':
      return (
        <g transform="translate(50,50)">
          <circle cx="0" cy="0" r="40" fill="#FFFFFF" />
          {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
            <ellipse key={deg} cx="0" cy="-22" rx="6.5" ry="15" transform={`rotate(${deg})`} fill="#FFFDF9" stroke="#C8BEB2" strokeWidth="1.2" />
          ))}
          <circle cx="0" cy="0" r="12" fill="#F0B84B" stroke="#B68023" strokeWidth="1.4" />
        </g>
      );
    case 'ps-bow':
      return (
        <g>
          <path d="M50 42 C32 20 10 24 14 44 C18 58 38 56 50 48 C62 56 82 58 86 44 C90 24 68 20 50 42 Z" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="9" strokeLinejoin="round" />
          <path d="M44 48 L26 84 L38 78 L46 86 L50 52 L54 86 L62 78 L74 84 L56 48 Z" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="8" strokeLinejoin="round" />
          <path d="M44 48 L26 82 L38 76 L46 84 L50 52 L54 84 L62 76 L74 82 L56 48 Z" fill="#F4B2BE" stroke="#B46878" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M50 42 C32 20 12 24 15 44 C18 57 38 55 50 47 C62 55 82 57 85 44 C88 24 68 20 50 42 Z" fill="#F8C6D0" stroke="#B46878" strokeWidth="1.8" />
          <ellipse cx="50" cy="45" rx="8" ry="7" fill="#EC9FAE" stroke="#B46878" strokeWidth="1.6" />
        </g>
      );
    case 'ps-coffee':
      return (
        <g>
          <ellipse cx="48" cy="78" rx="34" ry="11" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="7" />
          <path d="M22 42 H72 C72 64 62 75 47 75 C32 75 22 64 22 42 Z" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="8" />
          <ellipse cx="48" cy="76" rx="31" ry="9" fill="#F4E6D6" stroke="#8C6750" strokeWidth="1.6" />
          <path d="M70 48 C82 48 82 64 68 65" fill="none" stroke="#8C6750" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M23 42 H71 C71 63 61 73 47 73 C33 73 23 63 23 42 Z" fill="#FFFBF5" stroke="#8C6750" strokeWidth="1.8" />
          <ellipse cx="47" cy="42" rx="23" ry="6" fill="#9E6B4B" stroke="#7A4F35" strokeWidth="1.2" />
          <path d="M38 30 Q35 22 40 16 M47 28 Q44 20 49 14 M56 30 Q53 22 58 16" stroke="#D5B29E" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        </g>
      );
    case 'ps-washi':
      return (
        <g transform="rotate(-14 50 50)">
          <rect x="8" y="34" width="84" height="32" rx="2" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="7" />
          <rect x="10" y="36" width="80" height="28" fill="#F8E7D8" stroke="#D6BBA8" strokeWidth="1.4" />
          {[24, 48, 72].map((cx) => (
            <g key={cx} transform={`translate(${cx}, 50)`}>
              <circle cx="0" cy="-6" r="4" fill="#F29EB0" />
              <circle cx="6" cy="0" r="4" fill="#F29EB0" />
              <circle cx="0" cy="6" r="4" fill="#F29EB0" />
              <circle cx="-6" cy="0" r="4" fill="#F29EB0" />
              <circle cx="0" cy="0" r="3" fill="#F5C962" />
            </g>
          ))}
        </g>
      );

    // --- RETRO ARCADE ---
    case 'ra-joystick':
      return (
        <g>
          <polygon points="16,58 50,42 84,58 84,74 50,90 16,74" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="8" strokeLinejoin="round" />
          <circle cx="50" cy="24" r="15" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="6" />
          <polygon points="18,58 50,43 82,58 50,73" fill="#475569" stroke="#0F172A" strokeWidth="2" />
          <polygon points="18,58 50,73 50,87 18,72" fill="#1E293B" stroke="#0F172A" strokeWidth="2" />
          <polygon points="82,58 50,73 50,87 82,72" fill="#334155" stroke="#0F172A" strokeWidth="2" />
          <circle cx="32" cy="58" r="4.5" fill="#FACC15" stroke="#0F172A" strokeWidth="1.4" />
          <circle cx="68" cy="58" r="4.5" fill="#38BDF8" stroke="#0F172A" strokeWidth="1.4" />
          <rect x="46" y="30" width="8" height="28" fill="#CBD5E1" stroke="#0F172A" strokeWidth="1.8" />
          <circle cx="50" cy="24" r="13" fill="#EF4444" stroke="#0F172A" strokeWidth="2" />
          <circle cx="45" cy="19" r="3.5" fill="#FCA5A5" />
        </g>
      );
    case 'ra-heart':
      return (
        <g transform="translate(10, 12)">
          <path d="M16 8 H32 V16 H48 V8 H64 V16 H72 V40 H64 V48 H56 V56 H48 V64 H32 V56 H24 V48 H16 V40 H8 V16 H16 Z" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="10" strokeLinejoin="round" />
          <path d="M16 8 H32 V16 H48 V8 H64 V16 H72 V40 H64 V48 H56 V56 H48 V64 H32 V56 H24 V48 H16 V40 H8 V16 H16 Z" fill="#FF3B8D" stroke="#1E1B4B" strokeWidth="3.5" />
          <rect x="18" y="18" width="10" height="10" fill="#FFD1E6" />
        </g>
      );
    case 'ra-cabinet':
      return (
        <g>
          <path d="M26 10 H74 L78 46 L82 90 H22 L20 46 Z" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="8" strokeLinejoin="round" />
          <path d="M28 12 H72 L76 46 L80 88 H24 L22 46 Z" fill="#1E293B" stroke="#0F172A" strokeWidth="2.2" />
          <rect x="30" y="15" width="40" height="9" fill="#EC4899" stroke="#0F172A" strokeWidth="1.4" />
          <rect x="29" y="28" width="42" height="24" rx="2" fill="#0F172A" stroke="#38BDF8" strokeWidth="2" />
          <rect x="35" y="34" width="30" height="12" fill="#38BDF8" opacity="0.35" />
          <polygon points="24,56 76,56 79,66 22,66" fill="#475569" stroke="#0F172A" strokeWidth="1.5" />
          <circle cx="38" cy="61" r="3" fill="#EF4444" />
          <circle cx="58" cy="61" r="2.6" fill="#FACC15" />
          <circle cx="66" cy="61" r="2.6" fill="#4ADE80" />
          <path d="M26 70 L78 70 L78 78 L26 78 Z" fill="#A855F7" />
        </g>
      );
    case 'ra-star':
      return (
        <g>
          <polygon points="50,8 61,34 89,36 67,55 74,84 50,68 26,84 33,55 11,36 39,34" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="9" strokeLinejoin="round" />
          <polygon points="50,10 61,35 87,37 66,55 73,82 50,67 27,82 34,55 13,37 39,35" fill="#FACC15" stroke="#1E1B4B" strokeWidth="2.8" strokeLinejoin="round" />
          <polygon points="50,20 56,36 44,36" fill="#FEF9C3" />
        </g>
      );
    case 'ra-ticket':
      return (
        <g transform="rotate(-10 50 50)">
          <rect x="10" y="26" width="80" height="48" rx="5" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="8" />
          <rect x="12" y="28" width="76" height="44" rx="4" fill="#FDE047" stroke="#1E1B4B" strokeWidth="2.2" />
          <rect x="17" y="33" width="66" height="34" fill="none" stroke="#B45309" strokeWidth="1.4" strokeDasharray="3 2" />
          <text x="50" y="48" textAnchor="middle" fill="#1E1B4B" fontSize="11" fontWeight="900" fontFamily="monospace">
            HIGH
          </text>
          <text x="50" y="60" textAnchor="middle" fill="#DC2626" fontSize="11" fontWeight="900" fontFamily="monospace">
            SCORE
          </text>
        </g>
      );

    // --- SPACE ODYSSEY ---
    case 'so-helmet':
      return (
        <g>
          <circle cx="50" cy="48" r="34" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="8" />
          <circle cx="50" cy="48" r="32" fill="#E2E8F0" stroke="#1E293B" strokeWidth="2.2" />
          <ellipse cx="50" cy="50" rx="23" ry="18" fill="#1E3A5F" stroke="#0F172A" strokeWidth="2" />
          <path d="M35 42 Q44 35 58 39" stroke="#93C5FD" strokeWidth="3.2" strokeLinecap="round" fill="none" opacity="0.8" />
          <circle cx="62" cy="54" r="1.8" fill="#FDE68A" />
          <circle cx="42" cy="56" r="1.4" fill="#FFFFFF" />
          <rect x="30" y="75" width="40" height="9" rx="4" fill="#94A3B8" stroke="#1E293B" strokeWidth="1.8" />
        </g>
      );
    case 'so-moon':
      return (
        <g>
          <path d="M56 14 C34 16 18 34 20 56 C22 78 40 90 62 86 C74 84 82 78 86 70 C72 74 54 68 48 52 C42 36 48 22 56 14 Z" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="9" strokeLinejoin="round" />
          <path d="M56 14 C34 16 18 34 20 56 C22 78 40 90 62 86 C74 84 82 78 86 70 C72 74 54 68 48 52 C42 36 48 22 56 14 Z" fill="#FBE18B" stroke="#785A28" strokeWidth="2" strokeLinejoin="round" />
          <path d="M72 24 L74.5 31 L81.5 33.5 L74.5 36 L72 43 L69.5 36 L62.5 33.5 L69.5 31 Z" fill="#FDE68A" stroke="#785A28" strokeWidth="1.2" />
        </g>
      );
    case 'so-planet':
      return (
        <g>
          <ellipse cx="50" cy="52" rx="41" ry="13" transform="rotate(-22 50 52)" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="9" />
          <circle cx="50" cy="50" r="24" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="8" />
          <ellipse cx="50" cy="52" rx="39" ry="11" transform="rotate(-22 50 52)" stroke="#E5C78E" strokeWidth="5.5" fill="none" />
          <circle cx="50" cy="50" r="22" fill="#A78BFA" stroke="#312E81" strokeWidth="2" />
          <path d="M31 44 Q50 38 69 44 M29 55 Q50 50 71 56" stroke="#DDD6FE" strokeWidth="3.5" fill="none" opacity="0.65" />
          <path d="M16 64 A39 11 -22 0 0 85 38" stroke="#F5DDA0" strokeWidth="5.5" strokeLinecap="round" fill="none" />
        </g>
      );
    case 'so-rocket':
      return (
        <g transform="rotate(36 50 50)">
          <path d="M50 10 C64 24 66 48 62 68 L74 80 L58 76 L50 90 L42 76 L26 80 L38 68 C34 48 36 24 50 10 Z" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="8" strokeLinejoin="round" />
          <path d="M40 70 L28 80 L39 76 Z M60 70 L72 80 L61 76 Z" fill="#EF4444" stroke="#1E293B" strokeWidth="1.8" />
          <path d="M50 12 C62 25 64 48 60 70 H40 C36 48 38 25 50 12 Z" fill="#F8FAFC" stroke="#1E293B" strokeWidth="2" />
          <path d="M50 12 C56 18 59 24 60 28 H40 C41 24 44 18 50 12 Z" fill="#EF4444" />
          <circle cx="50" cy="43" r="8" fill="#38BDF8" stroke="#1E293B" strokeWidth="2" />
          <path d="M44 72 L50 88 L56 72 Z" fill="#F59E0B" />
        </g>
      );
    case 'so-satellite':
      return (
        <g transform="rotate(-24 50 50)">
          <rect x="8" y="34" width="84" height="32" rx="4" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="8" />
          <rect x="10" y="38" width="26" height="24" fill="#60A5FA" stroke="#1E293B" strokeWidth="1.8" />
          <rect x="64" y="38" width="26" height="24" fill="#60A5FA" stroke="#1E293B" strokeWidth="1.8" />
          <line x1="23" y1="38" x2="23" y2="62" stroke="#1E3A8A" strokeWidth="1.2" />
          <line x1="77" y1="38" x2="77" y2="62" stroke="#1E3A8A" strokeWidth="1.2" />
          <rect x="39" y="35" width="22" height="30" rx="3" fill="#CBD5E1" stroke="#1E293B" strokeWidth="2" />
          <circle cx="50" cy="50" r="5" fill="#F59E0B" />
        </g>
      );

    // --- ENCHANTED STUDIO ---
    case 'es-easel':
      return (
        <g>
          <path d="M50 10 L78 88 H22 Z" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="10" strokeLinejoin="round" />
          <rect x="26" y="24" width="48" height="44" rx="2" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="8" />
          <line x1="50" y1="12" x2="28" y2="88" stroke="#7A5230" strokeWidth="4.5" strokeLinecap="round" />
          <line x1="50" y1="12" x2="72" y2="88" stroke="#7A5230" strokeWidth="4.5" strokeLinecap="round" />
          <rect x="27" y="25" width="46" height="42" fill="#FAF4E4" stroke="#6E4C2E" strokeWidth="2" />
          <path d="M50 58 Q50 42 52 33 M50 50 L40 43 M50 46 L60 40" stroke="#6A8352" strokeWidth="2.4" fill="none" strokeLinecap="round" />
          <rect x="22" y="65" width="56" height="6" rx="2" fill="#9A6B40" stroke="#5A3A1E" strokeWidth="1.5" />
        </g>
      );
    case 'es-palette':
      return (
        <g>
          <path d="M50 16 C74 16 88 32 86 52 C84 72 68 84 48 84 C32 84 16 72 16 52 C16 32 30 16 50 16 Z" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="8" />
          <path d="M50 18 C72 18 85 33 83 52 C81 70 67 82 48 82 C33 82 18 71 18 52 C18 33 31 18 50 18 Z" fill="#D5B286" stroke="#6E4B2A" strokeWidth="2" />
          <circle cx="34" cy="40" r="6" fill="#E06D53" />
          <circle cx="52" cy="30" r="6" fill="#E8B94B" />
          <circle cx="69" cy="40" r="6" fill="#709464" />
          <circle cx="68" cy="58" r="6" fill="#5D87A8" />
          <circle cx="36" cy="64" r="7" fill="#FAF4E4" stroke="#6E4B2A" strokeWidth="1.5" />
        </g>
      );
    case 'es-plant':
      return (
        <g>
          <circle cx="50" cy="42" r="28" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="8" />
          <polygon points="34,58 66,58 60,86 40,86" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="8" strokeLinejoin="round" />
          <polygon points="35,58 65,58 60,85 40,85" fill="#B96F4B" stroke="#6E3B23" strokeWidth="1.8" />
          <rect x="32" y="54" width="36" height="7" rx="2" fill="#CE7F58" stroke="#6E3B23" strokeWidth="1.6" />
          <ellipse cx="38" cy="38" rx="14" ry="18" transform="rotate(-24 38 38)" fill="#5E8A57" stroke="#2D4A29" strokeWidth="1.6" />
          <ellipse cx="62" cy="36" rx="14" ry="18" transform="rotate(24 62 36)" fill="#6D9B64" stroke="#2D4A29" strokeWidth="1.6" />
          <ellipse cx="50" cy="28" rx="13" ry="16" fill="#7BA870" stroke="#2D4A29" strokeWidth="1.6" />
        </g>
      );
    case 'es-fern':
      return (
        <g>
          <path d="M22 84 Q50 50 78 16" stroke="#FFFFFF" strokeWidth="26" strokeLinecap="round" fill="none" />
          <path d="M22 84 Q50 50 78 16" stroke="#5D7747" strokeWidth="2.8" strokeLinecap="round" fill="none" />
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const x = 30 + i * 8;
            const y = 74 - i * 9.5;
            return (
              <g key={i}>
                <ellipse cx={x - 10} cy={y - 2} rx="10" ry="3.8" transform={`rotate(-18 ${x - 10} ${y - 2})`} fill="#7A9660" stroke="#485E34" strokeWidth="1" />
                <ellipse cx={x + 10} cy={y + 4} rx="10" ry="3.8" transform={`rotate(24 ${x + 10} ${y + 4})`} fill="#89A46E" stroke="#485E34" strokeWidth="1" />
              </g>
            );
          })}
        </g>
      );
    case 'es-lantern':
      return (
        <g>
          <rect x="28" y="24" width="44" height="62" rx="10" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="8" />
          <path d="M40 24 C40 14 60 14 60 24" fill="none" stroke="#8C6B3B" strokeWidth="3" />
          <rect x="32" y="26" width="36" height="8" rx="3" fill="#9E7942" stroke="#4E3818" strokeWidth="1.6" />
          <rect x="34" y="34" width="32" height="38" rx="4" fill="#FDE68A" stroke="#4E3818" strokeWidth="1.8" />
          <ellipse cx="50" cy="54" rx="7" ry="11" fill="#F59E0B" />
          <ellipse cx="50" cy="56" rx="3.5" ry="6" fill="#FEF9C3" />
          <rect x="28" y="72" width="44" height="10" rx="3" fill="#9E7942" stroke="#4E3818" strokeWidth="1.8" />
        </g>
      );

    // --- COMIC HEROES ---
    case 'ch-pow':
      return (
        <g>
          <polygon points="50,8 60,26 82,16 74,38 94,48 74,60 84,82 60,72 50,92 40,72 16,82 26,60 6,48 26,38 18,16 40,26" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="7" strokeLinejoin="round" />
          <polygon points="50,10 60,27 80,18 73,39 92,48 73,59 82,80 60,71 50,90 40,71 18,80 27,59 8,48 27,39 20,18 40,27" fill="#EF4444" stroke="#141414" strokeWidth="2.4" strokeLinejoin="round" />
          <text x="50" y="57" textAnchor="middle" fill="#FDE047" stroke="#141414" strokeWidth="1.4" fontSize="22" fontWeight="900" fontFamily="sans-serif">
            POW!
          </text>
        </g>
      );
    case 'ch-bolt':
      return (
        <g>
          <polygon points="56,10 24,54 48,54 38,90 76,44 52,44" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="9" strokeLinejoin="round" />
          <polygon points="56,12 26,53 48,53 40,88 74,45 52,45" fill="#FACC15" stroke="#141414" strokeWidth="2.6" strokeLinejoin="round" />
        </g>
      );
    case 'ch-red-mask':
      return (
        <g>
          <path d="M12 42 C24 32 42 40 50 44 C58 40 76 32 88 42 C86 60 72 68 58 62 L50 56 L42 62 C28 68 14 60 12 42 Z" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="9" strokeLinejoin="round" />
          <path d="M13 42 C24 33 42 41 50 45 C58 41 76 33 87 42 C85 59 72 66 58 61 L50 55 L42 61 C28 66 15 59 13 42 Z" fill="#DC2626" stroke="#141414" strokeWidth="2.4" />
          <ellipse cx="32" cy="50" rx="9" ry="5" transform="rotate(10 32 50)" fill="#FFFFFF" stroke="#141414" strokeWidth="1.8" />
          <ellipse cx="68" cy="50" rx="9" ry="5" transform="rotate(-10 68 50)" fill="#FFFFFF" stroke="#141414" strokeWidth="1.8" />
        </g>
      );
    case 'ch-blue-mask':
      return (
        <g>
          <path d="M12 42 C24 32 42 40 50 44 C58 40 76 32 88 42 C86 60 72 68 58 62 L50 56 L42 62 C28 68 14 60 12 42 Z" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="9" strokeLinejoin="round" />
          <path d="M13 42 C24 33 42 41 50 45 C58 41 76 33 87 42 C85 59 72 66 58 61 L50 55 L42 61 C28 66 15 59 13 42 Z" fill="#2563EB" stroke="#141414" strokeWidth="2.4" />
          <ellipse cx="32" cy="50" rx="9" ry="5" transform="rotate(10 32 50)" fill="#FFFFFF" stroke="#141414" strokeWidth="1.8" />
          <ellipse cx="68" cy="50" rx="9" ry="5" transform="rotate(-10 68 50)" fill="#FFFFFF" stroke="#141414" strokeWidth="1.8" />
        </g>
      );
    case 'ch-burst':
      return (
        <g>
          <polygon points="50,8 59,30 82,16 70,39 92,48 70,58 84,82 59,70 50,92 41,70 16,82 30,58 8,48 30,39 18,16 41,30" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="7" strokeLinejoin="round" />
          <polygon points="50,10 59,31 80,18 69,40 90,48 69,57 82,80 59,69 50,90 41,69 18,80 31,57 10,48 31,40 20,18 41,31" fill="#F97316" stroke="#141414" strokeWidth="2.2" />
          <polygon points="50,24 56,39 72,33 63,47 75,56 59,59 61,74 50,63 39,74 41,59 25,56 37,47 28,33 44,39" fill="#FDE047" />
        </g>
      );

    // --- STORYBOOK TREEHOUSE ---
    case 'st-treehouse':
      return (
        <g>
          <circle cx="50" cy="36" r="28" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="8" />
          <rect x="36" y="48" width="28" height="40" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="8" />
          <path d="M40 86 L44 50 H56 L60 86 Z" fill="#8C6239" stroke="#4D331B" strokeWidth="1.8" />
          <circle cx="34" cy="36" r="18" fill="#6F9454" stroke="#3F5A2E" strokeWidth="1.6" />
          <circle cx="66" cy="36" r="18" fill="#658B4C" stroke="#3F5A2E" strokeWidth="1.6" />
          <circle cx="50" cy="24" r="19" fill="#7CA360" stroke="#3F5A2E" strokeWidth="1.6" />
          <rect x="34" y="34" width="32" height="22" fill="#C49662" stroke="#5A3A1E" strokeWidth="1.8" />
          <polygon points="30,36 50,22 70,36" fill="#7D522D" stroke="#4D3018" strokeWidth="1.8" />
          <rect x="45" y="42" width="10" height="10" fill="#FDE68A" stroke="#5A3A1E" strokeWidth="1.4" />
          <line x1="60" y1="56" x2="60" y2="85" stroke="#5A3A1E" strokeWidth="2" />
          <line x1="67" y1="56" x2="67" y2="85" stroke="#5A3A1E" strokeWidth="2" />
          <line x1="60" y1="64" x2="67" y2="64" stroke="#5A3A1E" strokeWidth="1.8" />
          <line x1="60" y1="73" x2="67" y2="73" stroke="#5A3A1E" strokeWidth="1.8" />
        </g>
      );
    case 'st-signpost':
      return (
        <g>
          <rect x="20" y="18" width="60" height="68" rx="6" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="8" />
          <rect x="46" y="16" width="8" height="70" fill="#8C6239" stroke="#4E341B" strokeWidth="1.8" />
          <polygon points="22,26 70,26 78,34 70,42 22,42" fill="#C69764" stroke="#4E341B" strokeWidth="1.8" />
          <polygon points="78,48 30,48 22,56 30,64 78,64" fill="#B58553" stroke="#4E341B" strokeWidth="1.8" />
        </g>
      );
    case 'st-mushroom':
      return (
        <g>
          <path d="M18 52 C20 22 36 14 50 14 C64 14 80 22 82 52 L64 56 L64 84 H36 L36 56 Z" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="8" strokeLinejoin="round" />
          <path d="M38 52 H62 L63 82 C63 86 37 86 37 82 Z" fill="#F2E5CE" stroke="#5C4430" strokeWidth="2" />
          <path d="M20 52 C22 24 36 16 50 16 C64 16 78 24 80 52 Z" fill="#C94A38" stroke="#5C4430" strokeWidth="2" />
          <circle cx="38" cy="34" r="5" fill="#FAF3E3" />
          <circle cx="58" cy="30" r="6" fill="#FAF3E3" />
          <circle cx="67" cy="43" r="4" fill="#FAF3E3" />
        </g>
      );
    case 'st-acorn':
      return (
        <g transform="rotate(14 50 50)">
          <ellipse cx="50" cy="54" rx="26" ry="30" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="8" />
          <path d="M50 16 C55 10 62 12 64 18" stroke="#5E3C1E" strokeWidth="3.5" fill="none" strokeLinecap="round" />
          <path d="M26 42 C26 24 74 24 74 42 L70 50 H30 Z" fill="#7A4F28" stroke="#472B12" strokeWidth="2" />
          <path d="M32 50 C32 72 42 84 50 87 C58 84 68 72 68 50 Z" fill="#C68E4E" stroke="#472B12" strokeWidth="2" />
          <ellipse cx="42" cy="64" rx="4" ry="8" fill="#F2D49B" opacity="0.55" />
        </g>
      );
    case 'st-lantern':
      return renderSignatureSvg('es-lantern');

    // --- VINYL RECORD SHOP ---
    case 'vn-turntable':
      return (
        <g>
          <rect x="12" y="20" width="76" height="64" rx="6" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="8" />
          <rect x="14" y="44" width="72" height="38" rx="4" fill="#B88350" stroke="#4A2E14" strokeWidth="2" />
          <rect x="18" y="22" width="64" height="24" rx="3" fill="#CBD5E1" stroke="#475569" strokeWidth="1.8" opacity="0.7" />
          <ellipse cx="46" cy="58" rx="22" ry="12" fill="#171717" stroke="#000000" strokeWidth="1.5" />
          <ellipse cx="46" cy="58" rx="7" ry="4" fill="#E05A47" />
          <line x1="74" y1="48" x2="58" y2="62" stroke="#E2E8F0" strokeWidth="3" strokeLinecap="round" />
        </g>
      );
    case 'vn-disc':
      return (
        <g>
          <circle cx="50" cy="50" r="42" fill="#FFFFFF" />
          <circle cx="50" cy="50" r="38" fill="#171717" />
          {[32, 26, 20].map((r) => (
            <circle key={r} cx="50" cy="50" r={r} fill="none" stroke="#363636" strokeWidth="1.2" />
          ))}
          <path d="M24 28 A34 34 0 0 1 50 16" stroke="#FFFFFF" strokeWidth="3.5" opacity="0.22" strokeLinecap="round" fill="none" />
          <circle cx="50" cy="50" r="12" fill="#E05A47" />
          <circle cx="50" cy="50" r="3.5" fill="#171717" />
        </g>
      );
    case 'vn-cassette':
      return (
        <g>
          <rect x="10" y="24" width="80" height="52" rx="6" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="8" />
          <rect x="12" y="26" width="76" height="48" rx="5" fill="#27272A" stroke="#09090B" strokeWidth="2" />
          <rect x="18" y="32" width="64" height="26" rx="2" fill="#EFE6D2" />
          <rect x="18" y="32" width="64" height="8" fill="#E05A47" />
          <circle cx="36" cy="48" r="6" fill="#27272A" />
          <circle cx="64" cy="48" r="6" fill="#27272A" />
          <rect x="28" y="63" width="44" height="8" rx="2" fill="#52525B" />
        </g>
      );
    case 'vn-ticket':
      return (
        <g transform="rotate(-8 50 50)">
          <rect x="10" y="28" width="80" height="44" rx="4" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="8" />
          <rect x="12" y="30" width="76" height="40" rx="3" fill="#EFE4CC" stroke="#6E583E" strokeWidth="1.8" />
          <line x1="68" y1="30" x2="68" y2="70" stroke="#6E583E" strokeWidth="1.6" strokeDasharray="3 3" />
          <text x="40" y="48" textAnchor="middle" fill="#B9432E" fontSize="9.5" fontWeight="900" fontFamily="sans-serif">
            CONCERT
          </text>
          <text x="40" y="60" textAnchor="middle" fill="#27201A" fontSize="9" fontWeight="800" fontFamily="monospace">
            ADMIT ONE
          </text>
        </g>
      );
    case 'vn-headphones':
      return (
        <g>
          <path d="M22 56 C22 24 78 24 78 56" fill="none" stroke="#FFFFFF" strokeWidth="16" strokeLinecap="round" />
          <rect x="14" y="48" width="18" height="32" rx="8" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="6" />
          <rect x="68" y="48" width="18" height="32" rx="8" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="6" />
          <path d="M22 56 C22 24 78 24 78 56" fill="none" stroke="#785334" strokeWidth="7" strokeLinecap="round" />
          <rect x="15" y="49" width="16" height="30" rx="7" fill="#3F3F46" stroke="#18181B" strokeWidth="2" />
          <rect x="69" y="49" width="16" height="30" rx="7" fill="#3F3F46" stroke="#18181B" strokeWidth="2" />
        </g>
      );

    // --- PARISIAN CORNER BAKERY ---
    case 'pb-croissant':
      return (
        <g>
          <path d="M14 66 C18 32 40 22 54 24 C70 26 84 40 86 64 C74 56 64 54 50 54 C36 54 24 58 14 66 Z" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="9" strokeLinejoin="round" />
          <path d="M16 64 C20 34 40 24 54 26 C68 28 82 40 84 62 C72 55 62 53 50 53 C38 53 26 57 16 64 Z" fill="#DCA056" stroke="#855220" strokeWidth="2" />
          <path d="M36 29 Q42 42 40 53 M54 26 Q56 40 54 53 M68 34 Q66 45 64 55" stroke="#9C6429" strokeWidth="1.8" fill="none" />
        </g>
      );
    case 'pb-coffee':
      return renderSignatureSvg('ps-coffee');
    case 'pb-awning':
      return (
        <g>
          <rect x="14" y="18" width="72" height="66" rx="4" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="8" />
          <rect x="16" y="34" width="68" height="48" fill="#F5E9D6" stroke="#8C6B52" strokeWidth="2" />
          <polygon points="12,38 20,20 80,20 88,38" fill="#E8A5AE" stroke="#8C535C" strokeWidth="1.8" />
          <rect x="28" y="20" width="11" height="18" fill="#FFFDF9" />
          <rect x="50" y="20" width="11" height="18" fill="#FFFDF9" />
          <rect x="72" y="20" width="8" height="18" fill="#FFFDF9" />
          <rect x="24" y="48" width="22" height="24" fill="#D5E3EC" stroke="#8C6B52" strokeWidth="1.6" />
          <rect x="54" y="48" width="20" height="34" fill="#C49A74" stroke="#6E4E34" strokeWidth="1.6" />
        </g>
      );
    case 'pb-eiffel':
      return (
        <g transform="rotate(-6 50 50)">
          <rect x="18" y="12" width="64" height="76" rx="3" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="7" />
          <rect x="20" y="14" width="60" height="72" fill="#FBF5E8" stroke="#C5B298" strokeWidth="2" strokeDasharray="4 2" />
          <rect x="26" y="20" width="48" height="60" fill="#DCE8EF" />
          <path d="M50 24 L44 58 L34 76 H43 C44 68 56 68 57 76 H66 L56 58 Z" fill="#8C6E58" stroke="#5A4333" strokeWidth="1.4" />
        </g>
      );
    case 'pb-lavender':
      return (
        <g>
          <path d="M50 86 V18" stroke="#FFFFFF" strokeWidth="26" strokeLinecap="round" />
          <path d="M46 86 Q48 52 50 18 M54 86 Q56 56 62 28" stroke="#6F8962" strokeWidth="2.6" fill="none" />
          {[22, 32, 42, 52].map((cy) => (
            <g key={cy}>
              <ellipse cx="45" cy={cy} rx="5" ry="6.5" fill="#9E84B8" />
              <ellipse cx="55" cy={cy + 3} rx="5" ry="6.5" fill="#8D73A9" />
            </g>
          ))}
        </g>
      );

    // --- GRAND ALPINE CHALET ---
    case 'ac-cabin':
      return (
        <g>
          <polygon points="10,48 50,18 90,48 84,84 16,84" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="8" strokeLinejoin="round" />
          <rect x="20" y="46" width="60" height="36" fill="#96633B" stroke="#4D2F18" strokeWidth="2" />
          <line x1="20" y1="56" x2="80" y2="56" stroke="#6E4525" strokeWidth="1.5" />
          <line x1="20" y1="68" x2="80" y2="68" stroke="#6E4525" strokeWidth="1.5" />
          <polygon points="12,48 50,20 88,48" fill="#F8FAFC" stroke="#4D2F18" strokeWidth="2.2" strokeLinejoin="round" />
          <rect x="44" y="60" width="12" height="22" fill="#5D3A1F" stroke="#3B2311" strokeWidth="1.5" />
          <rect x="26" y="54" width="12" height="12" fill="#FDE68A" stroke="#3B2311" strokeWidth="1.5" />
          <rect x="62" y="54" width="12" height="12" fill="#FDE68A" stroke="#3B2311" strokeWidth="1.5" />
        </g>
      );
    case 'ac-peaks':
      return (
        <g>
          <polygon points="10,78 36,28 54,54 70,22 92,78" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="8" strokeLinejoin="round" />
          <polygon points="12,76 36,30 54,56 70,24 90,76" fill="#64748B" stroke="#1E293B" strokeWidth="2" strokeLinejoin="round" />
          <polygon points="36,30 28,46 36,43 44,47" fill="#F8FAFC" />
          <polygon points="70,24 61,42 70,38 79,43" fill="#F8FAFC" />
        </g>
      );
    case 'ac-pinecone':
      return (
        <g transform="rotate(14 50 50)">
          <ellipse cx="50" cy="50" rx="28" ry="36" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="8" />
          <ellipse cx="50" cy="50" rx="25" ry="33" fill="#784C2C" stroke="#3E2310" strokeWidth="2" />
          <path d="M30 38 Q50 50 70 36 M26 52 Q50 64 74 50 M32 66 Q50 76 68 64" stroke="#B68559" strokeWidth="2.5" fill="none" />
        </g>
      );
    case 'ac-boots':
      return (
        <g>
          <path d="M22 24 H52 V56 L78 64 C84 66 84 78 78 80 H20 Z" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="8" strokeLinejoin="round" />
          <path d="M24 26 H50 V56 L76 64 C81 66 81 76 76 78 H22 Z" fill="#9E683B" stroke="#4A2D15" strokeWidth="2" strokeLinejoin="round" />
          <rect x="22" y="74" width="58" height="6" rx="2" fill="#3E2511" />
          <line x1="48" y1="34" x2="36" y2="38" stroke="#F5E6CC" strokeWidth="2" />
          <line x1="48" y1="44" x2="36" y2="48" stroke="#F5E6CC" strokeWidth="2" />
        </g>
      );
    case 'ac-compass':
      return (
        <g>
          <circle cx="50" cy="54" r="34" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="8" />
          <circle cx="50" cy="18" r="7" fill="none" stroke="#8C6232" strokeWidth="3.5" />
          <circle cx="50" cy="54" r="32" fill="#C49A52" stroke="#5A3D18" strokeWidth="2.2" />
          <circle cx="50" cy="54" r="25" fill="#FAF2DF" stroke="#7A5828" strokeWidth="1.4" />
          <polygon points="50,33 55,54 50,50 45,54" fill="#DC2626" />
          <polygon points="50,75 55,54 50,58 45,54" fill="#334155" />
          <circle cx="50" cy="54" r="3.5" fill="#5A3D18" />
        </g>
      );

    // --- THE CAT & MOUSE CHASE ---
    case 'cm-cat':
      return (
        <g>
          <path d="M22 44 L24 16 L42 30 H58 L76 16 L78 44 C82 68 68 82 50 82 C32 82 18 68 22 44 Z" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="8" strokeLinejoin="round" />
          <path d="M24 44 L26 18 L42 32 H58 L74 18 L76 44 C80 66 66 80 50 80 C34 80 20 66 24 44 Z" fill="#F8E7D2" stroke="#3F2D1D" strokeWidth="2.2" />
          <path d="M26 24 L37 33 L25 40 Z" fill="#E29A5E" />
          <path d="M74 24 L63 33 L75 40 Z" fill="#6B7280" />
          <circle cx="38" cy="50" r="3.5" fill="#2B2118" />
          <circle cx="62" cy="50" r="3.5" fill="#2B2118" />
          <polygon points="46,56 54,56 50,61" fill="#F48A94" />
          <path d="M44 64 Q50 70 56 64" stroke="#3F2D1D" strokeWidth="2" fill="none" strokeLinecap="round" />
        </g>
      );
    case 'cm-cheese':
      return (
        <g>
          <path d="M12 52 L54 18 C72 22 84 32 88 46 L86 76 L12 80 Z" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="8" strokeLinejoin="round" />
          <path d="M14 52 L54 20 C70 24 82 33 86 46 L14 52 Z" fill="#FCE276" stroke="#3F2D1C" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M14 52 L86 46 L84 74 L14 78 Z" fill="#F3BC3E" stroke="#3F2D1C" strokeWidth="2.2" strokeLinejoin="round" />
          <circle cx="34" cy="64" r="6" fill="#C98A1A" stroke="#3F2D1C" strokeWidth="1.4" />
          <circle cx="60" cy="60" r="7.5" fill="#C98A1A" stroke="#3F2D1C" strokeWidth="1.4" />
          <circle cx="76" cy="66" r="4" fill="#C98A1A" stroke="#3F2D1C" strokeWidth="1.2" />
        </g>
      );
    case 'cm-mouse':
      return (
        <g>
          <circle cx="32" cy="28" r="14" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="6" />
          <circle cx="58" cy="28" r="14" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="6" />
          <ellipse cx="45" cy="56" rx="22" ry="26" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="8" />
          <rect x="58" y="54" width="28" height="24" rx="4" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="7" />
          <circle cx="32" cy="28" r="12" fill="#9CA3AF" stroke="#374151" strokeWidth="2" />
          <circle cx="32" cy="28" r="7" fill="#F8B4BD" />
          <circle cx="58" cy="28" r="12" fill="#9CA3AF" stroke="#374151" strokeWidth="2" />
          <circle cx="58" cy="28" r="7" fill="#F8B4BD" />
          <ellipse cx="45" cy="54" rx="20" ry="24" fill="#B8C0CC" stroke="#374151" strokeWidth="2" />
          <circle cx="39" cy="46" r="2.6" fill="#1F2937" />
          <circle cx="51" cy="46" r="2.6" fill="#1F2937" />
          <circle cx="45" cy="52" r="3" fill="#F472B6" />
          <rect x="60" y="56" width="24" height="20" rx="3" fill="#C4844C" stroke="#4A2E14" strokeWidth="2" />
          <line x1="68" y1="56" x2="68" y2="76" stroke="#7A4C24" strokeWidth="2" />
          <line x1="76" y1="56" x2="76" y2="76" stroke="#7A4C24" strokeWidth="2" />
        </g>
      );
    case 'cm-magnifier':
      return (
        <g>
          <circle cx="42" cy="42" r="26" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="8" />
          <line x1="60" y1="60" x2="84" y2="84" stroke="#FFFFFF" strokeWidth="16" strokeLinecap="round" />
          <line x1="59" y1="59" x2="82" y2="82" stroke="#7A4E2A" strokeWidth="9" strokeLinecap="round" />
          <circle cx="42" cy="42" r="24" fill="#BAE6FD" stroke="#334155" strokeWidth="4.5" />
          <path d="M28 34 A16 16 0 0 1 46 25" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" fill="none" />
        </g>
      );
    case 'cm-paw':
      return (
        <g>
          <circle cx="50" cy="50" r="38" fill="#FFFFFF" />
          <ellipse cx="50" cy="60" rx="16" ry="13" fill="#6F4C38" />
          <circle cx="30" cy="42" r="7.5" fill="#6F4C38" />
          <circle cx="43" cy="32" r="8" fill="#6F4C38" />
          <circle cx="57" cy="32" r="8" fill="#6F4C38" />
          <circle cx="70" cy="42" r="7.5" fill="#6F4C38" />
        </g>
      );
    default:
      return null;
  }
}

/* ============================================================================
   DIE-CUT EXTRA STICKER SILHOUETTE RENDERER (300+ THEMED STICKERS)
   ============================================================================ */

function renderExtraStickerSvg(def: VisionStickerDef): React.ReactNode {
  const bg = def.bg || '#FFFDF7';
  const accent = def.accent || '#6366F1';
  const ink = def.ink || '#1E293B';
  const shape = def.silhouette || 'circle';

  const shapeEl = (() => {
    switch (shape) {
      case 'stamp':
        return (
          <>
            <rect x="12" y="12" width="76" height="76" rx="6" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="8" />
            <rect x="14" y="14" width="72" height="72" rx="4" fill={bg} stroke={accent} strokeWidth="2.4" strokeDasharray="5 3" />
          </>
        );
      case 'pill':
        return (
          <>
            <rect x="8" y="22" width="84" height="56" rx="28" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="8" />
            <rect x="10" y="24" width="80" height="52" rx="26" fill={bg} stroke={accent} strokeWidth="2.4" />
          </>
        );
      case 'starburst':
        return (
          <>
            <polygon
              points="50,6 60,24 80,14 73,34 94,44 75,58 84,78 62,72 50,92 38,72 16,78 25,58 6,44 27,34 20,14 40,24"
              fill="#FFFFFF"
              stroke="#FFFFFF"
              strokeWidth="6"
              strokeLinejoin="round"
            />
            <polygon
              points="50,9 59,26 78,17 71,36 90,45 73,57 81,76 61,70 50,89 39,70 19,76 27,57 10,45 29,36 22,17 41,26"
              fill={bg}
              stroke={accent}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
          </>
        );
      case 'shield':
        return (
          <>
            <path d="M50 8 L86 22 V52 C86 72 68 86 50 92 C32 86 14 72 14 52 V22 Z" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="8" strokeLinejoin="round" />
            <path d="M50 11 L83 24 V52 C83 70 67 83 50 89 C33 83 17 70 17 52 V24 Z" fill={bg} stroke={accent} strokeWidth="2.4" strokeLinejoin="round" />
          </>
        );
      case 'heart':
        return (
          <>
            <path d="M50 88 C24 72 10 54 12 36 C14 20 28 12 42 18 C46 20 48 24 50 27 C52 24 54 20 58 18 C72 12 86 20 88 36 C90 54 76 72 50 88 Z" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="8" strokeLinejoin="round" />
            <path d="M50 85 C26 70 13 53 15 36 C17 22 29 15 41 20 C45 22 48 26 50 29 C52 26 55 22 59 20 C71 15 83 22 85 36 C87 53 74 70 50 85 Z" fill={bg} stroke={accent} strokeWidth="2.4" strokeLinejoin="round" />
          </>
        );
      case 'ticket':
        return (
          <>
            <rect x="8" y="22" width="84" height="56" rx="8" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="8" />
            <rect x="10" y="24" width="80" height="52" rx="6" fill={bg} stroke={accent} strokeWidth="2.4" />
            <line x1="28" y1="24" x2="28" y2="76" stroke={accent} strokeWidth="1.4" strokeDasharray="3 3" opacity="0.6" />
          </>
        );
      case 'cloud':
        return (
          <>
            <path d="M26 74 H74 C85 74 92 66 90 55 C89 46 82 41 74 41 C72 26 58 18 44 22 C34 25 27 33 26 42 C16 43 10 51 11 60 C12 69 18 74 26 74 Z" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="8" strokeLinejoin="round" />
            <path d="M26 72 H74 C84 72 90 64 88 55 C87 47 80 42 72 42 C70 28 57 20 44 24 C35 27 29 34 28 43 C18 44 12 51 13 59 C14 67 19 72 26 72 Z" fill={bg} stroke={accent} strokeWidth="2.2" strokeLinejoin="round" />
          </>
        );
      case 'diamond':
        return (
          <>
            <polygon points="50,6 92,50 50,94 8,50" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="8" strokeLinejoin="round" />
            <polygon points="50,10 88,50 50,90 12,50" fill={bg} stroke={accent} strokeWidth="2.4" strokeLinejoin="round" />
          </>
        );
      case 'rounded':
        return (
          <>
            <rect x="12" y="14" width="76" height="72" rx="16" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="8" />
            <rect x="14" y="16" width="72" height="68" rx="14" fill={bg} stroke={accent} strokeWidth="2.4" />
          </>
        );
      case 'circle':
      default:
        return (
          <>
            <circle cx="50" cy="50" r="42" fill="#FFFFFF" />
            <circle cx="50" cy="50" r="37" fill={bg} stroke={accent} strokeWidth="2.5" />
          </>
        );
    }
  })();

  return (
    <g>
      {shapeEl}
      <text x="50" y="51" textAnchor="middle" dominantBaseline="central" fontSize="30">
        {def.glyph || '✨'}
      </text>
      {def.sublabel && (
        <text
          x="50"
          y="74"
          textAnchor="middle"
          fill={ink}
          fontSize="9.5"
          fontWeight="900"
          fontFamily="sans-serif"
          letterSpacing="0.8"
        >
          {def.sublabel}
        </text>
      )}
    </g>
  );
}

export interface DieCutStickerProps {
  stickerId: string;
  size?: number;
  className?: string;
}

export const DieCutSticker: React.FC<DieCutStickerProps> = ({
  stickerId,
  size = 86,
  className = '',
}) => {
  const def = getStickerDef(stickerId);
  const signature = renderSignatureSvg(stickerId);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      className={`select-none ${className}`}
      style={{ filter: 'drop-shadow(0 5px 10px rgba(15, 23, 42, 0.24))' }}
      aria-label={def?.label || 'Sticker'}
    >
      {signature ?? (def ? renderExtraStickerSvg(def) : null)}
    </svg>
  );
};
