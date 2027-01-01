/**
 * Squirrel — Headless Hook: useAskBurrow
 *
 * Context-aware, strictly READ-ONLY assistant powered directly by the user's
 * ephemeral in-memory Gemini API token. Fetches read-only context from
 * `SquirrelApiClient` and calls Gemini directly from the browser.
 */

import { useCallback, useState } from 'react';
import type {
  FolderTreeNode,
  SavedItemRecord,
  SquirrelApiClient,
} from '../apiClient';
import type { GeminiModelId, UseEphemeralSecretResult } from './useEphemeralSecret';

export type AskScope = 'collection' | 'stash' | 'all';

export interface AskCitation {
  entity_type: 'stash' | 'collection' | 'acorn';
  id: string;
  label: string;
  reason: string;
  /** Optional parent Collection ID so clicking an Acorn navigates to its Collection. */
  list_id?: string | null;
}

export interface AskMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  citations?: AskCitation[];
  scope: AskScope;
  modelId: GeminiModelId;
  error?: string;
}

export interface UseAskBurrowOptions {
  client: SquirrelApiClient;
  geminiToken: UseEphemeralSecretResult;
  activeNode: FolderTreeNode | null;
}

export interface UseAskBurrowResult {
  messages: AskMessage[];
  asking: boolean;
  ask: (question: string, scope: AskScope) => Promise<void>;
  clearMessages: () => void;
}

function flattenTree(
  nodes: FolderTreeNode[],
): Array<{ id: string; name: string; item_type: 'folder' | 'list'; parent_id: string | null; item_count: number }> {
  const out: Array<{
    id: string;
    name: string;
    item_type: 'folder' | 'list';
    parent_id: string | null;
    item_count: number;
  }> = [];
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
  return items.slice(0, 80).map((item) => ({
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

export function useAskBurrow({
  client,
  geminiToken,
  activeNode,
}: UseAskBurrowOptions): UseAskBurrowResult {
  const [messages, setMessages] = useState<AskMessage[]>([]);
  const [asking, setAsking] = useState<boolean>(false);

  const clearMessages = useCallback(() => {
    setMessages([]);
  }, []);

  const ask = useCallback(
    async (question: string, scope: AskScope) => {
      const trimmed = question.trim();
      if (!trimmed) return;

      const token = geminiToken.getSecret();
      const modelId = geminiToken.modelId;

      const userMsg: AskMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        text: trimmed,
        scope,
        modelId,
      };
      setMessages((prev) => [...prev, userMsg]);

      if (!token || !geminiToken.isValid) {
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: '',
            scope,
            modelId,
            error: 'Token cleared — add a valid Gemini token in Settings to keep asking.',
          },
        ]);
        return;
      }

      setAsking(true);
      try {
        // Gather strictly read-only context from apps/api.
        const treeRes = await client.get_folder_tree();
        const itemParams =
          scope === 'collection' && activeNode?.item_type === 'list'
            ? { list_id: activeNode.id }
            : scope === 'stash' && activeNode?.item_type === 'folder'
              ? { folder_id: activeNode.id }
              : {};

        const [itemsRes, propsRes] = await Promise.all([
          client.list_items(itemParams),
          activeNode && (scope === 'collection' || scope === 'stash')
            ? client
                .get_effective_properties(activeNode.item_type, activeNode.id)
                .catch(() => null)
            : Promise.resolve(null),
        ]);

        const compactItemsList = compactItems(itemsRes.items);
        const itemListMap = new Map<string, string | null>();
        for (const it of compactItemsList) {
          itemListMap.set(it.id, it.list_id);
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
          hierarchy: flattenTree(treeRes.nodes ?? []),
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
          'You are Squirrel Ask, a calm, strictly READ-ONLY editorial assistant for a local-first Save-It-Later app.',
          'Terminology: Stash = folder, Collection = list, Acorn = saved URL/Reel, Trait = custom property.',
          'You may ONLY summarize, search, spot missing Traits, and suggest organization.',
          'NEVER claim to create, move, rename, edit, or delete any Stash, Collection, Acorn, or Trait.',
          'Return valid JSON matching the schema with a concise `answer` and relevant `citations` referencing real IDs from the provided context.',
        ].join(' ');

        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelId)}:generateContent?key=${encodeURIComponent(token)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemInstruction }] },
              contents: [
                {
                  role: 'user',
                  parts: [
                    {
                      text: `Context (read-only JSON):\n${JSON.stringify(contextPayload)}\n\nQuestion: ${trimmed}`,
                    },
                  ],
                },
              ],
              generationConfig: {
                responseMimeType: 'application/json',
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
                  },
                },
              },
            }),
          },
        );

        if (!response.ok) {
          let errMsg = `Gemini API error (HTTP ${response.status})`;
          try {
            const errBody = (await response.json()) as { error?: { message?: string } };
            if (errBody?.error?.message) errMsg = errBody.error.message;
          } catch {
            // Keep default message
          }
          throw new Error(errMsg);
        }

        const data = (await response.json()) as {
          candidates?: Array<{
            content?: { parts?: Array<{ text?: string }> };
          }>;
        };
        const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '{}';
        const parsed = JSON.parse(rawText) as {
          answer?: string;
          citations?: AskCitation[];
        };

        const citations = (parsed.citations ?? []).map((c) => ({
          ...c,
          list_id: c.entity_type === 'acorn' ? itemListMap.get(c.id) ?? null : undefined,
        }));

        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: parsed.answer ?? 'No response generated.',
            citations,
            scope,
            modelId,
          },
        ]);
      } catch (err) {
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
          },
        ]);
      } finally {
        setAsking(false);
      }
    },
    [client, geminiToken, activeNode],
  );

  return {
    messages,
    asking,
    ask,
    clearMessages,
  };
}
