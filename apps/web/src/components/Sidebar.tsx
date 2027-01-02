import { useEffect, useRef, useState, type DragEvent, type FormEvent } from 'react';
import type {
  CollectionNodeType,
  FolderTreeNode as TreeNode,
  RestoreTrashTarget,
} from '@squirrel/core';
import type { UseNotificationsResult, UseTrashResult } from '@squirrel/core/hooks';
import { copy, RunningSquirrelToggle } from '@squirrel/ui';
import { FolderTreeNode } from './FolderTreeNode';
import { AcornIcon, CrackedAcornIcon, DuplicateAcornsIcon } from './Icons';
import { NotificationPanel } from './NotificationPanel';
import { RecycleBinPopover } from './RecycleBinPopover';

export interface SidebarProps {
  collapsed: boolean;
  nodes: TreeNode[];
  selectedId: string | null;
  defaultNodeId: string | null;
  settingsOpen: boolean;
  loading: boolean;
  notificationsState: UseNotificationsResult;
  trashState: UseTrashResult;
  createTrigger?: {
    seq: number;
    parentId: string | null;
    itemType: CollectionNodeType;
  } | null;
  onConsumeCreateTrigger?: () => void;
  canDropOn: (draggedId: string, targetFolderId: string) => boolean;
  onToggleCollapse: () => void;
  onSelectAll: () => void;
  onSelectNode: (node: TreeNode) => void;
  onSetDefault: (id: string | null) => void;
  onOpenSettings: () => void;
  onOpenHealth: (tab: 'duplicates' | 'dead-links') => void;
  onCreateNode: (
    parentId: string | null,
    itemType: CollectionNodeType,
    name: string,
  ) => Promise<void>;
  onRenameNode: (id: string, name: string) => Promise<void>;
  onSetNodeIcon: (id: string, iconToken: string | null) => Promise<void>;
  onMoveNodes: (ids: string[], parentId: string | null) => Promise<void>;
  onDeleteNode: (id: string) => Promise<void>;
  onBulkDeleteNodes: (ids: string[]) => Promise<void>;
  onRestoreTrash: (targets: RestoreTrashTarget[], includeChildren: boolean) => Promise<void>;
  onDeleteTrash: (targets: RestoreTrashTarget[]) => Promise<void>;
  onEmptyTrash: () => Promise<void>;
}

