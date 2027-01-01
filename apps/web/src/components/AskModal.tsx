import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { FolderTreeNode } from '@squirrel/core';
import {
  GEMINI_MODELS,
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
  onNavigateCitation: (citation: AskCitation) => void;
}

const STARTER_PROMPTS = [
  'Summarize this Collection',
  'Find Acorns missing Traits',
  'Suggest how to organize this Stash',
] as const;

function formatMinutesLeft(seconds: number): string {
  if (seconds <= 0) return '0m left';
  const mins = Math.ceil(seconds / 60);
  return `${mins}m left`;
}

export function AskModal({
  open,
  activeNode,
  geminiToken,
  askState,
  onClose,
  onNavigateCitation,
}: AskModalProps) {
  const defaultScope: AskScope =
    activeNode?.item_type === 'list'
      ? 'collection'
      : activeNode?.item_type === 'folder'
        ? 'stash'
        : 'all';

  const [scope, setScope] = useState<AskScope>(defaultScope);
  const [prompt, setPrompt] = useState<string>('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setScope(defaultScope);
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 15);
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleEsc);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open, defaultScope, onClose]);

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
        </div>

        <div className="sq-ask-body">
          {!hasValidToken ? (
            <div className="sq-ask-expired">
              Token cleared — add a new Gemini token in Settings to keep asking.
            </div>
          ) : askState.messages.length === 0 ? (
            <div className="sq-ask-empty">
              <p className="sq-ask-empty-title">
                Read-only insights across your saved {copy.entities.itemPlural}.
              </p>
              <div className="sq-ask-starters">
                {STARTER_PROMPTS.map((starter) => (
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
                    <div className="sq-cmd-error">{msg.error}</div>
                  ) : (
                    <div className="sq-ask-msg-text">{msg.text}</div>
                  )}
                  {msg.citations && msg.citations.length > 0 && (
                    <div className="sq-ask-citations">
                      {msg.citations.map((cit, idx) => (
                        <button
                          key={`${msg.id}-cit-${idx}`}
                          type="button"
                          className="sq-ask-citation-chip"
                          title={cit.reason}
                          onClick={() => {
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
          <input
            ref={inputRef}
            type="text"
            className="sq-cmd-input"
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
          />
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
