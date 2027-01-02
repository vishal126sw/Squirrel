import { useEffect, useState } from 'react';
import type {
  DeadLinkHit,
  DuplicateGroup,
  SquirrelApiClient,
} from '@squirrel/core';

export type StashHealthTab = 'duplicates' | 'dead-links';

export interface StashHealthModalProps {
  open: boolean;
  initialTab: StashHealthTab;
  apiClient: SquirrelApiClient;
  onClose: () => void;
  onSoftDeleteItem: (itemId: string) => Promise<void>;
}

export function StashHealthModal({
  open,
  initialTab,
  apiClient,
  onClose,
  onSoftDeleteItem,
}: StashHealthModalProps) {
  const [tab, setTab] = useState<StashHealthTab>(initialTab);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [dupGroups, setDupGroups] = useState<DuplicateGroup[]>([]);
  const [selectedDupIds, setSelectedDupIds] = useState<Set<string>>(new Set());
  const [dismissedDupUrls, setDismissedDupUrls] = useState<Set<string>>(new Set());

  const [deadHits, setDeadHits] = useState<DeadLinkHit[]>([]);
  const [deadChecked, setDeadChecked] = useState<number>(0);
  const [deadTruncated, setDeadTruncated] = useState<boolean>(false);
  const [deadScannedOnce, setDeadScannedOnce] = useState<boolean>(false);
  const [dismissedDeadIds, setDismissedDeadIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    setError(null);
    if (initialTab === 'duplicates') {
      void loadDuplicates();
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [open, onClose]);

  const loadDuplicates = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.find_duplicate_items();
      setDupGroups(res.groups);
      setSelectedDupIds(new Set());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to check duplicates.');
    } finally {
      setLoading(false);
    }
  };

  const runDeadLinkScan = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.scan_dead_links();
      setDeadHits(res.dead_links);
      setDeadChecked(res.checked_count);
      setDeadTruncated(res.truncated);
      setDeadScannedOnce(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Dead-link scan failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteOne = async (id: string) => {
    await onSoftDeleteItem(id);
    if (tab === 'duplicates') {
      await loadDuplicates();
    } else {
      setDeadHits((prev) => prev.filter((h) => h.id !== id));
    }
  };

  const handleDeleteSelectedDups = async () => {
    const ids = Array.from(selectedDupIds);
    for (const id of ids) {
      await onSoftDeleteItem(id);
    }
    setSelectedDupIds(new Set());
    await loadDuplicates();
  };

  if (!open) return null;

  const visibleDupGroups = dupGroups.filter(
    (g) => !dismissedDupUrls.has(g.normalized_url),
  );
  const visibleDeadHits = deadHits.filter((h) => !dismissedDeadIds.has(h.id));

  return (
    <div
      className="sq-cmd-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Stash Health and Cleanup"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="sq-health-modal">
        <div className="sq-ask-header">
          <div className="sq-ask-header-top">
            <span className="sq-ask-title">Stash Health / Cleanup</span>
            <button
              type="button"
              className="sq-icon-btn"
              aria-label="Close Stash Health"
              onClick={onClose}
            >
              ✕
            </button>
          </div>
          <div className="sq-ask-scopes" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'duplicates'}
              className={`sq-ask-scope-pill ${tab === 'duplicates' ? 'sq-ask-scope-pill--active' : ''}`}
              onClick={() => {
                setTab('duplicates');
                void loadDuplicates();
              }}
            >
              Duplicates ({visibleDupGroups.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'dead-links'}
              className={`sq-ask-scope-pill ${tab === 'dead-links' ? 'sq-ask-scope-pill--active' : ''}`}
              onClick={() => setTab('dead-links')}
            >
              Dead / Unreachable Links
            </button>
          </div>
        </div>

        <div className="sq-ask-body">
          {error && <div className="sq-cmd-error">{error}</div>}

          {tab === 'duplicates' && (
            <div className="sq-health-section">
              {selectedDupIds.size > 0 && (
                <div className="sq-health-bulk-bar">
                  <span>{selectedDupIds.size} selected</span>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      type="button"
                      className="sq-btn sq-btn-danger sq-btn-xs"
                      onClick={() => void handleDeleteSelectedDups()}
                    >
                      Move to Recycle Bin
                    </button>
                    <button
                      type="button"
                      className="sq-btn sq-btn-ghost sq-btn-xs"
                      onClick={() => setSelectedDupIds(new Set())}
                    >
                      Clear
                    </button>
                  </div>
                </div>
              )}

              {loading ? (
                <div className="sq-cmd-hint">Checking normalized URLs…</div>
              ) : visibleDupGroups.length === 0 ? (
                <div className="sq-cmd-hint">
                  No duplicate URLs found across your saved Acorns.
                </div>
              ) : (
                visibleDupGroups.map((group) => (
                  <div key={group.normalized_url} className="sq-health-group">
                    <div className="sq-health-group-header">
                      <div className="sq-health-url" title={group.normalized_url}>
                        {group.normalized_url}
                      </div>
                      <div className="sq-health-group-meta">
                        <span
                          className={`sq-health-scope-badge ${
                            group.scope === 'same_collection'
                              ? 'sq-health-scope-badge--same'
                              : 'sq-health-scope-badge--cross'
                          }`}
                        >
                          {group.scope === 'same_collection'
                            ? 'Same Stash/Collection'
                            : 'Across Different Stashes'}
                        </span>
                        <button
                          type="button"
                          className="sq-btn sq-btn-ghost sq-btn-xs"
                          onClick={() =>
                            setDismissedDupUrls((prev) => {
                              const next = new Set(prev);
                              next.add(group.normalized_url);
                              return next;
                            })
                          }
                        >
                          Dismiss
                        </button>
                      </div>
                    </div>

                    <div className="sq-health-copies">
                      {group.copies.map((copyItem) => (
                        <div key={copyItem.id} className="sq-health-copy-row">
                          <label className="sq-bin-check-label">
                            <input
                              type="checkbox"
                              checked={selectedDupIds.has(copyItem.id)}
                              onChange={() =>
                                setSelectedDupIds((prev) => {
                                  const next = new Set(prev);
                                  if (next.has(copyItem.id)) next.delete(copyItem.id);
                                  else next.add(copyItem.id);
                                  return next;
                                })
                              }
                            />
                            <span className="sq-bin-item-meta">
                              <span className="sq-bin-item-name">
                                {copyItem.title || copyItem.url}
                              </span>
                              <span className="sq-bin-item-type">
                                {copyItem.breadcrumbs.length > 0
                                  ? copyItem.breadcrumbs.map((b) => b.name).join(' / ')
                                  : 'Unfiled (Root)'}
                              </span>
                            </span>
                          </label>
                          <button
                            type="button"
                            className="sq-btn sq-btn-danger sq-btn-xs"
                            onClick={() => void handleDeleteOne(copyItem.id)}
                          >
                            Delete
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'dead-links' && (
            <div className="sq-health-section">
              <div className="sq-health-scan-bar">
                <span className="sq-bin-item-type">
                  On-demand check across all saved URLs in the app.
                  {deadScannedOnce
                    ? ` Checked ${deadChecked}${deadTruncated ? '+' : ''} links.`
                    : ''}
                </span>
                <button
                  type="button"
                  className="sq-btn sq-btn-primary sq-btn-xs"
                  disabled={loading}
                  onClick={() => void runDeadLinkScan()}
                >
                  {loading ? 'Scanning…' : deadScannedOnce ? 'Rescan' : 'Run Scan'}
                </button>
              </div>

              {!deadScannedOnce && !loading ? (
                <div className="sq-cmd-hint">
                  Click <strong>Run Scan</strong> to check for 404, 410, timeout, or unreachable links.
                </div>
              ) : visibleDeadHits.length === 0 && !loading ? (
                <div className="sq-cmd-hint">
                  All checked links responded cleanly.
                </div>
              ) : (
                visibleDeadHits.map((hit) => (
                  <div key={hit.id} className="sq-health-copy-row">
                    <div className="sq-bin-item-meta">
                      <span className="sq-bin-item-name">
                        {hit.title || hit.url}
                      </span>
                      <span className="sq-bin-item-type">
                        {hit.reason} ·{' '}
                        {hit.breadcrumbs.length > 0
                          ? hit.breadcrumbs.map((b) => b.name).join(' / ')
                          : 'Unfiled (Root)'}
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: '4px', flexShrink: 0 }}>
                      <button
                        type="button"
                        className="sq-btn sq-btn-ghost sq-btn-xs"
                        onClick={() =>
                          setDismissedDeadIds((prev) => {
                            const next = new Set(prev);
                            next.add(hit.id);
                            return next;
                          })
                        }
                      >
                        Dismiss
                      </button>
                      <button
                        type="button"
                        className="sq-btn sq-btn-danger sq-btn-xs"
                        onClick={() => void handleDeleteOne(hit.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
