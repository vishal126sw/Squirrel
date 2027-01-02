/**
 * Squirrel — Typed API Client Interface Contract
 *
 * Strictly aligned 1:1 with the OpenAPI 3.1 contract in
 * `packages/core/openapi.yaml` and the FastAPI vertical slice in `apps/api`.
 *
 * Shared by:
 *   - apps/web (PWA)
 *   - apps/mobile
 *   - apps/mcp (future thin Gemini MCP server adapter)
 */

import type { EncryptedItemEnvelope, ItemSourceType } from './types/item';
import type {
  CreatePropertyRequest,
  DeletePropertyResponse,
  EffectivePropertiesResponse,
  PropertyDefinition,
  PropertyOwnerType,
  UpdatePropertyRequest,
} from './types/property';

/** Supported Personal Access Token scopes for automated/MCP clients. */
export type ApiTokenScope = 'read:items' | 'write:items';

/** Distinguishes organizational folders/subfolders from item lists. */
export type CollectionNodeType = 'folder' | 'list';

/** Health check payload returned by `GET /health`. */
export interface HealthResponse {
  status: 'ok' | 'error';
  database: 'connected' | 'disconnected';
}

/** Collection (folder or list) record returned by `apps/api`. */
export interface ListRecord {
  id: string;
  name: string;
  description?: string | null;
  color_token?: string | null;
  icon_token?: string | null;
  parent_id?: string | null;
  item_type: CollectionNodeType;
  inherit_parent_properties?: boolean;
  item_count: number;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}

/** Recursive hierarchy node returned by `GET /v1/folders`. */
export interface FolderTreeNode {
  id: string;
  name: string;
  description?: string | null;
  color_token?: string | null;
  icon_token?: string | null;
  parent_id?: string | null;
  item_type: CollectionNodeType;
  inherit_parent_properties?: boolean;
  direct_item_count: number;
  item_count: number;
  children: FolderTreeNode[];
  created_at: string;
  updated_at: string;
}

export interface FolderTreeResponse {
  nodes: FolderTreeNode[];
}

export interface ListCollectionsParams {
  parent_id?: string;
  item_type?: CollectionNodeType;
}

export interface ListCollectionsResponse {
  lists: ListRecord[];
}

export interface CreateListRequest {
  name: string;
  description?: string | null;
  color_token?: string | null;
  icon_token?: string | null;
  parent_id?: string | null;
  item_type?: CollectionNodeType;
  inherit_parent_properties?: boolean;
}

export interface UpdateListRequest {
  name?: string;
  description?: string | null;
  color_token?: string | null;
  icon_token?: string | null;
  parent_id?: string | null;
  inherit_parent_properties?: boolean;
}

export interface DeleteListResponse {
  id: string;
  is_deleted: true;
  updated_at: string;
}

/** Canonical saved item record returned by `apps/api`. */
export interface SavedItemRecord {
  id: string;
  url: string;
  source_type: ItemSourceType;
  title?: string | null;
  notes?: string | null;
  tags: string[];
  is_read: boolean;
  list_ids: string[];
  properties?: Record<string, unknown>;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}

export interface ListItemsParams {
  q?: string;
  source_type?: ItemSourceType;
  list_id?: string;
  folder_id?: string;
  tag?: string[];
  is_read?: boolean;
  limit?: number;
  cursor?: string;
}

export interface ListItemsResponse {
  items: SavedItemRecord[];
  next_cursor?: string | null;
}

export interface SaveItemRequest {
  url: string;
  source_type: ItemSourceType;
  title?: string | null;
  notes?: string | null;
  tags?: string[];
  is_read?: boolean;
  list_id?: string | null;
  properties?: Record<string, unknown>;
}

export interface UpdateItemRequest {
  title?: string | null;
  notes?: string | null;
  tags?: string[];
  is_read?: boolean;
  list_id?: string | null;
  properties?: Record<string, unknown>;
}

export interface DeleteItemResponse {
  id: string;
  is_deleted: true;
  updated_at: string;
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
    request_id?: string;
    details?: Record<string, unknown>;
  };
}

