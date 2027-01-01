import { useEffect, useRef } from 'react';
import type {
  GlobalSearchEntityType,
  SearchAcornHit,
  SearchCollectionHit,
  SearchStashHit,
  SearchTraitHit,
} from '@squirrel/core';
import type { UseGlobalSearchResult } from '@squirrel/core/hooks';
import { copy } from '@squirrel/ui';
import { AcornIcon, NodeIcon } from './Icons';

export interface GlobalSearchModalProps {
  open: boolean;
  searchState: UseGlobalSearchResult;
  onClose: () => void;
  onSelectStash: (hit: SearchStashHit) => void;
  onSelectCollection: (hit: SearchCollectionHit) => void;
  onSelectAcorn: (hit: SearchAcornHit) => void;
  onSelectTrait: (hit: SearchTraitHit) => void;
}

const FILTER_TABS: Array<{ id: GlobalSearchEntityType; label: string }> = [
  { id: 'stashes', label: copy.entities.folderPlural },
  { id: 'collections', label: copy.entities.listPlural },
  { id: 'acorns', label: copy.entities.itemPlural },
  { id: 'traits', label: copy.entities.propertyPlural },
];

export function GlobalSearchModal({
  open,
  searchState,
  onClose,
  onSelectStash,
  onSelectCollection,
  onSelectAcorn,
  onSelectTrait,
}: GlobalSearchModalProps) {
  const { query, setQuery, types, setTypes, results, loading, error, clear } =
    searchState;
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 10);
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleEsc);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open, onClose]);

  if (!open) return null;

  const toggleType = (id: GlobalSearchEntityType) => {
    if (types.includes(id)) {
      setTypes(types.filter((t) => t !== id));
    } else {
      setTypes([...types, id]);
    }
  };

  const hasQuery = query.trim().length > 0;
  const totalHits = results
    ? results.stashes.length +
      results.collections.length +
      results.acorns.length +
      results.traits.length
    : 0;

  return (
    <div
      className="sq-cmd-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Global Search"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="sq-cmd-modal">
        <div className="sq-cmd-input-row">
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="sq-cmd-search-icon"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            ref={inputRef}
            type="text"
            className="sq-cmd-input"
            placeholder={copy.nav.globalSearch}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {hasQuery && (
            <button
              type="button"
              className="sq-icon-btn"
              title="Clear search"
              aria-label="Clear search"
              onClick={clear}
            >
              ✕
            </button>
          )}
          <kbd className="sq-cmd-kbd">Esc</kbd>
        </div>

        <div className="sq-cmd-filters">
          <button
            type="button"
            className={`sq-filter-chip ${types.length === 0 ? 'sq-filter-chip--active' : ''}`}
            onClick={() => setTypes([])}
          >
            All
          </button>
          {FILTER_TABS.map((tab) => {
            const active = types.includes(tab.id);
            return (
              <button
                key={tab.id}
                type="button"
                className={`sq-filter-chip ${active ? 'sq-filter-chip--active' : ''}`}
                onClick={() => toggleType(tab.id)}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="sq-cmd-results">
          {!hasQuery && (
            <div className="sq-cmd-hint">
              Type to search across {copy.entities.folderPlural},{' '}
              {copy.entities.listPlural}, {copy.entities.itemPlural}, and{' '}
              {copy.entities.propertyPlural}.
            </div>
          )}

          {hasQuery && loading && (
            <div className="sq-cmd-hint">Foraging through your app…</div>
          )}

          {hasQuery && error && <div className="sq-cmd-error">{error}</div>}

          {hasQuery && !loading && !error && totalHits === 0 && (
            <div className="sq-cmd-hint">{copy.empty.searchEmpty}</div>
          )}

          {results && results.stashes.length > 0 && (
            <div className="sq-cmd-group">
              <div className="sq-cmd-group-title">{copy.entities.folderPlural}</div>
              {results.stashes.map((hit) => (
                <button
                  key={`stash-${hit.id}`}
                  type="button"
                  className="sq-cmd-item"
                  onClick={() => {
                    onSelectStash(hit);
                    onClose();
                  }}
                >
                  <span className="sq-cmd-item-icon">
                    <NodeIcon
                      itemType="folder"
                      iconToken={hit.icon_token}
                      size={15}
                    />
                  </span>
                  <span className="sq-cmd-item-body">
                    <span className="sq-cmd-item-title">{hit.name}</span>
                    {hit.breadcrumbs.length > 0 && (
                      <span className="sq-cmd-item-crumb">
                        {hit.breadcrumbs.map((b) => b.name).join(' / ')}
                      </span>
                    )}
                  </span>
                </button>
              ))}
            </div>
          )}

          {results && results.collections.length > 0 && (
            <div className="sq-cmd-group">
              <div className="sq-cmd-group-title">{copy.entities.listPlural}</div>
              {results.collections.map((hit) => (
                <button
                  key={`col-${hit.id}`}
                  type="button"
                  className="sq-cmd-item"
                  onClick={() => {
                    onSelectCollection(hit);
                    onClose();
                  }}
                >
                  <span className="sq-cmd-item-icon">
                    <NodeIcon
                      itemType="list"
                      iconToken={hit.icon_token}
                      size={15}
                    />
                  </span>
                  <span className="sq-cmd-item-body">
                    <span className="sq-cmd-item-title">{hit.name}</span>
                    <span className="sq-cmd-item-crumb">
                      {hit.breadcrumbs.map((b) => b.name).join(' / ')} ·{' '}
                      {hit.item_count} {copy.entities.itemPlural.toLowerCase()}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          )}

          {results && results.acorns.length > 0 && (
            <div className="sq-cmd-group">
              <div className="sq-cmd-group-title">{copy.entities.itemPlural}</div>
              {results.acorns.map((hit) => (
                <button
                  key={`acorn-${hit.id}`}
                  type="button"
                  className="sq-cmd-item"
                  onClick={() => {
                    onSelectAcorn(hit);
                    onClose();
                  }}
                >
                  <span className="sq-cmd-item-icon">
                    <AcornIcon size={15} />
                  </span>
                  <span className="sq-cmd-item-body">
                    <span className="sq-cmd-item-title">
                      {hit.title || hit.url}
                    </span>
                    <span className="sq-cmd-item-crumb">
                      {hit.breadcrumbs.length > 0
                        ? hit.breadcrumbs.map((b) => b.name).join(' / ')
                        : copy.nav.allSaved}
                      {hit.snippet ? ` · ${hit.snippet}` : ''}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          )}

          {results && results.traits.length > 0 && (
            <div className="sq-cmd-group">
              <div className="sq-cmd-group-title">{copy.entities.propertyPlural}</div>
              {results.traits.map((hit, idx) => (
                <button
                  key={`trait-${hit.property_id}-${hit.matched_item_id ?? idx}`}
                  type="button"
                  className="sq-cmd-item"
                  onClick={() => {
                    onSelectTrait(hit);
                    onClose();
                  }}
                >
                  <span className="sq-cmd-item-icon">
                    <NodeIcon
                      itemType={hit.owner_type}
                      size={14}
                    />
                  </span>
                  <span className="sq-cmd-item-body">
                    <span className="sq-cmd-item-title">
                      {hit.label}
                      {hit.matched_item_title
                        ? ` — ${hit.matched_item_title}`
                        : ''}
                    </span>
                    <span className="sq-cmd-item-crumb">
                      {hit.breadcrumbs.map((b) => b.name).join(' / ')}
                      {hit.snippet ? ` · ${hit.snippet}` : ''}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
