import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { FolderTreeNode } from '@squirrel/core';
import {
  ASK_ALLOWED_ACTIONS,
  GEMINI_MODELS,
  type AskActionPreview,
  type AskCitation,
  type AskScope,
  type GeminiModelId,
  type UseAskBurrowResult,
  type UseEphemeralSecretResult,
} from '@squirrel/core/hooks';
import { copy } from '@squirrel/ui';
import { AcornIcon, NodeIcon } from './Icons';

export interface AskModalProps {
  open: boolean;
  activeNode: FolderTreeNode | null;
  geminiToken: UseEphemeralSecretResult;
  askState: UseAskBurrowResult;
  onClose: () => void;
  onOpenSettings?: () => void;
  onNavigateCitation: (citation: AskCitation) => void;
  onHoverCitation?: (citation: AskCitation | null) => void;
}

function getStarterPrompts(scope: AskScope): string[] {
  if (scope === 'collection') {
    return [
      'Summarize this Collection',
      'Find Acorns missing Traits',
      'Add a Priority Trait to this Collection',
      'Move duplicate Acorns to Recycle Bin',
    ];
  }
  if (scope === 'stash') {
    return [
      'Summarize this Stash',
      'Suggest a cleaner Sub-stash structure',
      'Find Acorns missing Traits in this Stash',
      'Create a new Collection in this Stash',
    ];
  }
  return [
    'Summarize my saved Acorns',
    'Find Acorns missing Traits',
    'Create a Reading List Stash',
    'Organize unfiled Acorns into Collections',
  ];
}

function formatMinutesLeft(seconds: number): string {
  if (seconds <= 0) return '0m left';
  const mins = Math.ceil(seconds / 60);
  return `${mins}m left`;
}

