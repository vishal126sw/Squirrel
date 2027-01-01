/**
 * Squirrel — Headless Hook: useEffectiveProperties
 *
 * Resolves and mutates the effective custom property schema for a Folder or
 * List via `SquirrelApiClient`. One-way parent -> child inheritance is
 * enforced server-side.
 */

import { useCallback, useEffect, useState } from 'react';
import type { SquirrelApiClient } from '../apiClient';
import type {
  CreatePropertyRequest,
  EffectiveProperty,
  PropertyDefinition,
  PropertyOwnerType,
  UpdatePropertyRequest,
} from '../types/property';

export interface UseEffectivePropertiesOptions {
  ownerType: PropertyOwnerType | null;
  ownerId: string | null;
  enabled?: boolean;
}

export interface UseEffectivePropertiesResult {
  properties: EffectiveProperty[];
  inheritParentProperties: boolean;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  createProperty: (
    input: Omit<CreatePropertyRequest, 'owner_type' | 'owner_id'>,
  ) => Promise<PropertyDefinition>;
  updateProperty: (
    propertyId: string,
    input: UpdatePropertyRequest,
  ) => Promise<PropertyDefinition>;
  deleteProperty: (propertyId: string) => Promise<void>;
}

export function useEffectiveProperties(
  client: SquirrelApiClient,
  options: UseEffectivePropertiesOptions,
): UseEffectivePropertiesResult {
  const { ownerType, ownerId, enabled = true } = options;

  const [properties, setProperties] = useState<EffectiveProperty[]>([]);
  const [inheritParentProperties, setInheritParentProperties] =
    useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!enabled || !ownerType || !ownerId) {
      setProperties([]);
      setInheritParentProperties(false);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await client.get_effective_properties(ownerType, ownerId);
      setProperties(res.properties);
      setInheritParentProperties(res.inherit_parent_properties);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load properties.',
      );
    } finally {
      setLoading(false);
    }
  }, [client, enabled, ownerType, ownerId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const createProperty = useCallback(
    async (
      input: Omit<CreatePropertyRequest, 'owner_type' | 'owner_id'>,
    ): Promise<PropertyDefinition> => {
      if (!ownerType || !ownerId) {
        throw new Error('Select a folder or list before adding a property.');
      }
      const created = await client.create_property({
        ...input,
        owner_type: ownerType,
        owner_id: ownerId,
      });
      await refresh();
      return created;
    },
    [client, ownerType, ownerId, refresh],
  );

  const updateProperty = useCallback(
    async (
      propertyId: string,
      input: UpdatePropertyRequest,
    ): Promise<PropertyDefinition> => {
      const updated = await client.update_property(propertyId, input);
      await refresh();
      return updated;
    },
    [client, refresh],
  );

  const deleteProperty = useCallback(
    async (propertyId: string): Promise<void> => {
      await client.delete_property(propertyId);
      await refresh();
    },
    [client, refresh],
  );

  return {
    properties,
    inheritParentProperties,
    loading,
    error,
    refresh,
    createProperty,
    updateProperty,
    deleteProperty,
  };
}
