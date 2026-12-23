import React, { useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  BellRing,
  Check,
  CheckCheck,
  ExternalLink,
  Laptop,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useNotifications } from '../hooks/useNotifications';
import { useTheme } from '../hooks/useTheme';
import {
  NOTIFICATION_TYPES,
  UNIVERSE_SIGNATURE_TEMPLATES,
} from '../services/notificationTemplates';
import { UNIVERSE_LIST } from '../themes/themeConfig';
import type { NotificationType, WorkspaceView } from '../types';

interface NotificationsViewProps {
  cardClass: string;
  buttonClass: string;
  onNavigate: (view: WorkspaceView) => void;
}

export const NotificationsView: React.FC<NotificationsViewProps> = ({
  cardClass,
  buttonClass,
  onNavigate,
}) => {
  const { theme, playThemeTapSound } = useTheme();
  const {
    notifications,
    devices,
    loading,
    unreadCount,
    permission,
    preferences,
    enablePushNotifications,
    toggleMasterNotifications,
    toggleClassReminder5Min,
    toggleNotificationType,
    sendThemedAlert,
    markRead,
    markAllRead,
    removeNotification,
    clearHistory,
    removeDevice,
  } = useNotifications();

  const [filterType, setFilterType] = useState<'ALL' | NotificationType>('ALL');
  const [onlyUnread, setOnlyUnread] = useState(false);
  const [testType, setTestType] = useState<NotificationType>(
    UNIVERSE_SIGNATURE_TEMPLATES[theme.id].type
  );
  const [busyPush, setBusyPush] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const filtered = useMemo(() => {
    return notifications.filter((n) => {
      if (onlyUnread && n.read) return false;
      if (filterType !== 'ALL' && n.type !== filterType) return false;
      return true;
    });
  }, [notifications, onlyUnread, filterType]);

  const handleEnablePush = async () => {
    setBusyPush(true);
    try {
      await enablePushNotifications();
    } finally {
      setBusyPush(false);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold era-display flex items-center gap-2.5">
            <Bell className="w-6 h-6" style={{ color: 'var(--era-accent)' }} />
            Notifications &amp; Reminders
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--era-text-secondary)' }}>
            Real browser push alerts via Firebase Cloud Messaging (FCM), theme-matched reminders
            for {theme.name}, and synced history across your devices.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => void markAllRead()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--era-surface)',
                border: '1px solid var(--era-border-strong)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              <CheckCheck className="w-3.5 h-3.5" />
              Mark All Read ({unreadCount})
            </button>
          )}
          {notifications.length > 0 &&
            (confirmClear ? (
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={async () => {
                    await clearHistory();
                    setConfirmClear(false);
                  }}
                  className="px-3 py-2 text-xs font-bold text-white"
                  style={{
                    backgroundColor: 'var(--era-danger)',
                    borderRadius: 'var(--era-radius-button)',
                  }}
                >
                  Confirm Clear All
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-3 py-2 text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--era-surface)',
                    border: '1px solid var(--era-border)',
                    borderRadius: 'var(--era-radius-button)',
                  }}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--era-surface)',
                  color: 'var(--era-danger)',
                  border: '1px solid var(--era-border)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear History
              </button>
            ))}
        </div>
      </div>

      {/* Permission Explainer Card (NEVER auto-prompts on load; user-initiated only!) */}
      <div
        className={`p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 ${cardClass}`}
        style={{
          backgroundColor: 'var(--era-surface)',
          border: '1px solid var(--era-accent)',
          borderRadius: 'var(--era-radius-card)',
        }}
      >
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex items-center gap-2">
            {permission === 'granted' ? (
              <BellRing className="w-4 h-4" style={{ color: 'var(--era-success)' }} />
            ) : (
              <BellOff className="w-4 h-4" style={{ color: 'var(--era-accent)' }} />
            )}
            <h2 className="text-base font-bold era-display">
              {permission === 'granted'
                ? 'Browser Push Notifications Enabled'
                : permission === 'denied'
                  ? 'Browser Push Blocked by Browser Settings'
                  : 'Stay on Track with Universe-Matched Reminders'}
            </h2>
          </div>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--era-text-secondary)' }}>
            {permission === 'granted'
              ? 'Foreground alerts appear as theme-styled toasts and background alerts are handled by your MY ERA service worker. Secret Diary contents are never included in notifications.'
              : permission === 'denied'
                ? 'Your browser currently blocks push notifications for this site. Re-enable Notifications in your browser address bar to receive desktop/mobile alerts. In-app reminders still work.'
                : 'We never interrupt you with permission popups on load. Turn on browser push notifications only if you want timely medication reminders, class attendance nudges, budget alerts, and deadline countdowns—always isolated from your Secret Diary.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer px-3 py-2"
            style={{
              backgroundColor: 'var(--era-surface-alt)',
              border: '1px solid var(--era-border)',
              borderRadius: 'var(--era-radius-button)',
            }}
          >
            <input
              type="checkbox"
              checked={preferences.masterEnabled}
              onChange={(e) => void toggleMasterNotifications(e.target.checked)}
              style={{ accentColor: 'var(--era-accent)' }}
            />
            <span>Reminders {preferences.masterEnabled ? 'On' : 'Paused'}</span>
          </label>

          {permission !== 'denied' && permission !== 'unsupported' && (
            <button
              type="button"
              disabled={busyPush}
              onClick={handleEnablePush}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold disabled:opacity-60 ${buttonClass}`}
              style={{
                backgroundColor: 'var(--era-accent)',
                color: 'var(--era-accent-text)',
                borderRadius: 'var(--era-radius-button)',
              }}
            >
              <BellRing className="w-3.5 h-3.5" />
              {busyPush
                ? 'Registering Device...'
                : permission === 'granted'
                  ? 'Refresh Push Registration'
                  : 'Enable Browser Push'}
            </button>
          )}
        </div>
      </div>

      {/* Main 2-Column Workspace: History Left, Live Tester + Preferences + Devices Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Notification History */}
        <div
          className={`lg:col-span-7 p-5 space-y-4 ${cardClass}`}
          style={{
            backgroundColor: 'var(--era-surface)',
            borderRadius: 'var(--era-radius-card)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold era-display">
              Notification History ({filtered.length})
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter notification type"
                value={filterType}
                onChange={(e) => setFilterType(e.target.value as 'ALL' | NotificationType)}
                className="px-2.5 py-1.5 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              >
                <option value="ALL">All Types</option>
                {NOTIFICATION_TYPES.map((t) => (
                  <option key={t.type} value={t.type}>
                    {t.label}
                  </option>
                ))}
              </select>

              <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyUnread}
                  onChange={(e) => setOnlyUnread(e.target.checked)}
                  style={{ accentColor: 'var(--era-accent)' }}
                />
                Unread only
              </label>
            </div>
          </div>

          {loading && notifications.length === 0 ? (
            <p className="text-xs py-10 text-center" style={{ color: 'var(--era-text-muted)' }}>
              Loading notification history...
            </p>
          ) : filtered.length === 0 ? (
            <div
              className="p-8 text-center space-y-2"
              style={{
                backgroundColor: 'var(--era-surface-alt)',
                borderRadius: 'var(--era-radius-input)',
                border: '1px dashed var(--era-border-strong)',
              }}
            >
              <Bell className="w-6 h-6 mx-auto opacity-60" />
              <p className="text-sm font-semibold">No notifications yet</p>
              <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
                Budget alerts, due deadlines, medication refills, and goal milestones will appear
                here—or send a live theme-matched test alert on the right.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[560px] overflow-y-auto pr-1">
              {filtered.map((item) => {
                const typeMeta = NOTIFICATION_TYPES.find((t) => t.type === item.type);
                const createdLabel = item.createdAt
                  ? item.createdAt.toDate().toLocaleString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : 'Just now';

                return (
                  <div
                    key={item.id}
                    className="p-3.5 space-y-2 transition-opacity"
                    style={{
                      backgroundColor: item.read
                        ? 'var(--era-surface-alt)'
                        : 'var(--era-accent-soft)',
                      border: item.read
                        ? '1px solid var(--era-border)'
                        : '1px solid var(--era-accent)',
                      borderRadius: 'var(--era-radius-input)',
                      opacity: item.read ? 0.82 : 1,
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          {!item.read && (
                            <span
                              className="w-2 h-2 rounded-full inline-block"
                              style={{ backgroundColor: 'var(--era-accent)' }}
                            />
                          )}
                          <span className="font-bold">{item.title}</span>
                          <span style={{ color: 'var(--era-text-muted)' }}>· {createdLabel}</span>
                        </div>
                        <p className="text-xs mt-1 leading-relaxed">{item.body}</p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => void markRead(item.id, !item.read)}
                          title={item.read ? 'Mark as unread' : 'Mark as read'}
                          className="p-1.5 rounded-md hover:opacity-80"
                          style={{
                            backgroundColor: 'var(--era-surface)',
                            border: '1px solid var(--era-border)',
                          }}
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void removeNotification(item.id)}
                          title="Delete notification"
                          className="p-1.5 rounded-md hover:opacity-80"
                          style={{
                            backgroundColor: 'var(--era-surface)',
                            color: 'var(--era-danger)',
                            border: '1px solid var(--era-border)',
                          }}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span style={{ color: 'var(--era-text-muted)' }}>
                        {typeMeta?.label || item.type} · Channel: {item.channel}
                      </span>
                      {item.actionView && (
                        <button
                          type="button"
                          onClick={() => {
                            playThemeTapSound();
                            if (!item.read) void markRead(item.id, true);
                            onNavigate(item.actionView as WorkspaceView);
                          }}
                          className="inline-flex items-center gap-1 font-semibold hover:underline"
                          style={{ color: 'var(--era-accent)' }}
                        >
                          Open Workspace
                          <ExternalLink className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Live Theme Alert Tester + Quick Per-Type Toggles + Registered Devices */}
        <div className="lg:col-span-5 space-y-5">
          {/* Live Theme-Matched Alert Tester */}
          <div
            className={`p-5 space-y-3.5 ${cardClass}`}
            style={{
              backgroundColor: 'var(--era-surface)',
              borderRadius: 'var(--era-radius-card)',
            }}
          >
            <h2 className="text-base font-bold era-display flex items-center gap-2">
              <Sparkles className="w-4 h-4" style={{ color: 'var(--era-accent)' }} />
              Preview {theme.name} Alert
            </h2>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--era-text-secondary)' }}>
              Active universe template: “{UNIVERSE_SIGNATURE_TEMPLATES[theme.id].body}”
            </p>
            <div className="flex flex-wrap gap-2">
              <select
                aria-label="Notification type to preview"
                value={testType}
                onChange={(e) => setTestType(e.target.value as NotificationType)}
                className="flex-1 min-w-[160px] px-3 py-2 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--era-surface-alt)',
                  color: 'var(--era-text-primary)',
                  border: '1px solid var(--era-border-strong)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              >
                {NOTIFICATION_TYPES.map((t) => (
                  <option key={t.type} value={t.type}>
                    {t.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  playThemeTapSound();
                  void sendThemedAlert(testType, { forcePushPreview: true });
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold ${buttonClass}`}
                style={{
                  backgroundColor: 'var(--era-accent)',
                  color: 'var(--era-accent-text)',
                  borderRadius: 'var(--era-radius-button)',
                }}
              >
                <Send className="w-3.5 h-3.5" />
                Send Preview
              </button>
            </div>
          </div>

          {/* Individual Reminder Type Toggles */}
          <div
            className={`p-5 space-y-3 ${cardClass}`}
            style={{
              backgroundColor: 'var(--era-surface)',
              borderRadius: 'var(--era-radius-card)',
            }}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold era-display">Reminder Categories (10)</h2>
              <span className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                Saved to Firestore
              </span>
            </div>
            {/* 5-Minute Pre-Class Timetable Reminder Toggle */}
            <label
              className="flex items-start justify-between gap-3 p-3 cursor-pointer"
              style={{
                backgroundColor: 'var(--era-accent-soft)',
                borderRadius: 'var(--era-radius-input)',
                border: '1px solid var(--era-accent)',
              }}
            >
              <div className="min-w-0">
                <p className="text-xs font-bold">Remind me 5 min before each class</p>
                <p className="text-[11px]" style={{ color: 'var(--era-text-secondary)' }}>
                  Automatically alerts you 5 minutes before every scheduled class in your uploaded timetable (browser notification + in-app toast).
                </p>
              </div>
              <input
                type="checkbox"
                checked={preferences.classReminder5Min !== false}
                disabled={!preferences.masterEnabled}
                onChange={(e) => void toggleClassReminder5Min(e.target.checked)}
                className="mt-1 shrink-0"
                style={{ accentColor: 'var(--era-accent)' }}
              />
            </label>
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {NOTIFICATION_TYPES.map((item) => (
                <label
                  key={item.type}
                  className="flex items-start justify-between gap-3 p-2.5 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--era-surface-alt)',
                    borderRadius: 'var(--era-radius-input)',
                    border: '1px solid var(--era-border)',
                  }}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold">{item.label}</p>
                    <p className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
                      {item.description}
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={preferences.types[item.type]}
                    disabled={!preferences.masterEnabled}
                    onChange={(e) => void toggleNotificationType(item.type, e.target.checked)}
                    className="mt-1 shrink-0"
                    style={{ accentColor: 'var(--era-accent)' }}
                  />
                </label>
              ))}
            </div>
          </div>

          {/* Registered Push Devices (users/{uid}/devices) */}
          <div
            className={`p-5 space-y-3 ${cardClass}`}
            style={{
              backgroundColor: 'var(--era-surface)',
              borderRadius: 'var(--era-radius-card)',
            }}
          >
            <h2 className="text-base font-bold era-display flex items-center gap-2">
              <Laptop className="w-4 h-4" style={{ color: 'var(--era-accent)' }} />
              Registered Devices ({devices.length})
            </h2>
            {devices.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--era-text-muted)' }}>
                No push devices registered yet. Click “Enable Browser Push” above to register this
                browser token in Firestore.
              </p>
            ) : (
              <div className="space-y-2">
                {devices.map((dev) => (
                  <div
                    key={dev.id}
                    className="p-3 flex items-center justify-between gap-2 text-xs"
                    style={{
                      backgroundColor: 'var(--era-surface-alt)',
                      border: '1px solid var(--era-border)',
                      borderRadius: 'var(--era-radius-input)',
                    }}
                  >
                    <div className="min-w-0">
                      <p className="font-bold truncate">{dev.deviceLabel}</p>
                      <p className="text-[11px] era-mono truncate" style={{ color: 'var(--era-text-muted)' }}>
                        {dev.tokenType === 'fcm' ? 'FCM Token' : 'Browser Push'} ·{' '}
                        {dev.token.slice(0, 14)}…
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void removeDevice(dev.id)}
                      className="px-2.5 py-1 text-[11px] font-semibold shrink-0"
                      style={{
                        color: 'var(--era-danger)',
                        border: '1px solid var(--era-border-strong)',
                        borderRadius: 'var(--era-radius-button)',
                      }}
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* All 10 Universe Notification Templates Reference */}
      <div
        className={`p-5 space-y-3 ${cardClass}`}
        style={{
          backgroundColor: 'var(--era-surface)',
          borderRadius: 'var(--era-radius-card)',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold era-display flex items-center gap-2">
            <ShieldCheck className="w-4 h-4" style={{ color: 'var(--era-accent)' }} />
            10 Universe Notification Voices
          </h2>
          <span className="text-[11px]" style={{ color: 'var(--era-text-muted)' }}>
            Automatically adapts when you switch universes
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {UNIVERSE_LIST.map((u) => {
            const tpl = UNIVERSE_SIGNATURE_TEMPLATES[u.id];
            const isCurrent = u.id === theme.id;
            return (
              <div
                key={u.id}
                className="p-3 text-xs space-y-1"
                style={{
                  backgroundColor: isCurrent ? 'var(--era-accent-soft)' : 'var(--era-surface-alt)',
                  border: isCurrent
                    ? '1px solid var(--era-accent)'
                    : '1px solid var(--era-border)',
                  borderRadius: 'var(--era-radius-input)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold">{tpl.universeLabel}</span>
                  {isCurrent && (
                    <span
                      className="text-[10px] font-bold uppercase tracking-wider"
                      style={{ color: 'var(--era-accent)' }}
                    >
                      Active
                    </span>
                  )}
                </div>
                <p style={{ color: 'var(--era-text-secondary)' }}>“{tpl.body}”</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
