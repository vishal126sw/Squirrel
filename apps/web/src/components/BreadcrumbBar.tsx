import type { FolderTreeNode } from '@squirrel/core';

export interface BreadcrumbBarProps {
  sidebarCollapsed: boolean;
  path: FolderTreeNode[];
  apiHealthy: boolean | null;
  onExpandSidebar: () => void;
  onSelectAll: () => void;
  onSelectNode: (node: FolderTreeNode) => void;
}

export function BreadcrumbBar({
  sidebarCollapsed,
  path,
  apiHealthy,
  onExpandSidebar,
  onSelectAll,
  onSelectNode,
}: BreadcrumbBarProps) {
  return (
    <header className="sq-topbar">
      <div className="sq-breadcrumbs">
        {sidebarCollapsed && (
          <button
            type="button"
            className="sq-icon-btn"
            title="Open sidebar"
            onClick={onExpandSidebar}
          >
            »
          </button>
        )}

        <button
          type="button"
          className={`sq-crumb-btn ${path.length === 0 ? 'sq-crumb-btn--current' : ''}`}
          onClick={onSelectAll}
        >
          All Saved
        </button>

        {path.map((segment, index) => {
          const isLast = index === path.length - 1;
          return (
            <span
              key={segment.id}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
            >
              <span className="sq-crumb-sep">/</span>
              <button
                type="button"
                className={`sq-crumb-btn ${isLast ? 'sq-crumb-btn--current' : ''}`}
                onClick={() => onSelectNode(segment)}
              >
                {segment.name}
              </button>
            </span>
          );
        })}
      </div>

      <span className="sq-status-pill">
        {apiHealthy === true
          ? '● Local API connected'
          : apiHealthy === false
            ? '○ Local API offline'
            : '○ Checking API…'}
      </span>
    </header>
  );
}
