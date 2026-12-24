import { collection, deleteDoc, doc, getDocs, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import type { CustomStickerAsset, DieCutShape, StickerCutoutMode } from './visionBoardStorage';

const SHARED_LOCAL_KEY_PREFIX = 'my_era_shared_custom_stickers_v1_';

function sharedLocalKey(uid: string): string {
  return `${SHARED_LOCAL_KEY_PREFIX}${uid}`;
}

export function loadSharedCustomStickersLocal(uid: string): CustomStickerAsset[] {
  try {
    const raw = window.localStorage.getItem(sharedLocalKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CustomStickerAsset[]) : [];
  } catch {
    return [];
  }
}

export function saveSharedCustomStickersLocal(uid: string, list: CustomStickerAsset[]): void {
  try {
    window.localStorage.setItem(sharedLocalKey(uid), JSON.stringify(list));
  } catch {
    // Ignore localStorage quota exceeded; Firestore persists full library
  }
}

export function mergeCustomStickerLists(
  ...lists: Array<CustomStickerAsset[] | null | undefined>
): CustomStickerAsset[] {
  const map = new Map<string, CustomStickerAsset>();
  for (const list of lists) {
    if (!list) continue;
    for (const item of list) {
      if (!item || !item.id || !item.dataUrl) continue;
      const existing = map.get(item.id);
      if (!existing || item.createdAt > existing.createdAt) {
        map.set(item.id, item);
      }
    }
  }
  return Array.from(map.values()).sort((a, b) => b.createdAt - a.createdAt);
}

/**
 * Fetches user-created custom stickers from the shared Firestore collection
 * `users/{uid}/customStickers` so stickers appear on BOTH Memories and Vision Board.
 */
export async function fetchSharedCustomStickersFromFirestore(
  uid: string
): Promise<CustomStickerAsset[]> {
  try {
    const snap = await getDocs(collection(db, 'users', uid, 'customStickers'));
    if (snap.empty) return [];
    const list: CustomStickerAsset[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      if (data && typeof data.dataUrl === 'string') {
        list.push({
          id: docSnap.id,
          label: typeof data.label === 'string' ? data.label : 'My Sticker',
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
    return [];
  }
}

export async function saveSharedCustomStickerToFirestore(
  uid: string,
  asset: CustomStickerAsset
): Promise<void> {
  try {
    const payload: Record<string, unknown> = {
      label: asset.label,
      shape: asset.shape,
      dataUrl: asset.dataUrl,
      createdAt: asset.createdAt,
      updatedAt: Date.now(),
    };
    if (asset.cutoutMode) payload.cutoutMode = asset.cutoutMode;
    await setDoc(doc(db, 'users', uid, 'customStickers', asset.id), payload, { merge: true });
  } catch {
    // Local cache already persisted cleanly
  }
}

export async function deleteSharedCustomStickerFromFirestore(
  uid: string,
  assetId: string
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid, 'customStickers', assetId));
  } catch {
    // ignore
  }
}
