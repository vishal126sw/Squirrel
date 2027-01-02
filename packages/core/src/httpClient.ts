/**
 * Squirrel — Headless HTTP API Client
 *
 * Implements `SquirrelApiClient` over standard `fetch` so Web, Mobile, and
 * future Gemini MCP adapters never hardcode URLs or transport details inside UI
 * components.
 */

import type {
  ApiErrorResponse,
  CreateListRequest,
  DeadLinksResponse,
  DeadLinksScanRequest,
  DeleteItemResponse,
  DeleteListResponse,
  DuplicatesResponse,
  EmptyTrashResponse,
  FolderTreeResponse,
  GlobalSearchParams,
  GlobalSearchResponse,
  HealthResponse,
  ListCollectionsParams,
  ListCollectionsResponse,
  ListItemsParams,
  ListItemsResponse,
  ListRecord,
  MoveCommitRequest,
  MoveCommitResponse,
  MovePreviewRequest,
  MovePreviewResponse,
  RestoreTrashRequest,
  RestoreTrashResponse,
  SaveItemRequest,
  SavedItemRecord,
  SquirrelApiClient,
  SyncRequest,
  SyncResponse,
  TrashListResponse,
  UpdateItemRequest,
  UpdateListRequest,
} from './apiClient';
import type {
  CreatePropertyRequest,
  DeletePropertyResponse,
  EffectivePropertiesResponse,
  PropertyDefinition,
  PropertyOwnerType,
  UpdatePropertyRequest,
} from './types/property';

export interface SquirrelClientOptions {
  /** Base URL (empty string `''` uses relative paths via Vite dev proxy). */
  baseUrl?: string;
  /** Optional token provider for JWT or scoped PAT authentication. */
  getToken?: () => string | null | Promise<string | null>;
  /** Optional custom fetch implementation (handy for tests or React Native). */
  fetchImpl?: typeof fetch;
}

export class SquirrelApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: Record<string, unknown>;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'SquirrelApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function buildQuery(params: Record<string, unknown>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') {
      continue;
    }
    if (Array.isArray(value)) {
      for (const entry of value) {
        if (entry !== undefined && entry !== null && String(entry) !== '') {
          search.append(key, String(entry));
        }
      }
    } else {
      search.set(key, String(value));
    }
  }
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

