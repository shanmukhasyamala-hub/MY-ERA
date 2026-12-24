import { collection, deleteDoc, doc, getDocs, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import type { UniverseId } from '../types';
import type { VisionCardStyle } from '../components/visionBoardThemes';
import type { BoardFontStyle } from '../components/BoardFormatToolbar';
import type { BoardVideoSourceType } from './boardMediaService';

export type DieCutShape = 'rounded' | 'circle' | 'heart' | 'star' | 'scalloped';
export type StickerCutoutMode = 'keep-bg' | 'remove-bg';
export type CaptionFontStyle = 'handwritten' | 'serif' | 'sans' | 'mono' | 'bold';

export interface DreamCanvasLayout {
  x: number;
  y: number;
  rotation: number;
  scale?: number;
  zIndex: number;
  cardStyle?: VisionCardStyle;
}

export interface CanvasStickerItem {
  id: string;
  kind:
    | 'sheet-sticker'
    | 'emotion-sticker'
    | 'theme-sticker'
    | 'emoji'
    | 'custom-photo'
    | 'badge'
    | 'text-box'
    | 'video';
  x: number;
  y: number;
  rotation: number;
  zIndex: number;
  scale: number;
  width?: number;
  height?: number;
  // For 'sheet-sticker'
  sheetId?: 'sheet-1' | 'sheet-2';
  sheetStickerId?: string;
  // For 'emotion-sticker'
  emotionStickerId?: string;
  // For 'theme-sticker'
  stickerId?: string;
  themeId?: UniverseId;
  // For 'emoji'
  emoji?: string;
  withBacking?: boolean;
  // For 'custom-photo'
  customStickerId?: string;
  dataUrl?: string;
  label?: string;
  // For 'badge'
  badgeUniverseId?: UniverseId;
  // For writable Polaroid / note / ticket / frame stickers (and optional caption on any sticker)
  writable?: boolean;
  caption?: string;
  captionFont?: CaptionFontStyle;
  captionColor?: string;
  // For free 'text-box' (persisted in Firestore)
  text?: string;
  color?: string;
  fontSize?: number;
  fontFamily?: BoardFontStyle;
  bgColor?: string;
  // For 'video' (persisted in Firestore with type: 'video', src, width, height, etc.)
  src?: string;
  videoSourceType?: BoardVideoSourceType;
  posterUrl?: string;
  youtubeId?: string;
  title?: string;
}

export interface CustomStickerAsset {
  id: string;
  label: string;
  shape: DieCutShape;
  cutoutMode?: StickerCutoutMode;
  dataUrl: string;
  createdAt: number;
}

export interface VisionBoardCanvasState {
  dreamLayouts: Record<string, DreamCanvasLayout>;
  items: CanvasStickerItem[];
  customStickers: CustomStickerAsset[];
}

const EMPTY_STATE: VisionBoardCanvasState = {
  dreamLayouts: {},
  items: [],
  customStickers: [],
};

function localStorageKey(uid: string) {
  return `my_era_vision_freeform_v1_${uid}`;
}

export function loadVisionBoardLocal(uid: string): VisionBoardCanvasState {
  try {
    const raw = window.localStorage.getItem(localStorageKey(uid));
    if (!raw) return { ...EMPTY_STATE };
    const parsed = JSON.parse(raw) as Partial<VisionBoardCanvasState>;
    return {
      dreamLayouts:
        parsed.dreamLayouts && typeof parsed.dreamLayouts === 'object' ? parsed.dreamLayouts : {},
      items: Array.isArray(parsed.items) ? parsed.items : [],
      customStickers: Array.isArray(parsed.customStickers) ? parsed.customStickers : [],
    };
  } catch {
    return { ...EMPTY_STATE };
  }
}

export function saveVisionBoardLocal(uid: string, state: VisionBoardCanvasState): void {
  try {
    window.localStorage.setItem(localStorageKey(uid), JSON.stringify(state));
  } catch {
    // Ignore localStorage quota exceeded; Firestore still handles persistence
  }
}

function parseFontStyle(val: unknown): BoardFontStyle | undefined {
  if (val === 'handwritten' || val === 'sans' || val === 'bold') return val;
  return undefined;
}

/**
 * Hydrate freeform board layouts, placed stickers/badges/text-boxes/videos, and saved custom stickers
 * from Firestore `users/{uid}/vision`. Gracefully falls back to local cache if offline
 * or if Firestore rules restrict the collection.
 */
export async function fetchVisionBoardFromFirestore(
  uid: string
): Promise<VisionBoardCanvasState | null> {
  try {
    const snap = await getDocs(collection(db, 'users', uid, 'vision'));
    if (snap.empty) return null;

    const dreamLayouts: Record<string, DreamCanvasLayout> = {};
    const items: CanvasStickerItem[] = [];
    const customStickers: CustomStickerAsset[] = [];

    snap.forEach((docSnap) => {
      const data = docSnap.data();
      if (!data || typeof data !== 'object') return;

      if (data.docType === 'dream-layout' && typeof data.goalId === 'string') {
        dreamLayouts[data.goalId] = {
          x: Number(data.x) || 24,
          y: Number(data.y) || 24,
          rotation: Number(data.rotation) || 0,
          scale: typeof data.scale === 'number' && data.scale > 0 ? data.scale : 1,
          zIndex: Number(data.zIndex) || 10,
          cardStyle: data.cardStyle as VisionCardStyle | undefined,
        };
      } else if (
        data.docType === 'canvas-item' &&
        (data.kind === 'sheet-sticker' ||
          data.kind === 'emotion-sticker' ||
          data.kind === 'theme-sticker' ||
          data.kind === 'emoji' ||
          data.kind === 'custom-photo' ||
          data.kind === 'badge' ||
          data.kind === 'text-box' ||
          data.kind === 'video')
      ) {
        items.push({
          id: docSnap.id,
          kind: data.kind,
          x: Number(data.x) || 60,
          y: Number(data.y) || 60,
          rotation: Number(data.rotation) || 0,
          zIndex: Number(data.zIndex) || 20,
          scale: Number(data.scale) || 1,
          width: typeof data.width === 'number' ? data.width : undefined,
          height: typeof data.height === 'number' ? data.height : undefined,
          sheetId:
            data.sheetId === 'sheet-1' || data.sheetId === 'sheet-2' ? data.sheetId : undefined,
          sheetStickerId:
            typeof data.sheetStickerId === 'string' ? data.sheetStickerId : undefined,
          emotionStickerId:
            typeof data.emotionStickerId === 'string' ? data.emotionStickerId : undefined,
          stickerId: typeof data.stickerId === 'string' ? data.stickerId : undefined,
          themeId: data.themeId as UniverseId | undefined,
          emoji: typeof data.emoji === 'string' ? data.emoji : undefined,
          withBacking: typeof data.withBacking === 'boolean' ? data.withBacking : undefined,
          customStickerId:
            typeof data.customStickerId === 'string' ? data.customStickerId : undefined,
          dataUrl: typeof data.dataUrl === 'string' ? data.dataUrl : undefined,
          label: typeof data.label === 'string' ? data.label : undefined,
          badgeUniverseId: data.badgeUniverseId as UniverseId | undefined,
          writable: typeof data.writable === 'boolean' ? data.writable : undefined,
          caption: typeof data.caption === 'string' ? data.caption : undefined,
          captionFont:
            data.captionFont === 'handwritten' ||
            data.captionFont === 'serif' ||
            data.captionFont === 'sans' ||
            data.captionFont === 'mono' ||
            data.captionFont === 'bold'
              ? data.captionFont
              : undefined,
          captionColor: typeof data.captionColor === 'string' ? data.captionColor : undefined,
          text: typeof data.text === 'string' ? data.text : undefined,
          color: typeof data.color === 'string' ? data.color : undefined,
          fontSize: typeof data.fontSize === 'number' ? data.fontSize : undefined,
          fontFamily: parseFontStyle(data.fontFamily),
          bgColor: typeof data.bgColor === 'string' ? data.bgColor : undefined,
          src: typeof data.src === 'string' ? data.src : undefined,
          videoSourceType:
            data.videoSourceType === 'upload' ||
            data.videoSourceType === 'direct' ||
            data.videoSourceType === 'youtube'
              ? data.videoSourceType
              : undefined,
          posterUrl: typeof data.posterUrl === 'string' ? data.posterUrl : undefined,
          youtubeId: typeof data.youtubeId === 'string' ? data.youtubeId : undefined,
          title: typeof data.title === 'string' ? data.title : undefined,
        });
      } else if (data.docType === 'custom-sticker' && typeof data.dataUrl === 'string') {
        customStickers.push({
          id: docSnap.id,
          label: typeof data.label === 'string' ? data.label : 'Custom Sticker',
          shape: (data.shape as DieCutShape) || 'rounded',
          cutoutMode:
            data.cutoutMode === 'remove-bg' || data.cutoutMode === 'keep-bg'
              ? (data.cutoutMode as StickerCutoutMode)
              : undefined,
          dataUrl: data.dataUrl,
          createdAt: Number(data.createdAt) || Date.now(),
        });
      }
    });

    customStickers.sort((a, b) => b.createdAt - a.createdAt);
    return { dreamLayouts, items, customStickers };
  } catch {
    return null;
  }
}

export async function saveDreamLayoutToFirestore(
  uid: string,
  goalId: string,
  layout: DreamCanvasLayout
): Promise<void> {
  try {
    const payload: Record<string, unknown> = {
      docType: 'dream-layout',
      goalId,
      x: Math.round(layout.x),
      y: Math.round(layout.y),
      rotation: Number(layout.rotation.toFixed(1)),
      scale: Number((layout.scale ?? 1).toFixed(2)),
      zIndex: Math.round(layout.zIndex),
      updatedAt: Date.now(),
    };
    if (layout.cardStyle) payload.cardStyle = layout.cardStyle;
    await setDoc(doc(db, 'users', uid, 'vision', `dream_${goalId}`), payload, { merge: true });
  } catch {
    // Local cache already persisted cleanly
  }
}

export async function deleteDreamLayoutFromFirestore(uid: string, goalId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid, 'vision', `dream_${goalId}`));
  } catch {
    // ignore
  }
}

