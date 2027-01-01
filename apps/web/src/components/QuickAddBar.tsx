import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  detectUrlPlatform,
  type FolderTreeNode,
  type SaveItemRequest,
} from '@squirrel/core';
import { copy } from '@squirrel/ui';

export interface QuickAddBarProps {
  /** When inside a list, items save directly into it. */
  fixedListId?: string | null;
  /** Available lists in the current folder/workspace when no list is fixed. */
  availableLists: FolderTreeNode[];
  onSaveItem: (input: SaveItemRequest) => Promise<void>;
}

export function QuickAddBar({
  fixedListId = null,
  availableLists,
  onSaveItem,
}: QuickAddBarProps) {
  const [url, setUrl] = useState<string>('');
  const [title, setTitle] = useState<string>('');
  const [tagsRaw, setTagsRaw] = useState<string>('');
  const [selectedListId, setSelectedListId] = useState<string>(
    fixedListId ?? availableLists[0]?.id ?? '',
  );
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const detected = useMemo(() => detectUrlPlatform(url), [url]);

  useEffect(() => {
    if (fixedListId) {
      setSelectedListId(fixedListId);
    } else if (
      availableLists.length > 0 &&
      !availableLists.some((l) => l.id === selectedListId)
    ) {
      setSelectedListId(availableLists[0].id);
    }
  }, [fixedListId, availableLists, selectedListId]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmedUrl = url.trim();
    if (!trimmedUrl) return;

    const platform = detectUrlPlatform(trimmedUrl);

    setSubmitting(true);
    setError(null);
    try {
      const tags = tagsRaw
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      await onSaveItem({
        url: trimmedUrl,
        source_type: platform.sourceType,
        title: title.trim() || null,
        tags,
        list_id: fixedListId ?? (selectedListId || null),
      });

      setUrl('');
      setTitle('');
      setTagsRaw('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save link.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className="sq-quick-add" onSubmit={handleSubmit}>
      <div className="sq-quick-add-row">
        <input
          type="url"
          required
          className="sq-input"
          placeholder="Paste any Instagram Reel, YouTube, GitHub, X, or web URL…"
          value={url}
          disabled={submitting}
          onChange={(e) => setUrl(e.target.value)}
        />

        {url.trim() && (
          <span
            className={`sq-source-pill ${
              detected.sourceType === 'instagram_reel'
                ? 'sq-source-pill--reel'
                : 'sq-source-pill--web'
            }`}
            style={{ alignSelf: 'center' }}
            title="Automatically detected from URL"
          >
            {detected.siteLabel}
          </span>
        )}

        {!fixedListId && (
          <select
            className="sq-select"
            aria-label="Target list"
            value={selectedListId}
            disabled={submitting}
            onChange={(e) => setSelectedListId(e.target.value)}
          >
            <option value="">Unfiled (No list)</option>
            {availableLists.map((list) => (
              <option key={list.id} value={list.id}>
                📑 {list.name}
              </option>
            ))}
          </select>
        )}

        <button
          type="submit"
          className="sq-primary-btn"
          disabled={submitting || !url.trim()}
        >
          {submitting ? copy.actions.saving : copy.actions.stashIt}
        </button>
      </div>

      <div className="sq-quick-add-row">
        <input
          type="text"
          className="sq-input"
          placeholder="Optional title (e.g., Motion design reference)"
          value={title}
          disabled={submitting}
          onChange={(e) => setTitle(e.target.value)}
        />
        <input
          type="text"
          className="sq-input"
          placeholder="Optional tags (comma-separated, e.g. ui, motion)"
          value={tagsRaw}
          disabled={submitting}
          onChange={(e) => setTagsRaw(e.target.value)}
        />
      </div>

      {error && <div className="sq-banner-error">{error}</div>}
    </form>
  );
}
