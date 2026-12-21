import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  getMessaging,
  getToken,
  isSupported as isMessagingSupported,
  onMessage,
  type MessagePayload,
} from 'firebase/messaging';
import { app, db, handleFirestoreError, OperationType } from './firebase';
import { generateSafeId } from './userService';
import type { NotificationType, UniverseId, UserDevice, UserNotification } from '../types';

export type BrowserPushPermission = 'default' | 'granted' | 'denied' | 'unsupported';

const LOCAL_DEVICE_ID_KEY = 'my_era_device_id';

function clamp(value: string | undefined | null, maxLen: number, fallback = ''): string {
  const clean = (value ?? '').trim();
  return clean ? clean.slice(0, maxLen) : fallback;
}

export function getBrowserNotificationPermission(): BrowserPushPermission {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return window.Notification.permission as BrowserPushPermission;
}

export async function isFcmBrowserSupported(): Promise<boolean> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return false;
  try {
    return await isMessagingSupported();
  } catch {
    return false;
  }
}

function getOrCreateStableDeviceId(): string {
  try {
    const existing = window.localStorage.getItem(LOCAL_DEVICE_ID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{4,64}$/.test(existing)) {
      return existing;
    }
    const created = generateSafeId('dev');
    window.localStorage.setItem(LOCAL_DEVICE_ID_KEY, created);
    return created;
  } catch {
    return generateSafeId('dev');
  }
}

export function detectDeviceMetadata(): { deviceLabel: string; platform: string; browser: string } {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  let browser = 'Browser';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browser = 'Chrome';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari';

  let platform = 'Desktop';
  if (/iPhone|iPad|iPod/i.test(ua)) platform = 'iOS';
  else if (/Android/i.test(ua)) platform = 'Android';
  else if (/Mac OS X/i.test(ua)) platform = 'macOS';
  else if (/Windows/i.test(ua)) platform = 'Windows';
  else if (/Linux/i.test(ua)) platform = 'Linux';

  return {
    deviceLabel: `${browser} on ${platform}`,
    platform,
    browser,
  };
}

// --- Firestore CRUD: users/{uid}/notifications ---

