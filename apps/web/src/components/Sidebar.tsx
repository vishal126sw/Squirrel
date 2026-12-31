import { useState, type FormEvent } from 'react';
import type { CollectionNodeType, FolderTreeNode as TreeNode } from '@squirrel/core';
import { FolderTreeNode } from './FolderTreeNode';

export interface SidebarProps {
  collapsed: boolean;
  nodes: TreeNode[];
  selectedId: string | null;
  loading: boolean;
  onToggleCollapse: () => void;
  onSelectAll: () => void;
  onSelectNode: (node: TreeNode) => void;
  onCreateNode: (
    parentId: string | null,
    itemType: CollectionNodeType,
    name: string,
  ) => Promise<void>;
  onDeleteNode: (id: string) => Promise<void>;
}

export function Sidebar({
  collapsed,
  nodes,
  selectedId,
  loading,
  onToggleCollapse,
  onSelectAll,
  onSelectNode,
  onCreateNode,
  onDeleteNode,
}: SidebarProps) {
  const [creatingRootType, setCreatingRootType] =
    useState<CollectionNodeType | null>(null);
  const [draftName, setDraftName] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);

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

  return (
    <aside
      className={`sq-sidebar ${collapsed ? 'sq-sidebar--collapsed' : ''}`}
      aria-label="Workspace sidebar"
    >
      <div className="sq-sidebar-header">
        <div className="sq-workspace-title">
          <span className="sq-workspace-dot">S</span>
          <span>Squirrel</span>
        </div>
        <button
          type="button"
          className="sq-icon-btn"
          title="Collapse sidebar"
          onClick={onToggleCollapse}
        >
          «
        </button>
      </div>

      <div className="sq-sidebar-actions">
        <button
          type="button"
          className="sq-subtle-btn"
          onClick={() => {
            setCreatingRootType('folder');
            setDraftName('');
          }}
        >
          + New Folder
        </button>
        <button
          type="button"
          className="sq-subtle-btn"
          onClick={() => {
            setCreatingRootType('list');
            setDraftName('');
          }}
        >
          + New List
        </button>
      </div>

      {creatingRootType && (
        <form className="sq-inline-form" onSubmit={handleRootSubmit}>
          <input
            autoFocus
            type="text"
            className="sq-inline-input"
            placeholder={
              creatingRootType === 'folder' ? 'Root folder name…' : 'Root list name…'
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
            Add
          </button>
        </form>
      )}

      <div className="sq-tree-scroll">
        <div
          role="button"
          tabIndex={0}
          className={`sq-tree-row ${selectedId === null ? 'sq-tree-row--active' : ''}`}
          onClick={onSelectAll}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSelectAll();
            }
          }}
        >
          <span className="sq-tree-icon" aria-hidden="true">
            🗂️
          </span>
          <span className="sq-tree-name">All Saved</span>
        </div>

        <div className="sq-tree-section-label">Folders &amp; Lists</div>

        {loading && nodes.length === 0 ? (
          <div className="sq-tree-row" style={{ cursor: 'default' }}>
            <span className="sq-tree-name">Loading workspace…</span>
          </div>
        ) : (
          nodes.map((node) => (
            <FolderTreeNode
              key={node.id}
              node={node}
              depth={0}
              selectedId={selectedId}
              onSelect={onSelectNode}
              onCreateChild={(parentId, itemType, name) =>
                onCreateNode(parentId, itemType, name)
              }
              onDelete={onDeleteNode}
            />
          ))
        )}
      </div>
    </aside>
  );
}
