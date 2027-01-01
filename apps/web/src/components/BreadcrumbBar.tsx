import type { FolderTreeNode } from '@squirrel/core';
import { copy } from '@squirrel/ui';

export interface BreadcrumbBarProps {
  sidebarCollapsed: boolean;
  path: FolderTreeNode[];
  apiHealthy: boolean | null;
  onExpandSidebar: () => void;
  onSelectAll: () => void;
  onSelectNode: (node: FolderTreeNode) => void;
  onOpenAsk: () => void;
  onOpenSearch: () => void;
}

export function BreadcrumbBar({
  sidebarCollapsed,
  path,
  apiHealthy,
  onExpandSidebar,
  onSelectAll,
  onSelectNode,
  onOpenAsk,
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
          className="sq-ask-trigger"
          title="Ask Gemini about your saved items"
          aria-label={copy.nav.ask}
          onClick={onOpenAsk}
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
            <path d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9L12 3z" />
            <path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z" />
          </svg>
          <span>{copy.nav.ask}</span>
        </button>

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
