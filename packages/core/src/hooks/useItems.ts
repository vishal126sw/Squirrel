/**
 * Squirrel — Headless Hook: useItems
 *
 * Manages fetching, filtering, saving, updating, and soft-deleting saved items
 * strictly through `SquirrelApiClient`.
 */

import { useCallback, useEffect, useState } from 'react';
import type {
  ListItemsParams,
  SaveItemRequest,
  SavedItemRecord,
  SquirrelApiClient,
  UpdateItemRequest,
} from '../apiClient';

export interface UseItemsOptions extends ListItemsParams {
  /** Set false to pause automatic fetching (e.g. when viewing folder cards only). */
  enabled?: boolean;
}

export interface UseItemsResult {
  items: SavedItemRecord[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  saveItem: (input: SaveItemRequest) => Promise<SavedItemRecord>;
  updateItem: (id: string, input: UpdateItemRequest) => Promise<SavedItemRecord>;
  deleteItem: (id: string) => Promise<void>;
}

export function useItems(
  client: SquirrelApiClient,
  options: UseItemsOptions = {},
): UseItemsResult {
  const [items, setItems] = useState<SavedItemRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const {
    enabled = true,
    q,
    source_type: sourceType,
    list_id: listId,
    folder_id: folderId,
    is_read: isRead,
    limit,
  } = options;

  const tagKey = options.tag ? options.tag.join('\u0000') : '';

  const refresh = useCallback(async () => {
    if (!enabled) {
      setItems([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await client.list_items({
        q,
        source_type: sourceType,
        list_id: listId,
        folder_id: folderId,
        tag: tagKey ? tagKey.split('\u0000') : undefined,
        is_read: isRead,
        limit,
      });
      setItems(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load items.');
    } finally {
      setLoading(false);
    }
  }, [client, enabled, q, sourceType, listId, folderId, tagKey, isRead, limit]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const saveItem = useCallback(
    async (input: SaveItemRequest): Promise<SavedItemRecord> => {
      const created = await client.save_item(input);
      await refresh();
      return created;
    },
    [client, refresh],
  );

  const updateItem = useCallback(
    async (id: string, input: UpdateItemRequest): Promise<SavedItemRecord> => {
      const updated = await client.update_item(id, input);
      await refresh();
      return updated;
    },
    [client, refresh],
  );

  const deleteItem = useCallback(
    async (id: string): Promise<void> => {
      await client.delete_item(id);
      await refresh();
    },
    [client, refresh],
  );

  return {
    items,
    loading,
    error,
    refresh,
    saveItem,
    updateItem,
    deleteItem,
  };
}
