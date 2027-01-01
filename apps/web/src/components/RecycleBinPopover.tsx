import { useEffect, useRef, useState } from 'react';
import type { RestoreTrashTarget } from '@squirrel/core';
import type { UseTrashResult } from '@squirrel/core/hooks';
import { copy } from '@squirrel/ui';
import { NodeIcon } from './Icons';

export interface RecycleBinPopoverProps {
  trashState: UseTrashResult;
  onRestore: (targets: RestoreTrashTarget[]) => Promise<void>;
}

export function RecycleBinPopover({
  trashState,
  onRestore,
}: RecycleBinPopoverProps) {
  const { items, loading, restoring, error, refresh } = trashState;
  const [open, setOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const anchorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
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

  const handleRestoreSelected = async () => {
    const targets: RestoreTrashTarget[] = items
      .filter((i) => selectedIds.has(i.id))
      .map((i) => ({ entity_type: i.entity_type, id: i.id }));
    if (targets.length === 0) return;
    await onRestore(targets);
    setSelectedIds(new Set());
  };

  const handleRestoreSingle = async (target: RestoreTrashTarget) => {
    await onRestore([target]);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.delete(target.id);
      return next;
    });
  };

  const count = items.length;

  return (
    <div className="sq-bin-anchor" ref={anchorRef}>
      <button
        type="button"
        className={`sq-bin-btn ${open ? 'sq-bin-btn--active' : ''}`}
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
          aria-hidden="true"
        >
          <path d="M3 6h18" />
          <path d="M8 6V4a1.5 1.5 0 0 1 1.5-1.5h5A1.5 1.5 0 0 1 16 4v2" />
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
                <button
                  type="button"
                  className="sq-btn sq-btn-primary sq-btn-xs"
                  disabled={restoring}
                  onClick={() => void handleRestoreSelected()}
                >
                  {copy.actions.undoSelected} ({selectedIds.size})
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
                        <NodeIcon
                          itemType={item.entity_type === 'stash' ? 'folder' : 'list'}
                          iconToken={item.icon_token}
                          size={14}
                        />
                      </span>
                      <span className="sq-bin-item-meta">
                        <span className="sq-bin-item-name">{item.name}</span>
                        <span className="sq-bin-item-type">
                          {item.entity_type === 'stash'
                            ? copy.entities.folder
                            : copy.entities.list}
                        </span>
                      </span>
                    </label>
                    <button
                      type="button"
                      className="sq-btn sq-btn-ghost sq-btn-xs"
                      disabled={restoring}
                      onClick={() =>
                        void handleRestoreSingle({
                          entity_type: item.entity_type,
                          id: item.id,
                        })
                      }
                    >
                      {copy.actions.undo}
                    </button>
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
