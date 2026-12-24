import { collection, deleteDoc, doc, getDocs, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import type { UniverseId } from '../types';
import type { CustomStickerAsset, DieCutShape, StickerCutoutMode } from './visionBoardStorage';

export type MemoryBoardPeriod = 'daily' | 'weekly' | 'monthly' | 'yearly';

export type MemoryElementType =
  | 'sheet-sticker'
  | 'vision-sheet-sticker'
  | 'classic-theme-sticker'
  | 'enamel-badge'
  | 'emoji-sticker'
  | 'custom-sticker'
  | 'sticky-note'
  | 'ticket-stamp';

export type StickyNoteColor = 'butter' | 'blush' | 'sage' | 'sky';

export interface MemoryCardLayout {
  memoryId: string;
  x: number;
  y: number;
  rotation: number;
  scale: number;
  zIndex: number;
  displayAs?: 'polaroid' | 'sticky-note';
}

export interface MemoryBoardElement {
  id: string;
  type: MemoryElementType;
  x: number;
  y: number;
  rotation: number;
  scale: number;
  zIndex: number;
  // sheet-sticker (Memory sticker sheets) & vision-sheet-sticker (Illustrated die-cut sheets)
  stickerId?: string;
  universeId?: UniverseId;
  label?: string;
  writable?: boolean;
  caption?: string;
  // classic-theme-sticker
  classicStickerId?: string;
  // enamel-badge
  badgeUniverseId?: UniverseId;
  // emoji-sticker
  emoji?: string;
  withBacking?: boolean;
  // custom-sticker
  src?: string;
  customStickerId?: string;
  // sticky-note & ticket-stamp
  title?: string;
  text?: string;
  dateKey?: string;
  noteColor?: StickyNoteColor;
  stampCode?: string;
}

export interface MemoryBoardState {
  cardLayouts: Record<string, MemoryCardLayout>;
  elements: MemoryBoardElement[];
}

const EMPTY_BOARD_STATE: MemoryBoardState = {
  cardLayouts: {},
  elements: [],
};

function boardLocalKey(uid: string, boardId: string): string {
  return `my_era_memory_board_v1_${uid}_${boardId}`;
}

function customStickersLocalKey(uid: string): string {
  return `my_era_memory_custom_stickers_v1_${uid}`;
}

export function loadMemoryBoardLocal(uid: string, boardId: string): MemoryBoardState {
  try {
    const raw = window.localStorage.getItem(boardLocalKey(uid, boardId));
    if (!raw) return { ...EMPTY_BOARD_STATE };
    const parsed = JSON.parse(raw) as Partial<MemoryBoardState>;
    return {
      cardLayouts:
        parsed.cardLayouts && typeof parsed.cardLayouts === 'object' ? parsed.cardLayouts : {},
      elements: Array.isArray(parsed.elements) ? parsed.elements : [],
    };
  } catch {
    return { ...EMPTY_BOARD_STATE };
  }
}

export function saveMemoryBoardLocal(
  uid: string,
  boardId: string,
  state: MemoryBoardState
): void {
  try {
    window.localStorage.setItem(boardLocalKey(uid, boardId), JSON.stringify(state));
  } catch {
    // Ignore localStorage quota exceeded; Firestore still handles persistence
  }
}

export function loadMemoryCustomStickersLocal(uid: string): CustomStickerAsset[] {
  try {
    const raw = window.localStorage.getItem(customStickersLocalKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CustomStickerAsset[]) : [];
  } catch {
    return [];
  }
}

export function saveMemoryCustomStickersLocal(uid: string, list: CustomStickerAsset[]): void {
  try {
    window.localStorage.setItem(customStickersLocalKey(uid), JSON.stringify(list));
  } catch {
    // Ignore localStorage quota exceeded
  }
}

/**
 * Hydrate board elements & memory card placements from Firestore
 * `users/{uid}/memories/{boardId}/elements`. Falls back gracefully to local cache.
 */
export async function fetchMemoryBoardFromFirestore(
  uid: string,
  boardId: string
): Promise<MemoryBoardState | null> {
  try {
    const snap = await getDocs(collection(db, 'users', uid, 'memories', boardId, 'elements'));
    if (snap.empty) return null;

    const cardLayouts: Record<string, MemoryCardLayout> = {};
    const elements: MemoryBoardElement[] = [];

    snap.forEach((docSnap) => {
      const data = docSnap.data();
      if (!data || typeof data !== 'object') return;

      if (data.docType === 'memory-card-layout' && typeof data.memoryId === 'string') {
        cardLayouts[data.memoryId] = {
          memoryId: data.memoryId,
          x: Number(data.x) || 28,
          y: Number(data.y) || 28,
          rotation: Number(data.rotation) || 0,
          scale: Number(data.scale) || 1,
          zIndex: Number(data.zIndex) || 10,
          displayAs:
            data.displayAs === 'polaroid' || data.displayAs === 'sticky-note'
              ? data.displayAs
              : undefined,
        };
      } else if (
        data.type === 'sheet-sticker' ||
        data.type === 'vision-sheet-sticker' ||
        data.type === 'classic-theme-sticker' ||
        data.type === 'enamel-badge' ||
        data.type === 'emoji-sticker' ||
        data.type === 'custom-sticker' ||
        data.type === 'sticky-note' ||
        data.type === 'ticket-stamp'
      ) {
        elements.push({
          id: docSnap.id,
          type: data.type,
          x: Number(data.x) || 80,
          y: Number(data.y) || 80,
          rotation: Number(data.rotation) || 0,
          scale: Number(data.scale) || 1,
          zIndex: Number(data.zIndex) || 20,
          stickerId: typeof data.stickerId === 'string' ? data.stickerId : undefined,
          universeId: data.universeId as UniverseId | undefined,
          label: typeof data.label === 'string' ? data.label : undefined,
          writable: typeof data.writable === 'boolean' ? data.writable : undefined,
          caption: typeof data.caption === 'string' ? data.caption : undefined,
          classicStickerId:
            typeof data.classicStickerId === 'string' ? data.classicStickerId : undefined,
          badgeUniverseId: data.badgeUniverseId as UniverseId | undefined,
          emoji: typeof data.emoji === 'string' ? data.emoji : undefined,
          withBacking: typeof data.withBacking === 'boolean' ? data.withBacking : undefined,
          src: typeof data.src === 'string' ? data.src : undefined,
          customStickerId:
            typeof data.customStickerId === 'string' ? data.customStickerId : undefined,
          title: typeof data.title === 'string' ? data.title : undefined,
          text: typeof data.text === 'string' ? data.text : undefined,
          dateKey: typeof data.dateKey === 'string' ? data.dateKey : undefined,
          noteColor:
            data.noteColor === 'butter' ||
            data.noteColor === 'blush' ||
            data.noteColor === 'sage' ||
            data.noteColor === 'sky'
              ? data.noteColor
              : undefined,
          stampCode: typeof data.stampCode === 'string' ? data.stampCode : undefined,
        });
      }
    });

    return { cardLayouts, elements };
  } catch {
    return null;
  }
}

export async function saveMemoryCardLayoutToFirestore(
  uid: string,
  boardId: string,
  layout: MemoryCardLayout
): Promise<void> {
  try {
    const payload: Record<string, unknown> = {
      docType: 'memory-card-layout',
      memoryId: layout.memoryId,
      x: Math.round(layout.x),
      y: Math.round(layout.y),
      rotation: Number(layout.rotation.toFixed(1)),
      scale: Number(layout.scale.toFixed(2)),
      zIndex: Math.round(layout.zIndex),
      updatedAt: Date.now(),
    };
    if (layout.displayAs) payload.displayAs = layout.displayAs;
    await setDoc(
      doc(db, 'users', uid, 'memories', boardId, 'elements', `card_${layout.memoryId}`),
      payload,
      { merge: true }
    );
  } catch {
    // Local cache already persisted cleanly
  }
}

export async function saveMemoryElementToFirestore(
  uid: string,
  boardId: string,
  element: MemoryBoardElement
): Promise<void> {
  try {
    const payload: Record<string, unknown> = {
      docType: 'board-element',
      type: element.type,
      x: Math.round(element.x),
      y: Math.round(element.y),
      rotation: Number(element.rotation.toFixed(1)),
      scale: Number(element.scale.toFixed(2)),
      zIndex: Math.round(element.zIndex),
      updatedAt: Date.now(),
    };
    if (element.stickerId) payload.stickerId = element.stickerId;
    if (element.universeId) payload.universeId = element.universeId;
    if (element.label) payload.label = element.label;
    if (typeof element.writable === 'boolean') payload.writable = element.writable;
    if (typeof element.caption === 'string') payload.caption = element.caption;
    if (element.classicStickerId) payload.classicStickerId = element.classicStickerId;
    if (element.badgeUniverseId) payload.badgeUniverseId = element.badgeUniverseId;
    if (element.emoji) payload.emoji = element.emoji;
    if (typeof element.withBacking === 'boolean') payload.withBacking = element.withBacking;
    if (element.src) payload.src = element.src;
    if (element.customStickerId) payload.customStickerId = element.customStickerId;
    if (typeof element.title === 'string') payload.title = element.title;
    if (typeof element.text === 'string') payload.text = element.text;
    if (element.dateKey) payload.dateKey = element.dateKey;
    if (element.noteColor) payload.noteColor = element.noteColor;
    if (element.stampCode) payload.stampCode = element.stampCode;

    await setDoc(
      doc(db, 'users', uid, 'memories', boardId, 'elements', element.id),
      payload,
      { merge: true }
    );
  } catch {
    // Local cache already persisted cleanly
  }
}

export async function deleteMemoryElementFromFirestore(
  uid: string,
  boardId: string,
  elementId: string
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid, 'memories', boardId, 'elements', elementId));
  } catch {
    // ignore
  }
}

