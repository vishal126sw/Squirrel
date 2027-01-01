import {
  detectUrlPlatform,
  type EffectiveProperty,
  type ItemSourceType,
  type SavedItemRecord,
} from '@squirrel/core';
import { SavedItemCard } from './SavedItemCard';

export type SourceFilter = 'all' | ItemSourceType;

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

        <input
          type="search"
          className="sq-input"
          style={{ maxWidth: '260px' }}
          placeholder="Search saved links…"
          value={searchQuery}
          onChange={(e) => onChangeSearchQuery(e.target.value)}
        />
      </div>

      {loading ? (
        <div className="sq-empty">
          <p className="sq-empty-hint">Loading saved items…</p>
        </div>
      ) : items.length === 0 ? (
        <div className="sq-empty">
          <p className="sq-empty-title">Nothing saved here yet</p>
          <p className="sq-empty-hint">{emptyHint}</p>
        </div>
      ) : (
        <div className="sq-item-list">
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
