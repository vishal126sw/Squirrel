import type { UseNotificationsResult } from '@squirrel/core/hooks';

export interface NotificationPanelProps {
  notificationsState: UseNotificationsResult;
}

export function NotificationPanel({
  notificationsState,
}: NotificationPanelProps) {
  const {
    notifications,
    activeToast,
    unreadCount,
    panelOpen,
    togglePanel,
    setPanelOpen,
    dismiss,
    dismissToast,
    acknowledge,
    cancel,
    clearAll,
  } = notificationsState;

  return (
    <div className="sq-notif-anchor">
      <button
        type="button"
        className={`sq-settings-btn ${panelOpen ? 'sq-settings-btn--active' : ''}`}
        title="Notifications"
        aria-label="Open notifications"
        aria-expanded={panelOpen}
        onClick={togglePanel}
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="sq-bell-icon"
          aria-hidden="true"
        >
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {unreadCount > 0 && (
          <span className="sq-notif-badge" aria-label={`${unreadCount} notifications`}>
            {unreadCount > 29 ? '29+' : unreadCount}
          </span>
        )}
      </button>

      {!panelOpen && activeToast && (
        <div
          className="sq-notif-popup"
          role="alert"
          aria-live="assertive"
          aria-label="Latest notification"
        >
          <div className="sq-notif-list">
            <div className={`sq-notif-item sq-notif-item--${activeToast.level}`}>
              <div className="sq-notif-item-top">
                <span className="sq-notif-item-title">{activeToast.title}</span>
                {!activeToast.requiresAck && (
                  <button
                    type="button"
                    className="sq-icon-btn"
                    aria-label="Dismiss notification"
                    onClick={dismissToast}
                  >
                    ✕
                  </button>
                )}
              </div>
              <p className="sq-notif-item-message">
                {activeToast.message}
                {activeToast.actionLabel && activeToast.onAction && (
                  <>
                    {' '}
                    <button
                      type="button"
                      className="sq-ask-toast-link"
                      onClick={() => {
                        activeToast.onAction?.();
                        dismiss(activeToast.id);
                      }}
                    >
                      {activeToast.actionLabel}
                    </button>
                  </>
                )}
              </p>

              {activeToast.requiresAck && (
                <div className="sq-notif-actions">
                  <button
                    type="button"
                    className="sq-primary-btn"
                    style={{ padding: '4px 10px', fontSize: '12px' }}
                    onClick={() => acknowledge(activeToast.id)}
                  >
                    {activeToast.ackLabel ?? 'Acknowledge'}
                  </button>
                  <button
                    type="button"
                    className="sq-secondary-btn"
                    style={{ padding: '4px 10px', fontSize: '12px' }}
                    onClick={() => cancel(activeToast.id)}
                  >
                    {activeToast.cancelLabel ?? 'Cancel'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {panelOpen && (
        <div
          className="sq-notif-popup"
          role="dialog"
          aria-label="Notifications panel"
        >
          <div className="sq-notif-header">
            <span className="sq-notif-heading">Notifications</span>
            <div style={{ display: 'flex', gap: '4px' }}>
              {notifications.some((n) => !n.requiresAck) && (
                <button
                  type="button"
                  className="sq-icon-btn"
                  onClick={clearAll}
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                className="sq-icon-btn"
                aria-label="Close notifications"
                onClick={() => setPanelOpen(false)}
              >
                ✕
              </button>
            </div>
          </div>

          {notifications.length === 0 ? (
            <div className="sq-notif-empty">No notifications</div>
          ) : (
            <div className="sq-notif-list">
              {notifications.map((item) => (
                <div
                  key={item.id}
                  className={`sq-notif-item sq-notif-item--${item.level}`}
                >
                  <div className="sq-notif-item-top">
                    <span className="sq-notif-item-title">{item.title}</span>
                    {!item.requiresAck && (
                      <button
                        type="button"
                        className="sq-icon-btn"
                        aria-label="Dismiss notification"
                        onClick={() => dismiss(item.id)}
                      >
                        ✕
                      </button>
                    )}
                  </div>
                  <p className="sq-notif-item-message">{item.message}</p>

                  {item.requiresAck && (
                    <div className="sq-notif-actions">
                      <button
                        type="button"
                        className="sq-primary-btn"
                        style={{ padding: '4px 10px', fontSize: '12px' }}
                        onClick={() => acknowledge(item.id)}
                      >
                        {item.ackLabel ?? 'Acknowledge'}
                      </button>
                      <button
                        type="button"
                        className="sq-secondary-btn"
                        style={{ padding: '4px 10px', fontSize: '12px' }}
                        onClick={() => cancel(item.id)}
                      >
                        {item.cancelLabel ?? 'Cancel'}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
