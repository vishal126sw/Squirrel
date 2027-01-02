import { useEffect, useRef, useState } from 'react';
import type { RestoreTrashTarget, TrashItem } from '@squirrel/core';
import type { UseTrashResult } from '@squirrel/core/hooks';
import { copy } from '@squirrel/ui';
import { AcornIcon, NodeIcon } from './Icons';

export interface RecycleBinPopoverProps {
  trashState: UseTrashResult;
  onRestore: (targets: RestoreTrashTarget[], includeChildren: boolean) => Promise<void>;
  onDeleteTrash: (targets: RestoreTrashTarget[]) => Promise<void>;
  onEmptyTrash: () => Promise<void>;
}

export function RecycleBinPopover({
  trashState,
  onRestore,
  onDeleteTrash,
  onEmptyTrash,
}: RecycleBinPopoverProps) {
  const { items, loading, restoring, error, refresh } = trashState;
  const [open, setOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<{
    targets: RestoreTrashTarget[];
    label: string;
  } | null>(null);
  const [pendingChildPrompt, setPendingChildPrompt] = useState<{
    targets: RestoreTrashTarget[];
    childCount: number;
  } | null>(null);
  const anchorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) {
      setConfirmClearAll(false);
      setPendingDelete(null);
      setPendingChildPrompt(null);
      return;
    }
    void refresh();
    const handleOutside = (event: MouseEvent) => {
      if (anchorRef.current && !anchorRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open, refresh]);

  // Drop stale selections when items list changes.
  useEffect(() => {
    const activeSet = new Set(items.map((i) => i.id));
    setSelectedIds((prev) => {
      const next = new Set<string>();
      prev.forEach((id) => {
        if (activeSet.has(id)) next.add(id);
      });
      return next;
    });
  }, [items]);

  const toggleCheck = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const executeRestore = async (
    targets: RestoreTrashTarget[],
    includeChildren: boolean,
  ) => {
    setPendingChildPrompt(null);
    await onRestore(targets, includeChildren);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      targets.forEach((t) => next.delete(t.id));
      return next;
    });
  };

  const requestRestore = (targetItems: TrashItem[]) => {
    const targets: RestoreTrashTarget[] = targetItems.map((i) => ({
      entity_type: i.entity_type,
      id: i.id,
    }));
    if (targets.length === 0) return;

    const childCount = targetItems.reduce(
      (sum, item) => sum + (item.deleted_children_count || 0),
      0,
    );
    if (childCount > 0) {
      setConfirmClearAll(false);
      setPendingDelete(null);
      setPendingChildPrompt({ targets, childCount });
      return;
    }
    void executeRestore(targets, false);
  };

  const requestDelete = (targetItems: TrashItem[]) => {
    const targets: RestoreTrashTarget[] = targetItems.map((i) => ({
      entity_type: i.entity_type,
      id: i.id,
    }));
    if (targets.length === 0) return;
    setConfirmClearAll(false);
    setPendingChildPrompt(null);
    const label =
      targetItems.length === 1
        ? `"${targetItems[0].name}"`
        : `${targetItems.length} selected items`;
    setPendingDelete({ targets, label });
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    const { targets } = pendingDelete;
    setPendingDelete(null);
    await onDeleteTrash(targets);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      targets.forEach((t) => next.delete(t.id));
      return next;
    });
  };

  const handleRestoreSelected = () => {
    const selectedItems = items.filter((i) => selectedIds.has(i.id));
    requestRestore(selectedItems);
  };

  const handleDeleteSelected = () => {
    const selectedItems = items.filter((i) => selectedIds.has(i.id));
    requestDelete(selectedItems);
  };

  const handleConfirmClearAll = async () => {
    setConfirmClearAll(false);
    setPendingDelete(null);
    setPendingChildPrompt(null);
    setSelectedIds(new Set());
    await onEmptyTrash();
  };

  const count = items.length;
  const binStateClass =
    count === 0
      ? 'sq-bin-btn--empty'
      : count < 5
        ? 'sq-bin-btn--has-items'
        : 'sq-bin-btn--full';

  return (
    <div className="sq-bin-anchor" ref={anchorRef}>
      <button
        type="button"
        className={`sq-bin-btn ${binStateClass} ${open ? 'sq-bin-btn--active' : ''}`}
        title={copy.nav.recycleBin}
        aria-label={copy.nav.recycleBin}
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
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
        {count > 0 && (
          <span className="sq-bin-badge" aria-label={`${count} deleted items`}>
            {count > 99 ? '99+' : count}
          </span>
        )}
      </button>

      {open && (
        <div
          className="sq-bin-popover"
          role="dialog"
          aria-label={copy.nav.recycleBin}
        >
          <div className="sq-bin-header">
            <span className="sq-bin-title">{copy.nav.recycleBin}</span>
            <div className="sq-bin-header-actions">
              {selectedIds.size > 0 && (
                <>
                  <button
                    type="button"
                    className="sq-btn sq-btn-primary sq-btn-xs sq-bin-icon-action"
                    disabled={restoring}
                    title={`${copy.actions.undoSelected} (${selectedIds.size})`}
                    aria-label={`${copy.actions.undoSelected} (${selectedIds.size})`}
                    onClick={handleRestoreSelected}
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
                      <path d="M9 14 4 9l5-5" />
                      <path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5v0a5.5 5.5 0 0 1-5.5 5.5H11" />
                    </svg>
                    <span>({selectedIds.size})</span>
                  </button>
                  <button
                    type="button"
                    className="sq-btn sq-btn-danger sq-btn-xs sq-bin-icon-action"
                    disabled={restoring}
                    title={`Delete selected (${selectedIds.size})`}
                    aria-label={`Delete selected (${selectedIds.size})`}
                    onClick={handleDeleteSelected}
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
                      <path d="M3 6h18" />
                      <path d="M8 6V4a1.5 1.5 0 0 1 1.5-1.5h5A1.5 1.5 0 0 1 16 4v2" />
                      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                    </svg>
                    <span>({selectedIds.size})</span>
                  </button>
                </>
              )}
              {items.length > 0 && (
                <button
                  type="button"
                  className="sq-btn sq-btn-danger sq-btn-xs"
                  disabled={restoring}
                  onClick={() => {
                    setPendingChildPrompt(null);
                    setPendingDelete(null);
                    setConfirmClearAll(true);
                  }}
                >
                  Clear All
                </button>
              )}
              <button
                type="button"
                className="sq-icon-btn"
                aria-label="Close recycle bin"
                onClick={() => setOpen(false)}
              >
                ✕
              </button>
            </div>
          </div>

          {error && <div className="sq-bin-error">{error}</div>}

          {confirmClearAll && (
            <div className="sq-bin-warning" role="alert">
              <div className="sq-bin-warning-text">
                <strong>Warning:</strong> Permanently delete all {items.length}{' '}
                item{items.length === 1 ? '' : 's'} in the Recycle Bin? This
                cannot be undone.
              </div>
              <div className="sq-bin-warning-actions">
                <button
                  type="button"
                  className="sq-btn sq-btn-ghost sq-btn-xs"
                  disabled={restoring}
                  onClick={() => setConfirmClearAll(false)}
                >
                  {copy.actions.cancel}
                </button>
                <button
                  type="button"
                  className="sq-btn sq-btn-danger sq-btn-xs"
                  disabled={restoring}
                  onClick={() => void handleConfirmClearAll()}
                >
                  Clear Everything
                </button>
              </div>
            </div>
          )}

          {pendingDelete && (
            <div className="sq-bin-warning" role="alert">
              <div className="sq-bin-warning-text">
                <strong>Warning:</strong> Permanently delete {pendingDelete.label}?
                This cannot be undone.
              </div>
              <div className="sq-bin-warning-actions">
                <button
                  type="button"
                  className="sq-btn sq-btn-ghost sq-btn-xs"
                  disabled={restoring}
                  onClick={() => setPendingDelete(null)}
                >
                  {copy.actions.cancel}
                </button>
                <button
                  type="button"
                  className="sq-btn sq-btn-danger sq-btn-xs"
                  disabled={restoring}
                  onClick={() => void handleConfirmDelete()}
                >
                  Delete Permanently
                </button>
              </div>
            </div>
          )}

          {pendingChildPrompt && (
            <div className="sq-bin-prompt" role="alertdialog" aria-label="Restore child items">
              <div className="sq-bin-warning-text">
                This {copy.entities.folder} has{' '}
                <strong>{pendingChildPrompt.childCount}</strong> deleted child{' '}
                {pendingChildPrompt.childCount === 1
                  ? 'resource (Sub-stash or Collection)'
                  : 'resources (Sub-stashes / Collections)'}
                . Restore them too?
              </div>
              <div className="sq-bin-warning-actions">
                <button
                  type="button"
                  className="sq-btn sq-btn-primary sq-btn-xs"
                  disabled={restoring}
                  onClick={() =>
                    void executeRestore(pendingChildPrompt.targets, true)
                  }
                >
                  Restore with children
                </button>
                <button
                  type="button"
                  className="sq-btn sq-btn-ghost sq-btn-xs"
                  disabled={restoring}
                  onClick={() =>
                    void executeRestore(pendingChildPrompt.targets, false)
                  }
                >
                  Parent only
                </button>
                <button
                  type="button"
                  className="sq-btn sq-btn-ghost sq-btn-xs"
                  disabled={restoring}
                  onClick={() => setPendingChildPrompt(null)}
                >
                  {copy.actions.cancel}
                </button>
              </div>
            </div>
          )}

          <div className="sq-bin-list">
            {loading && items.length === 0 ? (
              <div className="sq-bin-empty">Loading…</div>
            ) : items.length === 0 ? (
              <div className="sq-bin-empty">{copy.empty.recycleBin}</div>
            ) : (
              items.map((item) => {
                const checked = selectedIds.has(item.id);
                return (
                  <div key={item.id} className="sq-bin-row">
                    <label className="sq-bin-check-label">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCheck(item.id)}
                      />
                      <span className="sq-bin-node-icon" aria-hidden="true">
                        {item.entity_type === 'acorn' ? (
                          <AcornIcon size={14} />
                        ) : (
                          <NodeIcon
                            itemType={item.entity_type === 'stash' ? 'folder' : 'list'}
                            iconToken={item.icon_token}
                            size={14}
                          />
                        )}
                      </span>
                      <span className="sq-bin-item-meta">
                        <span className="sq-bin-item-name">{item.name}</span>
                        <span className="sq-bin-item-type">
                          {item.entity_type === 'stash'
                            ? copy.entities.folder
                            : item.entity_type === 'collection'
                              ? copy.entities.list
                              : copy.entities.item}
                          {item.deleted_children_count > 0
                            ? ` · ${item.deleted_children_count} child`
                            : ''}
                        </span>
                      </span>
                    </label>
                    <div className="sq-bin-row-actions">
                      <button
                        type="button"
                        className="sq-icon-btn"
                        disabled={restoring}
                        title={copy.actions.undo}
                        aria-label={`Undo ${item.name}`}
                        onClick={() => requestRestore([item])}
                      >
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
                          <path d="M9 14 4 9l5-5" />
                          <path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5v0a5.5 5.5 0 0 1-5.5 5.5H11" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        className="sq-icon-btn sq-icon-btn--danger"
                        disabled={restoring}
                        title="Delete permanently"
                        aria-label={`Delete ${item.name} permanently`}
                        onClick={() => requestDelete([item])}
                      >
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
                          <path d="M3 6h18" />
                          <path d="M8 6V4a1.5 1.5 0 0 1 1.5-1.5h5A1.5 1.5 0 0 1 16 4v2" />
                          <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                          <path d="M10 11v6" />
                          <path d="M14 11v6" />
                        </svg>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
