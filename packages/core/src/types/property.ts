/**
 * Squirrel — Custom Property & Inheritable Schema Types
 */

export type PropertyOwnerType = 'folder' | 'list';

export type PropertyType =
  | 'text'
  | 'number'
  | 'url'
  | 'select'
  | 'multi_select'
  | 'checkbox'
  | 'date';

export interface PropertyDefinition {
  id: string;
  owner_type: PropertyOwnerType;
  owner_id: string;
  key: string;
  label: string;
  type: PropertyType;
  options: string[];
  position: number;
  is_deleted: boolean;
  updated_at: string;
}

export interface EffectiveProperty extends PropertyDefinition {
  /** True when inherited from an ancestor folder; false when owned by this node. */
  inherited: boolean;
  /** Node ID that defines this property. */
  source_id: string;
  /** Display name of the defining folder or list. */
  source_name: string;
}

export interface EffectivePropertiesResponse {
  owner_type: PropertyOwnerType;
  owner_id: string;
  inherit_parent_properties: boolean;
  properties: EffectiveProperty[];
}

export interface CreatePropertyRequest {
  owner_type: PropertyOwnerType;
  owner_id: string;
  label: string;
  key?: string;
  type: PropertyType;
  options?: string[];
  position?: number;
}

export interface UpdatePropertyRequest {
  label?: string;
  type?: PropertyType;
  options?: string[];
  position?: number;
}

export interface DeletePropertyResponse {
  id: string;
  is_deleted: true;
  updated_at: string;
}
