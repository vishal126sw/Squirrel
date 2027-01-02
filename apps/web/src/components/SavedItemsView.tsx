import { useEffect, useRef, useState } from 'react';
import {
  detectUrlPlatform,
  type EffectiveProperty,
  type ItemSourceType,
  type SavedItemRecord,
} from '@squirrel/core';
import { copy } from '@squirrel/ui';
import { AcornIcon } from './Icons';
import { SavedItemCard } from './SavedItemCard';

export type SourceFilter = 'all' | ItemSourceType;
export type ItemsViewMode = 'table' | 'cards';

export interface SavedItemsViewProps {
  scopeKey?: string;
  items: SavedItemRecord[];
  loading: boolean;
  sourceFilter: SourceFilter;
  searchQuery: string;
  emptyHint: string;
  effectiveProperties?: EffectiveProperty[];
  onChangeSourceFilter: (next: SourceFilter) => void;
  onChangeSearchQuery: (next: string) => void;
  onToggleRead: (id: string, nextRead: boolean) => Promise<void>;
  onDeleteItem: (id: string) => Promise<void>;
  onSetPropertyValue?: (
    itemId: string,
    propertyId: string,
    value: unknown,
  ) => Promise<void>;
}

function formatDisplayTitle(item: SavedItemRecord): string {
  if (item.title && item.title.trim()) {
    return item.title.trim();
  }
  try {
    const parsed = new URL(item.url);
    return parsed.hostname.replace(/^www\./, '');
  } catch {
    return item.url;
  }
}

