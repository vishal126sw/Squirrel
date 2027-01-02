import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
  type MouseEvent,
} from 'react';
import type { CollectionNodeType, FolderTreeNode as TreeNode } from '@squirrel/core';
import { copy } from '@squirrel/ui';
import { FolderLineIcon, ListLineIcon, NodeIcon, processIconFile } from './Icons';

export interface FolderTreeNodeProps {
  node: TreeNode;
  depth: number;
  selectedId: string | null;
  defaultNodeId: string | null;
  draggingId: string | null;
  quickSelectMode: boolean;
  checkedIds: Set<string>;
  onToggleCheck: (id: string) => void;
  createTrigger?: {
    seq: number;
    parentId: string | null;
    itemType: CollectionNodeType;
  } | null;
  onConsumeCreateTrigger?: () => void;
  canDropOn: (draggedId: string, targetFolderId: string) => boolean;
  onSelect: (node: TreeNode) => void;
  onSetDefault: (id: string | null) => void;
  onCreateChild: (
    parentId: string,
    itemType: CollectionNodeType,
    name: string,
  ) => Promise<void>;
  onRename: (id: string, name: string) => Promise<void>;
  onSetIcon: (id: string, iconToken: string | null) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onDragStartNode: (id: string) => void;
  onDragEndNode: () => void;
  onDropNode: (draggedId: string, targetParentId: string | null) => Promise<void>;
}