/**
 * Typed client interface for `apps/api`.
 * Every method name matches the OpenAPI `operationId` and future MCP tool name.
 */
export type TrashEntityType = 'stash' | 'collection' | 'acorn';

export interface TrashItem {
  id: string;
  name: string;
  entity_type: TrashEntityType;
  parent_id: string | null;
  icon_token: string | null;
  deleted_children_count: number;
  deleted_at: string;
}

export interface TrashListResponse {
  items: TrashItem[];
}

export interface RestoreTrashTarget {
  entity_type: TrashEntityType;
  id: string;
}

export interface RestoreTrashRequest {
  items: RestoreTrashTarget[];
  include_children?: boolean;
}

export interface RestoredTrashItem {
  id: string;
  name: string;
  entity_type: TrashEntityType;
  parent_id: string | null;
  restored_to_root: boolean;
}

export interface RestoreTrashResponse {
  restored: RestoredTrashItem[];
  not_found: string[];
}

export interface EmptyTrashResponse {
  deleted_count: number;
}

export type GlobalSearchEntityType = 'stashes' | 'collections' | 'acorns' | 'traits';

export interface SearchBreadcrumb {
  id: string;
  name: string;
  item_type: CollectionNodeType;
}

export interface SearchStashHit {
  id: string;
  name: string;
  description: string | null;
  icon_token: string | null;
  parent_id: string | null;
  breadcrumbs: SearchBreadcrumb[];
  snippet: string | null;
}

export interface SearchCollectionHit {
  id: string;
  name: string;
  description: string | null;
  icon_token: string | null;
  parent_id: string | null;
  item_count: number;
  breadcrumbs: SearchBreadcrumb[];
  snippet: string | null;
}

export interface SearchAcornHit {
  id: string;
  title: string | null;
  url: string;
  source_type: SourceType;
  tags: string[];
  list_id: string | null;
  list_name: string | null;
  breadcrumbs: SearchBreadcrumb[];
  snippet: string | null;
}

export interface SearchTraitHit {
  property_id: string;
  key: string;
  label: string;
  type: PropertyDefinition['type'];
  owner_type: PropertyOwnerType;
  owner_id: string;
  owner_name: string;
  matched_item_id: string | null;
  matched_item_title: string | null;
  matched_value: unknown;
  breadcrumbs: SearchBreadcrumb[];
  snippet: string | null;
}

export interface GlobalSearchParams {
  q: string;
  types?: GlobalSearchEntityType[];
}

export interface GlobalSearchResponse {
  query: string;
  stashes: SearchStashHit[];
  collections: SearchCollectionHit[];
  acorns: SearchAcornHit[];
  traits: SearchTraitHit[];
}

export type MoveInheritanceStrategy = 'merge' | 'drop_old' | 'detach_inheritance';
export type MoveCollisionResolution = 'keep_existing' | 'adopt_target';

export interface MovePreviewRequest {
  item_ids: string[];
  target_parent_id: string | null;
}

export interface MovePreviewItem {
  id: string;
  name: string;
  item_type: CollectionNodeType;
  own_trait_count: number;
  descendant_count: number;
}

export interface MoveTraitCollision {
  key: string;
  existing_label: string;
  existing_type: PropertyDefinition['type'];
  target_label: string;
  target_type: PropertyDefinition['type'];
  type_mismatch: boolean;
}

export interface MovePreviewResponse {
  requires_confirmation: boolean;
  circular_error: string | null;
  target_name: string | null;
  incoming_traits: PropertyDefinition[];
  affected_items: MovePreviewItem[];
  collisions: MoveTraitCollision[];
  total_affected_descendants: number;
}

export interface MoveCommitRequest {
  item_ids: string[];
  target_parent_id: string | null;
  strategy: MoveInheritanceStrategy;
  resolve_collisions?: MoveCollisionResolution;
}

export interface MoveCommitResponse {
  moved_ids: string[];
  target_parent_id: string | null;
  strategy: MoveInheritanceStrategy;
  dropped_trait_count: number;
}