function formatDateLabel(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function renderPropertyInput(
  item: SavedItemRecord,
  prop: EffectiveProperty,
  onSetPropertyValue: (itemId: string, propertyId: string, value: unknown) => Promise<void>,
) {
  const rawValue = item.properties?.[prop.id] ?? null;

  if (prop.type === 'checkbox') {
    return (
      <input
        type="checkbox"
        checked={Boolean(rawValue)}
        onChange={(e) => void onSetPropertyValue(item.id, prop.id, e.target.checked)}
      />
    );
  }

  if (prop.type === 'select') {
    return (
      <select
        className="sq-prop-input"
        value={typeof rawValue === 'string' ? rawValue : ''}
        onChange={(e) =>
          void onSetPropertyValue(item.id, prop.id, e.target.value || null)
        }
      >
        <option value="">Empty</option>
        {prop.options.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
    );
  }

  if (prop.type === 'multi_select') {
    const selected = Array.isArray(rawValue) ? rawValue.map(String) : [];
    return (
      <div className="sq-prop-multi">
        {prop.options.length === 0 ? (
          <span className="sq-node-card-meta">No options</span>
        ) : (
          prop.options.map((opt) => {
            const active = selected.includes(opt);
            return (
              <button
                key={opt}
                type="button"
                className={`sq-chip ${active ? 'sq-chip--active' : ''}`}
                style={{ padding: '1px 7px', fontSize: '11px' }}
                onClick={() => {
                  const next = active
                    ? selected.filter((v) => v !== opt)
                    : [...selected, opt];
                  void onSetPropertyValue(item.id, prop.id, next);
                }}
              >
                {opt}
              </button>
            );
          })
        )}
      </div>
    );
  }

  const inputType =
    prop.type === 'number'
      ? 'number'
      : prop.type === 'date'
        ? 'date'
        : prop.type === 'url'
          ? 'url'
          : 'text';

  return (
    <input
      key={`${item.id}-${prop.id}-${String(rawValue ?? '')}`}
      type={inputType}
      className="sq-prop-input"
      defaultValue={rawValue === null || rawValue === undefined ? '' : String(rawValue)}
      placeholder="Empty"
      onBlur={(e) => {
        const val = e.target.value.trim();
        const nextValue =
          val === ''
            ? null
            : prop.type === 'number'
              ? Number(val)
              : val;
        if (nextValue !== rawValue) {
          void onSetPropertyValue(item.id, prop.id, nextValue);
        }
      }}
    />
  );
}

export function SavedItemsView({
  scopeKey = 'root',
  items,
  loading,
  sourceFilter,
  searchQuery,
  emptyHint,
  effectiveProperties = [],
  onChangeSourceFilter,
  onChangeSearchQuery,
  onToggleRead,
  onDeleteItem,
  onSetPropertyValue,
}: SavedItemsViewProps) {
  const [viewMode, setViewMode] = useState<ItemsViewMode>(() => {
    try {
      const saved = window.localStorage.getItem('squirrel.viewMode');
      return saved === 'table' ? 'table' : 'cards';
    } catch {
      return 'cards';
    }
  });
  const [colPickerOpen, setColPickerOpen] = useState(false);
  const colPickerRef = useRef<HTMLDivElement | null>(null);

  const loadHiddenProps = (key: string): Set<string> => {
    try {
      const raw = window.localStorage.getItem(`squirrel.hiddenProps.${key}`);
      if (!raw) return new Set();
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
    } catch {
      return new Set();
    }
  };

  const [hiddenPropIds, setHiddenPropIds] = useState<Set<string>>(() =>
    loadHiddenProps(scopeKey),
  );

  useEffect(() => {
    setHiddenPropIds(loadHiddenProps(scopeKey));
    setColPickerOpen(false);
  }, [scopeKey]);

  useEffect(() => {
    if (!colPickerOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (
        colPickerRef.current &&
        !colPickerRef.current.contains(event.target as Node)
      ) {
        setColPickerOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [colPickerOpen]);

  const persistHiddenProps = (next: Set<string>) => {
    setHiddenPropIds(next);
    try {
      const storageKey = `squirrel.hiddenProps.${scopeKey}`;
      if (next.size === 0) {
        window.localStorage.removeItem(storageKey);
      } else {
        window.localStorage.setItem(storageKey, JSON.stringify(Array.from(next)));
      }
    } catch {
      // Ignore storage errors
    }
  };

  const togglePropVisibility = (propId: string) => {
    const next = new Set(hiddenPropIds);
    if (next.has(propId)) next.delete(propId);
    else next.add(propId);
    persistHiddenProps(next);
  };

  const visibleProperties = effectiveProperties.filter(
    (prop) => !hiddenPropIds.has(prop.id),
  );

  const handleViewChange = (mode: ItemsViewMode) => {
    setViewMode(mode);
    try {
      window.localStorage.setItem('squirrel.viewMode', mode);
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
      <div className="sq-filter-bar">
        <div className="sq-chip-group" role="tablist" aria-label="Filter by source">
          <button
            type="button"
            className={`sq-chip ${sourceFilter === 'all' ? 'sq-chip--active' : ''}`}
            onClick={() => onChangeSourceFilter('all')}
          >
            All
          </button>
          <button
            type="button"
            className={`sq-chip ${
              sourceFilter === 'instagram_reel' ? 'sq-chip--active' : ''
            }`}
            onClick={() => onChangeSourceFilter('instagram_reel')}
          >
            Instagram Reels
          </button>
          <button
            type="button"
            className={`sq-chip ${sourceFilter === 'web' ? 'sq-chip--active' : ''}`}
            onClick={() => onChangeSourceFilter('web')}
          >
            Web URLs
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
          <input
            type="search"
            className="sq-input"
            style={{ maxWidth: '220px' }}
            placeholder={copy.placeholders.search}
            value={searchQuery}
            onChange={(e) => onChangeSearchQuery(e.target.value)}
          />
          <div className="sq-view-toggle" role="group" aria-label="View layout">
            <button
              type="button"
              className={`sq-view-toggle-btn ${viewMode === 'table' ? 'sq-view-toggle-btn--active' : ''}`}
              onClick={() => handleViewChange('table')}
            >
              {copy.actions.tableView}
            </button>
            <button
              type="button"
              className={`sq-view-toggle-btn ${viewMode === 'cards' ? 'sq-view-toggle-btn--active' : ''}`}
              onClick={() => handleViewChange('cards')}
            >
              {copy.actions.cardView}
            </button>
          </div>

          {(scopeKey !== 'root' || effectiveProperties.length > 0) && (
            <div className="sq-col-picker-anchor" ref={colPickerRef}>
              <button
                type="button"
                className={`sq-icon-btn ${colPickerOpen ? 'sq-icon-btn--active' : ''}`}
                title={`Visible ${copy.entities.propertyPlural}${
                  effectiveProperties.length > 0
                    ? ` (${visibleProperties.length}/${effectiveProperties.length})`
                    : ''
                }`}
                aria-label={`Visible ${copy.entities.propertyPlural}`}
                aria-expanded={colPickerOpen}
                onClick={() => setColPickerOpen((prev) => !prev)}
              >
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <line x1="4" y1="6" x2="20" y2="6" />
                  <line x1="4" y1="12" x2="20" y2="12" />
                  <line x1="4" y1="18" x2="20" y2="18" />
                  <circle cx="8" cy="6" r="2" fill="currentColor" />
                  <circle cx="16" cy="12" r="2" fill="currentColor" />
                  <circle cx="10" cy="18" r="2" fill="currentColor" />
                </svg>
              </button>
              {colPickerOpen && (
                <div
                  className="sq-col-picker-popover"
                  role="dialog"
                  aria-label="Visible Traits for this view"
                >
                  <div className="sq-col-picker-header">
                    <span>Visible {copy.entities.propertyPlural}</span>
                    {hiddenPropIds.size > 0 && (
                      <button
                        type="button"
                        className="sq-icon-btn"
                        title="Show all"
                        aria-label="Show all"
                        onClick={() => persistHiddenProps(new Set())}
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
                          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      </button>
                    )}
                  </div>
                  <div className="sq-col-picker-list">
                    {effectiveProperties.length === 0 ? (
                      <div className="sq-bin-empty" style={{ padding: '12px 8px' }}>
                        No {copy.entities.propertyPlural.toLowerCase()} defined here yet. Add one in the {copy.entities.propertyPlural} bar above.
                      </div>
                    ) : (
                      effectiveProperties.map((prop) => {
                        const visible = !hiddenPropIds.has(prop.id);
                        return (
                          <label key={prop.id} className="sq-col-picker-item">
                            <input
                              type="checkbox"
                              checked={visible}
                              onChange={() => togglePropVisibility(prop.id)}
                            />
                            <span>{prop.label}</span>
                            {prop.inherited && (
                              <span className="sq-table-inherited-dot">
                                · {prop.source_name}
                              </span>
                            )}
                          </label>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {loading ? (
        <div className="sq-empty-editorial">
          <p className="sq-empty-hint">{copy.nav.loading}</p>
        </div>
      ) : items.length === 0 ? (
        <div className="sq-empty-editorial">
          <AcornIcon size={28} className="sq-empty-editorial-icon" />
          <p className="sq-empty-title">{copy.empty.itemsTitle}</p>
          <p className="sq-empty-hint">{emptyHint || copy.empty.itemsHint}</p>
        </div>
      ) : viewMode === 'table' ? (
        <div className="sq-table-wrap">
          <table className="sq-table">
            <thead>
              <tr>
                <th>{copy.entities.item}</th>
                <th>Source</th>
                {visibleProperties.map((prop) => (
                  <th key={prop.id} title={prop.inherited ? `Inherited from ${prop.source_name}` : prop.label}>
                    {prop.label}
                    {prop.inherited && (
                      <span className="sq-table-inherited-dot">· {prop.source_name}</span>
                    )}
                  </th>
                ))}
                <th style={{ width: '96px' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => {
                const platform = detectUrlPlatform(item.url);
                const isReel = item.source_type === 'instagram_reel';
                return (
                  <tr key={item.id} data-item-id={item.id}>
                    <td>
                      <button
                        type="button"
                        className="sq-item-title-btn"
                        onClick={() => window.open(item.url, '_blank', 'noopener,noreferrer')}
                      >
                        {formatDisplayTitle(item)}
                      </button>
                      <div className="sq-item-url" style={{ maxWidth: '280px' }} title={item.url}>
                        {item.url}
                      </div>
                    </td>
                    <td>
                      <span
                        className={`sq-source-pill ${isReel ? 'sq-source-pill--reel' : 'sq-source-pill--web'}`}
                      >
                        {platform.siteLabel}
                      </span>
                    </td>
                    {visibleProperties.map((prop) => (
                      <td key={prop.id}>
                        {onSetPropertyValue
                          ? renderPropertyInput(item, prop, onSetPropertyValue)
                          : String(item.properties?.[prop.id] ?? '')}
                      </td>
                    ))}
                    <td>
                      <div style={{ display: 'inline-flex', gap: '4px' }}>
                        <button
                          type="button"
                          className="sq-icon-btn"
                          title={item.is_read ? copy.actions.markUnread : copy.actions.markRead}
                          onClick={() => void onToggleRead(item.id, !item.is_read)}
                        >
                          {item.is_read ? '↺' : '✓'}
                        </button>
                        <button
                          type="button"
                          className="sq-icon-btn sq-icon-btn--danger"
                          title={copy.actions.delete}
                          onClick={() => void onDeleteItem(item.id)}
                        >
                          ✕
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="sq-card-grid">
          {items.map((item) => {
            const platform = detectUrlPlatform(item.url);
            const propertiesSlot =
              visibleProperties.length > 0 && onSetPropertyValue ? (
                <div className="sq-item-props-grid">
                  {visibleProperties.map((prop) => (
                    <label key={prop.id} className="sq-item-prop-cell">
                      <span className="sq-item-prop-label">
                        {prop.label}
                        {prop.inherited ? ' · Inherited' : ''}
                      </span>
                      {renderPropertyInput(item, prop, onSetPropertyValue)}
                    </label>
                  ))}
                </div>
              ) : undefined;

            return (
              <div key={item.id} data-item-id={item.id}>
                <SavedItemCard
                  id={item.id}
                  title={formatDisplayTitle(item)}
                  url={item.url}
                  sourceType={item.source_type}
                  siteLabel={platform.siteLabel}
                  notes={item.notes}
                  tags={item.tags}
                  isRead={item.is_read}
                  savedAtLabel={formatDateLabel(item.created_at)}
                  propertiesSlot={propertiesSlot}
                  onOpen={(_id, url) => window.open(url, '_blank', 'noopener,noreferrer')}
                  onToggleRead={(id, nextRead) => void onToggleRead(id, nextRead)}
                  onDelete={(id) => void onDeleteItem(id)}
                />
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
