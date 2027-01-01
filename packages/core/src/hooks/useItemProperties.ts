/**
 * Squirrel — Headless Hook: useItemProperties
 *
 * Updates custom property values on saved items strictly via `SquirrelApiClient`.
 */

import { useCallback, useState } from 'react';
import type { SavedItemRecord, SquirrelApiClient } from '../apiClient';

export interface UseItemPropertiesResult {
  savingItemId: string | null;
  error: string | null;
  setPropertyValue: (
    itemId: string,
    propertyId: string,
    value: unknown,
  ) => Promise<SavedItemRecord>;
}

export function useItemProperties(
  client: SquirrelApiClient,
  onUpdated?: () => void | Promise<void>,
): UseItemPropertiesResult {
  const [savingItemId, setSavingItemId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const setPropertyValue = useCallback(
    async (
      itemId: string,
      propertyId: string,
      value: unknown,
    ): Promise<SavedItemRecord> => {
      setSavingItemId(itemId);
      setError(null);
      try {
        const updated = await client.update_item(itemId, {
          properties: { [propertyId]: value },
        });
        await onUpdated?.();
        return updated;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Failed to update property value.';
        setError(message);
        throw err;
      } finally {
        setSavingItemId(null);
      }
    },
    [client, onUpdated],
  );

  return {
    savingItemId,
    error,
    setPropertyValue,
  };
}