function ActionPreviewCard({
  messageId,
  preview,
  onConfirm,
  onCancel,
  onUndo,
}: {
  messageId: string;
  preview: AskActionPreview;
  onConfirm: (id: string) => void;
  onCancel: (id: string) => void;
  onUndo: (id: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const items = preview.affectedItems;
  const visibleItems = expanded ? items : items.slice(0, 4);
  const hasMore = items.length > 4;
  const errorMsg = preview.validationError ?? preview.executionError;

  return (
    <div className="sq-ask-action-card">
      <div className="sq-ask-action-summary">{preview.summary}</div>

      {preview.inheritanceNote && (
        <div className="sq-ask-action-note">{preview.inheritanceNote}</div>
      )}

      {items.length > 0 && (
        <div className="sq-ask-action-items">
          {visibleItems.map((it, i) => (
            <div key={`${messageId}-act-${it.id}-${i}`} className="sq-ask-action-item">
              <span className="sq-ask-action-item-label">{it.label}</span>
              <span className="sq-ask-action-item-detail">{it.detail}</span>
            </div>
          ))}
          {hasMore && (
            <button
              type="button"
              className="sq-ask-action-toggle"
              onClick={() => setExpanded((prev) => !prev)}
            >
              {expanded ? 'Show less' : `Show all ${items.length} items`}
            </button>
          )}
        </div>
      )}

      {errorMsg && <div className="sq-ask-action-error">{errorMsg}</div>}

      <div className="sq-ask-action-footer">
        {preview.status === 'pending' && (
          <>
            <button
              type="button"
              className="sq-secondary-btn sq-btn-xs"
              onClick={() => onCancel(messageId)}
            >
              {copy.actions.cancel}
            </button>
            <button
              type="button"
              className="sq-primary-btn sq-btn-xs"
              disabled={Boolean(preview.validationError)}
              onClick={() => onConfirm(messageId)}
            >
              Confirm
            </button>
          </>
        )}
        {preview.status === 'executing' && (
          <span className="sq-ask-action-status">Applying…</span>
        )}
        {preview.status === 'done' && (
          <>
            <span className="sq-ask-action-done">Done</span>
            <button
              type="button"
              className="sq-secondary-btn sq-btn-xs"
              onClick={() => onUndo(messageId)}
            >
              {copy.actions.undo}
            </button>
          </>
        )}
        {preview.status === 'cancelled' && (
          <span className="sq-ask-action-status">Cancelled</span>
        )}
        {preview.status === 'undone' && (
          <span className="sq-ask-action-status">Undone</span>
        )}
      </div>
    </div>
  );
}

export function AskModal({
  open,
  activeNode,
  geminiToken,
  askState,
  onClose,
  onOpenSettings,
  onNavigateCitation,
  onHoverCitation,
}: AskModalProps) {
  const defaultScope: AskScope =
    activeNode?.item_type === 'list'
      ? 'collection'
      : activeNode?.item_type === 'folder'
        ? 'stash'
        : 'all';

  const [scope, setScope] = useState<AskScope>(defaultScope);
  const [prompt, setPrompt] = useState<string>('');
  const [infoOpen, setInfoOpen] = useState<boolean>(false);
  const [copiedPrompt, setCopiedPrompt] = useState<boolean>(false);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const infoRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    setScope(defaultScope);
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 15);
    return () => window.clearTimeout(timer);
  }, [open, defaultScope]);

  useEffect(() => {
    if (!open) {
      setInfoOpen(false);
      return;
    }
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (infoOpen) {
          event.stopPropagation();
          setInfoOpen(false);
        } else {
          onCloseRef.current();
        }
      }
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [open, infoOpen]);

  useEffect(() => {
    if (!infoOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (infoRef.current && !infoRef.current.contains(event.target as Node)) {
        setInfoOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [infoOpen]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 280)}px`;
  }, [prompt]);

  if (!open) return null;

  const hasValidToken = geminiToken.hasSecret && geminiToken.isValid;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!prompt.trim() || askState.asking || !hasValidToken) return;
    const q = prompt;
    setPrompt('');
    void askState.ask(q, scope);
  };

  return (
    <div
      className="sq-cmd-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Ask Squirrel"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="sq-ask-modal">
        <div className="sq-ask-header">
          <div className="sq-ask-header-top">
            <div className="sq-ask-title-wrap">
              <AcornIcon size={16} />
              <span className="sq-ask-title">{copy.nav.ask}</span>
              <div className="sq-info-anchor" ref={infoRef}>
                <button
                  type="button"
                  className={`sq-info-btn ${infoOpen ? 'sq-icon-btn--active' : ''}`}
                  title="Permitted Ask actions"
                  aria-label="Permitted Ask actions"
                  aria-expanded={infoOpen}
                  onClick={() => setInfoOpen((prev) => !prev)}
                >
                  <svg
                    width="13"
                    height="13"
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
                  <div
                    className="sq-ask-info-popover"
                    role="dialog"
                    aria-label="Permitted Ask actions"
                  >
                    <div className="sq-ask-info-title">Permitted Actions</div>
                    <ul className="sq-ask-info-list">
                      {ASK_ALLOWED_ACTIONS.map((item) => (
                        <li key={item.type}>{item.label}</li>
                      ))}
                    </ul>
                    <div className="sq-ask-info-note">
                      All changes require preview confirmation and respect your active scope. Chat stays in memory across closes until you click New chat or your token clears.
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="sq-ask-meta">
              <select
                className="sq-ask-model-select"
                aria-label="Gemini model"
                value={geminiToken.modelId}
                onChange={(e) =>
                  geminiToken.setModelId(e.target.value as GeminiModelId)
                }
              >
                {GEMINI_MODELS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>

              {hasValidToken && !geminiToken.hideTimer && (
                <span className="sq-ask-timer sq-tabular">
                  {formatMinutesLeft(geminiToken.remainingSeconds)}
                </span>
              )}

              {hasValidToken && (
                <button
                  type="button"
                  className="sq-icon-btn"
                  title={geminiToken.hideTimer ? 'Show timer' : 'Hide timer'}
                  aria-label={geminiToken.hideTimer ? 'Show timer' : 'Hide timer'}
                  onClick={() => geminiToken.setHideTimer(!geminiToken.hideTimer)}
                >
                  <svg
                    width="13"
                    height="13"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                </button>
              )}

              {askState.messages.length > 0 && (
                <button
                  type="button"
                  className="sq-btn sq-btn-ghost sq-btn-xs"
                  disabled={askState.asking}
                  onClick={() => askState.clearMessages()}
                >
                  New chat
                </button>
              )}

              {hasValidToken && (
                <button
                  type="button"
                  className="sq-ask-clear-link"
                  onClick={() => geminiToken.clearNow()}
                >
                  Clear Token
                </button>
              )}

              <button
                type="button"
                className="sq-icon-btn"
                aria-label="Close Ask"
                onClick={onClose}
              >
                ✕
              </button>
            </div>
          </div>

          <div className="sq-ask-scopes" role="group" aria-label="Ask scope">
            {activeNode?.item_type === 'list' && (
              <button
                type="button"
                className={`sq-ask-scope-pill ${scope === 'collection' ? 'sq-ask-scope-pill--active' : ''}`}
                aria-pressed={scope === 'collection'}
                onClick={() => setScope('collection')}
              >
                This {copy.entities.list}
              </button>
            )}
            {activeNode?.item_type === 'folder' && (
              <button
                type="button"
                className={`sq-ask-scope-pill ${scope === 'stash' ? 'sq-ask-scope-pill--active' : ''}`}
                aria-pressed={scope === 'stash'}
                onClick={() => setScope('stash')}
              >
                This {copy.entities.folder}
              </button>
            )}
            <button
              type="button"
              className={`sq-ask-scope-pill ${scope === 'all' ? 'sq-ask-scope-pill--active' : ''}`}
              aria-pressed={scope === 'all'}
              onClick={() => setScope('all')}
            >
              Whole {copy.brand.workspace}
            </button>
          </div>

          {geminiToken.modelId === 'gemini-4-carbon' && (
            <div
              className="sq-shortcut-warning"
              style={{ marginTop: '4px' }}
              role="alert"
            >
              <span>
                <strong>Warning:</strong> <code>gemini-4-carbon</code> is a
                paid-tier deep-reasoning model and may incur higher API usage
                costs.
              </span>
            </div>
          )}
        </div>

        <div className="sq-ask-body">
          {!hasValidToken ? (
            <div className="sq-ask-expired">
              <div>
                Token cleared — add a new Gemini token in Settings to keep asking.
              </div>
              {onOpenSettings && (
                <button
                  type="button"
                  className="sq-primary-btn sq-btn-xs"
                  style={{ marginTop: '12px' }}
                  onClick={() => {
                    onClose();
                    onOpenSettings();
                  }}
                >
                  Open {copy.nav.settings}
                </button>
              )}
            </div>
          ) : askState.messages.length === 0 ? (
            <div className="sq-ask-empty">
              <p className="sq-ask-empty-title">
                Ask questions or request confirmed changes across your saved{' '}
                {copy.entities.itemPlural}.
              </p>
              <div className="sq-ask-starters">
                {getStarterPrompts(scope).map((starter) => (
                  <button
                    key={starter}
                    type="button"
                    className="sq-ask-starter-chip"
                    disabled={askState.asking}
                    onClick={() => void askState.ask(starter, scope)}
                  >
                    {starter}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="sq-ask-messages">
              {askState.messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`sq-ask-msg sq-ask-msg--${msg.role}`}
                >
                  {msg.error ? (
                    <div
                      className={
                        msg.isBusyError ? 'sq-shortcut-warning' : 'sq-cmd-error'
                      }
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '10px',
                      }}
                    >
                      <span>{msg.error}</span>
                      {msg.retryPrompt && (
                        <button
                          type="button"
                          className="sq-secondary-btn sq-btn-xs"
                          disabled={askState.asking}
                          onClick={() => void askState.retryMessage(msg.id)}
                        >
                          Retry
                        </button>
                      )}
                    </div>
                  ) : (
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '6px' }}>
                      <div className="sq-ask-msg-text" style={{ flex: 1 }}>
                        {msg.text}
                      </div>
                      {msg.role === 'user' && (
                        <button
                          type="button"
                          className="sq-icon-btn"
                          style={{ flexShrink: 0, opacity: 0.7 }}
                          title={copiedMsgId === msg.id ? 'Copied!' : 'Copy message'}
                          aria-label={copiedMsgId === msg.id ? 'Copied!' : 'Copy message'}
                          onClick={() => {
                            void navigator.clipboard.writeText(msg.text).then(() => {
                              setCopiedMsgId(msg.id);
                              window.setTimeout(() => setCopiedMsgId(null), 1400);
                            });
                          }}
                        >
                          {copiedMsgId === msg.id ? (
                            '✓'
                          ) : (
                            <svg
                              width="12"
                              height="12"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.9"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <rect x="9" y="9" width="13" height="13" rx="2" />
                              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                            </svg>
                          )}
                        </button>
                      )}
                    </div>
                  )}
                  {msg.actionPreview && (
                    <ActionPreviewCard
                      messageId={msg.id}
                      preview={msg.actionPreview}
                      onConfirm={(id) => void askState.confirmAction(id)}
                      onCancel={(id) => askState.cancelAction(id)}
                      onUndo={(id) => void askState.undoAction(id)}
                    />
                  )}
                  {msg.citations && msg.citations.length > 0 && (
                    <div className="sq-ask-citations">
                      {msg.citations.map((cit, idx) => (
                        <button
                          key={`${msg.id}-cit-${idx}`}
                          type="button"
                          className="sq-ask-citation-chip"
                          title={cit.reason}
                          onMouseEnter={() => onHoverCitation?.(cit)}
                          onMouseLeave={() => onHoverCitation?.(null)}
                          onClick={() => {
                            onHoverCitation?.(null);
                            onNavigateCitation(cit);
                            onClose();
                          }}
                        >
                          <span className="sq-ask-citation-icon" aria-hidden="true">
                            {cit.entity_type === 'acorn' ? (
                              <AcornIcon size={12} />
                            ) : (
                              <NodeIcon
                                itemType={
                                  cit.entity_type === 'stash' ? 'folder' : 'list'
                                }
                                size={12}
                              />
                            )}
                          </span>
                          <span>{cit.label}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
              {askState.asking && (
                <div className="sq-ask-thinking">Thinking…</div>
              )}
            </div>
          )}
        </div>

        <form className="sq-ask-input-row" onSubmit={handleSubmit}>
          <textarea
            ref={inputRef}
            rows={1}
            className="sq-cmd-input sq-ask-textarea"
            placeholder={
              hasValidToken
                ? `Ask about ${
                    scope === 'collection'
                      ? `this ${copy.entities.list.toLowerCase()}`
                      : scope === 'stash'
                        ? `this ${copy.entities.folder.toLowerCase()}`
                        : `your ${copy.brand.workspace.toLowerCase()}`
                  }…`
                : 'Token cleared — add a new Gemini token in Settings'
            }
            disabled={!hasValidToken || askState.asking}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                if (prompt.trim() && !askState.asking && hasValidToken) {
                  const q = prompt;
                  setPrompt('');
                  void askState.ask(q, scope);
                }
              }
            }}
          />
          <button
            type="button"
            className="sq-icon-btn"
            title={copiedPrompt ? 'Copied!' : 'Copy query'}
            aria-label={copiedPrompt ? 'Copied!' : 'Copy query'}
            disabled={!prompt.trim()}
            onClick={() => {
              if (!prompt.trim()) return;
              void navigator.clipboard.writeText(prompt).then(() => {
                setCopiedPrompt(true);
                window.setTimeout(() => setCopiedPrompt(false), 1400);
              });
            }}
          >
            {copiedPrompt ? (
              '✓'
            ) : (
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="9" y="9" width="13" height="13" rx="2" />
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
              </svg>
            )}
          </button>
          <button
            type="submit"
            className="sq-btn sq-btn-primary sq-btn-xs"
            disabled={!hasValidToken || askState.asking || !prompt.trim()}
          >
            {askState.asking ? 'Asking…' : copy.nav.ask}
          </button>
        </form>
      </div>
    </div>
  );
}
