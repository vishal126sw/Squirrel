import { useState, type FormEvent, type MouseEvent } from 'react';
import type { CollectionNodeType, FolderTreeNode as TreeNode } from '@squirrel/core';

export interface FolderTreeNodeProps {
  node: TreeNode;
  depth: number;
  selectedId: string | null;
  onSelect: (node: TreeNode) => void;
  onCreateChild: (
    parentId: string,
    itemType: CollectionNodeType,
    name: string,
  ) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export function FolderTreeNode({
  node,
  depth,
  selectedId,
  onSelect,
  onCreateChild,
  onDelete,
}: FolderTreeNodeProps) {
  const [expanded, setExpanded] = useState<boolean>(true);
  const [creatingType, setCreatingType] = useState<CollectionNodeType | null>(null);
  const [draftName, setDraftName] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);

  const isFolder = node.item_type === 'folder';
  const hasChildren = node.children.length > 0;
  const isSelected = selectedId === node.id;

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
  };

  const handleDeleteClick = (event: MouseEvent) => {
    event.stopPropagation();
    void onDelete(node.id);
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

  return (
    <div>
      <div
        role="button"
        tabIndex={0}
        className={`sq-tree-row ${isSelected ? 'sq-tree-row--active' : ''}`}
        style={{ paddingLeft: `${8 + depth * 14}px` }}
        onClick={() => onSelect(node)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelect(node);
          }
        }}
      >
        <button
          type="button"
          className={`sq-tree-chevron ${
            !isFolder || !hasChildren ? 'sq-tree-chevron--spacer' : ''
          }`}
          aria-label={expanded ? 'Collapse folder' : 'Expand folder'}
          onClick={handleToggleExpand}
        >
          {expanded ? 'v' : '>'}
        </button>

        <span className="sq-tree-icon" aria-hidden="true">
          {isFolder ? (expanded ? '📂' : '📁') : '📑'}
        </span>

        <span className="sq-tree-name" title={node.name}>
          {node.name}
        </span>

        <span className="sq-tree-badge">{node.item_count}</span>

        <span className="sq-tree-hover-actions">
          {isFolder && (
            <>
              <button
                type="button"
                className="sq-icon-btn"
                title="New subfolder"
                onClick={(e) => handleStartCreate(e, 'folder')}
              >
                +📁
              </button>
              <button
                type="button"
                className="sq-icon-btn"
                title="New list inside folder"
                onClick={(e) => handleStartCreate(e, 'list')}
              >
                +📑
              </button>
            </>
          )}
          <button
            type="button"
            className="sq-icon-btn sq-icon-btn--danger"
            title={`Delete ${node.item_type}`}
            onClick={handleDeleteClick}
          >
            ✕
          </button>
        </span>
      </div>

      {creatingType && (
        <form
          className="sq-inline-form"
          style={{ paddingLeft: `${28 + depth * 14}px` }}
          onSubmit={handleSubmitDraft}
        >
          <input
            autoFocus
            type="text"
            className="sq-inline-input"
            placeholder={creatingType === 'folder' ? 'Subfolder name…' : 'List name…'}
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
            Add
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
              onSelect={onSelect}
              onCreateChild={onCreateChild}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}
    </div>
  );
}