export function createSquirrelApiClient(
  options: SquirrelClientOptions = {},
): SquirrelApiClient {
  const baseUrl = (options.baseUrl ?? '').replace(/\/+$/, '');
  const fetchFn = options.fetchImpl ?? globalThis.fetch.bind(globalThis);

  async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers = new Headers(init.headers);
    if (init.body !== undefined && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    if (options.getToken) {
      const token = await options.getToken();
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
    }

    const response = await fetchFn(`${baseUrl}${path}`, {
      ...init,
      headers,
    });

    const text = await response.text();
    const parsed = text ? (JSON.parse(text) as unknown) : null;

    if (!response.ok) {
      const errBody = parsed as Partial<ApiErrorResponse> | null;
      const code = errBody?.error?.code ?? `HTTP_${response.status}`;
      const message =
        errBody?.error?.message ?? `Request failed with status ${response.status}`;
      throw new SquirrelApiError(
        response.status,
        code,
        message,
        errBody?.error?.details,
      );
    }

    return parsed as T;
  }

  return {
    health_check(): Promise<HealthResponse> {
      return request<HealthResponse>('/health');
    },

    get_folder_tree(): Promise<FolderTreeResponse> {
      return request<FolderTreeResponse>('/v1/folders');
    },

    list_collections(params: ListCollectionsParams = {}): Promise<ListCollectionsResponse> {
      const qs = buildQuery({
        parent_id: params.parent_id,
        item_type: params.item_type,
      });
      return request<ListCollectionsResponse>(`/v1/lists${qs}`);
    },

    create_collection(input: CreateListRequest): Promise<ListRecord> {
      return request<ListRecord>('/v1/lists', {
        method: 'POST',
        body: JSON.stringify(input),
      });
    },

    get_collection(listId: string): Promise<ListRecord> {
      return request<ListRecord>(`/v1/lists/${encodeURIComponent(listId)}`);
    },

    update_collection(listId: string, input: UpdateListRequest): Promise<ListRecord> {
      return request<ListRecord>(`/v1/lists/${encodeURIComponent(listId)}`, {
        method: 'PATCH',
        body: JSON.stringify(input),
      });
    },

    delete_collection(listId: string): Promise<DeleteListResponse> {
      return request<DeleteListResponse>(`/v1/lists/${encodeURIComponent(listId)}`, {
        method: 'DELETE',
      });
    },

    list_items(params: ListItemsParams = {}): Promise<ListItemsResponse> {
      const qs = buildQuery({
        q: params.q,
        source_type: params.source_type,
        list_id: params.list_id,
        folder_id: params.folder_id,
        tag: params.tag,
        is_read: params.is_read,
        limit: params.limit,
        cursor: params.cursor,
      });
      return request<ListItemsResponse>(`/v1/items${qs}`);
    },

    save_item(input: SaveItemRequest): Promise<SavedItemRecord> {
      return request<SavedItemRecord>('/v1/items', {
        method: 'POST',
        body: JSON.stringify(input),
      });
    },

    update_item(id: string, input: UpdateItemRequest): Promise<SavedItemRecord> {
      return request<SavedItemRecord>(`/v1/items/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(input),
      });
    },

    delete_item(id: string): Promise<DeleteItemResponse> {
      return request<DeleteItemResponse>(`/v1/items/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
    },

    sync_items(input: SyncRequest): Promise<SyncResponse> {
      return request<SyncResponse>('/v1/sync', {
        method: 'POST',
        body: JSON.stringify(input),
      });
    },

    get_effective_properties(
      ownerType: PropertyOwnerType,
      ownerId: string,
    ): Promise<EffectivePropertiesResponse> {
      const qs = buildQuery({ owner_type: ownerType, owner_id: ownerId });
      return request<EffectivePropertiesResponse>(`/v1/properties/effective${qs}`);
    },

    create_property(input: CreatePropertyRequest): Promise<PropertyDefinition> {
      return request<PropertyDefinition>('/v1/properties', {
        method: 'POST',
        body: JSON.stringify(input),
      });
    },

    update_property(
      propertyId: string,
      input: UpdatePropertyRequest,
    ): Promise<PropertyDefinition> {
      return request<PropertyDefinition>(
        `/v1/properties/${encodeURIComponent(propertyId)}`,
        {
          method: 'PATCH',
          body: JSON.stringify(input),
        },
      );
    },

    delete_property(propertyId: string): Promise<DeletePropertyResponse> {
      return request<DeletePropertyResponse>(
        `/v1/properties/${encodeURIComponent(propertyId)}`,
        {
          method: 'DELETE',
        },
      );
    },

    list_trash(): Promise<TrashListResponse> {
      return request<TrashListResponse>('/v1/trash');
    },

    restore_trash_items(input: RestoreTrashRequest): Promise<RestoreTrashResponse> {
      return request<RestoreTrashResponse>('/v1/trash/restore', {
        method: 'POST',
        body: JSON.stringify(input),
      });
    },

    delete_trash_items(input: RestoreTrashRequest): Promise<EmptyTrashResponse> {
      return request<EmptyTrashResponse>('/v1/trash/delete', {
        method: 'POST',
        body: JSON.stringify(input),
      });
    },

    empty_trash(): Promise<EmptyTrashResponse> {
      return request<EmptyTrashResponse>('/v1/trash', {
        method: 'DELETE',
      });
    },

    global_search(params: GlobalSearchParams): Promise<GlobalSearchResponse> {
      const qs = buildQuery({
        q: params.q,
        types: params.types && params.types.length > 0 ? params.types.join(',') : undefined,
      });
      return request<GlobalSearchResponse>(`/v1/search${qs}`);
    },

    preview_move(input: MovePreviewRequest): Promise<MovePreviewResponse> {
      return request<MovePreviewResponse>('/v1/moves/preview', {
        method: 'POST',
        body: JSON.stringify(input),
      });
    },

    commit_move(input: MoveCommitRequest): Promise<MoveCommitResponse> {
      return request<MoveCommitResponse>('/v1/moves/commit', {
        method: 'POST',
        body: JSON.stringify(input),
      });
    },

    find_duplicate_items(): Promise<DuplicatesResponse> {
      return request<DuplicatesResponse>('/v1/cleanup/duplicates');
    },

    scan_dead_links(input: DeadLinksScanRequest = {}): Promise<DeadLinksResponse> {
      return request<DeadLinksResponse>('/v1/cleanup/dead-links', {
        method: 'POST',
        body: JSON.stringify(input),
      });
    },
  };
}
