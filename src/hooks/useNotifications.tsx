import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useAuth } from './useAuth';
import { useTheme } from './useTheme';
import { useDailyData } from './useDailyData';
import { useFinanceData } from './useFinanceData';
import {
  attachForegroundFcmListener,
  clearAllUserNotifications,
  createUserNotification,
  deleteUserDevice,
  deleteUserNotification,
  enableBrowserPushAndRegisterDevice,
  getBrowserNotificationPermission,
  listUserDevices,
  listUserNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
  showBrowserSystemNotification,
  type BrowserPushPermission,
  type PushEnableResult,
} from '../services/notificationService';
import {
  buildThemedNotification,
  normalizeNotificationPreferences,
} from '../services/notificationTemplates';
import { getDateKeyInTimezone } from '../utils/lifeMath';
import type {
  NotificationPreferences,
  NotificationType,
  UserDevice,
  UserNotification,
} from '../types';

interface NotificationsContextValue {
  notifications: UserNotification[];
  devices: UserDevice[];
  loading: boolean;
  unreadCount: number;
  permission: BrowserPushPermission;
  preferences: NotificationPreferences;
  refreshNotifications: () => Promise<void>;
  enablePushNotifications: () => Promise<PushEnableResult>;
  updateNotificationPreferences: (next: NotificationPreferences) => Promise<void>;
  toggleMasterNotifications: (enabled: boolean) => Promise<void>;
  toggleClassReminder5Min: (enabled: boolean) => Promise<void>;
  toggleNotificationType: (type: NotificationType, enabled: boolean) => Promise<void>;
  sendThemedAlert: (
    type: NotificationType,
    options?: { detail?: string; dedupeKey?: string; forcePushPreview?: boolean }
  ) => Promise<UserNotification | null>;
  markRead: (notificationId: string, read?: boolean) => Promise<void>;
  markAllRead: () => Promise<void>;
  removeNotification: (notificationId: string) => Promise<void>;
  clearHistory: () => Promise<void>;
  removeDevice: (deviceId: string) => Promise<void>;
}

const CLASS_REMINDER_STORAGE_KEY = 'my_era_preclass_notified_v1';

function parseStartTimeToMinutes(raw: string): number | null {
  const clean = (raw || '').trim();
  if (!clean) return null;
  const match = clean.match(/^(\d{1,2})\s*:\s*(\d{2})(?:\s*(am|pm))?$/i);
  if (!match) return null;
  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const meridiem = match[3]?.toLowerCase();
  if (Number.isNaN(hours) || Number.isNaN(minutes) || minutes < 0 || minutes > 59) return null;
  if (meridiem) {
    if (hours < 1 || hours > 12) return null;
    if (meridiem === 'pm' && hours !== 12) hours += 12;
    if (meridiem === 'am' && hours === 12) hours = 0;
  } else if (hours < 0 || hours > 23) {
    return null;
  }
  return hours * 60 + minutes;
}

function getNowPartsInTimezone(timezone?: string): {
  dateKey: string;
  dayOfWeek: number;
  minutesOfDay: number;
} {
  const now = new Date();
  const dateKey = getDateKeyInTimezone(timezone);
  try {
    const fmt = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone || undefined,
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const parts = fmt.formatToParts(now);
    const weekdayStr = parts.find((p) => p.type === 'weekday')?.value || '';
    const hourVal = Number(parts.find((p) => p.type === 'hour')?.value ?? now.getHours());
    const minVal = Number(parts.find((p) => p.type === 'minute')?.value ?? now.getMinutes());
    const weekdayMap: Record<string, number> = {
      Sun: 0,
      Mon: 1,
      Tue: 2,
      Wed: 3,
      Thu: 4,
      Fri: 5,
      Sat: 6,
    };
    const dayOfWeek = weekdayMap[weekdayStr] ?? now.getDay();
    const safeHour = hourVal === 24 ? 0 : hourVal;
    return {
      dateKey,
      dayOfWeek,
      minutesOfDay: safeHour * 60 + minVal,
    };
  } catch {
    return {
      dateKey,
      dayOfWeek: now.getDay(),
      minutesOfDay: now.getHours() * 60 + now.getMinutes(),
    };
  }
}