export async function saveCanvasItemToFirestore(
  uid: string,
  item: CanvasStickerItem
): Promise<void> {
  try {
    const payload: Record<string, unknown> = {
      docType: 'canvas-item',
      kind: item.kind,
      type: item.kind === 'video' ? 'video' : item.kind === 'text-box' ? 'text-box' : item.kind,
      x: Math.round(item.x),
      y: Math.round(item.y),
      rotation: Number(item.rotation.toFixed(1)),
      zIndex: Math.round(item.zIndex),
      scale: Number(item.scale.toFixed(2)),
      updatedAt: Date.now(),
    };
    if (typeof item.width === 'number') payload.width = Math.round(item.width);
    if (typeof item.height === 'number') payload.height = Math.round(item.height);
    if (item.sheetId) payload.sheetId = item.sheetId;
    if (item.sheetStickerId) payload.sheetStickerId = item.sheetStickerId;
    if (item.emotionStickerId) payload.emotionStickerId = item.emotionStickerId;
    if (item.stickerId) payload.stickerId = item.stickerId;
    if (item.themeId) payload.themeId = item.themeId;
    if (item.emoji) payload.emoji = item.emoji;
    if (typeof item.withBacking === 'boolean') payload.withBacking = item.withBacking;
    if (item.customStickerId) payload.customStickerId = item.customStickerId;
    if (item.dataUrl) payload.dataUrl = item.dataUrl;
    if (item.label) payload.label = item.label;
    if (item.badgeUniverseId) payload.badgeUniverseId = item.badgeUniverseId;
    if (typeof item.writable === 'boolean') payload.writable = item.writable;
    if (typeof item.caption === 'string') payload.caption = item.caption;
    if (item.captionFont) payload.captionFont = item.captionFont;
    if (item.captionColor) payload.captionColor = item.captionColor;
    if (typeof item.text === 'string') payload.text = item.text;
    if (item.color) payload.color = item.color;
    if (typeof item.fontSize === 'number') payload.fontSize = Math.round(item.fontSize);
    if (item.fontFamily) payload.fontFamily = item.fontFamily;
    if (item.bgColor) payload.bgColor = item.bgColor;
    if (item.src) payload.src = item.src;
    if (item.videoSourceType) payload.videoSourceType = item.videoSourceType;
    if (item.posterUrl) payload.posterUrl = item.posterUrl;
    if (item.youtubeId) payload.youtubeId = item.youtubeId;
    if (typeof item.title === 'string') payload.title = item.title;

    await setDoc(doc(db, 'users', uid, 'vision', item.id), payload, { merge: true });
  } catch {
    // Local cache already persisted cleanly
  }
}

