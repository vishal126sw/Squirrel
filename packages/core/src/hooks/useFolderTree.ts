/**
 * Squirrel — Headless Hook: useFolderTree
 *
 * Manages the recursive Folder -> Subfolder -> List hierarchy fetched from
 * `SquirrelApiClient.get_folder_tree()`. Contains zero UI markup or styling.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  FolderTreeNode,
  ListRecord,
  SquirrelApiClient,
} from '../apiClient';

function findNodeInTree(
  nodes: readonly FolderTreeNode[],
  targetId: string,
): FolderTreeNode | null {
  for (const node of nodes) {
    if (node.id === targetId) {
      return node;
    }
    const found = findNodeInTree(node.children, targetId);
    if (found) {
      return found;
    }
  }
  return null;
}

function buildPathInTree(
  nodes: readonly FolderTreeNode[],
  targetId: string,
): FolderTreeNode[] | null {
  for (const node of nodes) {
    if (node.id === targetId) {
      return [node];
    }
    const subPath = buildPathInTree(node.children, targetId);
    if (subPath) {
      return [node, ...subPath];
    }
  }
  return null;
}

function collectDescendantLists(node: FolderTreeNode): FolderTreeNode[] {
  if (node.item_type === 'list') {
    return [node];
  }
  const collected: FolderTreeNode[] = [];
  for (const child of node.children) {
    collected.push(...collectDescendantLists(child));
  }
  return collected;
}

function isDescendantInTree(
  nodes: readonly FolderTreeNode[],
  ancestorId: string,
  possibleDescendantId: string,
): boolean {
  const ancestor = findNodeInTree(nodes, ancestorId);
  if (!ancestor) return false;
  return findNodeInTree(ancestor.children, possibleDescendantId) !== null;
}

export interface UseFolderTreeResult {
  nodes: FolderTreeNode[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  findNode: (id: string | null) => FolderTreeNode | null;
  getBreadcrumbPath: (id: string | null) => FolderTreeNode[];
  getListsInBranch: (folderId: string | null) => FolderTreeNode[];
  isDescendant: (ancestorId: string, possibleDescendantId: string) => boolean;
  createFolder: (
    name: string,
    parentId?: string | null,
    inheritParentProperties?: boolean,
  ) => Promise<ListRecord>;
  createList: (
    name: string,
    parentId?: string | null,
    inheritParentProperties?: boolean,
  ) => Promise<ListRecord>;
  renameNode: (id: string, name: string) => Promise<ListRecord>;
  setNodeIcon: (id: string, iconToken: string | null) => Promise<ListRecord>;
  moveNode: (id: string, parentId: string | null) => Promise<ListRecord>;
  deleteNode: (id: string) => Promise<void>;
}

export function useFolderTree(client: SquirrelApiClient): UseFolderTreeResult {
  const [nodes, setNodes] = useState<FolderTreeNode[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await client.get_folder_tree();
      setNodes(res.nodes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load folders.');
    } finally {
      setLoading(false);
    }
  }, [client]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const findNode = useCallback(
    (id: string | null): FolderTreeNode | null => {
      if (!id) return null;
      return findNodeInTree(nodes, id);
    },
    [nodes],
  );

  const getBreadcrumbPath = useCallback(
    (id: string | null): FolderTreeNode[] => {
      if (!id) return [];
      return buildPathInTree(nodes, id) ?? [];
    },
    [nodes],
  );

  const getListsInBranch = useCallback(
    (folderId: string | null): FolderTreeNode[] => {
      if (!folderId) {
        return nodes.flatMap((node) => collectDescendantLists(node));
      }
      const target = findNodeInTree(nodes, folderId);
      return target ? collectDescendantLists(target) : [];
    },
    [nodes],
  );

  const createFolder = useCallback(
    async (
      name: string,
      parentId: string | null = null,
      inheritParentProperties = false,
    ): Promise<ListRecord> => {
      const created = await client.create_collection({
        name,
        parent_id: parentId,
        item_type: 'folder',
        inherit_parent_properties: inheritParentProperties,
      });
      await refresh();
      return created;
    },
    [client, refresh],
  );

  const createList = useCallback(
    async (
      name: string,
      parentId: string | null = null,
      inheritParentProperties = false,
    ): Promise<ListRecord> => {
      const created = await client.create_collection({
        name,
        parent_id: parentId,
        item_type: 'list',
        inherit_parent_properties: inheritParentProperties,
      });
      await refresh();
      return created;
    },
    [client, refresh],
  );

  const isDescendant = useCallback(
    (ancestorId: string, possibleDescendantId: string): boolean => {
      return isDescendantInTree(nodes, ancestorId, possibleDescendantId);
    },
    [nodes],
  );

  const renameNode = useCallback(
    async (id: string, name: string): Promise<ListRecord> => {
      const updated = await client.update_collection(id, { name });
      await refresh();
      return updated;
    },
    [client, refresh],
  );

  const setNodeIcon = useCallback(
    async (id: string, iconToken: string | null): Promise<ListRecord> => {
      const updated = await client.update_collection(id, { icon_token: iconToken });
      await refresh();
      return updated;
    },
    [client, refresh],
  );

  const moveNode = useCallback(
    async (id: string, parentId: string | null): Promise<ListRecord> => {
      const updated = await client.update_collection(id, { parent_id: parentId });
      await refresh();
      return updated;
    },
    [client, refresh],
  );

  const deleteNode = useCallback(
    async (id: string): Promise<void> => {
      await client.delete_collection(id);
      await refresh();
    },
    [client, refresh],
  );

  return useMemo(
    () => ({
      nodes,
      loading,
      error,
      refresh,
      findNode,
      getBreadcrumbPath,
      getListsInBranch,
      isDescendant,
      createFolder,
      createList,
      renameNode,
      setNodeIcon,
      moveNode,
      deleteNode,
    }),
    [
      nodes,
      loading,
      error,
      refresh,
      findNode,
      getBreadcrumbPath,
      getListsInBranch,
      isDescendant,
      createFolder,
      createList,
      renameNode,
      setNodeIcon,
      moveNode,
      deleteNode,
    ],
  );
}
