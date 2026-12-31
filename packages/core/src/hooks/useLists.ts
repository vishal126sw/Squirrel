/**
 * Squirrel — Headless Hook: useLists
 *
 * Manages flat list/folder queries and mutations through `SquirrelApiClient`.
 */

import { useCallback, useEffect, useState } from 'react';
import type {
  CreateListRequest,
  ListCollectionsParams,
  ListRecord,
  SquirrelApiClient,
  UpdateListRequest,
} from '../apiClient';

export interface UseListsResult {
  lists: ListRecord[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  createList: (input: CreateListRequest) => Promise<ListRecord>;
  updateList: (id: string, input: UpdateListRequest) => Promise<ListRecord>;
  deleteList: (id: string) => Promise<void>;
}

export function useLists(
  client: SquirrelApiClient,
  params: ListCollectionsParams = {},
): UseListsResult {
  const [lists, setLists] = useState<ListRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const { parent_id: parentId, item_type: itemType } = params;

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await client.list_collections({
        parent_id: parentId,
        item_type: itemType,
      });
      setLists(res.lists);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load lists.');
    } finally {
      setLoading(false);
    }
  }, [client, parentId, itemType]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const createList = useCallback(
    async (input: CreateListRequest): Promise<ListRecord> => {
      const created = await client.create_collection(input);
      await refresh();
      return created;
    },
    [client, refresh],
  );

  const updateList = useCallback(
    async (id: string, input: UpdateListRequest): Promise<ListRecord> => {
      const updated = await client.update_collection(id, input);
      await refresh();
      return updated;
    },
    [client, refresh],
  );

  const deleteList = useCallback(
    async (id: string): Promise<void> => {
      await client.delete_collection(id);
      await refresh();
    },
    [client, refresh],
  );

  return {
    lists,
    loading,
    error,
    refresh,
    createList,
    updateList,
    deleteList,
  };
}