export interface DuplicateCopy {
  id: string;
  title: string | null;
  url: string;
  source_type: SourceType;
  list_id: string | null;
  list_name: string | null;
  breadcrumbs: SearchBreadcrumb[];
  created_at: string;
}

export interface DuplicateGroup {
  normalized_url: string;
  scope: 'same_collection' | 'cross_collection';
  copies: DuplicateCopy[];
}

export interface DuplicatesResponse {
  groups: DuplicateGroup[];
  total_duplicate_groups: number;
  total_extra_copies: number;
}

export interface DeadLinksScanRequest {
  max_items?: number;
}

export interface DeadLinkHit {
  id: string;
  title: string | null;
  url: string;
  source_type: SourceType;
  status_code: number | null;
  reason: string;
  list_id: string | null;
  list_name: string | null;
  breadcrumbs: SearchBreadcrumb[];
}

export interface DeadLinksResponse {
  checked_count: number;
  dead_links: DeadLinkHit[];
  truncated: boolean;
}

export interface SquirrelApiClient {
  /** `GET /health` */
  health_check(): Promise<HealthResponse>;

  /** `GET /v1/folders` — Scope: `read:items` */
  get_folder_tree(): Promise<FolderTreeResponse>;

  /** `GET /v1/lists` — Scope: `read:items` */
  list_collections(params?: ListCollectionsParams): Promise<ListCollectionsResponse>;

  /** `POST /v1/lists` — Scope: `write:items` */
  create_collection(input: CreateListRequest): Promise<ListRecord>;

  /** `GET /v1/lists/{list_id}` — Scope: `read:items` */
  get_collection(listId: string): Promise<ListRecord>;

  /** `PATCH /v1/lists/{list_id}` — Scope: `write:items` */
  update_collection(listId: string, input: UpdateListRequest): Promise<ListRecord>;

  /** `DELETE /v1/lists/{list_id}` (soft delete) — Scope: `write:items` */
  delete_collection(listId: string): Promise<DeleteListResponse>;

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

  /** `GET /v1/properties/effective` — Scope: `read:items` */
  get_effective_properties(
    ownerType: PropertyOwnerType,
    ownerId: string,
  ): Promise<EffectivePropertiesResponse>;

  /** `POST /v1/properties` — Scope: `write:items` */
  create_property(input: CreatePropertyRequest): Promise<PropertyDefinition>;

  /** `PATCH /v1/properties/{property_id}` — Scope: `write:items` */
  update_property(
    propertyId: string,
    input: UpdatePropertyRequest,
  ): Promise<PropertyDefinition>;

  /** `DELETE /v1/properties/{property_id}` (soft delete) — Scope: `write:items` */
  delete_property(propertyId: string): Promise<DeletePropertyResponse>;

  /** `GET /v1/trash` — Scope: `read:items` */
  list_trash(): Promise<TrashListResponse>;

  /** `POST /v1/trash/restore` — Scope: `write:items` */
  restore_trash_items(input: RestoreTrashRequest): Promise<RestoreTrashResponse>;

  /** `POST /v1/trash/delete` — Scope: `write:items` */
  delete_trash_items(input: RestoreTrashRequest): Promise<EmptyTrashResponse>;

  /** `DELETE /v1/trash` — Scope: `write:items` */
  empty_trash(): Promise<EmptyTrashResponse>;

  /** `GET /v1/search` — Scope: `read:items` */
  global_search(params: GlobalSearchParams): Promise<GlobalSearchResponse>;

  /** `POST /v1/moves/preview` — Scope: `read:items` */
  preview_move(input: MovePreviewRequest): Promise<MovePreviewResponse>;

  /** `POST /v1/moves/commit` — Scope: `write:items` */
  commit_move(input: MoveCommitRequest): Promise<MoveCommitResponse>;

  /** `GET /v1/cleanup/duplicates` — Scope: `read:items` */
  find_duplicate_items(): Promise<DuplicatesResponse>;

  /** `POST /v1/cleanup/dead-links` — Scope: `read:items` */
  scan_dead_links(input?: DeadLinksScanRequest): Promise<DeadLinksResponse>;
}
