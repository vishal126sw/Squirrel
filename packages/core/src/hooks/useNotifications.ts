/**
 * Squirrel — Headless Hook: useNotifications
 *
 * Centralized in-memory notification queue for errors, warnings, info, and
 * success messages. Supports optional acknowledgment callbacks for sensitive
 * actions (e.g., overriding the Gemini API token auto-clear timer).
 */

import { useCallback, useMemo, useState } from 'react';

export type NotificationLevel = 'info' | 'warning' | 'error' | 'success';

export interface NotificationItem {
  id: string;
  level: NotificationLevel;
  title: string;
  message: string;
  createdAt: number;
  requiresAck?: boolean;
  /** When true, blocks interaction with the app until acknowledged or cancelled. */
  blocking?: boolean;
  ackLabel?: string;
  cancelLabel?: string;
  actionLabel?: string;
  onAck?: () => void;
  onCancel?: () => void;
  onAction?: () => void;
}

export type AddNotificationInput = Omit<NotificationItem, 'id' | 'createdAt'>;

export interface UseNotificationsResult {
  notifications: NotificationItem[];
  activeToast: NotificationItem | null;
  unreadCount: number;
  panelOpen: boolean;
  setPanelOpen: (open: boolean) => void;
  togglePanel: () => void;
  notify: (input: AddNotificationInput) => string;
  dismiss: (id: string) => void;
  dismissToast: () => void;
  acknowledge: (id: string) => void;
  cancel: (id: string) => void;
  clearAll: () => void;
}

let nextNotificationSeq = 1;

export function useNotifications(): UseNotificationsResult {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [activeToastId, setActiveToastId] = useState<string | null>(null);
  const [panelOpen, setPanelOpen] = useState<boolean>(false);

  const notify = useCallback((input: AddNotificationInput): string => {
    const id = `notif-${nextNotificationSeq++}`;
    const item: NotificationItem = {
      ...input,
      id,
      createdAt: Date.now(),
    };
    setNotifications((prev) => [item, ...prev].slice(0, 50));
    // Show only the new notification as a compact popup instead of opening the full panel
    setActiveToastId(id);
    return id;
  }, []);

  const dismiss = useCallback((id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    setActiveToastId((curr) => (curr === id ? null : curr));
  }, []);

  const dismissToast = useCallback(() => {
    setActiveToastId(null);
  }, []);

  const acknowledge = useCallback((id: string) => {
    setNotifications((prev) => {
      const target = prev.find((n) => n.id === id);
      if (target?.onAck) {
        target.onAck();
      }
      return prev.filter((n) => n.id !== id);
    });
    setActiveToastId((curr) => (curr === id ? null : curr));
  }, []);

  const cancel = useCallback((id: string) => {
    setNotifications((prev) => {
      const target = prev.find((n) => n.id === id);
      if (target?.onCancel) {
        target.onCancel();
      }
      return prev.filter((n) => n.id !== id);
    });
    setActiveToastId((curr) => (curr === id ? null : curr));
  }, []);

  const clearAll = useCallback(() => {
    setNotifications((prev) => prev.filter((n) => n.requiresAck));
    setActiveToastId(null);
  }, []);

  const togglePanel = useCallback(() => {
    setPanelOpen((prev) => {
      const next = !prev;
      if (next) setActiveToastId(null);
      return next;
    });
  }, []);

  const activeToast = useMemo(
    () => notifications.find((n) => n.id === activeToastId) ?? null,
    [notifications, activeToastId],
  );

  return useMemo(
    () => ({
      notifications,
      activeToast,
      unreadCount: notifications.length,
      panelOpen,
      setPanelOpen,
      togglePanel,
      notify,
      dismiss,
      dismissToast,
      acknowledge,
      cancel,
      clearAll,
    }),
    [
      notifications,
      activeToast,
      panelOpen,
      togglePanel,
      notify,
      dismiss,
      dismissToast,
      acknowledge,
      cancel,
      clearAll,
    ],
  );
}
