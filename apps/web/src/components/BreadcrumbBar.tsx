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
  sidebarCollapsed: _sidebarCollapsed,
  path,
  apiHealthy,
  onExpandSidebar: _onExpandSidebar,
  onSelectAll,
  onSelectNode,
  onOpenAsk,
  onOpenSearch,
}: BreadcrumbBarProps) {
  return (
    <header className="sq-topbar">
      <div className="sq-breadcrumbs">
        <button
          type="button"
          className={`sq-crumb-btn ${path.length === 0 ? 'sq-crumb-btn--current' : ''}`}
          title="Home"
          aria-label="Home"
          onClick={onSelectAll}
          style={{ display: 'inline-flex', alignItems: 'center' }}
        >
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M3 10.5 12 3l9 7.5" />
            <path d="M5 9.5V19a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19V9.5" />
            <path d="M9.5 20.5V14h5v6.5" />
          </svg>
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
