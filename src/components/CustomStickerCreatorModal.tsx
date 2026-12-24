import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Palette, Search, Sparkles, Type, X } from 'lucide-react';
import type { CustomStickerAsset } from '../services/visionBoardStorage';

export type CreatorShapeId =
  | 'rounded'
  | 'heart'
  | 'star'
  | 'cloud'
  | 'pill'
  | 'speech'
  | 'ticket'
  | 'stamp'
  | 'wax-seal'
  | 'tape';

export type CreatorFontId = 'handwritten' | 'bold-sans' | 'mono';

interface ShapeOption {
  id: CreatorShapeId;
  label: string;
}

const CREATOR_SHAPES: ShapeOption[] = [
  { id: 'rounded', label: 'Rounded Badge' },
  { id: 'heart', label: 'Heart' },
  { id: 'star', label: 'Star' },
  { id: 'cloud', label: 'Cloud' },
  { id: 'pill', label: 'Pill Tag' },
  { id: 'speech', label: 'Speech Bubble' },
  { id: 'ticket', label: 'Ticket' },
  { id: 'stamp', label: 'Circle Stamp' },
  { id: 'wax-seal', label: 'Wax Seal' },
  { id: 'tape', label: 'Torn Tape' },
];

interface SymbolItem {
  char: string;
  name: string;
  tags: string;
  group: string;
}

