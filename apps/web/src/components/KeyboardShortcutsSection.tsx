import { useEffect, useState } from 'react';
import {
  eventToCombo,
  formatShortcut,
  isReservedBrowserCombo,
  type ShortcutAction,
  type UseKeyboardShortcutsResult,
} from '@squirrel/core/hooks';
import { copy } from '@squirrel/ui';

export interface KeyboardShortcutsSectionProps {
  shortcuts: UseKeyboardShortcutsResult;
}

const ACTION_ROWS: Array<{ id: ShortcutAction; label: string }> = [
  { id: 'search', label: 'Search' },
  { id: 'ask', label: 'Ask' },
  { id: 'settings', label: 'Go to Settings' },
  { id: 'home', label: 'Go to Home' },
  { id: 'newStash', label: 'New Stash in current Stash' },
  { id: 'newCollection', label: 'New Collection in current Stash' },
  { id: 'toggleSidebar', label: 'Toggle Sidebar' },
];

function getActionLabel(action: ShortcutAction): string {
  return ACTION_ROWS.find((r) => r.id === action)?.label ?? action;
}

export function KeyboardShortcutsSection({
  shortcuts,
}: KeyboardShortcutsSectionProps) {
  const [recordingAction, setRecordingAction] = useState<ShortcutAction | null>(
    null,
  );
  const [conflict, setConflict] = useState<{
    action: ShortcutAction;
    conflictAction: ShortcutAction;
    combo: string;
  } | null>(null);
  const [reservedWarning, setReservedWarning] = useState<{
    action: ShortcutAction;
    combo: string;
  } | null>(null);
  const [clearingAll, setClearingAll] = useState(false);

  useEffect(() => {
    if (!recordingAction) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      event.preventDefault();
      event.stopPropagation();

      if (event.key === 'Escape') {
        setRecordingAction(null);
        return;
      }

      const combo = eventToCombo(event);
      if (!combo) return;

      setRecordingAction(null);
      setReservedWarning(null);

      if (isReservedBrowserCombo(combo)) {
        setReservedWarning({ action: recordingAction, combo });
      }

      const existing = shortcuts.findConflict(recordingAction, combo);
      if (existing) {
        setConflict({
          action: recordingAction,
          conflictAction: existing,
          combo,
        });
        return;
      }

      setConflict(null);
      shortcuts.setBinding(recordingAction, combo);
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [recordingAction, shortcuts]);

  return (
    <section
      className="sq-settings-card"
      aria-label={copy.shortcuts.title}
    >
      <div className="sq-settings-card-header">
        <div className="sq-settings-title-group">
          <h2 className="sq-settings-card-title">{copy.shortcuts.title}</h2>
          <span className="sq-settings-card-desc">
            {copy.shortcuts.description}
          </span>
        </div>

        <div className="sq-shortcuts-header-actions">
          {shortcuts.enabled && (
            <button
              type="button"
              className={`sq-icon-btn sq-icon-btn--danger sq-bin-btn--has-items ${
                clearingAll ? 'sq-bin-btn--clearing' : ''
              }`}
              title={copy.shortcuts.clearAll}
              aria-label={copy.shortcuts.clearAll}
              onClick={() => {
                setConflict(null);
                setReservedWarning(null);
                setClearingAll(true);
                window.setTimeout(() => setClearingAll(false), 420);
                shortcuts.clearAll();
              }}
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="sq-bin-svg"
                aria-hidden="true"
              >
                <g className="sq-bin-lid">
                  <path d="M3 6h18" />
                  <path d="M8 6V4a1.5 1.5 0 0 1 1.5-1.5h5A1.5 1.5 0 0 1 16 4v2" />
                </g>
                <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                <path d="M10 11v6" />
                <path d="M14 11v6" />
              </svg>
            </button>
          )}
          <button
            type="button"
            role="switch"
            aria-checked={shortcuts.enabled}
            aria-label={copy.shortcuts.title}
            className={`sq-switch ${shortcuts.enabled ? 'sq-switch--on' : ''}`}
            onClick={() => {
              if (shortcuts.enabled) {
                setRecordingAction(null);
                setConflict(null);
                setReservedWarning(null);
              }
              shortcuts.setEnabled(!shortcuts.enabled);
            }}
          >
            <span className="sq-switch-thumb" aria-hidden="true" />
          </button>
        </div>
      </div>

      {shortcuts.enabled && (
        <>
          {conflict && (
            <div className="sq-shortcut-warning" role="alert">
              <span>
                <strong>{formatShortcut(conflict.combo)}</strong> is already used by{' '}
                <strong>{getActionLabel(conflict.conflictAction)}</strong>.
              </span>
              <div className="sq-shortcut-warning-actions">
                <button
                  type="button"
                  className="sq-btn sq-btn-primary sq-btn-xs"
                  onClick={() => {
                    shortcuts.swapBinding(
                      conflict.action,
                      conflict.conflictAction,
                      conflict.combo,
                    );
                    setConflict(null);
                  }}
                >
                  Swap
                </button>
                <button
                  type="button"
                  className="sq-btn sq-btn-ghost sq-btn-xs"
                  onClick={() => setConflict(null)}
                >
                  {copy.actions.cancel}
                </button>
              </div>
            </div>
          )}

          {reservedWarning && (
            <div className="sq-shortcut-warning" role="alert">
              <span>
                Note: <strong>{formatShortcut(reservedWarning.combo)}</strong> is
                often reserved by browsers and may not fire reliably.
              </span>
              <button
                type="button"
                className="sq-icon-btn"
                aria-label="Dismiss warning"
                onClick={() => setReservedWarning(null)}
              >
                ✕
              </button>
            </div>
          )}

          <div className="sq-shortcuts-list">
            {ACTION_ROWS.map((row) => {
              const isRecording = recordingAction === row.id;
              const combo = shortcuts.bindings[row.id];
              return (
                <div key={row.id} className="sq-shortcut-row">
                  <span className="sq-shortcut-label">{row.label}</span>
                  <div className="sq-shortcut-controls">
                    <button
                      type="button"
                      className={`sq-shortcut-recorder ${
                        isRecording ? 'sq-shortcut-recorder--recording' : ''
                      }`}
                      onClick={() => {
                        setConflict(null);
                        setRecordingAction(isRecording ? null : row.id);
                      }}
                    >
                      {isRecording
                        ? copy.shortcuts.pressKeys
                        : combo
                          ? formatShortcut(combo)
                          : copy.shortcuts.clickToRecord}
                    </button>
                    <button
                      type="button"
                      className="sq-icon-btn"
                      title={isRecording ? 'Cancel recording' : 'Clear shortcut'}
                      aria-label={
                        isRecording
                          ? `Cancel recording for ${row.label}`
                          : `Clear shortcut for ${row.label}`
                      }
                      disabled={!combo && !isRecording}
                      onClick={() => {
                        if (isRecording) {
                          setRecordingAction(null);
                        } else {
                          shortcuts.clearBinding(row.id);
                        }
                      }}
                    >
                      ✕
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