export async function deleteCanvasItemFromFirestore(uid: string, itemId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid, 'vision', itemId));
  } catch {
    // ignore
  }
}

export async function saveCustomStickerToFirestore(
  uid: string,
  asset: CustomStickerAsset
): Promise<void> {
  try {
    const payload: Record<string, unknown> = {
      docType: 'custom-sticker',
      label: asset.label,
      shape: asset.shape,
      dataUrl: asset.dataUrl,
      createdAt: asset.createdAt,
    };
    if (asset.cutoutMode) payload.cutoutMode = asset.cutoutMode;
    await setDoc(doc(db, 'users', uid, 'vision', asset.id), payload, { merge: true });
  } catch {
    // Local cache already persisted cleanly
  }
}

export async function deleteCustomStickerFromFirestore(
  uid: string,
  assetId: string
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid, 'vision', assetId));
  } catch {
    // ignore
  }
}

/**
 * Newly added dream cards start strictly straight at rotation: 0 (no automatic tilt).
 */
export function computeDefaultDreamLayout(
  idx: number,
  canvasWidth: number
): DreamCanvasLayout {
  const cols = canvasWidth >= 980 ? 3 : canvasWidth >= 640 ? 2 : 1;
  const cardWidth = cols === 1 ? Math.min(310, Math.max(250, canvasWidth - 44)) : 292;
  const gapX =
    cols === 1
      ? 0
      : Math.max(24, Math.floor((canvasWidth - cols * cardWidth - 48) / (cols - 1)));
  const col = idx % cols;
  const row = Math.floor(idx / cols);

  return {
    x: Math.max(18, 24 + col * (cardWidth + Math.min(gapX, 54))),
    y: 28 + row * 392,
    rotation: 0,
    scale: 1,
    zIndex: 10 + idx,
  };
}