const SYMBOL_CATALOG: SymbolItem[] = [
  // Emotions & Moods
  { char: '😊', name: 'Warm Smile', tags: 'happy joy mood smile', group: 'Moods' },
  { char: '🥹', name: 'Touched', tags: 'grateful emotional happy tears', group: 'Moods' },
  { char: '🥳', name: 'Celebrate', tags: 'party excited win milestone', group: 'Moods' },
  { char: '😌', name: 'Peaceful', tags: 'calm zen content relaxed', group: 'Moods' },
  { char: '🥰', name: 'Feeling Loved', tags: 'love hearts blush sweet', group: 'Moods' },
  { char: '🤩', name: 'Starstruck', tags: 'excited hype dream amazed', group: 'Moods' },
  { char: '😭', name: 'Big Feels', tags: 'cry sad overwhelmed emotional', group: 'Moods' },
  { char: '😤', name: 'Determined', tags: 'angry grind hustle strong', group: 'Moods' },
  { char: '🤯', name: 'Mind Blown', tags: 'overstimulated stressed wow', group: 'Moods' },
  { char: '😴', name: 'Sleepy', tags: 'tired burnt out rest cozy', group: 'Moods' },
  { char: '🤪', name: 'Goofy', tags: 'silly playful fun laugh', group: 'Moods' },
  { char: '🤔', name: 'Thinking', tags: 'confused curious wonder', group: 'Moods' },
  { char: '🫶', name: 'Heart Hands', tags: 'love grateful friends care', group: 'Moods' },
  { char: '🙌', name: 'Proud Win', tags: 'proud accomplished yay', group: 'Moods' },
  { char: '🫂', name: 'Warm Hug', tags: 'comfort friends family support', group: 'Moods' },
  { char: '💪', name: 'Strong', tags: 'survived finals gym proud power', group: 'Moods' },

  // Hearts & Sparkles
  { char: '💖', name: 'Sparkling Heart', tags: 'love pink cute sparkle', group: 'Hearts & Stars' },
  { char: '❤️‍🩹', name: 'Healing Heart', tags: 'healing self care growth', group: 'Hearts & Stars' },
  { char: '💌', name: 'Love Letter', tags: 'note secret sweet memory', group: 'Hearts & Stars' },
  { char: '🎀', name: 'Ribbon Bow', tags: 'coquette cute aesthetic pastel', group: 'Hearts & Stars' },
  { char: '✨', name: 'Sparkles', tags: 'magic glow shine accent star', group: 'Hearts & Stars' },
  { char: '🌟', name: 'Glowing Star', tags: 'dream star milestone gold', group: 'Hearts & Stars' },
  { char: '💫', name: 'Shooting Star', tags: 'wish hope dreamy cosmos', group: 'Hearts & Stars' },
  { char: '⚡', name: 'Lightning', tags: 'energy hype power focus', group: 'Hearts & Stars' },
  { char: '🔥', name: 'On Fire', tags: 'streak win lit grind', group: 'Hearts & Stars' },
  { char: '👑', name: 'Crown', tags: 'queen king win best proud', group: 'Hearts & Stars' },
  { char: '🏆', name: 'Trophy', tags: 'win milestone victory finals', group: 'Hearts & Stars' },
  { char: '🎯', name: 'Bullseye', tags: 'goal dream focus target', group: 'Hearts & Stars' },
  { char: '✦', name: 'Four-Point Star', tags: 'symbol minimal sparkle aesthetic', group: 'Hearts & Stars' },
  { char: '♡', name: 'Outline Heart', tags: 'symbol minimal love cute', group: 'Hearts & Stars' },
  { char: '✿', name: 'Minimal Flower', tags: 'symbol floral bloom cute', group: 'Hearts & Stars' },
  { char: '∞', name: 'Infinity', tags: 'symbol forever friends timeless', group: 'Hearts & Stars' },

  // Nature & Weather
  { char: '☀️', name: 'Sunshine', tags: 'sun joy morning bright warm', group: 'Nature' },
  { char: '🌙', name: 'Crescent Moon', tags: 'night late cozy dreamy lunar', group: 'Nature' },
  { char: '☁️', name: 'Soft Cloud', tags: 'dreamy calm sky pastel', group: 'Nature' },
  { char: '🌧️', name: 'Rain Cloud', tags: 'rainy cozy blues chai storm', group: 'Nature' },
  { char: '🌈', name: 'Rainbow', tags: 'hope joy color bright', group: 'Nature' },
  { char: '🌸', name: 'Cherry Blossom', tags: 'flower spring sakura pink', group: 'Nature' },
  { char: '🌻', name: 'Sunflower', tags: 'summer happy bloom golden', group: 'Nature' },
  { char: '🌿', name: 'Botanical Leaf', tags: 'nature plant calm green', group: 'Nature' },
  { char: '🍀', name: 'Lucky Clover', tags: 'luck charm green hope', group: 'Nature' },
  { char: '🦋', name: 'Butterfly', tags: 'growth change aesthetic meadow', group: 'Nature' },
  { char: '🌊', name: 'Ocean Wave', tags: 'beach travel calm summer', group: 'Nature' },
  { char: '🏔️', name: 'Mountain Peak', tags: 'alpine hike adventure travel', group: 'Nature' },
  { char: '🍂', name: 'Autumn Leaf', tags: 'fall cozy nostalgia warm', group: 'Nature' },
  { char: '🍄', name: 'Toadstool', tags: 'forest cottagecore studio magic', group: 'Nature' },

  // Cozy, Food & Life
  { char: '☕', name: 'Chai / Coffee', tags: 'late night chai coffee study cafe', group: 'Life & Cozy' },
  { char: '🍵', name: 'Matcha Tea', tags: 'tea calm study cozy green', group: 'Life & Cozy' },
  { char: '🥐', name: 'Croissant', tags: 'bakery treat breakfast paris', group: 'Life & Cozy' },
  { char: '🍰', name: 'Shortcake', tags: 'sweet treat birthday dessert', group: 'Life & Cozy' },
  { char: '🍜', name: 'Ramen Bowl', tags: 'foodie comfort late night dinner', group: 'Life & Cozy' },
  { char: '🍓', name: 'Strawberry', tags: 'sweet cute fruit summer', group: 'Life & Cozy' },
  { char: '🕯️', name: 'Cozy Candle', tags: 'self care night warm study', group: 'Life & Cozy' },
  { char: '🎧', name: 'Headphones', tags: 'music focus lofi study soundtrack', group: 'Life & Cozy' },
  { char: '🎵', name: 'Music Notes', tags: 'song vinyl melody vibe', group: 'Life & Cozy' },
  { char: '📸', name: 'Camera', tags: 'memory snapshot polaroid photo', group: 'Life & Cozy' },
  { char: '📚', name: 'Study Stack', tags: 'finals exam study books grind', group: 'Life & Cozy' },
  { char: '🎓', name: 'Graduation Cap', tags: 'milestone degree proud student', group: 'Life & Cozy' },
  { char: '💻', name: 'Laptop', tags: 'work code build project mode', group: 'Life & Cozy' },
  { char: '🎨', name: 'Art Palette', tags: 'creative craft paint hobby', group: 'Life & Cozy' },
  { char: '✈️', name: 'Airplane', tags: 'travel adventure trip flight', group: 'Life & Cozy' },
  { char: '🚀', name: 'Rocket', tags: 'launch ambition dream space', group: 'Life & Cozy' },
  { char: '🧸', name: 'Teddy Bear', tags: 'cozy comfort nostalgia cute', group: 'Life & Cozy' },
  { char: '🐾', name: 'Paw Prints', tags: 'pet cat dog cute cozy', group: 'Life & Cozy' },
  { char: '🏡', name: 'Home Sweet Home', tags: 'family cozy rest weekend', group: 'Life & Cozy' },
  { char: '🕰️', name: 'Vintage Clock', tags: 'nostalgia time chapter era', group: 'Life & Cozy' },
];