export async function listUserNotifications(uid: string): Promise<UserNotification[]> {
  const path = `users/${uid}/notifications`;
  try {
    const q = query(
      collection(db, 'users', uid, 'notifications'),
      where('uid', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as UserNotification)
      .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createUserNotification(
  uid: string,
  input: {
    type: NotificationType;
    title: string;
    body: string;
    universeId: UniverseId;
    channel: 'in-app' | 'push' | 'both';
    actionView?: string;
    dedupeKey?: string;
  }
): Promise<UserNotification> {
  const id = generateSafeId('notif');
  const path = `users/${uid}/notifications/${id}`;
  const payload = {
    id,
    uid,
    type: input.type,
    title: clamp(input.title, 140, 'MY ERA Reminder'),
    body: clamp(input.body, 500, 'You have a new update.'),
    universeId: input.universeId,
    read: false,
    channel: input.channel,
    actionView: clamp(input.actionView, 32, 'overview'),
    dedupeKey: clamp(input.dedupeKey, 120, ''),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', uid, 'notifications', id), payload);
    const fresh = await getDoc(doc(db, 'users', uid, 'notifications', id));
    return fresh.data() as UserNotification;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function markNotificationAsRead(
  uid: string,
  notificationId: string,
  read = true
): Promise<void> {
  const path = `users/${uid}/notifications/${notificationId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'notifications', notificationId), {
      read: Boolean(read),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markAllNotificationsAsRead(
  uid: string,
  unreadIds: string[]
): Promise<void> {
  if (unreadIds.length === 0) return;
  const path = `users/${uid}/notifications`;
  try {
    for (let i = 0; i < unreadIds.length; i += 400) {
      const batch = writeBatch(db);
      unreadIds.slice(i, i + 400).forEach((nid) => {
        batch.update(doc(db, 'users', uid, 'notifications', nid), {
          read: true,
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteUserNotification(uid: string, notificationId: string): Promise<void> {
  const path = `users/${uid}/notifications/${notificationId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'notifications', notificationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearAllUserNotifications(uid: string, ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const path = `users/${uid}/notifications`;
  try {
    for (let i = 0; i < ids.length; i += 400) {
      const batch = writeBatch(db);
      ids.slice(i, i + 400).forEach((nid) => {
        batch.delete(doc(db, 'users', uid, 'notifications', nid));
      });
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Firestore CRUD: users/{uid}/devices (FCM Token Registration) ---

export async function listUserDevices(uid: string): Promise<UserDevice[]> {
  const path = `users/${uid}/devices`;
  try {
    const q = query(
      collection(db, 'users', uid, 'devices'),
      where('uid', '==', uid),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as UserDevice)
      .sort((a, b) => (b.updatedAt?.toMillis() ?? 0) - (a.updatedAt?.toMillis() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveUserDeviceRecord(
  uid: string,
  input: {
    deviceId: string;
    token: string;
    tokenType: 'fcm' | 'web-local';
    pushEnabled: boolean;
  }
): Promise<UserDevice> {
  const path = `users/${uid}/devices/${input.deviceId}`;
  const meta = detectDeviceMetadata();
  const docRef = doc(db, 'users', uid, 'devices', input.deviceId);
  const lastSeenIso = new Date().toISOString();

  try {
    const existing = await getDoc(docRef);
    if (existing.exists()) {
      await updateDoc(docRef, {
        token: clamp(input.token, 512, 'web-local-channel'),
        tokenType: input.tokenType,
        deviceLabel: clamp(meta.deviceLabel, 100, 'Web Browser'),
        platform: clamp(meta.platform, 48, 'Web'),
        browser: clamp(meta.browser, 48, 'Browser'),
        pushEnabled: Boolean(input.pushEnabled),
        lastSeenIso,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        id: input.deviceId,
        uid,
        token: clamp(input.token, 512, 'web-local-channel'),
        tokenType: input.tokenType,
        deviceLabel: clamp(meta.deviceLabel, 100, 'Web Browser'),
        platform: clamp(meta.platform, 48, 'Web'),
        browser: clamp(meta.browser, 48, 'Browser'),
        pushEnabled: Boolean(input.pushEnabled),
        lastSeenIso,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    const fresh = await getDoc(docRef);
    return fresh.data() as UserDevice;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteUserDevice(uid: string, deviceId: string): Promise<void> {
  const path = `users/${uid}/devices/${deviceId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'devices', deviceId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Firebase Cloud Messaging (FCM) Permission, Registration & Foreground Handling ---

export interface PushEnableResult {
  permission: BrowserPushPermission;
  device: UserDevice | null;
  fcmTokenAcquired: boolean;
  statusMessage: string;
}

/**
 * Called ONLY when the user explicitly clicks Enable Push Notifications / toggles push.
 * NEVER called automatically on page load.
 */
export async function enableBrowserPushAndRegisterDevice(uid: string): Promise<PushEnableResult> {
  const currentPerm = getBrowserNotificationPermission();
  if (currentPerm === 'unsupported') {
    return {
      permission: 'unsupported',
      device: null,
      fcmTokenAcquired: false,
      statusMessage: 'This browser does not support Web Push notifications. In-app reminders remain active.',
    };
  }

  let permission: BrowserPushPermission = currentPerm;
  if (permission === 'default') {
    permission = (await window.Notification.requestPermission()) as BrowserPushPermission;
  }

  if (permission !== 'granted') {
    return {
      permission,
      device: null,
      fcmTokenAcquired: false,
      statusMessage:
        permission === 'denied'
          ? 'Browser notifications are blocked in site settings. Enable notifications in your browser bar to receive desktop/mobile alerts.'
          : 'Notification prompt dismissed. You can enable reminders anytime.',
    };
  }

  const deviceId = getOrCreateStableDeviceId();
  let swReg: ServiceWorkerRegistration | undefined;

  if ('serviceWorker' in navigator) {
    try {
      swReg = await navigator.serviceWorker.register('/firebase-messaging-sw.js', {
        scope: '/firebase-cloud-messaging-push-scope',
      });
    } catch {
      // Fallback to root registration if scoped registration fails
      try {
        swReg = await navigator.serviceWorker.ready;
      } catch {
        swReg = undefined;
      }
    }
  }

  // Attempt real FCM token acquisition when supported & VAPID key is present
  const vapidKey = (import.meta.env.VITE_FIREBASE_VAPID_KEY as string | undefined)?.trim();
  const fcmSupported = await isFcmBrowserSupported();

  if (fcmSupported && vapidKey) {
    try {
      const messaging = getMessaging(app);
      const token = await getToken(messaging, {
        vapidKey,
        serviceWorkerRegistration: swReg,
      });
      if (token) {
        const device = await saveUserDeviceRecord(uid, {
          deviceId,
          token,
          tokenType: 'fcm',
          pushEnabled: true,
        });
        return {
          permission: 'granted',
          device,
          fcmTokenAcquired: true,
          statusMessage: 'Firebase Cloud Messaging (FCM) push token registered for this device.',
        };
      }
    } catch (err) {
      console.warn('FCM getToken fallback to browser notification channel:', err);
    }
  }

  // Permission granted & browser push active; register device cleanly even if VAPID key is not yet configured
  const device = await saveUserDeviceRecord(uid, {
    deviceId,
    token: `web_push_${deviceId}`,
    tokenType: 'web-local',
    pushEnabled: true,
  });

  return {
    permission: 'granted',
    device,
    fcmTokenAcquired: false,
    statusMessage: vapidKey
      ? 'Browser notifications enabled and device registered (FCM token pending browser support).'
      : 'Browser notifications enabled & device registered. Add VITE_FIREBASE_VAPID_KEY in environment secrets for server-triggered background FCM pushes.',
  };
}

/**
 * Subscribes to foreground Firebase Cloud Messaging messages ONLY when permission is already granted.
 * Returns an unsubscribe function. Never prompts the user on page load.
 */
export async function attachForegroundFcmListener(
  onIncoming: (payload: { title: string; body: string; type?: string; actionView?: string }) => void
): Promise<() => void> {
  if (getBrowserNotificationPermission() !== 'granted') return () => {};
  const supported = await isFcmBrowserSupported();
  if (!supported) return () => {};

  try {
    const messaging = getMessaging(app);
    return onMessage(messaging, (payload: MessagePayload) => {
      const title = payload.notification?.title || payload.data?.title || 'MY ERA Reminder';
      const body =
        payload.notification?.body || payload.data?.body || 'You have a new MY ERA notification.';
      onIncoming({
        title,
        body,
        type: payload.data?.type,
        actionView: payload.data?.actionView,
      });
    });
  } catch {
    return () => {};
  }
}

export async function showBrowserSystemNotification(
  title: string,
  body: string,
  actionView = 'notifications'
): Promise<boolean> {
  if (getBrowserNotificationPermission() !== 'granted') return false;
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration('/firebase-cloud-messaging-push-scope')
        || (await navigator.serviceWorker.getRegistration());
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          data: { url: '/', actionView },
        });
        return true;
      }
    }
    // Fallback to direct Notification API
    new window.Notification(title, {
      body,
      icon: '/pwa-192x192.png',
    });
    return true;
  } catch {
    return false;
  }
}
