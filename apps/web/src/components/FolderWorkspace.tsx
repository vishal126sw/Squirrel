import { useState, type FormEvent } from 'react';
import type { CollectionNodeType, FolderTreeNode } from '@squirrel/core';

export interface FolderWorkspaceProps {
  /** Null when viewing "All Saved" root; otherwise the active folder node. */
  folder: FolderTreeNode | null;
  childNodes: FolderTreeNode[];
  showBranchItems: boolean;
  onToggleBranchItems: () => void;
  onSelectNode: (node: FolderTreeNode) => void;
  onCreateChild: (
    parentId: string | null,
    itemType: CollectionNodeType,
    name: string,
  ) => Promise<void>;
}

export function FolderWorkspace({
  folder,
  childNodes,
  showBranchItems,
  onToggleBranchItems,
  onSelectNode,
  onCreateChild,
}: FolderWorkspaceProps) {
  const [creatingType, setCreatingType] =
    useState<CollectionNodeType | null>(null);
  const [draftName, setDraftName] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);

  const subfolders = childNodes.filter((n) => n.item_type === 'folder');
  const lists = childNodes.filter((n) => n.item_type === 'list');

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = draftName.trim();
    if (!trimmed || !creatingType) return;
    setSubmitting(true);
    try {
      await onCreateChild(folder?.id ?? null, creatingType, trimmed);
      setCreatingType(null);
      setDraftName('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
      <div className="sq-page-header">
        <div>
          <h1 className="sq-page-title">
            {folder ? `📂 ${folder.name}` : '🗂️ All Saved'}
          </h1>
          <p className="sq-page-subtitle">
            {folder
              ? `${subfolders.length} subfolder(s) · ${lists.length} list(s) · ${folder.item_count} saved item(s) in branch`
              : 'Browse your root folders, lists, or search every saved Reel and URL.'}
          </p>
        </div>

        <div className="sq-header-actions">
          <button
            type="button"
            className="sq-secondary-btn"
            onClick={() => {
              setCreatingType('folder');
              setDraftName('');
            }}
          >
            + New Subfolder
          </button>
          <button
            type="button"
            className="sq-secondary-btn"
            onClick={() => {
              setCreatingType('list');
              setDraftName('');
            }}
          >
            + New List
          </button>
          {folder && (
            <button
              type="button"
              className={`sq-secondary-btn ${
                showBranchItems ? 'sq-secondary-btn--active' : ''
              }`}
              onClick={onToggleBranchItems}
            >
              {showBranchItems ? 'Hide branch items' : 'View all saved items in branch'}
            </button>
          )}
        </div>
      </div>

      {creatingType && (
        <form className="sq-quick-add-row" onSubmit={handleSubmit}>
          <input
            autoFocus
            type="text"
            className="sq-input"
            placeholder={
              creatingType === 'folder'
                ? 'New subfolder name…'
                : 'New list name…'
            }
            value={draftName}
            disabled={submitting}
            onChange={(e) => setDraftName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setCreatingType(null);
            }}
          />
          <button
            type="submit"
            className="sq-primary-btn"
            disabled={submitting || !draftName.trim()}
          >
            Create {creatingType === 'folder' ? 'Folder' : 'List'}
          </button>
          <button
            type="button"
            className="sq-secondary-btn"
            onClick={() => setCreatingType(null)}
          >
            Cancel
          </button>
        </form>
      )}

      {childNodes.length === 0 ? (
        <div className="sq-empty">
          <p className="sq-empty-title">This folder is empty</p>
          <p className="sq-empty-hint">
            No lists here yet. Create a list or paste a URL above to get started.
          </p>
        </div>
      ) : (
        <>
          {subfolders.length > 0 && (
            <div>
              <div className="sq-section-heading">
                <h2 className="sq-section-title">Subfolders</h2>
              </div>
              <div className="sq-node-grid" style={{ marginTop: 'var(--space-2)' }}>
                {subfolders.map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    className="sq-node-card"
                    onClick={() => onSelectNode(sub)}
                  >
                    <div className="sq-node-card-top">
                      <span className="sq-node-card-title">📂 {sub.name}</span>
                      <span className="sq-tree-badge">{sub.item_count}</span>
                    </div>
                    <span className="sq-node-card-meta">
                      {sub.children.length} item(s) inside
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {lists.length > 0 && (
            <div>
              <div className="sq-section-heading">
                <h2 className="sq-section-title">Lists</h2>
              </div>
              <div className="sq-node-grid" style={{ marginTop: 'var(--space-2)' }}>
                {lists.map((list) => (
                  <button
                    key={list.id}
                    type="button"
                    className="sq-node-card"
                    onClick={() => onSelectNode(list)}
                  >
                    <div className="sq-node-card-top">
                      <span className="sq-node-card-title">📑 {list.name}</span>
                      <span className="sq-tree-badge">{list.item_count}</span>
                    </div>
                    <span className="sq-node-card-meta">
                      {list.description || 'Open saved links & Reels'}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