function hasNotifiedClassToday(dateKey: string, slotId: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = window.localStorage.getItem(CLASS_REMINDER_STORAGE_KEY);
    if (!raw) return false;
    const map = JSON.parse(raw) as Record<string, string>;
    return map[`${dateKey}_${slotId}`] === '1';
  } catch {
    return false;
  }
}

function markClassNotifiedToday(dateKey: string, slotId: string): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(CLASS_REMINDER_STORAGE_KEY);
    const prev = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    // Prune keys from earlier dates so localStorage stays clean
    const next: Record<string, string> = {};
    for (const [k, v] of Object.entries(prev)) {
      if (k.startsWith(`${dateKey}_`)) next[k] = v;
    }
    next[`${dateKey}_${slotId}`] = '1';
    window.localStorage.setItem(CLASS_REMINDER_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

const NotificationsContext = createContext<NotificationsContextValue | null>(null);

export function NotificationsProvider({ children }: { children: React.ReactNode }) {
  const { user, profile, goals, saveProfileChanges } = useAuth();
  const { theme, notify } = useTheme();
  const { tasks, medications, timetable } = useDailyData();
  const { currentMonthAlerts: budgetAlerts, budgets } = useFinanceData();
  const savingsGoals = useMemo(
    () => budgets.filter((b) => b.kind === 'savings-goal'),
    [budgets]
  );

  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [devices, setDevices] = useState<UserDevice[]>([]);
  const [loading, setLoading] = useState(false);
  const [permission, setPermission] = useState<BrowserPushPermission>(() =>
    getBrowserNotificationPermission()
  );

  const evaluatedKeysRef = useRef<Set<string>>(new Set());
  const hydratedUidRef = useRef<string | null>(null);
  const uid = user?.uid ?? null;
  const emailVerified = Boolean(user?.emailVerified);
  const hasProfile = Boolean(profile?.uid);

  const preferences = useMemo(
    () => normalizeNotificationPreferences(profile?.notificationPreferences),
    [profile?.notificationPreferences]
  );

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const refreshNotifications = useCallback(async () => {
    if (!uid || !emailVerified || !hasProfile) {
      if (!uid) {
        hydratedUidRef.current = null;
        setNotifications([]);
        setDevices([]);
      }
      return;
    }
    const isInitial = hydratedUidRef.current !== uid;
    if (isInitial) setLoading(true);
    try {
      const [loadedNotifs, loadedDevices] = await Promise.all([
        listUserNotifications(uid),
        listUserDevices(uid),
      ]);
      hydratedUidRef.current = uid;
      setNotifications(loadedNotifs);
      setDevices(loadedDevices);
      loadedNotifs.forEach((n) => {
        if (n.dedupeKey) evaluatedKeysRef.current.add(n.dedupeKey);
      });
    } catch (err) {
      console.warn('Could not load notification history:', err);
    } finally {
      setLoading(false);
    }
  }, [uid, emailVerified, hasProfile]);

  // Hydrate notification history & devices ONCE per logged-in uid
  useEffect(() => {
    if (!uid || !emailVerified || !hasProfile) {
      if (!uid) {
        hydratedUidRef.current = null;
        setNotifications([]);
        setDevices([]);
        evaluatedKeysRef.current.clear();
      }
      return;
    }
    if (hydratedUidRef.current === uid) return;
    setPermission(getBrowserNotificationPermission());
    void refreshNotifications();
  }, [uid, emailVerified, hasProfile, refreshNotifications]);

  // Attach foreground FCM listener ONLY if permission is already granted (never prompts on load!)
  useEffect(() => {
    if (!uid || !hasProfile || permission !== 'granted') return;
    let active = true;
    let unsub: (() => void) | undefined;

    void attachForegroundFcmListener((payload) => {
      if (!active) return;
      notify(payload.title, payload.body, 'info');
      const validType: NotificationType =
        (payload.type as NotificationType) || 'task_reminder';
      void createUserNotification(uid, {
        type: validType,
        title: payload.title,
        body: payload.body,
        universeId: theme.id,
        channel: 'both',
        actionView: payload.actionView || 'notifications',
      })
        .then((saved) => {
          setNotifications((prev) => [saved, ...prev]);
        })
        .catch(() => {});
    }).then((fn) => {
      if (!active) {
        fn();
      } else {
        unsub = fn;
      }
    });

    return () => {
      active = false;
      if (unsub) unsub();
    };
  }, [uid, hasProfile, permission, theme.id, notify]);

  const updateNotificationPreferences = useCallback(
    async (next: NotificationPreferences) => {
      if (!user || !profile) return;
      await saveProfileChanges({ notificationPreferences: next });
    },
    [user, profile, saveProfileChanges]
  );

  const toggleMasterNotifications = useCallback(
    async (enabled: boolean) => {
      await updateNotificationPreferences({
        ...preferences,
        masterEnabled: enabled,
      });
    },
    [preferences, updateNotificationPreferences]
  );

  const toggleClassReminder5Min = useCallback(
    async (enabled: boolean) => {
      await updateNotificationPreferences({
        ...preferences,
        classReminder5Min: enabled,
      });
    },
    [preferences, updateNotificationPreferences]
  );

  const toggleNotificationType = useCallback(
    async (type: NotificationType, enabled: boolean) => {
      await updateNotificationPreferences({
        ...preferences,
        types: {
          ...preferences.types,
          [type]: enabled,
        },
      });
    },
    [preferences, updateNotificationPreferences]
  );

  const enablePushNotifications = useCallback(async (): Promise<PushEnableResult> => {
    if (!user) {
      return {
        permission: getBrowserNotificationPermission(),
        device: null,
        fcmTokenAcquired: false,
        statusMessage: 'Sign in first to enable push notifications.',
      };
    }
    const result = await enableBrowserPushAndRegisterDevice(user.uid);
    setPermission(result.permission);
    if (result.device) {
      setDevices((prev) => {
        const filtered = prev.filter((d) => d.id !== result.device!.id);
        return [result.device!, ...filtered];
      });
      await updateNotificationPreferences({
        ...preferences,
        masterEnabled: true,
        pushEnabled: true,
      });
    }
    notify(
      result.permission === 'granted' ? 'Push Notifications Ready' : 'Notification Status',
      result.statusMessage,
      result.permission === 'granted' ? 'success' : 'warning'
    );
    return result;
  }, [user, preferences, updateNotificationPreferences, notify]);

  const sendThemedAlert = useCallback(
    async (
      type: NotificationType,
      options?: { detail?: string; dedupeKey?: string; forcePushPreview?: boolean }
    ): Promise<UserNotification | null> => {
      if (!user || !profile) return null;
      if (!options?.forcePushPreview) {
        if (!preferences.masterEnabled || !preferences.types[type]) return null;
      }
      if (options?.dedupeKey && evaluatedKeysRef.current.has(options.dedupeKey)) {
        return null;
      }
      if (options?.dedupeKey) {
        evaluatedKeysRef.current.add(options.dedupeKey);
      }

      const built = buildThemedNotification(theme.id, type, options?.detail);
      const shouldPush =
        permission === 'granted' && (preferences.pushEnabled || Boolean(options?.forcePushPreview));

      // Foreground theme-styled in-app toast
      notify(
        built.title,
        built.body,
        type === 'budget_alert'
          ? 'warning'
          : type === 'goal_achievement' || type === 'savings_milestone'
            ? 'success'
            : 'info'
      );

      // Browser system notification if granted
      let pushed = false;
      if (shouldPush) {
        pushed = await showBrowserSystemNotification(built.title, built.body, built.actionView);
      }

      try {
        const saved = await createUserNotification(user.uid, {
          type,
          title: built.title,
          body: built.body,
          universeId: theme.id,
          channel: pushed ? 'both' : 'in-app',
          actionView: built.actionView,
          dedupeKey: options?.dedupeKey || '',
        });
        setNotifications((prev) => [saved, ...prev]);
        return saved;
      } catch {
        return null;
      }
    },
    [user, profile, preferences, theme.id, permission, notify]
  );

  // Smart live reminder evaluation (deduplicated per day so users never get spammed)
  useEffect(() => {
    if (!user || !profile || loading || !preferences.masterEnabled) return;
    const tz = profile.timezone || 'UTC';
    const todayKey = getDateKeyInTimezone(tz);

    // 1. Budget threshold alerts (50%, 80%, 100%)
    if (preferences.types.budget_alert && budgetAlerts.length > 0) {
      const topAlert = budgetAlerts[0];
      const dedupeKey = `budget_${todayKey}_${topAlert.id}_${topAlert.thresholdHit}`;
      if (!evaluatedKeysRef.current.has(dedupeKey)) {
        void sendThemedAlert('budget_alert', {
          detail: `${topAlert.label} reached ${topAlert.percent}% (${topAlert.thresholdHit}% alert).`,
          dedupeKey,
        });
      }
    }

    // 2. Low-stock medication reminder
    if (preferences.types.medication_reminder) {
      const lowMed = medications.find(
        (m) => m.remindersEnabled && m.remainingPills <= m.lowStockThreshold
      );
      if (lowMed) {
        const dedupeKey = `med_low_${todayKey}_${lowMed.id}`;
        if (!evaluatedKeysRef.current.has(dedupeKey)) {
          void sendThemedAlert('medication_reminder', {
            detail: `${lowMed.name} has ${lowMed.remainingPills} doses remaining.`,
            dedupeKey,
          });
        }
      }
    }

    // 3. Savings milestone (>= 50% or >= 100%)
    if (preferences.types.savings_milestone) {
      const hitGoal = savingsGoals.find(
        (g) => g.limitAmount > 0 && g.savedAmount / g.limitAmount >= 0.5
      );
      if (hitGoal) {
        const pct = Math.min(100, Math.round((hitGoal.savedAmount / hitGoal.limitAmount) * 100));
        const tier = pct >= 100 ? 100 : 50;
        const dedupeKey = `savings_${hitGoal.id}_${tier}`;
        if (!evaluatedKeysRef.current.has(dedupeKey)) {
          void sendThemedAlert('savings_milestone', {
            detail: `"${hitGoal.name}" reached ${pct}% of its target!`,
            dedupeKey,
          });
        }
      }
    }

    // 4. Upcoming task deadline due today
    if (preferences.types.upcoming_deadline) {
      const dueToday = tasks.find((t) => !t.completed && t.dueDate === todayKey);
      if (dueToday) {
        const dedupeKey = `deadline_${todayKey}_${dueToday.id}`;
        if (!evaluatedKeysRef.current.has(dedupeKey)) {
          void sendThemedAlert('upcoming_deadline', {
            detail: `"${dueToday.title}" is due today.`,
            dedupeKey,
          });
        }
      }
    }

    // 5. Completed goal achievement
    if (preferences.types.goal_achievement) {
      const completedGoal = goals.find((g) => g.status === 'completed');
      if (completedGoal) {
        const dedupeKey = `goal_done_${completedGoal.id}`;
        if (!evaluatedKeysRef.current.has(dedupeKey)) {
          void sendThemedAlert('goal_achievement', {
            detail: `You completed "${completedGoal.title}"!`,
            dedupeKey,
          });
        }
      }
    }
  }, [
    user,
    profile,
    loading,
    preferences,
    budgetAlerts,
    medications,
    savingsGoals,
    tasks,
    goals,
    sendThemedAlert,
  ]);

  // 5-Minute Pre-Class Timetable Reminder Scheduler (checks every 30s while app is open)
  useEffect(() => {
    if (!user || !profile) return;
    if (!preferences.masterEnabled || preferences.classReminder5Min === false) return;
    if (timetable.length === 0) return;

    const checkUpcomingClasses = () => {
      const { dateKey, dayOfWeek, minutesOfDay } = getNowPartsInTimezone(profile.timezone);
      const todaysSlots = timetable.filter((slot) => slot.dayOfWeek === dayOfWeek);

      for (const slot of todaysSlots) {
        const startMinutes = parseStartTimeToMinutes(slot.startTime);
        if (startMinutes === null) continue;
        const minutesUntil = startMinutes - minutesOfDay;

        // Fire when class starts within the next 5 minutes (1..5 mins ahead), once per day per class
        if (minutesUntil > 0 && minutesUntil <= 5) {
          const dedupeKey = `preclass_${dateKey}_${slot.id}`;
          if (
            evaluatedKeysRef.current.has(dedupeKey) ||
            hasNotifiedClassToday(dateKey, slot.id)
          ) {
            continue;
          }

          evaluatedKeysRef.current.add(dedupeKey);
          markClassNotifiedToday(dateKey, slot.id);

          const title = `Class in ${minutesUntil === 1 ? '1 min' : `${minutesUntil} min`}: ${slot.subjectName}`;
          const roomSegment = slot.room ? ` · Room ${slot.room}` : '';
          const facultySegment = slot.faculty ? ` · ${slot.faculty}` : '';
          const body = `Starts at ${slot.startTime}${roomSegment}${facultySegment}`;

          // 1. Theme-styled in-app toast
          notify(title, body, 'info');

          // 2. Native Service Worker / Web Notification + Firestore history record
          void (async () => {
            let pushed = false;
            if (getBrowserNotificationPermission() === 'granted') {
              pushed = await showBrowserSystemNotification(title, body, 'education');
            }
            try {
              const saved = await createUserNotification(user.uid, {
                type: 'study_attendance',
                title,
                body,
                universeId: theme.id,
                channel: pushed ? 'both' : 'in-app',
                actionView: 'education',
                dedupeKey,
              });
              setNotifications((prev) => [saved, ...prev]);
            } catch (err) {
              console.warn('Could not persist 5-minute class reminder:', err);
            }
          })();
        }
      }
    };

    checkUpcomingClasses();
    const intervalId = window.setInterval(checkUpcomingClasses, 30_000);
    return () => window.clearInterval(intervalId);
  }, [
    user,
    profile,
    preferences.masterEnabled,
    preferences.classReminder5Min,
    timetable,
    theme.id,
    notify,
  ]);

  const markRead = useCallback(
    async (notificationId: string, read = true) => {
      if (!user) return;
      setNotifications((prev) =>
        prev.map((n) => (n.id === notificationId ? { ...n, read } : n))
      );
      await markNotificationAsRead(user.uid, notificationId, read);
    },
    [user]
  );

  const markAllRead = useCallback(async () => {
    if (!user) return;
    const unreadIds = notifications.filter((n) => !n.read).map((n) => n.id);
    if (unreadIds.length === 0) return;
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    await markAllNotificationsAsRead(user.uid, unreadIds);
    notify('All Caught Up', 'Marked all notifications as read.', 'success');
  }, [user, notifications, notify]);

  const removeNotification = useCallback(
    async (notificationId: string) => {
      if (!user) return;
      setNotifications((prev) => prev.filter((n) => n.id !== notificationId));
      await deleteUserNotification(user.uid, notificationId);
    },
    [user]
  );

  const clearHistory = useCallback(async () => {
    if (!user) return;
    const ids = notifications.map((n) => n.id);
    setNotifications([]);
    await clearAllUserNotifications(user.uid, ids);
    notify('History Cleared', 'All notification history entries were deleted.', 'info');
  }, [user, notifications, notify]);

  const removeDevice = useCallback(
    async (deviceId: string) => {
      if (!user) return;
      setDevices((prev) => prev.filter((d) => d.id !== deviceId));
      await deleteUserDevice(user.uid, deviceId);
      notify('Device Removed', 'Push registration token removed from your account.', 'info');
    },
    [user, notify]
  );

  const value = useMemo<NotificationsContextValue>(
    () => ({
      notifications,
      devices,
      loading,
      unreadCount,
      permission,
      preferences,
      refreshNotifications,
      enablePushNotifications,
      updateNotificationPreferences,
      toggleMasterNotifications,
      toggleClassReminder5Min,
      toggleNotificationType,
      sendThemedAlert,
      markRead,
      markAllRead,
      removeNotification,
      clearHistory,
      removeDevice,
    }),
    [
      notifications,
      devices,
      loading,
      unreadCount,
      permission,
      preferences,
      refreshNotifications,
      enablePushNotifications,
      updateNotificationPreferences,
      toggleMasterNotifications,
      toggleClassReminder5Min,
      toggleNotificationType,
      sendThemedAlert,
      markRead,
      markAllRead,
      removeNotification,
      clearHistory,
      removeDevice,
    ]
  );

  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
}

export function useNotifications(): NotificationsContextValue {
  const ctx = useContext(NotificationsContext);
  if (!ctx) {
    throw new Error('useNotifications must be used within a NotificationsProvider');
  }
  return ctx;
}
