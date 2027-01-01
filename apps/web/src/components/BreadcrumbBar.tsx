import type { FolderTreeNode } from '@squirrel/core';
import { copy } from '@squirrel/ui';

export interface BreadcrumbBarProps {
  sidebarCollapsed: boolean;
  path: FolderTreeNode[];
  apiHealthy: boolean | null;
  onExpandSidebar: () => void;
  onSelectAll: () => void;
  onSelectNode: (node: FolderTreeNode) => void;
  onOpenSearch: () => void;
}

export function BreadcrumbBar({
  sidebarCollapsed,
  path,
  apiHealthy,
  onExpandSidebar,
  onSelectAll,
  onSelectNode,
  onOpenSearch,
}: BreadcrumbBarProps) {
  return (
    <header className="sq-topbar">
      <div className="sq-breadcrumbs">
        {sidebarCollapsed && (
          <button
            type="button"
            className="sq-icon-btn"
            title="Open sidebar"
            aria-label="Open sidebar"
            onClick={onExpandSidebar}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <line x1="9" y1="3" x2="9" y2="21" />
              <path d="m14 9 3 3-3 3" />
            </svg>
          </button>
        )}

        <button
          type="button"
          className={`sq-crumb-btn ${path.length === 0 ? 'sq-crumb-btn--current' : ''}`}
          onClick={onSelectAll}
        >
          {copy.nav.allSaved}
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

      <div className="sq-topbar-right">
        <button
          type="button"
          className="sq-search-trigger"
          title={`${copy.nav.globalSearch} (Ctrl+K)`}
          aria-label={copy.nav.globalSearch}
          onClick={onOpenSearch}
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
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <span className="sq-search-trigger-label">{copy.nav.globalSearch}</span>
          <kbd className="sq-search-trigger-kbd">⌘K</kbd>
        </button>

        <span className="sq-status-pill">
          {apiHealthy === true
            ? '● Local API connected'
            : apiHealthy === false
              ? '○ Local API offline'
              : '○ Checking API…'}
        </span>
      </div>
    </header>
  );
}