export async function fetchMemoryCustomStickersFromFirestore(
  uid: string
): Promise<CustomStickerAsset[] | null> {
  try {
    const snap = await getDocs(
      collection(db, 'users', uid, 'memories', '_custom_stickers', 'elements')
    );
    if (snap.empty) return null;
    const list: CustomStickerAsset[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      if (data && typeof data.dataUrl === 'string') {
        list.push({
          id: docSnap.id,
          label: typeof data.label === 'string' ? data.label : 'Photo Sticker',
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
    list.sort((a, b) => b.createdAt - a.createdAt);
    return list;
  } catch {
    return null;
  }
}

export async function saveMemoryCustomStickerToFirestore(
  uid: string,
  asset: CustomStickerAsset
): Promise<void> {
  try {
    await setDoc(
      doc(db, 'users', uid, 'memories', '_custom_stickers', 'elements', asset.id),
      {
        label: asset.label,
        shape: asset.shape,
        cutoutMode: asset.cutoutMode || 'keep-bg',
        dataUrl: asset.dataUrl,
        createdAt: asset.createdAt,
      },
      { merge: true }
    );
  } catch {
    // Local cache already persisted
  }
}

export async function deleteMemoryCustomStickerFromFirestore(
  uid: string,
  assetId: string
): Promise<void> {
  try {
    await deleteDoc(
      doc(db, 'users', uid, 'memories', '_custom_stickers', 'elements', assetId)
    );
  } catch {
    // ignore
  }
}

export function computeDefaultMemoryCardLayout(
  memoryId: string,
  idx: number,
  canvasWidth: number,
  hasPhoto: boolean
): MemoryCardLayout {
  const tilts = [-2.6, 2.1, -1.5, 2.5, -1.9, 1.4];
  const cols = canvasWidth >= 980 ? 3 : canvasWidth >= 620 ? 2 : 1;
  const cardWidth = cols === 1 ? Math.min(300, Math.max(240, canvasWidth - 44)) : 276;
  const gapX =
    cols === 1
      ? 0
      : Math.max(28, Math.floor((canvasWidth - cols * cardWidth - 64) / (cols - 1)));
  const col = idx % cols;
  const row = Math.floor(idx / cols);
  const jitterX = cols === 1 ? 0 : idx % 2 === 0 ? -6 : 8;
  const jitterY = col === 1 ? 22 : col === 2 ? 10 : 0;

  return {
    memoryId,
    x: Math.max(22, 32 + col * (cardWidth + Math.min(gapX, 58)) + jitterX),
    y: 34 + row * 365 + jitterY,
    rotation: tilts[idx % tilts.length],
    scale: 1,
    zIndex: 10 + idx,
    displayAs: hasPhoto ? 'polaroid' : 'sticky-note',
  };
}
