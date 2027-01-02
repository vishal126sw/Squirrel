import { useEffect, useState, type FormEvent } from 'react';
import type { FolderTreeNode } from '@squirrel/core';
import {
  GEMINI_MODELS,
  type GeminiModelId,
  type UseEphemeralSecretResult,
  type UseKeyboardShortcutsResult,
  type UseNotificationsResult,
} from '@squirrel/core/hooks';
import { ExportSection } from './ExportSection';
import { KeyboardShortcutsSection } from './KeyboardShortcutsSection';

export interface SettingsViewProps {
  geminiToken: UseEphemeralSecretResult;
  notifications: UseNotificationsResult;
  shortcuts: UseKeyboardShortcutsResult;
  treeNodes: FolderTreeNode[];
}

// Accept general Google/Gemini API key formats (AIza..., AQ...., etc.) without forcing a single prefix
const GEMINI_API_KEY_REGEX = /^[A-Za-z0-9\-_.~+=:/]{20,256}$/;

function normalizeTokenInput(raw: string): string {
  return raw.trim().replace(/^["']|["']$/g, '').trim();
}

function formatCountdown(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function SettingsView({
  geminiToken,
  notifications,
  shortcuts,
  treeNodes,
}: SettingsViewProps) {
  const [showToken, setShowToken] = useState<boolean>(false);
  const [infoOpen, setInfoOpen] = useState<boolean>(false);
  const [tokenDraft, setTokenDraft] = useState<string>(geminiToken.secret);
  const [ttlDraft, setTtlDraft] = useState<string>('');

  useEffect(() => {
    setTokenDraft(geminiToken.secret);
  }, [geminiToken.secret]);

  const validateAndApplyToken = async (
    raw: string,
    requireNonEmpty = false,
  ): Promise<boolean> => {
    const cleaned = normalizeTokenInput(raw);
    if (!cleaned) {
      if (requireNonEmpty) {
        notifications.notify({
          level: 'error',
          title: 'Missing Gemini API Token',
          message: 'Please paste a Gemini API token before clicking Apply.',
        });
        return false;
      }
      geminiToken.clearNow();
      return true;
    }

    if (cleaned.startsWith('GEMINI_API_KEY=')) {
      notifications.notify({
        level: 'error',
        title: 'Invalid Gemini API Token',
        message:
          'Paste only the key value without the "GEMINI_API_KEY=" prefix.',
      });
      return false;
    }

    if (!GEMINI_API_KEY_REGEX.test(cleaned)) {
      notifications.notify({
        level: 'error',
        title: 'Invalid Gemini API Token',
        message:
          'Token must be 20–256 characters long with no spaces or unsupported symbols.',
      });
      return false;
    }

    const res = await geminiToken.validateAndSetSecret(cleaned);
    if (!res.ok) {
      notifications.notify({
        level: 'error',
        title: 'Gemini Token Validation Failed',
        message: res.error ?? 'Could not validate Gemini API token.',
      });
      return false;
    }
    setTokenDraft(cleaned);
    return true;
  };

  const requestTimerOverride = (rawValue: string) => {
    const parsed = Number.parseInt(rawValue, 10);
    if (Number.isNaN(parsed) || parsed < 1 || parsed > 1440) {
      setTtlDraft(String(geminiToken.ttlMinutes));
      notifications.notify({
        level: 'error',
        title: 'Invalid Timer Value',
        message: 'Auto-clear timer must be a whole number between 1 and 1440 minutes.',
      });
      return;
    }

    if (parsed === geminiToken.ttlMinutes) {
      return;
    }

    const previousTtl = geminiToken.ttlMinutes;
    const isLongDuration = parsed > 60;
    notifications.notify({
      level: 'warning',
      title: isLongDuration
        ? 'Confirm Timer Override (> 60 min)'
        : 'Confirm Timer Override',
      message: isLongDuration
        ? `Overriding the auto-clear timer from ${previousTtl} min to ${parsed} min (> 60 min keeps your token in memory longer and increases exposure risk). Acknowledge to confirm.`
        : `You are overriding the Gemini token auto-clear timer from ${previousTtl} min to ${parsed} min. Acknowledge to confirm.`,
      requiresAck: true,
      ackLabel: 'Acknowledge',
      cancelLabel: 'Cancel',
      onAck: () => {
        geminiToken.setTtlMinutes(parsed);
        setTtlDraft(String(parsed));
      },
      onCancel: () => {
        setTtlDraft(String(previousTtl));
      },
    });
  };

  const handleApply = async (event?: FormEvent) => {
    event?.preventDefault();
    const tokenOk = await validateAndApplyToken(tokenDraft, true);
    if (!tokenOk) return;
    if (ttlDraft.trim()) {
      requestTimerOverride(ttlDraft);
    }
  };

  const handleClearClick = () => {
    setTokenDraft('');
    geminiToken.clearNow();
  };

  return (
    <div className="sq-settings">
      <div className="sq-page-header">
        <div>
          <h1 className="sq-page-title">Settings</h1>
          <p className="sq-page-subtitle">
            Local-only app configuration.
          </p>
        </div>
      </div>

      <section className="sq-settings-card" aria-label="Gemini API Token">
        <div className="sq-settings-card-header">
          <div className="sq-settings-title-group">
            <h2 className="sq-settings-card-title">Gemini API Token</h2>
            <div className="sq-info-anchor">
              <button
                type="button"
                className="sq-info-btn"
                title="About ephemeral token storage"
                aria-label="Gemini API token info"
                aria-expanded={infoOpen}
                onClick={() => setInfoOpen((prev) => !prev)}
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="16" x2="12" y2="12" />
                  <line x1="12" y1="8" x2="12.01" y2="8" />
                </svg>
              </button>

              {infoOpen && (
                <div className="sq-info-popover" role="tooltip">
                  Kept only in browser session memory (`sessionStorage`).
                  Survives page refreshes and clears when the timer expires or
                  when you close this tab.
                </div>
              )}
            </div>
          </div>

          <div className="sq-settings-badges">
            {geminiToken.hasSecret && geminiToken.isValid && (
              <span className="sq-status-pill sq-status-pill--active">
                ✓ Validated
                {!geminiToken.hideTimer &&
                  ` · Expires in ${formatCountdown(geminiToken.remainingSeconds)}`}
              </span>
            )}
            {!geminiToken.hasSecret && geminiToken.wasAutoCleared && (
              <span className="sq-status-pill sq-status-pill--cleared">
                Token cleared
              </span>
            )}
          </div>
        </div>

        <form className="sq-settings-field" onSubmit={handleApply}>
          <div
            className="sq-quick-add-row"
            style={{ alignItems: 'center', flexWrap: 'nowrap' }}
          >
            <input
              id="sq-gemini-token"
              type={showToken ? 'text' : 'password'}
              autoComplete="off"
              spellCheck={false}
              className="sq-input"
              placeholder="Paste Gemini API token…"
              aria-label="Gemini API Token"
              value={tokenDraft}
              onChange={(e) => setTokenDraft(e.target.value)}
            />

            <button
              type="button"
              className="sq-icon-action-btn"
              title={showToken ? 'Hide token' : 'Show token'}
              aria-label={showToken ? 'Hide token' : 'Show token'}
              onClick={() => setShowToken((prev) => !prev)}
            >
              {showToken ? (
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                  <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                  <line x1="1" y1="1" x2="23" y2="23" />
                </svg>
              ) : (
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
              )}
            </button>

            <button
              type="button"
              className="sq-icon-action-btn sq-icon-action-btn--danger"
              title="Clear token now"
              aria-label="Clear token now"
              disabled={!geminiToken.hasSecret && !tokenDraft}
              onClick={handleClearClick}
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
                aria-hidden="true"
              >
                <polyline points="3 6 5 6 21 6" />
                <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                <path d="M10 11v6" />
                <path d="M14 11v6" />
                <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
              </svg>
            </button>

            <input
              id="sq-gemini-ttl"
              type="number"
              min={1}
              max={1440}
              className="sq-input"
              style={{ width: '98px', minWidth: '98px', flex: '0 0 auto' }}
              placeholder="Expires in"
              title="Auto-clear timer (minutes)"
              aria-label="Auto-clear timer in minutes"
              value={ttlDraft}
              onChange={(e) => setTtlDraft(e.target.value)}
            />

            {geminiToken.hasSecret && geminiToken.isValid && (
              <button
                type="button"
                className={`sq-icon-action-btn ${geminiToken.hideTimer ? 'sq-icon-btn--active' : ''}`}
                title={geminiToken.hideTimer ? 'Show countdown timer' : 'Hide countdown timer'}
                aria-label={geminiToken.hideTimer ? 'Show countdown timer' : 'Hide countdown timer'}
                aria-pressed={geminiToken.hideTimer}
                onClick={() => geminiToken.setHideTimer(!geminiToken.hideTimer)}
              >
                {geminiToken.hideTimer ? (
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                    <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                    <line x1="1" y1="1" x2="23" y2="23" />
                  </svg>
                ) : (
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <circle cx="12" cy="12" r="9" />
                    <polyline points="12 7 12 12 15 14" />
                  </svg>
                )}
              </button>
            )}

            <select
              className="sq-input"
              style={{ width: '150px', minWidth: '130px', flex: '0 0 auto' }}
              title="Default Gemini model"
              aria-label="Default Gemini model"
              value={geminiToken.modelId}
              onChange={(e) => {
                const next = e.target.value as GeminiModelId;
                geminiToken.setModelId(next);
                if (next === 'gemini-4-carbon') {
                  notifications.notify({
                    level: 'warning',
                    title: 'Paid-Tier Model Selected',
                    message:
                      'gemini-4-carbon is a paid-tier deep-reasoning model and may incur higher API costs.',
                  });
                }
              }}
            >
              {GEMINI_MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>

            <button
              type="submit"
              className="sq-secondary-btn"
              disabled={geminiToken.validating}
            >
              {geminiToken.validating ? 'Validating…' : 'Apply'}
            </button>
          </div>

          {geminiToken.modelId === 'gemini-4-carbon' && (
            <div className="sq-shortcut-warning" role="alert">
              <span>
                <strong>Warning:</strong> <code>gemini-4-carbon</code> is a
                paid-tier deep-reasoning model and may incur higher API usage
                costs.
              </span>
            </div>
          )}

          {geminiToken.validationError && (
            <div className="sq-banner-error" style={{ marginTop: '8px' }}>
              {geminiToken.validationError}
            </div>
          )}
        </form>
      </section>

      <KeyboardShortcutsSection shortcuts={shortcuts} />

      <ExportSection nodes={treeNodes} notifications={notifications} />

      <div
        className="sq-tabular"
        style={{
          marginTop: '12px',
          fontSize: '12px',
          color: 'var(--color-text-secondary)',
        }}
      >
        Version {__APP_VERSION__}
      </div>
    </div>
  );
}