export function Sidebar({
  collapsed,
  nodes,
  selectedId,
  defaultNodeId,
  settingsOpen,
  loading,
  notificationsState,
  trashState,
  createTrigger,
  onConsumeCreateTrigger,
  canDropOn,
  onToggleCollapse,
  onSelectAll,
  onSelectNode,
  onSetDefault,
  onOpenSettings,
  onOpenHealth,
  onCreateNode,
  onRenameNode,
  onSetNodeIcon,
  onMoveNodes,
  onDeleteNode,
  onBulkDeleteNodes,
  onRestoreTrash,
  onDeleteTrash,
  onEmptyTrash,
}: SidebarProps) {
  const [creatingRootType, setCreatingRootType] =
    useState<CollectionNodeType | null>(null);
  const [draftName, setDraftName] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [rootDropActive, setRootDropActive] = useState<boolean>(false);
  const [quickSelectMode, setQuickSelectMode] = useState<boolean>(false);
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
  const [bulkDeleting, setBulkDeleting] = useState<boolean>(false);
  const [healthOpen, setHealthOpen] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('squirrel.healthSectionOpen') === 'true';
    } catch {
      return false;
    }
  });
  const toggleHealthOpen = () => {
    setHealthOpen((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('squirrel.healthSectionOpen', String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };
  const rootFormRef = useRef<HTMLFormElement | null>(null);
  const [isToggling, setIsToggling] = useState<boolean>(false);
  const toggleTimerRef = useRef<number | null>(null);

  const handleSquirrelToggle = () => {
    setIsToggling(true);
    if (toggleTimerRef.current !== null) {
      window.clearTimeout(toggleTimerRef.current);
    }
    toggleTimerRef.current = window.setTimeout(() => {
      setIsToggling(false);
      toggleTimerRef.current = null;
    }, 420);
    onToggleCollapse();
  };

  useEffect(() => {
    return () => {
      if (toggleTimerRef.current !== null) {
        window.clearTimeout(toggleTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!createTrigger || createTrigger.parentId !== null) return;
    setCreatingRootType(createTrigger.itemType);
    setDraftName('');
    onConsumeCreateTrigger?.();
  }, [createTrigger, onConsumeCreateTrigger]);

  useEffect(() => {
    if (!creatingRootType) return;
    const handleOutside = (event: MouseEvent) => {
      if (rootFormRef.current && !rootFormRef.current.contains(event.target as Node)) {
        setCreatingRootType(null);
      }
    };
    const id = window.setTimeout(() => {
      window.addEventListener('mousedown', handleOutside);
    }, 0);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener('mousedown', handleOutside);
    };
  }, [creatingRootType]);

  const handleRootSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = draftName.trim();
    if (!trimmed || !creatingRootType) return;
    setSubmitting(true);
    try {
      await onCreateNode(null, creatingRootType, trimmed);
      setCreatingRootType(null);
      setDraftName('');
    } finally {
      setSubmitting(false);
    }
  };

  const toggleCheck = (id: string) => {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleBulkDelete = async () => {
    const ids = Array.from(checkedIds);
    if (ids.length === 0) return;
    setBulkDeleting(true);
    try {
      await onBulkDeleteNodes(ids);
      setCheckedIds(new Set());
      setQuickSelectMode(false);
    } finally {
      setBulkDeleting(false);
    }
  };

  const handleDropToTarget = async (
    draggedId: string,
    targetParentId: string | null,
  ) => {
    setDraggingId(null);
    setRootDropActive(false);
    const idsToMove =
      quickSelectMode && checkedIds.has(draggedId) && checkedIds.size > 0
        ? Array.from(checkedIds)
        : [draggedId];
    await onMoveNodes(idsToMove, targetParentId);
  };

  const handleRootDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (!draggingId) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    if (!rootDropActive) setRootDropActive(true);
  };

  const handleRootDrop = async (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setRootDropActive(false);
    const draggedId = draggingId ?? event.dataTransfer.getData('text/plain');
    if (!draggedId) return;
    await handleDropToTarget(draggedId, null);
  };

  return (
    <aside
      className={`sq-sidebar ${collapsed ? 'sq-sidebar--rail' : ''}`}
      aria-label={
        collapsed ? 'Collapsed sidebar icon rail' : `${copy.brand.workspace} sidebar`
      }
      onDoubleClick={collapsed ? handleSquirrelToggle : undefined}
    >
      <div className="sq-sidebar-header">
        <button
          type="button"
          className="sq-workspace-title"
          onClick={onSelectAll}
          title={`${copy.brand.name} — Home`}
          aria-label={`${copy.brand.name} — Home`}
          style={{
            cursor: 'pointer',
            border: 'none',
            background: 'transparent',
            padding: 0,
          }}
        >
          <span className="sq-workspace-dot">
            <AcornIcon size={14} />
          </span>
          {!collapsed && <span>{copy.brand.name}</span>}
        </button>
        <RunningSquirrelToggle
          collapsed={collapsed}
          isRunning={isToggling}
          onToggle={handleSquirrelToggle}
        />
      </div>

      {collapsed ? (
        <div className="sq-rail-top" style={{ flex: 1 }}>
          <button
            type="button"
            className={`sq-settings-btn ${!settingsOpen && selectedId === null ? 'sq-settings-btn--active' : ''}`}
            title={copy.nav.allSaved}
            aria-label={copy.nav.allSaved}
            onClick={onSelectAll}
          >
            <AcornIcon size={16} />
          </button>
        </div>
      ) : (
        <>

      <div className="sq-sidebar-actions">
        <button
          type="button"
          className="sq-subtle-btn"
          onClick={() => {
            setCreatingRootType('folder');
            setDraftName('');
          }}
        >
          {copy.actions.newFolder}
        </button>
        <button
          type="button"
          className="sq-subtle-btn"
          onClick={() => {
            setCreatingRootType('list');
            setDraftName('');
          }}
        >
          {copy.actions.newList}
        </button>
      </div>

      {creatingRootType && (
        <form ref={rootFormRef} className="sq-inline-form" onSubmit={handleRootSubmit}>
          <input
            autoFocus
            type="text"
            className="sq-inline-input"
            placeholder={
              creatingRootType === 'folder'
                ? copy.placeholders.folderName
                : copy.placeholders.listName
            }
            value={draftName}
            disabled={submitting}
            onChange={(e) => setDraftName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setCreatingRootType(null);
              }
            }}
          />
          <button
            type="submit"
            className="sq-icon-btn"
            disabled={submitting || !draftName.trim()}
          >
            {copy.actions.add}
          </button>
          <button
            type="button"
            className="sq-icon-btn"
            title={copy.actions.cancel}
            aria-label={copy.actions.cancel}
            onClick={() => {
              setCreatingRootType(null);
              setDraftName('');
            }}
          >
            ✕
          </button>
        </form>
      )}

      <div className="sq-tree-scroll">
        <div
          role="button"
          tabIndex={0}
          className={`sq-tree-row ${
            !settingsOpen && selectedId === null ? 'sq-tree-row--active' : ''
          }`}
          onClick={onSelectAll}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSelectAll();
            }
          }}
        >
          <span className="sq-tree-icon" aria-hidden="true">
            <AcornIcon size={14} />
          </span>
          <span className="sq-tree-name">{copy.nav.allSaved}</span>
        </div>

        <div className="sq-tree-section-row">
          <div className="sq-tree-section-label">{copy.nav.sectionLabel}</div>
          <button
            type="button"
            className={`sq-icon-btn ${quickSelectMode ? 'sq-icon-btn--active' : ''}`}
            title={copy.actions.quickSelect}
            aria-label={copy.actions.quickSelect}
            aria-pressed={quickSelectMode}
            onClick={() => {
              setQuickSelectMode((prev) => !prev);
              setCheckedIds(new Set());
            }}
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
              <rect x="3" y="3" width="18" height="18" rx="3" />
              <path d="m9 12 2 2 4-4" />
            </svg>
          </button>
        </div>

        {quickSelectMode && (
          <div className="sq-bulk-bar">
            <span className="sq-bulk-count">{checkedIds.size} selected</span>
            <div className="sq-bulk-actions">
              <button
                type="button"
                className="sq-btn sq-btn-danger sq-btn-xs"
                disabled={bulkDeleting || checkedIds.size === 0}
                onClick={() => void handleBulkDelete()}
              >
                {copy.actions.delete}
              </button>
              <button
                type="button"
                className="sq-btn sq-btn-ghost sq-btn-xs"
                onClick={() => setCheckedIds(new Set())}
              >
                {copy.actions.clearSelection}
              </button>
            </div>
          </div>
        )}

        {loading && nodes.length === 0 ? (
          <div className="sq-tree-row" style={{ cursor: 'default' }}>
            <span className="sq-tree-name">{copy.nav.loading}</span>
          </div>
        ) : (
          nodes.map((node) => (
            <FolderTreeNode
              key={node.id}
              node={node}
              depth={0}
              selectedId={settingsOpen ? null : selectedId}
              defaultNodeId={defaultNodeId}
              draggingId={draggingId}
              quickSelectMode={quickSelectMode}
              checkedIds={checkedIds}
              onToggleCheck={toggleCheck}
              createTrigger={createTrigger}
              onConsumeCreateTrigger={onConsumeCreateTrigger}
              canDropOn={canDropOn}
              onSelect={onSelectNode}
              onSetDefault={onSetDefault}
              onCreateChild={(parentId, itemType, name) =>
                onCreateNode(parentId, itemType, name)
              }
              onRename={onRenameNode}
              onSetIcon={onSetNodeIcon}
              onDelete={onDeleteNode}
              onDragStartNode={setDraggingId}
              onDragEndNode={() => {
                setDraggingId(null);
                setRootDropActive(false);
              }}
              onDropNode={handleDropToTarget}
            />
          ))
        )}

        {draggingId && (
          <div
            className={`sq-root-dropzone ${
              rootDropActive ? 'sq-root-dropzone--active' : ''
            }`}
            onDragOver={handleRootDragOver}
            onDragLeave={() => setRootDropActive(false)}
            onDrop={(e) => void handleRootDrop(e)}
          >
            Drop here to move to Root
          </div>
        )}

      </div>
        </>
      )}

      {!collapsed && (
        <div className="sq-health-pinned">
          <button
            type="button"
            className="sq-health-pinned-toggle"
            aria-expanded={healthOpen}
            onClick={toggleHealthOpen}
          >
            <svg
              width="11"
              height="11"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={`sq-chevron-svg ${healthOpen ? 'sq-health-caret--open' : ''}`}
              aria-hidden="true"
            >
              <path d="m9 6 6 6-6 6" />
            </svg>
            <span className="sq-health-pinned-label">
              Stash Health / Cleanup view
            </span>
          </button>

          {healthOpen && (
            <div className="sq-health-pinned-items">
              <button
                type="button"
                className="sq-tree-row sq-health-pinned-row"
                onClick={() => onOpenHealth('duplicates')}
              >
                <span className="sq-tree-icon" aria-hidden="true">
                  <DuplicateAcornsIcon size={14} />
                </span>
                <span className="sq-tree-name">Duplicates</span>
              </button>
              <button
                type="button"
                className="sq-tree-row sq-health-pinned-row"
                onClick={() => onOpenHealth('dead-links')}
              >
                <span className="sq-tree-icon" aria-hidden="true">
                  <CrackedAcornIcon size={14} />
                </span>
                <span className="sq-tree-name">Dead / Unreachable Links</span>
              </button>
            </div>
          )}
        </div>
      )}

      <div className="sq-sidebar-footer">
        <NotificationPanel notificationsState={notificationsState} />
        <RecycleBinPopover
          trashState={trashState}
          onRestore={onRestoreTrash}
          onDeleteTrash={onDeleteTrash}
          onEmptyTrash={onEmptyTrash}
        />
        <button
          type="button"
          className={`sq-settings-btn ${
            settingsOpen ? 'sq-settings-btn--active' : ''
          }`}
          title="Settings"
          aria-label="Open Settings"
          onClick={onOpenSettings}
        >
          <span className="sq-gear-icon" aria-hidden="true">⚙</span>
        </button>
      </div>
    </aside>
  );
}
