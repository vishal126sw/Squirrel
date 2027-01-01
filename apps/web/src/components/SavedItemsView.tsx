import { useState } from 'react';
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
                {effectiveProperties.map((prop) => (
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
                  <tr key={item.id}>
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
                    {effectiveProperties.map((prop) => (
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
              effectiveProperties.length > 0 && onSetPropertyValue ? (
                <div className="sq-item-props-grid">
                  {effectiveProperties.map((prop) => (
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
              <SavedItemCard
                key={item.id}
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
            );
          })}
        </div>
      )}
    </section>
  );
}
