import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { CollectionNodeType, FolderTreeNode } from '@squirrel/core';
import { copy } from '@squirrel/ui';
import { AcornIcon, NodeIcon } from './Icons';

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
  const createFormRef = useRef<HTMLFormElement | null>(null);

  useEffect(() => {
    if (!creatingType) return;
    const handleOutside = (event: MouseEvent) => {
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
            {folder ? (
              <>
                <NodeIcon
                  itemType="folder"
                  iconToken={folder.icon_token}
                  size={22}
                  open
                />{' '}
                {folder.name}
              </>
            ) : (
              <>
                <AcornIcon size={22} /> {copy.nav.allSaved}
              </>
            )}
          </h1>
          <p className="sq-page-subtitle sq-tabular">
            {folder
              ? `${subfolders.length} ${copy.entities.subfolderPlural.toLowerCase()} · ${lists.length} ${copy.entities.listPlural.toLowerCase()} · ${folder.item_count} ${copy.entities.itemPlural.toLowerCase()}`
              : 'Browse your stashes, collections, or search every saved acorn.'}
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
            {copy.actions.newSubfolder}
          </button>
          <button
            type="button"
            className="sq-secondary-btn"
            onClick={() => {
              setCreatingType('list');
              setDraftName('');
            }}
          >
            {copy.actions.newList}
          </button>
          {folder && (
            <button
              type="button"
              className={`sq-secondary-btn ${
                showBranchItems ? 'sq-secondary-btn--active' : ''
              }`}
              onClick={onToggleBranchItems}
            >
              {showBranchItems ? copy.actions.hideBranchItems : copy.actions.viewBranchItems}
            </button>
          )}
        </div>
      </div>

      {creatingType && (
        <form ref={createFormRef} className="sq-quick-add-row" onSubmit={handleSubmit}>
          <input
            autoFocus
            type="text"
            className="sq-input"
            placeholder={
              creatingType === 'folder'
                ? copy.placeholders.subfolderName
                : copy.placeholders.listName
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
        <div className="sq-empty-editorial">
          <AcornIcon size={28} className="sq-empty-editorial-icon" />
          <p className="sq-empty-title">{copy.empty.folderTitle}</p>
          <p className="sq-empty-hint">{copy.empty.folderHint}</p>
        </div>
      ) : (
        <>
          {subfolders.length > 0 && (
            <div>
              <div className="sq-section-heading">
                <h2 className="sq-section-title">{copy.entities.subfolderPlural}</h2>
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
                      <span className="sq-node-card-title" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        <NodeIcon itemType="folder" iconToken={sub.icon_token} size={14} />{' '}
                        {sub.name}
                      </span>
                      <span className="sq-tree-badge">{sub.item_count}</span>
                    </div>
                    <span className="sq-node-card-meta sq-tabular">
                      {sub.children.length} inside
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {lists.length > 0 && (
            <div>
              <div className="sq-section-heading">
                <h2 className="sq-section-title">{copy.entities.listPlural}</h2>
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
                      <span className="sq-node-card-title" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        <NodeIcon itemType="list" iconToken={list.icon_token} size={14} />{' '}
                        {list.name}
                      </span>
                      <span className="sq-tree-badge">{list.item_count}</span>
                    </div>
                    <span className="sq-node-card-meta">
                      {list.description || `Open saved ${copy.entities.itemPlural.toLowerCase()}`}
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
