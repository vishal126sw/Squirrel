/**
 * Squirrel — Headless Hook: useAskBurrow
 *
 * Context-aware assistant powered directly by the user's ephemeral in-memory
 * Gemini API token. Supports a two-phase Proposal -> Confirmation action flow
 * validated against a strict client-side schema allowlist and live API state.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  detectUrlPlatform,
  type FolderTreeNode,
  type PropertyType,
  type RestoreTrashTarget,
  type SavedItemRecord,
  type SquirrelApiClient,
} from '../index';
import type { GeminiModelId, UseEphemeralSecretResult } from './useEphemeralSecret';

export type AskScope = 'collection' | 'stash' | 'all';

export interface AskCitation {
  entity_type: 'stash' | 'collection' | 'acorn';
  id: string;
  label: string;
  reason: string;
  list_id?: string | null;
}

export type AskActionType =
  | 'move_acorns'
  | 'create_node'
  | 'create_acorns'
  | 'rename'
  | 'add_trait'
  | 'set_trait_values'
  | 'soft_delete';

export const ASK_ALLOWED_ACTIONS: ReadonlyArray<{
  type: AskActionType;
  label: string;
}> = [
  { type: 'move_acorns', label: 'Move Acorns' },
  { type: 'create_node', label: 'Create Stash / Collection' },
  { type: 'create_acorns', label: 'Create Acorns (bulk URL add)' },
  { type: 'rename', label: 'Rename Stash / Collection / Acorn' },
  { type: 'add_trait', label: 'Add Trait' },
  { type: 'set_trait_values', label: 'Edit Trait values' },
  { type: 'soft_delete', label: 'Soft-Delete to Recycle Bin' },
] as const;

export type AskActionPlan =
  | {
      type: 'move_acorns';
      acorn_ids: string[];
      target_collection_id: string;
    }
  | {
      type: 'create_node';
      item_type: 'folder' | 'list';
      name: string;
      parent_id: string | null;
      inherit_parent_properties: boolean;
    }
  | {
      type: 'create_acorns';
      target_id: string;
      acorns: Array<{ url: string; title?: string | null }>;
    }
  | {
      type: 'rename';
      entity_type: 'stash' | 'collection' | 'acorn';
      target_id: string;
      new_name: string;
    }
  | {
      type: 'add_trait';
      owner_type: 'folder' | 'list';
      owner_id: string;
      label: string;
      trait_type: PropertyType;
      options?: string[];
    }
  | {
      type: 'set_trait_values';
      property_id: string;
      updates: Array<{ acorn_id: string; value_text: string }>;
    }
  | {
      type: 'soft_delete';
      targets: Array<{ entity_type: 'stash' | 'collection' | 'acorn'; id: string }>;
    };

export interface AskAffectedItem {
  id: string;
  label: string;
  detail: string;
}

export interface AskActionPreview {
  plan: AskActionPlan;
  summary: string;
  affectedItems: AskAffectedItem[];
  inheritanceNote: string | null;
  validationError: string | null;
  status: 'pending' | 'executing' | 'done' | 'cancelled' | 'undone';
  executionError: string | null;
  undoData?: unknown;
}

export interface AskMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  citations?: AskCitation[];
  actionPreview?: AskActionPreview;
  extractedUrls?: string[];
  scope: AskScope;
  modelId: GeminiModelId;
  error?: string;
  isBusyError?: boolean;
  retryPrompt?: string;
}

function extractUrlsFromText(text: string): string[] {
  if (!text) return [];
  const matches = text.match(/https?:\/\/[^\s<>"'`]+/gi) ?? [];
  const valid: string[] = [];
  for (const m of matches) {
    const cleaned = m
      .trim()
      .replace(/^[<("']+/, '')
      .replace(/[>)"',;]+$/, '')
      .trim();
    try {
      const parsed = new URL(cleaned);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        valid.push(cleaned);
      }
    } catch {
      // Skip invalid URL
    }
  }
  return Array.from(new Set(valid));
}

export interface UseAskBurrowOptions {
  client: SquirrelApiClient;
  geminiToken: UseEphemeralSecretResult;
  activeNode: FolderTreeNode | null;
  onMutated?: () => Promise<void>;
  onRenamed?: (info: {
    entityType: 'stash' | 'collection' | 'acorn';
    id: string;
    oldName: string;
    newName: string;
  }) => void;
}

export interface UseAskBurrowResult {
  messages: AskMessage[];
  asking: boolean;
  ask: (question: string, scope: AskScope, options?: { skipUserEcho?: boolean }) => Promise<void>;
  retryMessage: (messageId: string) => Promise<void>;
  confirmAction: (messageId: string) => Promise<void>;
  cancelAction: (messageId: string) => void;
  undoAction: (messageId: string) => Promise<void>;
  clearMessages: () => void;
}

interface FlatNode {
  id: string;
  name: string;
  item_type: 'folder' | 'list';
  parent_id: string | null;
  item_count: number;
}

const VALID_TRAIT_TYPES = new Set<PropertyType>([
  'text',
  'number',
  'url',
  'select',
  'multi_select',
  'checkbox',
  'date',
]);

function flattenTree(nodes: FolderTreeNode[]): FlatNode[] {
  const out: FlatNode[] = [];
  const walk = (list: FolderTreeNode[]) => {
    for (const n of list) {
      out.push({
        id: n.id,
        name: n.name,
        item_type: n.item_type,
        parent_id: n.parent_id,
        item_count: n.item_count,
      });
      if (n.children.length > 0) walk(n.children);
    }
  };
  walk(nodes);
  return out;
}

function compactItems(items: SavedItemRecord[]) {
  return items.slice(0, 100).map((item) => ({
    id: item.id,
    title: item.title || item.url,
    url: item.url,
    source_type: item.source_type,
    tags: item.tags,
    is_read: item.is_read,
    list_id: item.list_ids[0] ?? null,
    properties: item.properties ?? {},
  }));
}

function parseTraitInput(raw: string, type: PropertyType): unknown {
  if (type === 'checkbox') {
    const lower = raw.trim().toLowerCase();
    return lower === 'true' || lower === 'yes' || lower === '1';
  }
  if (type === 'number') {
    const n = Number(raw);
    return Number.isFinite(n) ? n : raw;
  }
  if (type === 'multi_select') {
    return raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return raw;
}

async function buildAndValidatePreview(
  client: SquirrelApiClient,
  rawPlan: Record<string, unknown>,
  flatNodes: FlatNode[],
  allItems: SavedItemRecord[],
  userPrompt: string,
  history: AskMessage[] = [],
): Promise<AskActionPreview | undefined> {
  const type = rawPlan.type as AskActionType | undefined;
  if (!type) return undefined;

  const nodesById = new Map(flatNodes.map((n) => [n.id, n]));
  const itemsById = new Map(allItems.map((i) => [i.id, i]));

  if (type === 'move_acorns') {
    const acornIds = Array.isArray(rawPlan.acorn_ids)
      ? rawPlan.acorn_ids.map(String)
      : [];
    const targetId = String(rawPlan.target_collection_id ?? '');
    const targetNode = nodesById.get(targetId);

    if (!targetNode || targetNode.item_type !== 'list') {
      return {
        plan: { type: 'move_acorns', acorn_ids: acornIds, target_collection_id: targetId },
        summary: `Move ${acornIds.length} Acorn(s)`,
        affectedItems: [],
        inheritanceNote: null,
        validationError: 'Target Collection does not exist in your app.',
        status: 'pending',
        executionError: null,
      };
    }

    const missing = acornIds.filter((id) => !itemsById.has(id));
    if (acornIds.length === 0 || missing.length > 0) {
      return {
        plan: { type: 'move_acorns', acorn_ids: acornIds, target_collection_id: targetId },
        summary: `Move Acorns to ${targetNode.name}`,
        affectedItems: [],
        inheritanceNote: null,
        validationError: 'One or more referenced Acorns were not found.',
        status: 'pending',
        executionError: null,
      };
    }

    let inheritanceNote: string | null = null;
    try {
      const eff = await client.get_effective_properties('list', targetNode.id);
      if (eff.properties.length > 0) {
        inheritanceNote = `Inherits ${eff.properties.length} Trait${
          eff.properties.length === 1 ? '' : 's'
        } from ${targetNode.name}`;
      }
    } catch {
      // Optional note
    }

    const affectedItems: AskAffectedItem[] = acornIds.map((id) => {
      const item = itemsById.get(id)!;
      const curListId = item.list_ids[0];
      const curListName = curListId ? nodesById.get(curListId)?.name ?? 'Unknown' : 'Unfiled';
      return {
        id,
        label: item.title || item.url,
        detail: `${curListName} → ${targetNode.name}`,
      };
    });

    return {
      plan: { type: 'move_acorns', acorn_ids: acornIds, target_collection_id: targetId },
      summary: `Move ${acornIds.length} Acorn${acornIds.length === 1 ? '' : 's'} to ${targetNode.name}`,
      affectedItems,
      inheritanceNote,
      validationError: null,
      status: 'pending',
      executionError: null,
    };
  }

  if (type === 'create_node') {
    const itemType = rawPlan.item_type === 'folder' ? 'folder' : 'list';
    const name = String(rawPlan.name ?? '').trim();
    const parentId = rawPlan.parent_id ? String(rawPlan.parent_id) : null;
    const inherit = Boolean(rawPlan.inherit_parent_properties);

    if (!name) {
      return {
        plan: {
          type: 'create_node',
          item_type: itemType,
          name,
          parent_id: parentId,
          inherit_parent_properties: inherit,
        },
        summary: `Create ${itemType === 'folder' ? 'Stash' : 'Collection'}`,
        affectedItems: [],
        inheritanceNote: null,
        validationError: 'Proposed name is empty.',
        status: 'pending',
        executionError: null,
      };
    }

    if (parentId) {
      const parent = nodesById.get(parentId);
      if (!parent || parent.item_type !== 'folder') {
        return {
          plan: {
            type: 'create_node',
            item_type: itemType,
            name,
            parent_id: parentId,
            inherit_parent_properties: inherit,
          },
          summary: `Create ${itemType === 'folder' ? 'Stash' : 'Collection'} "${name}"`,
          affectedItems: [],
          inheritanceNote: null,
          validationError: 'Target parent Stash does not exist.',
          status: 'pending',
          executionError: null,
        };
      }
    }

    const parentName = parentId ? nodesById.get(parentId)?.name ?? 'Stash' : 'App root';
    return {
      plan: {
        type: 'create_node',
        item_type: itemType,
        name,
        parent_id: parentId,
        inherit_parent_properties: inherit,
      },
      summary: `Create ${itemType === 'folder' ? 'Stash' : 'Collection'} "${name}" in ${parentName}`,
      affectedItems: [{ id: name, label: name, detail: `Parent: ${parentName}` }],
      inheritanceNote: inherit && parentId ? `Inherits Traits from ${parentName}` : null,
      validationError: null,
      status: 'pending',
      executionError: null,
    };
  }

  if (type === 'create_acorns') {
    const targetId = String(rawPlan.target_id ?? '');
    const targetNode = nodesById.get(targetId);

    const cleanToken = (raw: string): string =>
      raw
        .trim()
        .replace(/^[<("']+/, '')
        .replace(/[>)"',;]+$/, '')
        .trim();

    const isValidHttpUrl = (raw: string): boolean => {
      try {
        const parsed = new URL(raw);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
      } catch {
        return false;
      }
    };

    const candidates: Array<{ url: string; title?: string | null }> = [];
    const pushSplit = (rawStr: string, title?: string | null) => {
      const tokens = rawStr
        .split(/[\s,\n\r]+/)
        .map(cleanToken)
        .filter(Boolean);
      for (const tok of tokens) {
        candidates.push({ url: tok, title: tokens.length === 1 ? title : null });
      }
    };

    const rawSource = rawPlan.acorns ?? rawPlan.urls ?? rawPlan.items;
    if (typeof rawSource === 'string') {
      pushSplit(rawSource);
    } else if (Array.isArray(rawSource)) {
      for (const entry of rawSource) {
        if (typeof entry === 'string') {
          pushSplit(entry);
        } else if (entry && typeof entry === 'object') {
          const rec = entry as Record<string, unknown>;
          const rawUrl = String(rec.url ?? rec.href ?? '').trim();
          const title = rec.title ? String(rec.title).trim() : null;
          if (rawUrl) pushSplit(rawUrl, title);
        }
      }
    }

    // Fallback 1: extract http/https URLs directly from current userPrompt.
    if (candidates.length === 0 && userPrompt) {
      for (const u of extractUrlsFromText(userPrompt)) {
        candidates.push({ url: u, title: null });
      }
    }

    // Fallback 2: scan backwards through in-memory Ask history (most recent turn first).
    if (candidates.length === 0 && history.length > 0) {
      for (let i = history.length - 1; i >= 0; i--) {
        const msg = history[i];
        if (
          msg.actionPreview?.plan.type === 'create_acorns' &&
          msg.actionPreview.plan.acorns.length > 0
        ) {
          for (const a of msg.actionPreview.plan.acorns) {
            candidates.push({ url: a.url, title: a.title ?? null });
          }
          break;
        }
        if (msg.extractedUrls && msg.extractedUrls.length > 0) {
          for (const u of msg.extractedUrls) {
            candidates.push({ url: u, title: null });
          }
          break;
        }
      }
    }

    const validAcorns: Array<{ url: string; title?: string | null }> = [];
    const invalidUrls: string[] = [];
    for (const c of candidates) {
      if (isValidHttpUrl(c.url)) {
        validAcorns.push(c);
      } else {
        invalidUrls.push(c.url);
      }
    }

    if (!targetNode) {
      return {
        plan: { type: 'create_acorns', target_id: targetId, acorns: validAcorns },
        summary: `Add ${validAcorns.length} Acorn(s)`,
        affectedItems: [],
        inheritanceNote: null,
        validationError: 'Target Stash or Collection does not exist in your app.',
        status: 'pending',
        executionError: null,
      };
    }

    if (validAcorns.length === 0) {
      return {
        plan: { type: 'create_acorns', target_id: targetId, acorns: [] },
        summary: `Add Acorns to ${targetNode.name}`,
        affectedItems: [],
        inheritanceNote: null,
        validationError:
          invalidUrls.length > 0
            ? `No valid http/https URLs were provided. Invalid: ${invalidUrls.join(', ')}`
            : 'No valid http/https URLs were provided.',
        status: 'pending',
        executionError: null,
      };
    }

    return {
      plan: { type: 'create_acorns', target_id: targetId, acorns: validAcorns },
      summary: `Add ${validAcorns.length} Acorn${validAcorns.length === 1 ? '' : 's'} to ${targetNode.name}`,
      affectedItems: validAcorns.map((a, idx) => ({
        id: `${idx}-${a.url}`,
        label: a.title || a.url,
        detail: `→ ${targetNode.name}`,
      })),
      inheritanceNote:
        invalidUrls.length > 0
          ? `Skipped invalid URL(s): ${invalidUrls.join(', ')}`
          : null,
      validationError: null,
      status: 'pending',
      executionError: null,
    };
  }

  if (type === 'rename') {
    const rawEntity = rawPlan.entity_type ?? rawPlan.entityType;
    const entityType = rawEntity as 'stash' | 'collection' | 'acorn' | undefined;
    const targetId = String(
      rawPlan.target_id ?? rawPlan.targetId ?? rawPlan.id ?? '',
    ).trim();
    let newName = String(
      rawPlan.new_name ?? rawPlan.newName ?? rawPlan.name ?? '',
    ).trim();
    if (!newName && userPrompt) {
      const quoted = userPrompt.match(/\bto\s+["']([^"']+)["']/i);
      const bare = userPrompt.match(/\bto\s+([A-Za-z0-9 _-]{1,80})\s*$/i);
      newName = (quoted?.[1] ?? bare?.[1] ?? '').trim();
    }
    const labelType =
      entityType === 'stash'
        ? 'Stash'
        : entityType === 'collection'
          ? 'Collection'
          : 'Acorn';

    if (entityType !== 'stash' && entityType !== 'collection' && entityType !== 'acorn') {
      return {
        plan: { type: 'rename', entity_type: 'collection', target_id: targetId, new_name: newName },
        summary: 'Rename item',
        affectedItems: [],
        inheritanceNote: null,
        validationError: 'Invalid entity_type for rename (must be stash, collection, or acorn).',
        status: 'pending',
        executionError: null,
      };
    }

    if (!newName) {
      return {
        plan: { type: 'rename', entity_type: entityType, target_id: targetId, new_name: '' },
        summary: `Rename ${labelType}`,
        affectedItems: [],
        inheritanceNote: null,
        validationError: 'Proposed new name is empty.',
        status: 'pending',
        executionError: null,
      };
    }

    let currentName = '';
    if (entityType === 'acorn') {
      const item = itemsById.get(targetId);
      if (!item) {
        return {
          plan: { type: 'rename', entity_type: entityType, target_id: targetId, new_name: newName },
          summary: `Rename Acorn to "${newName}"`,
          affectedItems: [],
          inheritanceNote: null,
          validationError: 'Referenced Acorn does not exist in your app.',
          status: 'pending',
          executionError: null,
        };
      }
      currentName = item.title || item.url;
    } else {
      const node = nodesById.get(targetId);
      const expectedType = entityType === 'stash' ? 'folder' : 'list';
      if (!node || node.item_type !== expectedType) {
        return {
          plan: { type: 'rename', entity_type: entityType, target_id: targetId, new_name: newName },
          summary: `Rename ${labelType} to "${newName}"`,
          affectedItems: [],
          inheritanceNote: null,
          validationError: `Referenced ${labelType} does not exist in your app.`,
          status: 'pending',
          executionError: null,
        };
      }
      currentName = node.name;
    }

    if (currentName === newName) {
      return {
        plan: { type: 'rename', entity_type: entityType, target_id: targetId, new_name: newName },
        summary: `Rename ${labelType}: ${currentName} → ${newName}`,
        affectedItems: [],
        inheritanceNote: null,
        validationError: `New name is the same as the current name ("${currentName}").`,
        status: 'pending',
        executionError: null,
      };
    }

    return {
      plan: { type: 'rename', entity_type: entityType, target_id: targetId, new_name: newName },
      summary: `Rename ${labelType}: ${currentName} → ${newName}`,
      affectedItems: [
        { id: targetId, label: currentName, detail: `→ ${newName}` },
      ],
      inheritanceNote: null,
      validationError: null,
      status: 'pending',
      executionError: null,
    };
  }

  if (type === 'add_trait') {
    const ownerType = rawPlan.owner_type === 'folder' ? 'folder' : 'list';
    const ownerId = String(rawPlan.owner_id ?? '');
    const label = String(rawPlan.label ?? '').trim();
    const traitType = VALID_TRAIT_TYPES.has(rawPlan.trait_type as PropertyType)
      ? (rawPlan.trait_type as PropertyType)
      : 'text';
    const options = Array.isArray(rawPlan.options)
      ? rawPlan.options.map(String).filter(Boolean)
      : [];

    const owner = nodesById.get(ownerId);
    if (!owner || owner.item_type !== ownerType || !label) {
      return {
        plan: {
          type: 'add_trait',
          owner_type: ownerType,
          owner_id: ownerId,
          label,
          trait_type: traitType,
          options,
        },
        summary: `Add Trait "${label}"`,
        affectedItems: [],
        inheritanceNote: null,
        validationError: 'Target Stash/Collection or Trait label is invalid.',
        status: 'pending',
        executionError: null,
      };
    }

    return {
      plan: {
        type: 'add_trait',
        owner_type: ownerType,
        owner_id: ownerId,
        label,
        trait_type: traitType,
        options,
      },
      summary: `Add Trait "${label}" (${traitType}) to ${owner.name}`,
      affectedItems: [{ id: owner.id, label, detail: `On ${owner.name}` }],
      inheritanceNote:
        ownerType === 'folder'
          ? `Propagates to inheriting children of ${owner.name}`
          : null,
      validationError: null,
      status: 'pending',
      executionError: null,
    };
  }

  if (type === 'set_trait_values') {
    const propertyId = String(rawPlan.property_id ?? '');
    const updates = Array.isArray(rawPlan.updates)
      ? rawPlan.updates.map((u: Record<string, unknown>) => ({
          acorn_id: String(u.acorn_id ?? ''),
          value_text: String(u.value_text ?? ''),
        }))
      : [];

    const validUpdates = updates.filter((u) => itemsById.has(u.acorn_id));
    if (!propertyId || validUpdates.length === 0 || validUpdates.length !== updates.length) {
      return {
        plan: { type: 'set_trait_values', property_id: propertyId, updates },
        summary: 'Update Trait values',
        affectedItems: [],
        inheritanceNote: null,
        validationError: 'One or more Acorns or Trait IDs could not be verified.',
        status: 'pending',
        executionError: null,
      };
    }

    return {
      plan: { type: 'set_trait_values', property_id: propertyId, updates },
      summary: `Update Trait value on ${updates.length} Acorn${updates.length === 1 ? '' : 's'}`,
      affectedItems: updates.map((u) => ({
        id: u.acorn_id,
        label: itemsById.get(u.acorn_id)!.title || itemsById.get(u.acorn_id)!.url,
        detail: `Set to "${u.value_text}"`,
      })),
      inheritanceNote: null,
      validationError: null,
      status: 'pending',
      executionError: null,
    };
  }

  if (type === 'soft_delete') {
    const rawTargets = Array.isArray(rawPlan.targets) ? rawPlan.targets : [];
    const targets: Array<{ entity_type: 'stash' | 'collection' | 'acorn'; id: string }> =
      [];
    const affected: AskAffectedItem[] = [];

    for (const t of rawTargets) {
      const rec = t as Record<string, unknown>;
      const et = rec.entity_type;
      const id = String(rec.id ?? '');
      if (et === 'acorn') {
        const item = itemsById.get(id);
        if (!item) {
          return {
            plan: { type: 'soft_delete', targets: [] },
            summary: 'Move items to Recycle Bin',
            affectedItems: [],
            inheritanceNote: null,
            validationError: 'One or more Acorns no longer exist.',
            status: 'pending',
            executionError: null,
          };
        }
        targets.push({ entity_type: 'acorn', id });
        affected.push({
          id,
          label: item.title || item.url,
          detail: 'Acorn → Recycle Bin',
        });
      } else if (et === 'stash' || et === 'collection') {
        const node = nodesById.get(id);
        if (!node) {
          return {
            plan: { type: 'soft_delete', targets: [] },
            summary: 'Move items to Recycle Bin',
            affectedItems: [],
            inheritanceNote: null,
            validationError: 'One or more Stashes/Collections no longer exist.',
            status: 'pending',
            executionError: null,
          };
        }
        targets.push({ entity_type: et, id });
        affected.push({
          id,
          label: node.name,
          detail: `${et === 'stash' ? 'Stash' : 'Collection'} → Recycle Bin`,
        });
      }
    }

    if (targets.length === 0) return undefined;

    return {
      plan: { type: 'soft_delete', targets },
      summary: `Move ${targets.length} item${targets.length === 1 ? '' : 's'} to Recycle Bin`,
      affectedItems: affected,
      inheritanceNote: null,
      validationError: null,
      status: 'pending',
      executionError: null,
    };
  }

  return undefined;
}

export function useAskBurrow({
  client,
  geminiToken,
  activeNode,
  onMutated,
  onRenamed,
}: UseAskBurrowOptions): UseAskBurrowResult {
  const [messages, setMessages] = useState<AskMessage[]>([]);
  const [asking, setAsking] = useState<boolean>(false);
  const messagesRef = useRef<AskMessage[]>(messages);
  messagesRef.current = messages;

  const clearMessages = useCallback(() => {
    setMessages([]);
  }, []);

  // Automatically wipe in-memory history when the ephemeral Gemini token is cleared or expires.
  useEffect(() => {
    if (!geminiToken.hasSecret || !geminiToken.isValid) {
      setMessages([]);
    }
  }, [geminiToken.hasSecret, geminiToken.isValid]);

  const updatePreview = useCallback(
    (messageId: string, updater: (prev: AskActionPreview) => AskActionPreview) => {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId && m.actionPreview
            ? { ...m, actionPreview: updater(m.actionPreview) }
            : m,
        ),
      );
    },
    [],
  );

  const ask = useCallback(
    async (
      question: string,
      scope: AskScope,
      options?: { skipUserEcho?: boolean },
    ) => {
      const trimmed = question.trim();
      if (!trimmed) return;

      const token = geminiToken.getSecret();
      const modelId = geminiToken.modelId;

      if (!options?.skipUserEcho) {
        const promptUrls = extractUrlsFromText(trimmed);
        const userMsg: AskMessage = {
          id: `u-${Date.now()}`,
          role: 'user',
          text: trimmed,
          extractedUrls: promptUrls.length > 0 ? promptUrls : undefined,
          scope,
          modelId,
        };
        setMessages((prev) => [...prev, userMsg]);
      }

      if (!token || !geminiToken.isValid) {
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: '',
            scope,
            modelId,
            error:
              'Token cleared — add a valid Gemini token in Settings to keep asking.',
          },
        ]);
        return;
      }

      // Strict Scope Rule: if user explicitly references "this stash" / "current stash"
      // while NOT viewing a Stash, inform directly and never guess a target.
      if (
        /\b(this|current)\s+stash\b/i.test(trimmed) &&
        activeNode?.item_type !== 'folder'
      ) {
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: 'You are not currently viewing a Stash. Please open a Stash first or specify the exact Stash name.',
            scope,
            modelId,
          },
        ]);
        return;
      }

      setAsking(true);
      try {
        const treeRes = await client.get_folder_tree();
        const flatNodes = flattenTree(treeRes.nodes ?? []);

        const itemParams =
          scope === 'collection' && activeNode?.item_type === 'list'
            ? { list_id: activeNode.id }
            : scope === 'stash' && activeNode?.item_type === 'folder'
              ? { folder_id: activeNode.id }
              : {};

        const [scopedItemsRes, allItemsRes, propsRes] = await Promise.all([
          client.list_items(itemParams),
          client.list_items({}),
          activeNode && (scope === 'collection' || scope === 'stash')
            ? client
                .get_effective_properties(activeNode.item_type, activeNode.id)
                .catch(() => null)
            : Promise.resolve(null),
        ]);

        const compactItemsList = compactItems(scopedItemsRes.items);
        const itemListMap = new Map<string, string | null>();
        for (const it of allItemsRes.items) {
          itemListMap.set(it.id, it.list_ids[0] ?? null);
        }

        const contextPayload = {
          scope,
          active_node: activeNode
            ? {
                id: activeNode.id,
                name: activeNode.name,
                type: activeNode.item_type === 'folder' ? 'stash' : 'collection',
              }
            : null,
          hierarchy: flatNodes,
          effective_traits:
            propsRes?.properties.map((p) => ({
              id: p.id,
              label: p.label,
              type: p.type,
              inherited: p.inherited,
            })) ?? [],
          acorns: compactItemsList,
        };

        const systemInstruction = [
          'You are Squirrel Ask, a calm editorial assistant for a local-first Save-It-Later app.',
          'Terminology: Stash = folder (`item_type: "folder"`), Collection = list (`item_type: "list"`), Acorn = saved URL/Reel, Trait = custom property.',
          'For read-only or informational questions (including follow-ups like "what urls are not valid", "why did that fail", or "which ones were skipped"), return `answer` ONLY and OMIT `action_plan`. Never re-emit a duplicate `action_plan` card unless the user explicitly asks to add, move, create, update, or retry.',
          'CRITICAL PROPOSAL WORDING: When proposing an `action_plan`, NEVER say "I have added..." or "I have moved..." before the user confirms. Always use proposal wording like "I\'ve prepared a preview to add..." or "I\'ve prepared a preview to move...".',
          'STRICT FOLLOW-UP RULE: If the user\'s message is a follow-up to a previous turn or preview card (e.g., "what urls are not valid", "try again", "move those too") and does NOT say "this stash" / "current stash", resolve it strictly from the conversation history and previous action preview—do NOT default to inspecting Acorns in whatever Stash happens to be open behind the popup.',
          'When the user asks to make a supported change, you MUST populate `action_plan` with `type` AND all required fields for that type:',
          '- `create_node`: `type: "create_node"`, `item_type` ("folder" for Stash, "list" for Collection), `name` (non-empty string), `parent_id` (string ID or null for root), `inherit_parent_properties` (boolean).',
          '- `create_acorns`: `type: "create_acorns"`, `target_id` (target Stash or Collection ID), `acorns` (array of `{ url, title? }`).',
          '- `rename`: `type: "rename"`, `entity_type` ("stash"|"collection"|"acorn"), `target_id` (string), `new_name` (non-empty string different from current name). Use proposal wording: "I\'ve prepared a preview to rename...".',
          '- `move_acorns`: `type: "move_acorns"`, `acorn_ids` (non-empty string array), `target_collection_id` (string).',
          '- `add_trait`: `type: "add_trait"`, `owner_type` ("folder" | "list"), `owner_id` (string), `label` (string), `trait_type` ("text"|"number"|"url"|"select"|"multi_select"|"checkbox"|"date"), optional `options`.',
          '- `set_trait_values`: `type: "set_trait_values"`, `property_id` (string), `updates` (`[{ acorn_id, value_text }]`).',
          '- `soft_delete`: `type: "soft_delete"`, `targets` (`[{ entity_type: "stash"|"collection"|"acorn", id }]`).',
          'NEVER propose permanent deletion; `soft_delete` only moves to Recycle Bin.',
          'Use ONLY real IDs from the provided JSON context. Never invent IDs.',
        ].join(' ');

        // Build short-term in-memory conversation window (last 8 turns / 4 exchanges).
        const recentHistory = messagesRef.current
          .filter((m) => !m.error)
          .slice(-8)
          .map((m) => {
            if (m.role === 'user') {
              return {
                role: 'user',
                parts: [{ text: `[Scope: ${m.scope}] ${m.text}` }],
              };
            }
            let actionSummary = '';
            if (m.actionPreview) {
              const p = m.actionPreview;
              const errNote = p.validationError
                ? ` -> failed validation: ${p.validationError}`
                : p.executionError
                  ? ` -> error: ${p.executionError}`
                  : p.inheritanceNote
                    ? ` -> note: ${p.inheritanceNote}`
                    : '';
              actionSummary = `\n[Action preview: ${p.plan.type} (${p.summary}) | status: ${p.status}${errNote}]`;
            }
            return {
              role: 'model',
              parts: [{ text: `${m.text}${actionSummary}` }],
            };
          });

        const viewingLabel = activeNode
          ? `${activeNode.item_type === 'folder' ? 'Stash' : 'Collection'} "${activeNode.name}"`
          : 'Whole App (no Stash/Collection selected)';

        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelId)}:generateContent?key=${encodeURIComponent(token)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemInstruction }] },
              contents: [
                ...recentHistory,
                {
                  role: 'user',
                  parts: [
                    {
                      text: `Current view: ${viewingLabel}\nContext (JSON):\n${JSON.stringify(contextPayload)}\n\nUser request: ${trimmed}`,
                    },
                  ],
                },
              ],
              generationConfig: {
                responseMimeType: 'application/json',
                maxOutputTokens: 2048,
                responseSchema: {
                  type: 'OBJECT',
                  required: ['answer', 'citations'],
                  properties: {
                    answer: { type: 'STRING' },
                    citations: {
                      type: 'ARRAY',
                      items: {
                        type: 'OBJECT',
                        required: ['entity_type', 'id', 'label', 'reason'],
                        properties: {
                          entity_type: {
                            type: 'STRING',
                            enum: ['stash', 'collection', 'acorn'],
                          },
                          id: { type: 'STRING' },
                          label: { type: 'STRING' },
                          reason: { type: 'STRING' },
                        },
                      },
                    },
                    action_plan: {
                      type: 'OBJECT',
                      required: ['type'],
                      properties: {
                        type: {
                          type: 'STRING',
                          enum: [
                            'move_acorns',
                            'create_node',
                            'create_acorns',
                            'rename',
                            'add_trait',
                            'set_trait_values',
                            'soft_delete',
                          ],
                        },
                        target_id: {
                          type: 'STRING',
                          description: 'For create_acorns or rename: target Stash, Collection, or Acorn ID.',
                        },
                        entity_type: {
                          type: 'STRING',
                          enum: ['stash', 'collection', 'acorn'],
                          description: 'For rename: "stash", "collection", or "acorn".',
                        },
                        new_name: {
                          type: 'STRING',
                          description: 'For rename: non-empty new name different from the current name.',
                        },
                        acorns: {
                          type: 'ARRAY',
                          items: {
                            type: 'OBJECT',
                            properties: {
                              url: { type: 'STRING' },
                              title: { type: 'STRING', nullable: true },
                            },
                          },
                        },
                        acorn_ids: { type: 'ARRAY', items: { type: 'STRING' } },
                        target_collection_id: { type: 'STRING' },
                        item_type: {
                          type: 'STRING',
                          enum: ['folder', 'list'],
                          description: 'Required for create_node: "folder" for Stash, "list" for Collection.',
                        },
                        name: {
                          type: 'STRING',
                          description: 'Required for create_node: non-empty name of the new Stash or Collection.',
                        },
                        parent_id: {
                          type: 'STRING',
                          nullable: true,
                          description: 'For create_node: parent Stash ID or null for root.',
                        },
                        inherit_parent_properties: { type: 'BOOLEAN' },
                        owner_type: { type: 'STRING', enum: ['folder', 'list'] },
                        owner_id: { type: 'STRING' },
                        label: { type: 'STRING' },
                        trait_type: {
                          type: 'STRING',
                          enum: [
                            'text',
                            'number',
                            'url',
                            'select',
                            'multi_select',
                            'checkbox',
                            'date',
                          ],
                        },
                        options: { type: 'ARRAY', items: { type: 'STRING' } },
                        property_id: { type: 'STRING' },
                        updates: {
                          type: 'ARRAY',
                          items: {
                            type: 'OBJECT',
                            properties: {
                              acorn_id: { type: 'STRING' },
                              value_text: { type: 'STRING' },
                            },
                          },
                        },
                        targets: {
                          type: 'ARRAY',
                          items: {
                            type: 'OBJECT',
                            properties: {
                              entity_type: {
                                type: 'STRING',
                                enum: ['stash', 'collection', 'acorn'],
                              },
                              id: { type: 'STRING' },
                            },
                          },
                        },
                      },
                    },
                  },
                },
              },
            }),
          },
        );

        if (!response.ok) {
          let errMsg = `Gemini API error (HTTP ${response.status})`;
          let errStatus = '';
          try {
            const errBody = (await response.json()) as {
              error?: { message?: string; status?: string };
            };
            if (errBody?.error?.message) errMsg = errBody.error.message;
            if (errBody?.error?.status) errStatus = errBody.error.status;
          } catch {
            // Keep fallback message
          }
          const isBusy =
            response.status === 503 ||
            errStatus === 'UNAVAILABLE' ||
            /high demand|overloaded|unavailable/i.test(errMsg);
          const customErr = new Error(
            isBusy
              ? 'Gemini is busy right now — please try again in a moment.'
              : errMsg,
          ) as Error & { isBusy?: boolean };
          customErr.isBusy = isBusy;
          throw customErr;
        }

        const data = (await response.json()) as {
          candidates?: Array<{
            content?: { parts?: Array<{ text?: string }> };
          }>;
        };
        const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '{}';
        const cleanedJson = rawText
          .trim()
          .replace(/^```(?:json)?\s*/i, '')
          .replace(/\s*```$/, '');

        let parsed: {
          answer?: string;
          citations?: AskCitation[];
          action_plan?: Record<string, unknown>;
        };
        try {
          parsed = JSON.parse(cleanedJson) as typeof parsed;
        } catch {
          // Graceful recovery if Gemini truncated mid-JSON string.
          const match = cleanedJson.match(/"answer"\s*:\s*"((?:[^"\\]|\\.)*)/);
          const recoveredAnswer = match
            ? match[1]
                .replace(/\\n/g, '\n')
                .replace(/\\"/g, '"')
                .replace(/\\\\/g, '\\')
            : cleanedJson;
          parsed = { answer: recoveredAnswer, citations: [] };
        }

        const citations = (parsed.citations ?? []).map((c) => ({
          ...c,
          list_id: c.entity_type === 'acorn' ? itemListMap.get(c.id) ?? null : undefined,
        }));

        const actionPreview = parsed.action_plan
          ? await buildAndValidatePreview(
              client,
              parsed.action_plan,
              flatNodes,
              allItemsRes.items,
              trimmed,
              messagesRef.current,
            )
          : undefined;

        const assistantExtractedUrls =
          actionPreview?.plan.type === 'create_acorns' &&
          actionPreview.plan.acorns.length > 0
            ? actionPreview.plan.acorns.map((a) => a.url)
            : undefined;

        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: parsed.answer ?? 'No response generated.',
            citations,
            actionPreview,
            extractedUrls: assistantExtractedUrls,
            scope,
            modelId,
          },
        ]);
      } catch (err) {
        const isBusyError = Boolean((err as { isBusy?: boolean })?.isBusy);
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: '',
            scope,
            modelId,
            error:
              err instanceof Error
                ? err.message
                : 'Failed to get a response from Gemini.',
            isBusyError,
            retryPrompt: trimmed,
          },
        ]);
      } finally {
        setAsking(false);
      }
    },
    [client, geminiToken, activeNode],
  );

  const retryMessage = useCallback(
    async (messageId: string) => {
      const target = messagesRef.current.find((m) => m.id === messageId);
      if (!target?.retryPrompt) return;
      setMessages((prev) => prev.filter((m) => m.id !== messageId));
      await ask(target.retryPrompt, target.scope, { skipUserEcho: true });
    },
    [ask],
  );

  const cancelAction = useCallback(
    (messageId: string) => {
      updatePreview(messageId, (p) => ({
        ...p,
        status: 'cancelled',
        executionError: null,
      }));
    },
    [updatePreview],
  );

  const confirmAction = useCallback(
    async (messageId: string) => {
      const targetMsg = messages.find((m) => m.id === messageId);
      const preview = targetMsg?.actionPreview;
      if (!preview || preview.status !== 'pending' || preview.validationError) {
        return;
      }

      updatePreview(messageId, (p) => ({
        ...p,
        status: 'executing',
        executionError: null,
      }));

      try {
        // Re-validate against live API state to detect stale previews.
        const [treeRes, itemsRes] = await Promise.all([
          client.get_folder_tree(),
          client.list_items({}),
        ]);
        const liveNodes = new Map(
          flattenTree(treeRes.nodes ?? []).map((n) => [n.id, n]),
        );
        const liveItems = new Map(itemsRes.items.map((i) => [i.id, i]));

        const plan = preview.plan;
        let undoData: unknown = null;

        if (plan.type === 'move_acorns') {
          const dest = liveNodes.get(plan.target_collection_id);
          if (!dest || dest.item_type !== 'list') {
            throw new Error('Preview is stale — target Collection no longer exists.');
          }
          const prevListMap: Array<{ acorn_id: string; prev_list_id: string | null }> =
            [];
          for (const id of plan.acorn_ids) {
            const item = liveItems.get(id);
            if (!item) {
              throw new Error('Preview is stale — an Acorn was deleted before Confirm.');
            }
            prevListMap.push({ acorn_id: id, prev_list_id: item.list_ids[0] ?? null });
          }
          for (const id of plan.acorn_ids) {
            await client.update_item(id, { list_id: plan.target_collection_id });
          }
          undoData = { type: 'move_acorns', items: prevListMap };
        } else if (plan.type === 'create_node') {
          if (plan.parent_id && !liveNodes.has(plan.parent_id)) {
            throw new Error('Preview is stale — parent Stash no longer exists.');
          }
          const created = await client.create_collection({
            name: plan.name,
            item_type: plan.item_type,
            parent_id: plan.parent_id,
            inherit_parent_properties: plan.inherit_parent_properties,
          });
          undoData = { type: 'create_node', id: created.id };
        } else if (plan.type === 'create_acorns') {
          const targetNode = liveNodes.get(plan.target_id);
          if (!targetNode) {
            throw new Error('Preview is stale — target Stash or Collection was deleted.');
          }
          let destListId = targetNode.id;
          let createdCollectionId: string | null = null;
          if (targetNode.item_type === 'folder') {
            const existingChildList = Array.from(liveNodes.values()).find(
              (n) => n.parent_id === targetNode.id && n.item_type === 'list',
            );
            if (existingChildList) {
              destListId = existingChildList.id;
            } else {
              const col = await client.create_collection({
                name: 'Saved Links',
                item_type: 'list',
                parent_id: targetNode.id,
                inherit_parent_properties: true,
              });
              destListId = col.id;
              createdCollectionId = col.id;
            }
          }

          const existingInDest = new Set(
            itemsRes.items
              .filter((i) => i.list_ids.includes(destListId))
              .map((i) => i.url.trim().toLowerCase()),
          );

          const createdAcornIds: string[] = [];
          for (const entry of plan.acorns) {
            if (existingInDest.has(entry.url.trim().toLowerCase())) {
              continue;
            }
            const detected = detectUrlPlatform(entry.url);
            const saved = await client.save_item({
              url: entry.url,
              source_type: detected.sourceType,
              title: entry.title ?? null,
              list_id: destListId,
            });
            createdAcornIds.push(saved.id);
            existingInDest.add(entry.url.trim().toLowerCase());
          }
          undoData = {
            type: 'create_acorns',
            acorn_ids: createdAcornIds,
            created_collection_id: createdCollectionId,
          };
        } else if (plan.type === 'rename') {
          if (plan.entity_type === 'acorn') {
            const item = liveItems.get(plan.target_id);
            if (!item) {
              throw new Error('Preview is stale — Acorn was deleted before Confirm.');
            }
            const prevTitle = item.title ?? null;
            await client.update_item(plan.target_id, { title: plan.new_name });
            undoData = {
              type: 'rename',
              entity_type: 'acorn',
              target_id: plan.target_id,
              prev_name: prevTitle,
              applied_name: plan.new_name,
            };
          } else {
            const node = liveNodes.get(plan.target_id);
            if (!node) {
              throw new Error('Preview is stale — target Stash/Collection was deleted.');
            }
            const prevName = node.name;
            await client.update_collection(plan.target_id, { name: plan.new_name });
            undoData = {
              type: 'rename',
              entity_type: plan.entity_type,
              target_id: plan.target_id,
              prev_name: prevName,
              applied_name: plan.new_name,
            };
          }
        } else if (plan.type === 'add_trait') {
          if (!liveNodes.has(plan.owner_id)) {
            throw new Error('Preview is stale — target Stash/Collection was deleted.');
          }
          const created = await client.create_property({
            owner_type: plan.owner_type,
            owner_id: plan.owner_id,
            label: plan.label,
            type: plan.trait_type,
            options: plan.options,
          });
          undoData = { type: 'add_trait', id: created.id };
        } else if (plan.type === 'set_trait_values') {
          const prevValues: Array<{ acorn_id: string; prev: unknown }> = [];
          for (const u of plan.updates) {
            const item = liveItems.get(u.acorn_id);
            if (!item) {
              throw new Error('Preview is stale — an Acorn was deleted.');
            }
            prevValues.push({
              acorn_id: u.acorn_id,
              prev: item.properties?.[plan.property_id] ?? null,
            });
          }
          // Determine property type if available from first item's owner, fallback text.
          for (const u of plan.updates) {
            await client.update_item(u.acorn_id, {
              properties: {
                [plan.property_id]: parseTraitInput(u.value_text, 'text'),
              },
            });
          }
          undoData = {
            type: 'set_trait_values',
            property_id: plan.property_id,
            prevValues,
          };
        } else if (plan.type === 'soft_delete') {
          const restoreTargets: RestoreTrashTarget[] = [];
          for (const t of plan.targets) {
            if (t.entity_type === 'acorn') {
              if (!liveItems.has(t.id)) {
                throw new Error('Preview is stale — an Acorn was already deleted.');
              }
              await client.delete_item(t.id);
              restoreTargets.push({ entity_type: 'acorn', id: t.id });
            } else {
              if (!liveNodes.has(t.id)) {
                throw new Error(
                  'Preview is stale — a Stash or Collection was already deleted.',
                );
              }
              await client.delete_collection(t.id);
              restoreTargets.push({ entity_type: t.entity_type, id: t.id });
            }
          }
          undoData = { type: 'soft_delete', targets: restoreTargets };
        }

        if (plan.type === 'rename' && onRenamed && undoData) {
          const ud = undoData as {
            entity_type: 'stash' | 'collection' | 'acorn';
            target_id: string;
            prev_name: string | null;
            applied_name: string;
          };
          onRenamed({
            entityType: ud.entity_type,
            id: ud.target_id,
            oldName: ud.prev_name ?? '',
            newName: ud.applied_name,
          });
        } else if (onMutated) {
          await onMutated();
        }
        updatePreview(messageId, (p) => ({
          ...p,
          status: 'done',
          undoData,
        }));
      } catch (err) {
        updatePreview(messageId, (p) => ({
          ...p,
          status: 'pending',
          executionError:
            err instanceof Error ? err.message : 'Action failed to execute.',
        }));
      }
    },
    [client, messages, onMutated, updatePreview],
  );

  const undoAction = useCallback(
    async (messageId: string) => {
      const targetMsg = messages.find((m) => m.id === messageId);
      const preview = targetMsg?.actionPreview;
      if (!preview || preview.status !== 'done' || !preview.undoData) {
        return;
      }

      const undo = preview.undoData as Record<string, unknown>;
      try {
        if (undo.type === 'move_acorns') {
          const items = undo.items as Array<{
            acorn_id: string;
            prev_list_id: string | null;
          }>;
          for (const it of items) {
            await client.update_item(it.acorn_id, { list_id: it.prev_list_id });
          }
        } else if (undo.type === 'create_node') {
          await client.delete_collection(String(undo.id));
        } else if (undo.type === 'create_acorns') {
          const acornIds = (undo.acorn_ids as string[]) ?? [];
          for (const id of acornIds) {
            await client.delete_item(id);
          }
          if (undo.created_collection_id) {
            await client.delete_collection(String(undo.created_collection_id));
          }
        } else if (undo.type === 'rename') {
          if (undo.entity_type === 'acorn') {
            await client.update_item(String(undo.target_id), {
              title: (undo.prev_name as string | null) ?? null,
            });
          } else {
            await client.update_collection(String(undo.target_id), {
              name: String(undo.prev_name ?? ''),
            });
          }
        } else if (undo.type === 'add_trait') {
          await client.delete_property(String(undo.id));
        } else if (undo.type === 'set_trait_values') {
          const propId = String(undo.property_id);
          const prevValues = undo.prevValues as Array<{
            acorn_id: string;
            prev: unknown;
          }>;
          for (const pv of prevValues) {
            await client.update_item(pv.acorn_id, {
              properties: { [propId]: pv.prev },
            });
          }
        } else if (undo.type === 'soft_delete') {
          const targets = undo.targets as RestoreTrashTarget[];
          await client.restore_trash_items({ items: targets, include_children: false });
        }

        if (undo.type === 'rename' && onRenamed) {
          onRenamed({
            entityType: undo.entity_type as 'stash' | 'collection' | 'acorn',
            id: String(undo.target_id),
            oldName: String(undo.applied_name ?? ''),
            newName: String(undo.prev_name ?? ''),
          });
        } else if (onMutated) {
          await onMutated();
        }
        updatePreview(messageId, (p) => ({
          ...p,
          status: 'undone',
          executionError: null,
        }));
      } catch (err) {
        updatePreview(messageId, (p) => ({
          ...p,
          executionError:
            err instanceof Error ? err.message : 'Could not undo action.',
        }));
      }
    },
    [client, messages, onMutated, updatePreview],
  );

  return {
    messages,
    asking,
    ask,
    retryMessage,
    confirmAction,
    cancelAction,
    undoAction,
    clearMessages,
  };
}