export function FolderTreeNode({
  node,
  depth,
  selectedId,
  defaultNodeId,
  draggingId,
  quickSelectMode,
  checkedIds,
  onToggleCheck,
  createTrigger,
  onConsumeCreateTrigger,
  canDropOn,
  onSelect,
  onSetDefault,
  onCreateChild,
  onRename,
  onSetIcon,
  onDelete,
  onDragStartNode,
  onDragEndNode,
  onDropNode,
}: FolderTreeNodeProps) {
  const [expanded, setExpanded] = useState<boolean>(true);
  const [creatingType, setCreatingType] = useState<CollectionNodeType | null>(null);
  const [draftName, setDraftName] = useState<string>('');
  const [renaming, setRenaming] = useState<boolean>(false);
  const [renameDraft, setRenameDraft] = useState<string>(node.name);
  const [menuOpen, setMenuOpen] = useState<boolean>(false);
  const [confirmDelete, setConfirmDelete] = useState<boolean>(false);
  const [isDropTarget, setIsDropTarget] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);

  const menuRef = useRef<HTMLDivElement | null>(null);
  const createFormRef = useRef<HTMLFormElement | null>(null);
  const iconInputRef = useRef<HTMLInputElement | null>(null);

  const isFolder = node.item_type === 'folder';
  const hasChildren = node.children.length > 0;
  const isSelected = selectedId === node.id;
  const isDragging = draggingId === node.id;

  useEffect(() => {
    if (!createTrigger || createTrigger.parentId !== node.id || !isFolder) return;
    setExpanded(true);
    setCreatingType(createTrigger.itemType);
    setDraftName('');
    onConsumeCreateTrigger?.();
  }, [createTrigger, node.id, isFolder, onConsumeCreateTrigger]);

  useEffect(() => {
    if (!creatingType) return;
    const handleOutside = (event: globalThis.MouseEvent) => {
      if (
        createFormRef.current &&
        !createFormRef.current.contains(event.target as Node)
      ) {
        setCreatingType(null);
      }
    };
    const id = window.setTimeout(() => {
      window.addEventListener('mousedown', handleOutside);
    }, 0);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener('mousedown', handleOutside);
    };
  }, [creatingType]);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (event: globalThis.MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
        setConfirmDelete(false);
      }
    };
    window.addEventListener('mousedown', handleOutside);
    return () => window.removeEventListener('mousedown', handleOutside);
  }, [menuOpen]);

  const handleToggleExpand = (event: MouseEvent) => {
    event.stopPropagation();
    setExpanded((prev) => !prev);
  };

  const handleStartCreate = (
    event: MouseEvent,
    itemType: CollectionNodeType,
  ) => {
    event.stopPropagation();
    setExpanded(true);
    setCreatingType(itemType);
    setDraftName('');
    setMenuOpen(false);
  };

  const handleToggleMenu = (event: MouseEvent) => {
    event.stopPropagation();
    setMenuOpen((prev) => !prev);
    setConfirmDelete(false);
  };

  const handleStartRename = (event: MouseEvent) => {
    event.stopPropagation();
    setMenuOpen(false);
    setConfirmDelete(false);
    setRenameDraft(node.name);
    setRenaming(true);
  };

  const handleRenameSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = renameDraft.trim();
    if (!trimmed || trimmed === node.name) {
      setRenaming(false);
      return;
    }
    setSubmitting(true);
    try {
      await onRename(node.id, trimmed);
      setRenaming(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async (event: MouseEvent) => {
    event.stopPropagation();
    setSubmitting(true);
    try {
      await onDelete(node.id);
      setMenuOpen(false);
      setConfirmDelete(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitDraft = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = draftName.trim();
    if (!trimmed || !creatingType) return;
    setSubmitting(true);
    try {
      await onCreateChild(node.id, creatingType, trimmed);
      setCreatingType(null);
      setDraftName('');
    } finally {
      setSubmitting(false);
    }
  };

  const handleIconFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setSubmitting(true);
    try {
      const dataUrl = await processIconFile(file);
      await onSetIcon(node.id, dataUrl);
      setMenuOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemoveIcon = async (event: MouseEvent) => {
    event.stopPropagation();
    setSubmitting(true);
    try {
      await onSetIcon(node.id, null);
      setMenuOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  // HTML5 Drag-and-Drop handlers
  const handleDragStart = (event: DragEvent<HTMLDivElement>) => {
    event.stopPropagation();
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', node.id);
    onDragStartNode(node.id);
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (!isFolder || !draggingId) return;
    if (!canDropOn(draggingId, node.id)) return;
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = 'move';
    if (!isDropTarget) setIsDropTarget(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.stopPropagation();
    setIsDropTarget(false);
  };

  const handleDrop = async (event: DragEvent<HTMLDivElement>) => {
    if (!isFolder) return;
    event.preventDefault();
    event.stopPropagation();
    setIsDropTarget(false);
    const draggedId = draggingId ?? event.dataTransfer.getData('text/plain');
    if (!draggedId || !canDropOn(draggedId, node.id)) return;
    setExpanded(true);
    await onDropNode(draggedId, node.id);
  };

  return (
    <div className="sq-tree-row-wrapper" ref={menuRef}>
      {renaming ? (
        <form
          className="sq-inline-form"
          style={{ paddingLeft: `${8 + depth * 14}px` }}
          onSubmit={handleRenameSubmit}
          onClick={(e) => e.stopPropagation()}
        >
          <input
            autoFocus
            type="text"
            className="sq-inline-input"
            value={renameDraft}
            disabled={submitting}
            onChange={(e) => setRenameDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setRenaming(false);
            }}
          />
          <button
            type="submit"
            className="sq-icon-btn"
            disabled={submitting || !renameDraft.trim()}
          >
            Save
          </button>
        </form>
      ) : (
        <div
          role="button"
          tabIndex={0}
          data-node-id={node.id}
          draggable
          onDragStart={handleDragStart}
          onDragEnd={onDragEndNode}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={(e) => void handleDrop(e)}
          className={[
            'sq-tree-row',
            isSelected ? 'sq-tree-row--active' : '',
            menuOpen ? 'sq-tree-row--menu-open' : '',
            isDragging ? 'sq-tree-row--dragging' : '',
            isDropTarget ? 'sq-tree-row--drop-target' : '',
          ]
            .filter(Boolean)
            .join(' ')}
          style={{ paddingLeft: `${8 + depth * 14}px` }}
          onClick={() => onSelect(node)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSelect(node);
            }
          }}
        >
          {quickSelectMode && (
            <input
              type="checkbox"
              className="sq-tree-checkbox"
              checked={checkedIds.has(node.id)}
              aria-label={`Select ${node.name}`}
              onClick={(e) => e.stopPropagation()}
              onChange={() => onToggleCheck(node.id)}
            />
          )}

          <button
            type="button"
            className={`sq-tree-chevron ${
              expanded ? 'sq-tree-chevron--open' : ''
            } ${
              !isFolder || !hasChildren ? 'sq-tree-chevron--spacer' : ''
            }`.trim()}
            aria-label={expanded ? 'Collapse folder' : 'Expand folder'}
            onClick={handleToggleExpand}
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="sq-chevron-svg"
              aria-hidden="true"
            >
              <path d="m9 6 6 6-6 6" />
            </svg>
          </button>

          <span className="sq-tree-icon" aria-hidden="true">
            <NodeIcon
              itemType={node.item_type}
              iconToken={node.icon_token}
              size={14}
              open={isSelected}
            />
          </span>

          <span className="sq-tree-name" title={node.name}>
            {node.name}
            {defaultNodeId === node.id && (
              <span title="Default page" style={{ marginLeft: '4px', fontSize: '11px' }}>
                ★
              </span>
            )}
          </span>

          <span className="sq-tree-badge">{node.item_count}</span>

          <span className="sq-tree-hover-actions">
            {isFolder && (
              <>
                <button
                  type="button"
                  className="sq-icon-btn"
                  title={copy.actions.newSubfolder}
                  onClick={(e) => handleStartCreate(e, 'folder')}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
                    +<FolderLineIcon size={12} />
                  </span>
                </button>
                <button
                  type="button"
                  className="sq-icon-btn"
                  title={copy.actions.newList}
                  onClick={(e) => handleStartCreate(e, 'list')}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
                    +<ListLineIcon size={12} />
                  </span>
                </button>
              </>
            )}
            <button
              type="button"
              className="sq-icon-btn"
              title="More actions"
              aria-label={`More actions for ${node.name}`}
              aria-expanded={menuOpen}
              onClick={handleToggleMenu}
            >
              •••
            </button>
          </span>
        </div>
      )}

      {menuOpen && (
        <div
          className="sq-meatball-menu"
          role="menu"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            className="sq-menu-item"
            role="menuitem"
            title={
              defaultNodeId === node.id
                ? copy.actions.removeDefault
                : copy.actions.setDefault
            }
            onClick={(e) => {
              e.stopPropagation();
              onSetDefault(defaultNodeId === node.id ? null : node.id);
              setMenuOpen(false);
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <span>{defaultNodeId === node.id ? '★' : '☆'}</span>
              <span>
                {defaultNodeId === node.id
                  ? copy.actions.removeDefault
                  : copy.actions.setDefault}
              </span>
            </span>
          </button>

          <button
            type="button"
            className="sq-menu-item"
            role="menuitem"
            title="Rename"
            aria-label="Rename"
            onClick={handleStartRename}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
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
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z" />
              </svg>
              <span>{copy.actions.rename}</span>
            </span>
          </button>

          <input
            ref={iconInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            style={{ display: 'none' }}
            onChange={(e) => void handleIconFileChange(e)}
          />
          <button
            type="button"
            className="sq-menu-item"
            role="menuitem"
            title={copy.actions.uploadIcon}
            disabled={submitting}
            onClick={(e) => {
              e.stopPropagation();
              iconInputRef.current?.click();
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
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
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <path d="m21 15-5-5L5 21" />
              </svg>
              <span>{copy.actions.uploadIcon}</span>
            </span>
          </button>

          {node.icon_token && (
            <button
              type="button"
              className="sq-menu-item"
              role="menuitem"
              title={copy.actions.removeIcon}
              disabled={submitting}
              onClick={(e) => void handleRemoveIcon(e)}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <span>↺</span>
                <span>{copy.actions.removeIcon}</span>
              </span>
            </button>
          )}

          {!confirmDelete ? (
            <button
              type="button"
              className="sq-menu-item sq-menu-item--danger"
              role="menuitem"
              title="Delete"
              aria-label="Delete"
              onClick={(e) => {
                e.stopPropagation();
                setConfirmDelete(true);
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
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
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                  <path d="M10 11v6" />
                  <path d="M14 11v6" />
                </svg>
                <span>Delete</span>
              </span>
            </button>
          ) : (
            <button
              type="button"
              className="sq-menu-item sq-menu-item--danger"
              role="menuitem"
              disabled={submitting}
              onClick={(e) => void handleConfirmDelete(e)}
            >
              Confirm Delete?
            </button>
          )}
        </div>
      )}

      {creatingType && (
        <form
          ref={createFormRef}
          className="sq-inline-form"
          style={{ paddingLeft: `${28 + depth * 14}px` }}
          onSubmit={handleSubmitDraft}
        >
          <input
            autoFocus
            type="text"
            className="sq-inline-input"
            placeholder={
              creatingType === 'folder'
                ? copy.placeholders.subfolderName
                : copy.placeholders.listName
            }
            value={draftName}
            disabled={submitting}
            onChange={(e) => setDraftName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setCreatingType(null);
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
              setCreatingType(null);
              setDraftName('');
            }}
          >
            ✕
          </button>
        </form>
      )}

      {isFolder && expanded && hasChildren && (
        <div>
          {node.children.map((child) => (
            <FolderTreeNode
              key={child.id}
              node={child}
              depth={depth + 1}
              selectedId={selectedId}
              defaultNodeId={defaultNodeId}
              draggingId={draggingId}
              quickSelectMode={quickSelectMode}
              checkedIds={checkedIds}
              onToggleCheck={onToggleCheck}
              createTrigger={createTrigger}
              onConsumeCreateTrigger={onConsumeCreateTrigger}
              canDropOn={canDropOn}
              onSelect={onSelect}
              onSetDefault={onSetDefault}
              onCreateChild={onCreateChild}
              onRename={onRename}
              onSetIcon={onSetIcon}
              onDelete={onDelete}
              onDragStartNode={onDragStartNode}
              onDragEndNode={onDragEndNode}
              onDropNode={onDropNode}
            />
          ))}
        </div>
      )}
    </div>
  );
}
