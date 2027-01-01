/**
 * Squirrel — Headless Hook: useGlobalSearch
 *
 * Debounced global search across Stashes, Collections, Acorns, and Traits
 * backed strictly by `SquirrelApiClient.global_search`.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  GlobalSearchEntityType,
  GlobalSearchResponse,
  SquirrelApiClient,
} from '../apiClient';

export interface UseGlobalSearchResult {
  query: string;
  setQuery: (q: string) => void;
  types: GlobalSearchEntityType[];
  setTypes: (types: GlobalSearchEntityType[]) => void;
  results: GlobalSearchResponse | null;
  loading: boolean;
  error: string | null;
  clear: () => void;
}

const EMPTY_RESULTS: GlobalSearchResponse = {
  query: '',
  stashes: [],
  collections: [],
  acorns: [],
  traits: [],
};

export function useGlobalSearch(
  client: SquirrelApiClient,
  debounceMs = 200,
): UseGlobalSearchResult {
  const [query, setQuery] = useState<string>('');
  const [types, setTypes] = useState<GlobalSearchEntityType[]>([]);
  const [results, setResults] = useState<GlobalSearchResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const requestSeq = useRef<number>(0);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      requestSeq.current += 1;
      setResults(null);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);
    const currentSeq = ++requestSeq.current;

    const timer = window.setTimeout(() => {
      void client
        .global_search({
          q: trimmed,
          types: types.length > 0 ? types : undefined,
        })
        .then((res) => {
          if (requestSeq.current === currentSeq) {
            setResults(res);
            setLoading(false);
          }
        })
        .catch((err) => {
          if (requestSeq.current === currentSeq) {
            setError(err instanceof Error ? err.message : 'Search failed.');
            setResults(EMPTY_RESULTS);
            setLoading(false);
          }
        });
    }, debounceMs);

    return () => {
      window.clearTimeout(timer);
    };
  }, [client, debounceMs, query, types]);

  const clear = useCallback(() => {
    requestSeq.current += 1;
    setQuery('');
    setResults(null);
    setLoading(false);
    setError(null);
  }, []);

  return {
    query,
    setQuery,
    types,
    setTypes,
    results,
    loading,
    error,
    clear,
  };
}