const BG_SWATCHES = [
  '#FFE4EC',
  '#FFF3C4',
  '#DCFCE7',
  '#DBEAFE',
  '#EDE9FE',
  '#FFEDD5',
  '#F472B6',
  '#FB7185',
  '#F59E0B',
  '#10B981',
  '#3B82F6',
  '#8B5CF6',
  '#1E293B',
  '#0F172A',
  '#FFFDF7',
];

const TEXT_SWATCHES = [
  '#1E1B24',
  '#FFFFFF',
  '#7C2D12',
  '#831843',
  '#1E3A8A',
  '#14532D',
  '#581C87',
  '#FDE047',
  '#F472B6',
  '#38BDF8',
];

const BORDER_SWATCHES = [
  '#FFFFFF',
  '#FFF8EB',
  '#1E1B24',
  '#F472B6',
  '#F59E0B',
  '#38BDF8',
  '#A78BFA',
];

const QUICK_PHRASES = [
  'Survived Finals',
  'Late Night Chai',
  'Proud of Me',
  'Core Memory',
  'Main Character',
  'Soft Era',
];

function drawShapePath(
  ctx: CanvasRenderingContext2D,
  shape: CreatorShapeId,
  cx: number,
  cy: number,
  rx: number,
  ry: number
): void {
  ctx.beginPath();
  switch (shape) {
    case 'rounded': {
      const w = rx * 2;
      const h = ry * 1.92;
      const x = cx - w / 2;
      const y = cy - h / 2;
      const r = Math.min(w, h) * 0.24;
      ctx.roundRect(x, y, w, h, r);
      break;
    }

    case 'pill': {
      const w = rx * 2.15;
      const h = ry * 1.18;
      const x = cx - w / 2;
      const y = cy - h / 2;
      ctx.roundRect(x, y, w, h, h / 2);
      break;
    }

    case 'heart': {
      const s = Math.min(rx, ry) * 1.06;
      const topY = cy - s * 0.32;
      ctx.moveTo(cx, cy + s * 0.88);
      ctx.bezierCurveTo(cx - s * 1.28, cy + s * 0.14, cx - s * 1.12, topY - s * 0.72, cx, topY - s * 0.05);
      ctx.bezierCurveTo(cx + s * 1.12, topY - s * 0.72, cx + s * 1.28, cy + s * 0.14, cx, cy + s * 0.88);
      ctx.closePath();
      break;
    }

    case 'star': {
      const spikes = 5;
      const outer = Math.min(rx, ry) * 1.12;
      const inner = outer * 0.56;
      const step = Math.PI / spikes;
      for (let i = 0; i < spikes * 2; i++) {
        const radius = i % 2 === 0 ? outer : inner;
        const angle = i * step - Math.PI / 2;
        const px = cx + Math.cos(angle) * radius;
        const py = cy + Math.sin(angle) * radius;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      break;
    }

    case 'cloud': {
      const s = Math.min(rx, ry);
      const puffs = [
        { x: cx - s * 0.56, y: cy + s * 0.12, r: s * 0.44 },
        { x: cx - s * 0.28, y: cy - s * 0.26, r: s * 0.48 },
        { x: cx + s * 0.24, y: cy - s * 0.28, r: s * 0.46 },
        { x: cx + s * 0.58, y: cy + s * 0.1, r: s * 0.42 },
        { x: cx + s * 0.24, y: cy + s * 0.36, r: s * 0.42 },
        { x: cx - s * 0.22, y: cy + s * 0.36, r: s * 0.42 },
      ];
      // Trace smooth puffy cloud perimeter
      const samples = 120;
      for (let i = 0; i <= samples; i++) {
        const theta = (i / samples) * Math.PI * 2;
        const dx = Math.cos(theta);
        const dy = Math.sin(theta);
        let bestT = 0;
        for (const p of puffs) {
          const ox = p.x - cx;
          const oy = p.y - cy;
          const proj = ox * dx + oy * dy;
          const disc = proj * proj - (ox * ox + oy * oy - p.r * p.r);
          if (disc >= 0) {
            const t = proj + Math.sqrt(disc);
            if (t > bestT) bestT = t;
          }
        }
        const px = cx + dx * bestT;
        const py = cy + dy * bestT;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      break;
    }

    case 'speech': {
      const w = rx * 2.02;
      const h = ry * 1.56;
      const x = cx - w / 2;
      const y = cy - h / 2 - ry * 0.12;
      const r = Math.min(w, h) * 0.24;
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + w * 0.42, y + h);
      ctx.lineTo(x + w * 0.2, y + h + ry * 0.34);
      ctx.lineTo(x + w * 0.25, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
      break;
    }

    case 'ticket': {
      const w = rx * 2.12;
      const h = ry * 1.38;
      const x = cx - w / 2;
      const y = cy - h / 2;
      const notch = h * 0.2;
      const corner = 18;
      ctx.moveTo(x + corner, y);
      ctx.lineTo(x + w - corner, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + corner);
      ctx.lineTo(x + w, cy - notch);
      ctx.arc(x + w, cy, notch, -Math.PI / 2, Math.PI / 2, true);
      ctx.lineTo(x + w, y + h - corner);
      ctx.quadraticCurveTo(x + w, y + h, x + w - corner, y + h);
      ctx.lineTo(x + corner, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - corner);
      ctx.lineTo(x, cy + notch);
      ctx.arc(x, cy, notch, Math.PI / 2, -Math.PI / 2, true);
      ctx.lineTo(x, y + corner);
      ctx.quadraticCurveTo(x, y, x + corner, y);
      ctx.closePath();
      break;
    }

    case 'stamp': {
      const radius = Math.min(rx, ry) * 0.96;
      const scallops = 24;
      const wave = radius * 0.055;
      const steps = 180;
      for (let i = 0; i <= steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const r = radius + Math.sin(a * scallops) * wave;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      break;
    }

    case 'wax-seal': {
      const radius = Math.min(rx, ry) * 0.94;
      const steps = 140;
      for (let i = 0; i <= steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        // Organic hand-poured wax wobble
        const wobble =
          Math.sin(a * 5) * 0.042 +
          Math.cos(a * 8 + 0.7) * 0.028 +
          Math.sin(a * 3 - 0.5) * 0.032;
        const r = radius * (1 + wobble);
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      break;
    }

    case 'tape': {
      const w = rx * 2.18;
      const h = ry * 1.12;
      const x = cx - w / 2;
      const y = cy - h / 2;
      const teeth = 9;
      const toothW = 14;
      const stepY = h / teeth;
      ctx.moveTo(x, y);
      ctx.lineTo(x + w, y);
      for (let i = 0; i < teeth; i++) {
        const ty = y + (i + 0.5) * stepY;
        const ny = y + (i + 1) * stepY;
        ctx.lineTo(x + w - (i % 2 === 0 ? toothW : toothW * 0.45), ty);
        ctx.lineTo(x + w, ny);
      }
      ctx.lineTo(x, y + h);
      for (let i = teeth - 1; i >= 0; i--) {
        const ty = y + (i + 0.5) * stepY;
        const ny = y + i * stepY;
        ctx.lineTo(x + (i % 2 === 0 ? toothW : toothW * 0.45), ty);
        ctx.lineTo(x, ny);
      }
      ctx.closePath();
      break;
    }
  }
}

function resolveCanvasFont(font: CreatorFontId, sizePx: number): string {
  switch (font) {
    case 'handwritten':
      return `700 ${sizePx}px "Caveat", "Patrick Hand", "Comic Sans MS", cursive`;
    case 'mono':
      return `700 ${sizePx}px "JetBrains Mono", "Space Mono", ui-monospace, monospace`;
    case 'bold-sans':
    default:
      return `800 ${sizePx}px "Plus Jakarta Sans", "Inter", system-ui, sans-serif`;
  }
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines.slice(0, 2);
}

export interface CustomStickerCreatorModalProps {
  open: boolean;
  onClose: () => void;
  onSaveSticker: (asset: CustomStickerAsset, dropImmediately: boolean) => void;
}

export const CustomStickerCreatorModal: React.FC<CustomStickerCreatorModalProps> = ({
  open,
  onClose,
  onSaveSticker,
}) => {
  const [shape, setShape] = useState<CreatorShapeId>('rounded');
  const [symbol, setSymbol] = useState<string>('✨');
  const [symbolSearch, setSymbolSearch] = useState('');
  const [bgColor, setBgColor] = useState<string>('#FFE4EC');
  const [useGradient, setUseGradient] = useState<boolean>(true);
  const [bgColor2, setBgColor2] = useState<string>('#FFF3C4');
  const [borderColor, setBorderColor] = useState<string>('#FFFFFF');
  const [borderThickness, setBorderThickness] = useState<number>(12);
  const [textColor, setTextColor] = useState<string>('#1E1B24');
  const [captionText, setCaptionText] = useState<string>('Proud of Me');
  const [textPlacement, setTextPlacement] = useState<'inside' | 'below'>('inside');
  const [fontStyle, setFontStyle] = useState<CreatorFontId>('handwritten');
  const [dropOnBoard, setDropOnBoard] = useState<boolean>(true);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const filteredSymbols = useMemo(() => {
    const q = symbolSearch.trim().toLowerCase();
    if (!q) return SYMBOL_CATALOG;
    return SYMBOL_CATALOG.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.tags.toLowerCase().includes(q) ||
        s.group.toLowerCase().includes(q) ||
        s.char.includes(q)
    );
  }, [symbolSearch]);

  // Render crisp 512x512 transparent PNG live preview on every design change
  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const SIZE = 512;
    canvas.width = SIZE;
    canvas.height = SIZE;
    ctx.clearRect(0, 0, SIZE, SIZE);

    const hasCaption = captionText.trim().length > 0;
    const isBelowCaption = hasCaption && textPlacement === 'below';

    const cx = SIZE / 2;
    const cy = isBelowCaption ? SIZE * 0.41 : SIZE * 0.5;
    const rx = isBelowCaption ? 156 : 182;
    const ry = isBelowCaption ? 142 : 168;

    // 1. Subtle die-cut shadow behind shape
    ctx.save();
    ctx.shadowColor = 'rgba(15, 23, 42, 0.22)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 8;

    // Outer die-cut outline stroke
    if (borderThickness > 0) {
      drawShapePath(ctx, shape, cx, cy, rx, ry);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.lineWidth = borderThickness * 2.2;
      ctx.strokeStyle = borderColor;
      ctx.stroke();
    }

    // Fill shape (solid or diagonal gradient)
    drawShapePath(ctx, shape, cx, cy, rx, ry);
    if (useGradient) {
      const grad = ctx.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry);
      grad.addColorStop(0, bgColor);
      grad.addColorStop(1, bgColor2);
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = bgColor;
    }
    ctx.fill();
    ctx.restore();

    // 2. Decorative inner accents for specific shapes (Stamp ring, Wax Seal rim, Ticket dashes)
    if (shape === 'stamp' || shape === 'wax-seal') {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, Math.min(rx, ry) * 0.78, 0, Math.PI * 2);
      ctx.strokeStyle =
        shape === 'wax-seal' ? 'rgba(255,255,255,0.34)' : `${textColor}38`;
      ctx.lineWidth = shape === 'wax-seal' ? 5 : 3;
      if (shape === 'stamp') ctx.setLineDash([8, 6]);
      ctx.stroke();
      ctx.restore();
    } else if (shape === 'ticket') {
      ctx.save();
      const w = rx * 2.12;
      const h = ry * 1.38;
      ctx.strokeStyle = `${textColor}33`;
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 7]);
      ctx.strokeRect(cx - w / 2 + 24, cy - h / 2 + 18, w - 48, h - 36);
      ctx.restore();
    }

    // 3. Draw main symbol / emoji
    const cleanSymbol = symbol.trim();
    const isHorizontalShape = shape === 'pill' || shape === 'tape';

    if (cleanSymbol) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = textColor;

      let symSize = 152;
      let symX = cx;
      let symY = cy;

      if (hasCaption && textPlacement === 'inside') {
        if (isHorizontalShape) {
          symSize = 86;
          symX = cx - rx * 0.58;
          symY = cy;
        } else {
          symSize = shape === 'heart' ? 104 : 114;
          symY = cy - ry * 0.22;
        }
      } else if (isBelowCaption) {
        symSize = isHorizontalShape ? 98 : 132;
        symY = cy;
      } else if (isHorizontalShape) {
        symSize = 112;
      }

      ctx.font = `700 ${symSize}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
      ctx.fillText(cleanSymbol, symX, symY);
      ctx.restore();
    }

    // 4. Draw optional custom text label (inside shape OR die-cut pill below shape)
    if (hasCaption) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      if (textPlacement === 'inside') {
        const baseFontPx =
          fontStyle === 'handwritten'
            ? isHorizontalShape
              ? 48
              : 46
            : isHorizontalShape
              ? 36
              : 34;
        ctx.font = resolveCanvasFont(fontStyle, baseFontPx);
        const maxW = isHorizontalShape ? rx * 1.25 : rx * 1.48;
        const lines = wrapTextLines(ctx, captionText, maxW);
        const textX = isHorizontalShape && cleanSymbol ? cx + rx * 0.22 : cx;
        const baseTextY = cleanSymbol
          ? isHorizontalShape
            ? cy
            : cy + ry * 0.42
          : cy;
        const lineHeight = baseFontPx * 1.08;
        ctx.fillStyle = textColor;
        lines.forEach((line, idx) => {
          const offsetY = (idx - (lines.length - 1) / 2) * lineHeight;
          ctx.fillText(line, textX, baseTextY + offsetY, maxW);
        });
      } else {
        // Die-cut caption ribbon below the sticker shape
        const baseFontPx = fontStyle === 'handwritten' ? 46 : 34;
        ctx.font = resolveCanvasFont(fontStyle, baseFontPx);
        const measuredW = Math.min(430, Math.max(168, ctx.measureText(captionText.trim()).width + 58));
        const pillH = 68;
        const pillX = cx - measuredW / 2;
        const pillY = SIZE - 92;

        ctx.shadowColor = 'rgba(15, 23, 42, 0.18)';
        ctx.shadowBlur = 12;
        ctx.shadowOffsetY = 4;

        ctx.beginPath();
        ctx.roundRect(pillX, pillY, measuredW, pillH, pillH / 2);
        ctx.fillStyle = borderColor || '#FFFFFF';
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.lineWidth = 4;
        ctx.strokeStyle = bgColor;
        ctx.stroke();

        ctx.fillStyle = textColor;
        ctx.fillText(captionText.trim(), cx, pillY + pillH / 2 + 1, measuredW - 36);
      }
      ctx.restore();
    }
  }, [
    open,
    shape,
    symbol,
    bgColor,
    bgColor2,
    useGradient,
    borderColor,
    borderThickness,
    textColor,
    captionText,
    textPlacement,
    fontStyle,
  ]);

  if (!open) return null;

  const handleSave = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    const cleanLabel = captionText.trim() || `${symbol || 'Custom'} Sticker`;
    const asset: CustomStickerAsset = {
      id: `diy_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      label: cleanLabel.slice(0, 32),
      shape:
        shape === 'heart' || shape === 'star' || shape === 'rounded'
          ? shape
          : shape === 'stamp'
            ? 'scalloped'
            : 'circle',
      dataUrl,
      createdAt: Date.now(),
    };
    onSaveSticker(asset, dropOnBoard);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-5"
      style={{ backgroundColor: 'rgba(15, 23, 42, 0.68)', backdropFilter: 'blur(4px)' }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Create Your Own Sticker"
        className="w-full max-w-4xl max-h-[92vh] overflow-y-auto p-4 sm:p-6 space-y-5"
        style={{
          backgroundColor: 'var(--era-surface)',
          color: 'var(--era-text-primary)',
          border: '1.5px solid var(--era-border-strong)',
          borderRadius: 'var(--era-radius-card)',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.35)',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between gap-3 border-b pb-3"
          style={{ borderColor: 'var(--era-border)' }}
        >
          <div className="flex items-center gap-2.5">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--era-accent-soft)', color: 'var(--era-accent)' }}
            >
              <Palette className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold era-display">
                Create Your Own Sticker
              </h2>
              <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                Design a custom die-cut sticker with shapes, symbols, colors &amp; captions — saved to My Stickers on both Memories &amp; Vision Board.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Create Your Own Sticker studio"
            className="p-1.5 rounded-lg"
            style={{
              backgroundColor: 'var(--era-surface-alt)',
              color: 'var(--era-text-muted)',
              border: '1px solid var(--era-border)',
            }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Main 2-column Studio Body */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Column: Live Canvas Preview & Save CTA */}
          <div className="lg:col-span-5 flex flex-col items-center gap-3.5">
            <div
              className="w-full aspect-square max-w-[300px] rounded-2xl flex items-center justify-center p-4 relative overflow-hidden"
              style={{
                backgroundImage:
                  'repeating-conic-gradient(rgba(128,128,128,0.14) 0% 25%, transparent 0% 50%)',
                backgroundSize: '16px 16px',
                border: '1.5px solid var(--era-border-strong)',
              }}
            >
              <canvas
                ref={canvasRef}
                className="w-full h-full object-contain"
                aria-label="Live custom sticker preview"
              />
            </div>

            <div className="w-full max-w-[300px] space-y-2.5">
              <label
                className="flex items-center gap-2 text-xs font-semibold cursor-pointer select-none"
                style={{ color: 'var(--era-text-secondary)' }}
              >
                <input
                  type="checkbox"
                  checked={dropOnBoard}
                  onChange={(e) => setDropOnBoard(e.target.checked)}
                />
                Also drop onto this board right away
              </label>

              <button
                type="button"
                onClick={handleSave}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs sm:text-sm font-bold transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: 'var(--era-accent)',
                  color: 'var(--era-accent-text)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                <Check className="w-4 h-4" />
                Save to My Stickers
              </button>
            </div>
          </div>

          {/* Right Column: Shapes, Symbols, Colors, Caption */}
          <div className="lg:col-span-7 space-y-4">
            {/* 1. 10 Sticker Shapes */}
            <div className="space-y-1.5">
              <p
                className="text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5"
                style={{ color: 'var(--era-text-secondary)' }}
              >
                <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--era-accent)' }} />
                Sticker Shape (10)
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                {CREATOR_SHAPES.map((s) => {
                  const active = shape === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setShape(s.id)}
                      className="px-2 py-1.5 text-[11px] font-semibold text-center transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--era-accent)' : 'var(--era-surface-alt)',
                        color: active ? 'var(--era-accent-text)' : 'var(--era-text-secondary)',
                        border: '1px solid var(--era-border-strong)',
                        borderRadius: 'var(--era-radius-button)',
                      }}
                    >
                      {s.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Searchable Symbol / Icon / Emoji Picker */}
            <div
              className="p-3 rounded-xl space-y-2"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                border: '1px solid var(--era-border)',
              }}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <p
                  className="text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: 'var(--era-text-secondary)' }}
                >
                  Symbol / Icon
                </p>
                <div className="flex items-center gap-1.5 flex-1 sm:max-w-xs">
                  <div className="relative flex-1">
                    <Search
                      className="w-3 h-3 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      style={{ color: 'var(--era-text-muted)' }}
                    />
                    <input
                      type="text"
                      value={symbolSearch}
                      onChange={(e) => setSymbolSearch(e.target.value)}
                      placeholder="Search symbols (chai, star, mood...)"
                      className="w-full pl-7 pr-2 py-1 text-[11px] outline-none"
                      style={{
                        backgroundColor: 'var(--era-surface)',
                        color: 'var(--era-text-primary)',
                        border: '1px solid var(--era-border-strong)',
                        borderRadius: 'var(--era-radius-input)',
                      }}
                    />
                  </div>
                  <input
                    type="text"
                    value={symbol}
                    onChange={(e) => setSymbol(e.target.value.slice(0, 4))}
                    aria-label="Custom symbol or emoji"
                    placeholder="✨"
                    className="w-12 text-center py-1 text-sm outline-none"
                    style={{
                      backgroundColor: 'var(--era-surface)',
                      color: 'var(--era-text-primary)',
                      border: '1px solid var(--era-border-strong)',
                      borderRadius: 'var(--era-radius-input)',
                    }}
                  />
                  {symbol && (
                    <button
                      type="button"
                      onClick={() => setSymbol('')}
                      title="No symbol (text only)"
                      className="px-2 py-1 text-[10px] font-semibold"
                      style={{
                        backgroundColor: 'var(--era-surface)',
                        color: 'var(--era-text-muted)',
                        border: '1px solid var(--era-border)',
                        borderRadius: 'var(--era-radius-button)',
                      }}
                    >
                      None
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-8 sm:grid-cols-11 gap-1 max-h-28 overflow-y-auto pr-1">
                {filteredSymbols.map((item) => {
                  const selected = symbol === item.char;
                  return (
                    <button
                      key={`${item.name}_${item.char}`}
                      type="button"
                      onClick={() => setSymbol(item.char)}
                      title={item.name}
                      className="h-8 rounded-lg text-lg flex items-center justify-center transition-transform hover:scale-110"
                      style={{
                        backgroundColor: selected ? 'var(--era-accent-soft)' : 'var(--era-surface)',
                        border: selected
                          ? '1.5px solid var(--era-accent)'
                          : '1px solid transparent',
                      }}
                    >
                      {item.char}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Color Controls: Background Fill + Gradient + Border + Text Color */}
            <div
              className="p-3 rounded-xl space-y-3"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                border: '1px solid var(--era-border)',
              }}
            >
              {/* Background Color + Gradient */}
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className="text-[11px] font-bold uppercase tracking-wider"
                    style={{ color: 'var(--era-text-secondary)' }}
                  >
                    Background Fill
                  </span>
                  <div className="flex items-center gap-2">
                    <label
                      className="inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer"
                      style={{ color: 'var(--era-text-secondary)' }}
                    >
                      <input
                        type="checkbox"
                        checked={useGradient}
                        onChange={(e) => setUseGradient(e.target.checked)}
                      />
                      Gradient
                    </label>
                    <input
                      type="color"
                      value={bgColor}
                      onChange={(e) => setBgColor(e.target.value)}
                      aria-label="Background fill color"
                      className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
                    />
                    {useGradient && (
                      <input
                        type="color"
                        value={bgColor2}
                        onChange={(e) => setBgColor2(e.target.value)}
                        aria-label="Gradient second color"
                        className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
                      />
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {BG_SWATCHES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setBgColor(c)}
                      aria-label={`Set background ${c}`}
                      className="w-5 h-5 rounded-full transition-transform hover:scale-110"
                      style={{
                        backgroundColor: c,
                        border:
                          bgColor.toLowerCase() === c.toLowerCase()
                            ? '2px solid var(--era-accent)'
                            : '1px solid rgba(128,128,128,0.45)',
                      }}
                    />
                  ))}
                </div>
              </div>

              {/* Border / Die-cut Outline + Thickness */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t" style={{ borderColor: 'var(--era-border)' }}>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="text-[11px] font-bold uppercase tracking-wider"
                      style={{ color: 'var(--era-text-secondary)' }}
                    >
                      Die-Cut Border
                    </span>
                    <input
                      type="color"
                      value={borderColor}
                      onChange={(e) => setBorderColor(e.target.value)}
                      aria-label="Border outline color"
                      className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent"
                    />
                  </div>
                  <div className="flex items-center gap-1.5">
                    {BORDER_SWATCHES.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setBorderColor(c)}
                        aria-label={`Set border ${c}`}
                        className="w-4 h-4 rounded-full"
                        style={{
                          backgroundColor: c,
                          border:
                            borderColor.toLowerCase() === c.toLowerCase()
                              ? '2px solid var(--era-accent)'
                              : '1px solid rgba(128,128,128,0.45)',
                        }}
                      />
                    ))}
                  </div>
                  <div className="flex items-center gap-2 pt-0.5">
                    <span className="text-[10px] font-semibold" style={{ color: 'var(--era-text-muted)' }}>
                      Thickness
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={18}
                      step={1}
                      value={borderThickness}
                      onChange={(e) => setBorderThickness(Number(e.target.value))}
                      className="flex-1 h-1.5 cursor-pointer"
                      style={{ accentColor: 'var(--era-accent)' }}
                    />
                    <span className="text-[10px] font-bold w-6 text-right">{borderThickness}</span>
                  </div>
                </div>

                {/* Symbol / Text Color */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="text-[11px] font-bold uppercase tracking-wider"
                      style={{ color: 'var(--era-text-secondary)' }}
                    >
                      Text &amp; Symbol Color
                    </span>
                    <input
                      type="color"
                      value={textColor}
                      onChange={(e) => setTextColor(e.target.value)}
                      aria-label="Text and symbol color"
                      className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {TEXT_SWATCHES.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setTextColor(c)}
                        aria-label={`Set text color ${c}`}
                        className="w-5 h-5 rounded-full"
                        style={{
                          backgroundColor: c,
                          border:
                            textColor.toLowerCase() === c.toLowerCase()
                              ? '2px solid var(--era-accent)'
                              : '1px solid rgba(128,128,128,0.45)',
                        }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* 4. Custom Text Label & Font Style */}
            <div
              className="p-3 rounded-xl space-y-2"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                border: '1px solid var(--era-border)',
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p
                  className="text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5"
                  style={{ color: 'var(--era-text-secondary)' }}
                >
                  <Type className="w-3.5 h-3.5" style={{ color: 'var(--era-accent)' }} />
                  Custom Caption (Optional)
                </p>
                <div className="flex items-center gap-1">
                  {(['inside', 'below'] as const).map((pos) => (
                    <button
                      key={pos}
                      type="button"
                      onClick={() => setTextPlacement(pos)}
                      className="px-2 py-0.5 text-[10px] font-semibold capitalize"
                      style={{
                        backgroundColor:
                          textPlacement === pos ? 'var(--era-accent)' : 'var(--era-surface)',
                        color:
                          textPlacement === pos
                            ? 'var(--era-accent-text)'
                            : 'var(--era-text-secondary)',
                        border: '1px solid var(--era-border)',
                        borderRadius: 'var(--era-radius-button)',
                      }}
                    >
                      {pos}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  maxLength={28}
                  value={captionText}
                  onChange={(e) => setCaptionText(e.target.value)}
                  placeholder='e.g. "Survived Finals", "Late Night Chai", "Proud of Me"'
                  className="flex-1 px-3 py-1.5 text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--era-surface)',
                    color: 'var(--era-text-primary)',
                    border: '1px solid var(--era-border-strong)',
                    borderRadius: 'var(--era-radius-input)',
                  }}
                />
                <div className="flex items-center gap-1">
                  {(
                    [
                      { id: 'handwritten', label: 'Handwritten' },
                      { id: 'bold-sans', label: 'Bold Sans' },
                      { id: 'mono', label: 'Mono' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFontStyle(f.id)}
                      className="px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap"
                      style={{
                        backgroundColor:
                          fontStyle === f.id ? 'var(--era-accent)' : 'var(--era-surface)',
                        color:
                          fontStyle === f.id
                            ? 'var(--era-accent-text)'
                            : 'var(--era-text-secondary)',
                        border: '1px solid var(--era-border-strong)',
                        borderRadius: 'var(--era-radius-button)',
                      }}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Quick phrase starters */}
              <div className="flex flex-wrap items-center gap-1 pt-0.5">
                {QUICK_PHRASES.map((phrase) => (
                  <button
                    key={phrase}
                    type="button"
                    onClick={() => setCaptionText(phrase)}
                    className="px-2 py-0.5 text-[10px] font-medium transition-opacity hover:opacity-80"
                    style={{
                      backgroundColor: 'var(--era-surface)',
                      color: 'var(--era-text-muted)',
                      border: '1px solid var(--era-border)',
                      borderRadius: 'var(--era-radius-button)',
                    }}
                  >
                    {phrase}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
