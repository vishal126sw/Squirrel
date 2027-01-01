/**
 * Squirrel — Headless Hook: useTrash
 *
 * Lists soft-deleted Stashes & Collections and performs selective restore
 * strictly through `SquirrelApiClient`.
 */

import { useCallback, useEffect, useState } from 'react';
import type {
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
  restoreItems: (targets: RestoreTrashTarget[]) => Promise<RestoreTrashResponse>;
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
    async (targets: RestoreTrashTarget[]): Promise<RestoreTrashResponse> => {
      setRestoring(true);
      setError(null);
      try {
        const res = await client.restore_trash_items({ items: targets });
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

  return {
    items,
    loading,
    restoring,
    error,
    refresh,
    restoreItems,
  };
}
