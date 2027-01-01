/**
 * Squirrel — Headless Hook: useTrash
 *
 * Lists soft-deleted Stashes & Collections and performs selective restore
 * strictly through `SquirrelApiClient`.
 */

import { useCallback, useEffect, useState } from 'react';
import type {
  EmptyTrashResponse,
  RestoreTrashResponse,
  RestoreTrashTarget,
  SquirrelApiClient,
  TrashItem,
} from '../apiClient';

export interface UseTrashResult {
  items: TrashItem[];
  loading: boolean;
  restoring: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  restoreItems: (
    targets: RestoreTrashTarget[],
    options?: { includeChildren?: boolean },
  ) => Promise<RestoreTrashResponse>;
  deleteItems: (targets: RestoreTrashTarget[]) => Promise<EmptyTrashResponse>;
  emptyTrash: () => Promise<EmptyTrashResponse>;
}

export function useTrash(client: SquirrelApiClient): UseTrashResult {
  const [items, setItems] = useState<TrashItem[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [restoring, setRestoring] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await client.list_trash();
      setItems(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load recycle bin.');
    } finally {
      setLoading(false);
    }
  }, [client]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const restoreItems = useCallback(
    async (
      targets: RestoreTrashTarget[],
      options?: { includeChildren?: boolean },
    ): Promise<RestoreTrashResponse> => {
      setRestoring(true);
      setError(null);
      try {
        const res = await client.restore_trash_items({
          items: targets,
          include_children: options?.includeChildren ?? false,
        });
        await refresh();
        return res;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Failed to restore selected items.';
        setError(message);
        throw err;
      } finally {
        setRestoring(false);
      }
    },
    [client, refresh],
  );

  const deleteItems = useCallback(
    async (targets: RestoreTrashTarget[]): Promise<EmptyTrashResponse> => {
      setRestoring(true);
      setError(null);
      try {
        const res = await client.delete_trash_items({ items: targets });
        await refresh();
        return res;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Failed to delete selected items.';
        setError(message);
        throw err;
      } finally {
        setRestoring(false);
      }
    },
    [client, refresh],
  );

  const emptyTrash = useCallback(async (): Promise<EmptyTrashResponse> => {
    setRestoring(true);
    setError(null);
    try {
      const res = await client.empty_trash();
      await refresh();
      return res;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to clear recycle bin.';
      setError(message);
      throw err;
    } finally {
      setRestoring(false);
    }
  }, [client, refresh]);

  return {
    items,
    loading,
    restoring,
    error,
    refresh,
    restoreItems,
    deleteItems,
    emptyTrash,
  };
}
