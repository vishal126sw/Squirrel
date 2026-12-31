/**
 * Squirrel — Typed API Client Interface Stub
 *
 * Strictly aligned 1:1 with the OpenAPI 3.1 contract in
 * `packages/core/openapi.yaml`.
 *
 * Shared by:
 *   - apps/web (PWA)
 *   - apps/mobile
 *   - apps/mcp (future thin Gemini MCP server adapter)
 *
 * Every method name matches the corresponding OpenAPI `operationId` and
 * future MCP tool name (`list_items`, `save_item`, `update_item`,
 * `delete_item`, `sync_items`).
 */

import type {
  EncryptedItemEnvelope,
  ItemSourceType,
  SyncMetadata,
} from './types/item';

/** Supported Personal Access Token scopes for automated/MCP clients. */
export type ApiTokenScope = 'read:items' | 'write:items';

/** Canonical saved item record returned by `apps/api`. */
export interface SavedItemRecord {
  id: string;
  url: string;
  sourceType: ItemSourceType;
  title?: string;
  notes?: string;
  tags: string[];
  isRead: boolean;
  createdAt: string;
  sync: SyncMetadata;
}

export interface ListItemsParams {
  q?: string;
  sourceType?: ItemSourceType;
  tag?: string[];
  isRead?: boolean;
  limit?: number;
  cursor?: string;
}

export interface ListItemsResponse {
  items: SavedItemRecord[];
  nextCursor?: string | null;
}

export interface SaveItemRequest {
  url: string;
  sourceType: ItemSourceType;
  title?: string;
  notes?: string;
  tags?: string[];
  isRead?: boolean;
}

export interface UpdateItemRequest {
  title?: string;
  notes?: string;
  tags?: string[];
  isRead?: boolean;
}

export interface DeleteItemResponse {
  id: string;
  isDeleted: true;
  updatedAt: string;
}

export interface SyncChange {
  id: string;
  envelope: EncryptedItemEnvelope;
}

export interface SyncRequest {
  since?: string | null;
  changes: SyncChange[];
}

export interface SyncResponse {
  serverTime: string;
  appliedIds: string[];
  changes: SyncChange[];
  conflicts: string[];
}

/** Structured error payload matching OpenAPI `ErrorResponse`. */
export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    requestId?: string;
    details?: Record<string, unknown>;
  };
}

/**
 * Typed client interface for `apps/api`.
 * Implementations must attach either a short-lived user JWT or a scoped
 * Personal Access Token (`read:items` / `write:items`) as a Bearer token.
 */
export interface SquirrelApiClient {
  /** `GET /v1/items` — Scope: `read:items` */
  list_items(params?: ListItemsParams): Promise<ListItemsResponse>;

  /** `POST /v1/items` — Scope: `write:items` */
  save_item(input: SaveItemRequest): Promise<SavedItemRecord>;

  /** `PATCH /v1/items/{id}` — Scope: `write:items` */
  update_item(id: string, input: UpdateItemRequest): Promise<SavedItemRecord>;

  /** `DELETE /v1/items/{id}` (soft delete) — Scope: `write:items` */
  delete_item(id: string): Promise<DeleteItemResponse>;

  /** `POST /v1/sync` (encrypted delta sync) — Scope: `write:items` */
  sync_items(input: SyncRequest): Promise<SyncResponse>;
}
