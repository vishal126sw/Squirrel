import {
  detectUrlPlatform,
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
  onChangeSourceFilter: (next: SourceFilter) => void;
  onChangeSearchQuery: (next: string) => void;
  onToggleRead: (id: string, nextRead: boolean) => Promise<void>;
  onDeleteItem: (id: string) => Promise<void>;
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

export function SavedItemsView({
  items,
  loading,
  sourceFilter,
  searchQuery,
  emptyHint,
  onChangeSourceFilter,
  onChangeSearchQuery,
  onToggleRead,
  onDeleteItem,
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
