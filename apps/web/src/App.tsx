import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  createSquirrelApiClient,
  type FolderTreeNode,
  type MoveCollisionResolution,
  type MoveInheritanceStrategy,
  type MovePreviewResponse,
  type RestoreTrashTarget,
} from '@squirrel/core';
import { copy } from '@squirrel/ui';
import {
  useAskBurrow,
  useEffectiveProperties,
  useEphemeralSecret,
  useFolderTree,
  useGlobalSearch,
  useItemProperties,
  useItems,
  useKeyboardShortcuts,
  useLists,
  useNotifications,
  useTrash,
  type AskCitation,
} from '@squirrel/core/hooks';
import { AskModal } from './components/AskModal';
import { BreadcrumbBar } from './components/BreadcrumbBar';
import { FolderWorkspace } from './components/FolderWorkspace';
import { GlobalSearchModal } from './components/GlobalSearchModal';
import { MoveConfirmModal } from './components/MoveConfirmModal';
import { NodeIcon } from './components/Icons';
import { InheritPromptModal } from './components/InheritPromptModal';
import { PropertiesPanel } from './components/PropertiesPanel';
import { QuickAddBar } from './components/QuickAddBar';
import { SavedItemsView, type SourceFilter } from './components/SavedItemsView';
import { SettingsView } from './components/SettingsView';
import { Sidebar } from './components/Sidebar';
import { StashHealthModal, type StashHealthTab } from './components/StashHealthModal';
import {
  buildNodeRoute,
  findNodeBySegments,
  navigateToRoute,
  parseRoute,
} from './routing';

export function App() {
  const apiClient = useMemo(() => createSquirrelApiClient(), []);

  const initialRoute = useMemo(() => parseRoute(window.location.pathname), []);

  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [defaultNodeId, setDefaultNodeId] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem('squirrel.defaultNodeId');
    } catch {
      return null;
    }
  });
  const [pendingRoute, setPendingRoute] = useState(
    initialRoute.view === 'folder' || initialRoute.view === 'list'
      ? initialRoute
      : null,
  );
  const [settingsOpen, setSettingsOpen] = useState<boolean>(
    initialRoute.view === 'settings',
  );
  const [showBranchItems, setShowBranchItems] = useState<boolean>(false);
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [globalSearchOpen, setGlobalSearchOpen] = useState<boolean>(false);
  const [askOpen, setAskOpen] = useState<boolean>(false);
  const [healthOpen, setHealthOpen] = useState<boolean>(false);
  const [healthTab, setHealthTab] = useState<StashHealthTab>('duplicates');
  const [createTrigger, setCreateTrigger] = useState<{
    seq: number;
    parentId: string | null;
    itemType: 'folder' | 'list';
  } | null>(null);
  const [pendingMove, setPendingMove] = useState<{
    itemIds: string[];
    targetParentId: string | null;
    preview: MovePreviewResponse;
  } | null>(null);
  const [committingMove, setCommittingMove] = useState<boolean>(false);
  const [apiHealthy, setApiHealthy] = useState<boolean | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [inheritPrompt, setInheritPrompt] = useState<{
    parentId: string;
    parentName: string;
    itemType: 'folder' | 'list';
    name: string;
    propertyCount: number;
  } | null>(null);

  useEffect(() => {
    const handlePopState = () => {
      const next = parseRoute(window.location.pathname);
      if (next.view === 'settings') {
        setSettingsOpen(true);
        setSelectedId(null);
        setPendingRoute(null);
      } else if (next.view === 'folder' || next.view === 'list') {
        setSettingsOpen(false);
        setPendingRoute(next);
      } else {
        setSettingsOpen(false);
        setSelectedId(null);
        setPendingRoute(null);
      }
      setShowBranchItems(false);
      setActionError(null);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const geminiToken = useEphemeralSecret({ defaultTtlMinutes: 30 });
  const notifications = useNotifications();
  const tree = useFolderTree(apiClient);
  const rootLists = useLists(apiClient, { item_type: 'list' });
  const trash = useTrash(apiClient);
  const globalSearch = useGlobalSearch(apiClient);

  // Resolve name-based folder/list URLs once the tree has loaded,
  // or land on the user's configured default folder/list when opening `/`.
  useEffect(() => {
    if (tree.nodes.length === 0) return;
    if (pendingRoute) {
      const match = findNodeBySegments(
        tree.nodes,
        pendingRoute.segments,
        pendingRoute.view,
      );
      if (match) {
        setSelectedId(match.id);
      }
      setPendingRoute(null);
      return;
    }
    if (!settingsOpen && selectedId === null && defaultNodeId && window.location.pathname === '/') {
      const defaultNode = tree.findNode(defaultNodeId);
      if (defaultNode) {
        setSelectedId(defaultNode.id);
        const fullPath = tree.getBreadcrumbPath(defaultNode.id);
        if (fullPath.length > 0) {
          navigateToRoute(buildNodeRoute(fullPath), true);
        }
      }
    }
  }, [pendingRoute, tree, settingsOpen, selectedId, defaultNodeId]);

  const handleSetDefault = (id: string | null) => {
    setDefaultNodeId(id);
    try {
      if (id) {
        window.localStorage.setItem('squirrel.defaultNodeId', id);
      } else {
        window.localStorage.removeItem('squirrel.defaultNodeId');
      }
    } catch {
      // Ignore storage errors in restricted browsing modes
    }
  };

  const activeNode = settingsOpen ? null : tree.findNode(selectedId);
  const breadcrumbPath = settingsOpen ? [] : tree.getBreadcrumbPath(selectedId);

  const isRootView = !settingsOpen && activeNode === null;
  const isFolderView = !settingsOpen && activeNode?.item_type === 'folder';
  const isListView = !settingsOpen && activeNode?.item_type === 'list';

  const shouldLoadItems =
    !settingsOpen &&
    (isRootView || isListView || (isFolderView && showBranchItems));

  const itemsState = useItems(apiClient, {
    enabled: shouldLoadItems,
    list_id: isListView ? activeNode.id : undefined,
    folder_id: isFolderView && showBranchItems ? activeNode.id : undefined,
    source_type: sourceFilter === 'all' ? undefined : sourceFilter,
    q: searchQuery.trim() || undefined,
  });

  const effectiveProps = useEffectiveProperties(apiClient, {
    ownerType: activeNode ? activeNode.item_type : null,
    ownerId: activeNode ? activeNode.id : null,
    enabled: !settingsOpen && activeNode !== null,
  });

  const itemProps = useItemProperties(apiClient, async () => {
    await itemsState.refresh();
  });

  const runFlipSlideAfterRefresh = async (
    itemSelector: string,
    refreshFn: () => Promise<void>,
  ) => {
    const before = new Map<string, number>();
    document.querySelectorAll(itemSelector).forEach((node) => {
      const id =
        node.getAttribute('data-node-id') ?? node.getAttribute('data-item-id');
      if (id) {
        before.set(id, node.getBoundingClientRect().top);
      }
    });

    await refreshFn();

    window.requestAnimationFrame(() => {
      document.querySelectorAll(itemSelector).forEach((node) => {
        const id =
          node.getAttribute('data-node-id') ?? node.getAttribute('data-item-id');
        if (!id || !before.has(id)) return;
        const afterTop = node.getBoundingClientRect().top;
        const dy = (before.get(id) ?? afterTop) - afterTop;
        if (Math.abs(dy) < 1) return;

        const el = node as HTMLElement;
        el.style.transition = 'none';
        el.style.transform = `translateY(${dy}px)`;
        void el.offsetHeight;
        el.style.transition = 'transform 750ms cubic-bezier(0.22, 1, 0.36, 1)';
        el.style.transform = 'translateY(0)';
        window.setTimeout(() => {
          el.style.transition = '';
          el.style.transform = '';
        }, 800);
      });
    });
  };

  const askState = useAskBurrow({
    client: apiClient,
    geminiToken,
    activeNode,
    onMutated: async () => {
      await Promise.all([
        tree.refresh(),
        rootLists.refresh(),
        itemsState.refresh(),
        effectiveProps.refresh(),
        trash.refresh(),
      ]);
    },
    onRenamed: ({ entityType, id, newName }) => {
      const isAcorn = entityType === 'acorn';
      if (!isAcorn) {
        setSidebarCollapsed(false);
      }
      const selector = isAcorn
        ? `[data-item-id="${CSS.escape(id)}"]`
        : `[data-node-id="${CSS.escape(id)}"]`;
      const groupSelector = isAcorn ? '[data-item-id]' : '[data-node-id]';
      const reducedMotion =
        window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      const el = document.querySelector(selector);
      if (reducedMotion || !el) {
        if (el) {
          el.classList.add('sq-rename-highlight');
          window.setTimeout(() => el.classList.remove('sq-rename-highlight'), 1200);
        }
        return;
      }

      // Step 1 (0–750ms): Animate rename in place.
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const textEl = el.querySelector(
        isAcorn ? '.sq-item-title-btn' : '.sq-tree-name',
      );
      if (textEl && newName) {
        textEl.textContent = newName;
      }
      el.classList.remove('sq-rename-highlight');
      void (el as HTMLElement).offsetWidth;
      el.classList.add('sq-rename-highlight');

      // Step 2: 1s stationary pause holding highlight so user can read the new name.
      // Step 3 (1000ms+): 750ms FLIP-slide to the new sorted position, then fade out highlight.
      window.setTimeout(() => {
        void runFlipSlideAfterRefresh(groupSelector, async () => {
          await Promise.all([
            tree.refresh(),
            rootLists.refresh(),
            itemsState.refresh(),
          ]);
        });
        window.setTimeout(() => {
          el.classList.remove('sq-rename-highlight');
        }, 800);
      }, 1000);
    },
  });

  const handleOpenAsk = () => {
    if (!geminiToken.hasSecret || !geminiToken.isValid) {
      notifications.notify({
        level: 'warning',
        title: 'Gemini API token required',
        message: 'Gemini API token is not set. Add it to start asking:',
        actionLabel: copy.nav.settings,
        onAction: () => handleOpenSettings(),
      });
      return;
    }
    setAskOpen(true);
  };

  const blinkTargetElement = (selector: string) => {
    window.setTimeout(() => {
      const el = document.querySelector(selector);
      if (!el) return;
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.remove('sq-highlight-blink');
      // Force reflow so repeated clicks re-trigger the animation.
      void (el as HTMLElement).offsetWidth;
      el.classList.add('sq-highlight-blink');
      window.setTimeout(() => {
        el.classList.remove('sq-highlight-blink');
      }, 1900);
    }, 220);
  };

  const handleHoverCitation = (citation: AskCitation | null) => {
    document
      .querySelectorAll('.sq-hover-blink')
      .forEach((node) => node.classList.remove('sq-hover-blink'));
    if (!citation) return;

    let el: Element | null = null;
    if (citation.entity_type === 'acorn') {
      el = document.querySelector(`[data-item-id="${CSS.escape(citation.id)}"]`);
      if (!el && citation.list_id) {
        el = document.querySelector(`[data-node-id="${CSS.escape(citation.list_id)}"]`);
      }
    } else {
      el = document.querySelector(`[data-node-id="${CSS.escape(citation.id)}"]`);
    }

    if (el) {
      el.classList.add('sq-hover-blink');
    }
  };

  const handleNavigateCitation = (citation: AskCitation) => {
    if (citation.entity_type === 'acorn') {
      handleJumpToNodeId(citation.list_id ?? null);
      blinkTargetElement(`[data-item-id="${CSS.escape(citation.id)}"]`);
    } else {
      setSidebarCollapsed(false);
      handleJumpToNodeId(citation.id);
      blinkTargetElement(`[data-node-id="${CSS.escape(citation.id)}"]`);
    }
  };

  const shortcuts = useKeyboardShortcuts({
    search: () => setGlobalSearchOpen((prev) => !prev),
    ask: () => {
      if (askOpen) {
        setAskOpen(false);
      } else {
        handleOpenAsk();
      }
    },
    settings: () => handleOpenSettings(),
    home: () => handleSelectAll(),
    newStash: () => {
      const parentId =
        activeNode?.item_type === 'folder'
          ? activeNode.id
          : activeNode?.parent_id ?? null;
      setSidebarCollapsed(false);
      setCreateTrigger((prev) => ({
        seq: (prev?.seq ?? 0) + 1,
        parentId,
        itemType: 'folder',
      }));
    },
    newCollection: () => {
      const parentId =
        activeNode?.item_type === 'folder'
          ? activeNode.id
          : activeNode?.parent_id ?? null;
      setSidebarCollapsed(false);
      setCreateTrigger((prev) => ({
        seq: (prev?.seq ?? 0) + 1,
        parentId,
        itemType: 'list',
      }));
    },
    toggleSidebar: () => setSidebarCollapsed((c) => !c),
  });

  useEffect(() => {
    let active = true;
    apiClient
      .health_check()
      .then((res) => {
        if (active) setApiHealthy(res.status === 'ok');
      })
      .catch(() => {
        if (active) setApiHealthy(false);
      });
    return () => {
      active = false;
    };
  }, [apiClient]);

  const branchLists: FolderTreeNode[] = useMemo(
    () => tree.getListsInBranch(isFolderView ? activeNode.id : null),
    [tree, isFolderView, activeNode],
  );

  const canDropOn = useCallback(
    (draggedId: string, targetFolderId: string): boolean => {
      if (draggedId === targetFolderId) return false;
      const targetNode = tree.findNode(targetFolderId);
      if (!targetNode || targetNode.item_type !== 'folder') return false;
      // Prevent dropping a folder into any of its own descendants
      if (tree.isDescendant(draggedId, targetFolderId)) return false;
      return true;
    },
    [tree],
  );

  const handleSelectNode = (node: FolderTreeNode) => {
    setSettingsOpen(false);
    setSelectedId(node.id);
    setPendingRoute(null);
    setShowBranchItems(false);
    setActionError(null);
    const fullPath = tree.getBreadcrumbPath(node.id);
    navigateToRoute(
      fullPath.length > 0
        ? buildNodeRoute(fullPath)
        : { view: node.item_type === 'folder' ? 'folder' : 'list', segments: [node.name] },
    );
  };

  const handleSelectAll = () => {
    setSettingsOpen(false);
    setSelectedId(null);
    setPendingRoute(null);
    setShowBranchItems(false);
    setActionError(null);
    navigateToRoute({ view: 'home' });
  };

  const handleOpenSettings = () => {
    setSettingsOpen(true);
    setPendingRoute(null);
    setActionError(null);
    navigateToRoute({ view: 'settings' });
  };

  const performCreateNode = async (
    parentId: string | null,
    itemType: 'folder' | 'list',
    name: string,
    inheritParentProperties: boolean,
  ) => {
    setActionError(null);
    const created =
      itemType === 'folder'
        ? await tree.createFolder(name, parentId, inheritParentProperties)
        : await tree.createList(name, parentId, inheritParentProperties);
    await rootLists.refresh();
    setSettingsOpen(false);
    setSelectedId(created.id);
    const parentSegments = parentId
      ? tree.getBreadcrumbPath(parentId).map((n) => n.name)
      : [];
    navigateToRoute({
      view: itemType === 'folder' ? 'folder' : 'list',
      segments: [...parentSegments, created.name],
    });
  };

  const handleCreateNode = async (
    parentId: string | null,
    itemType: 'folder' | 'list',
    name: string,
  ) => {
    if (parentId) {
      try {
        const parentEff = await apiClient.get_effective_properties('folder', parentId);
        if (parentEff.properties.length > 0) {
          const parentNode = tree.findNode(parentId);
          setInheritPrompt({
            parentId,
            parentName: parentNode?.name ?? 'Parent folder',
            itemType,
            name,
            propertyCount: parentEff.properties.length,
          });
          return;
        }
      } catch {
        // Proceed with non-inheriting create if parent schema lookup fails
      }
    }
    await performCreateNode(parentId, itemType, name, false);
  };

  const handleRenameNode = async (id: string, name: string) => {
    setActionError(null);
    try {
      await tree.renameNode(id, name);
      await rootLists.refresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to rename item.');
    }
  };

  const handleSetNodeIcon = async (id: string, iconToken: string | null) => {
    setActionError(null);
    try {
      await tree.setNodeIcon(id, iconToken);
      await rootLists.refresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to update icon.');
    }
  };

  const commitMoveAction = async (
    itemIds: string[],
    targetParentId: string | null,
    strategy: MoveInheritanceStrategy,
    resolveCollisions: MoveCollisionResolution = 'keep_existing',
  ) => {
    setCommittingMove(true);
    try {
      await apiClient.commit_move({
        item_ids: itemIds,
        target_parent_id: targetParentId,
        strategy,
        resolve_collisions: resolveCollisions,
      });
      await tree.refresh();
      await rootLists.refresh();
      await effectiveProps.refresh();
      await itemsState.refresh();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Could not move selected items.',
      );
      await tree.refresh();
    } finally {
      setCommittingMove(false);
    }
  };

  const handleMoveNodes = async (ids: string[], parentId: string | null) => {
    setActionError(null);
    const filteredIds = ids.filter((id) => {
      const current = tree.findNode(id);
      return !current || (current.parent_id ?? null) !== parentId;
    });
    if (filteredIds.length === 0) return;

    try {
      const preview = await apiClient.preview_move({
        item_ids: filteredIds,
        target_parent_id: parentId,
      });
      if (preview.circular_error) {
        setActionError(preview.circular_error);
        notifications.push('warning', preview.circular_error);
        return;
      }
      if (preview.requires_confirmation) {
        setPendingMove({
          itemIds: filteredIds,
          targetParentId: parentId,
          preview,
        });
        return;
      }
      await commitMoveAction(filteredIds, parentId, 'merge', 'keep_existing');
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Could not move item to that folder.',
      );
      await tree.refresh();
    }
  };

  const handleBulkDeleteNodes = async (ids: string[]) => {
    setActionError(null);
    const idSet = new Set(ids);
    const selectedTrail = selectedId ? tree.getBreadcrumbPath(selectedId) : [];
    const wasSelectedAffected =
      selectedId !== null &&
      (idSet.has(selectedId) || selectedTrail.some((n) => idSet.has(n.id)));

    for (const id of ids) {
      await tree.deleteNode(id);
    }
    await rootLists.refresh();
    await trash.refresh();
    if (wasSelectedAffected) {
      setSelectedId(null);
      navigateToRoute({ view: 'home' }, true);
    } else {
      await itemsState.refresh();
    }
  };

  const handleDeleteNode = async (id: string) => {
    setActionError(null);
    const selectedTrail = selectedId ? tree.getBreadcrumbPath(selectedId) : [];
    const wasSelectedAffected =
      selectedId === id || selectedTrail.some((n) => n.id === id);

    await tree.deleteNode(id);
    await rootLists.refresh();
    await trash.refresh();
    if (wasSelectedAffected) {
      setSelectedId(null);
      navigateToRoute({ view: 'home' }, true);
    } else {
      await itemsState.refresh();
    }
  };

  const handleRestoreTrash = async (
    targets: RestoreTrashTarget[],
    includeChildren: boolean,
  ) => {
    const res = await trash.restoreItems(targets, { includeChildren });
    await tree.refresh();
    await rootLists.refresh();
    await itemsState.refresh();

    const movedToRoot = res.restored.filter((r) => r.restored_to_root);
    if (movedToRoot.length > 0) {
      notifications.push(
        'info',
        `Restored ${movedToRoot.map((m) => m.name).join(', ')} to root because its original parent is still deleted.`,
      );
    }
  };

  const handleDeleteTrash = async (targets: RestoreTrashTarget[]) => {
    await trash.deleteItems(targets);
  };

  const handleEmptyTrash = async () => {
    await trash.emptyTrash();
  };

  const handleJumpToNodeId = (nodeId: string | null) => {
    if (!nodeId) {
      handleSelectAll();
      return;
    }
    const found = tree.findNode(nodeId);
    if (found) {
      handleSelectNode(found);
    } else {
      handleSelectAll();
    }
  };

  const handleSaveItem = async (
    input: Parameters<typeof itemsState.saveItem>[0],
  ) => {
    await itemsState.saveItem(input);
    await tree.refresh();
    await rootLists.refresh();
  };

  const handleDeleteItem = async (id: string) => {
    await itemsState.deleteItem(id);
    await tree.refresh();
    await rootLists.refresh();
    await trash.refresh();
  };

  const handleToggleRead = async (id: string, nextRead: boolean) => {
    await itemsState.updateItem(id, { is_read: nextRead });
  };

  return (
    <div className="sq-shell">
      <Sidebar
        collapsed={sidebarCollapsed}
        nodes={tree.nodes}
        selectedId={selectedId}
        defaultNodeId={defaultNodeId}
        settingsOpen={settingsOpen}
        loading={tree.loading}
        notificationsState={notifications}
        trashState={trash}
        createTrigger={createTrigger}
        onConsumeCreateTrigger={() => setCreateTrigger(null)}
        canDropOn={canDropOn}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        onSelectAll={handleSelectAll}
        onSelectNode={handleSelectNode}
        onSetDefault={handleSetDefault}
        onOpenSettings={handleOpenSettings}
        onOpenHealth={(tab) => {
          setHealthTab(tab);
          setHealthOpen(true);
        }}
        onCreateNode={handleCreateNode}
        onRenameNode={handleRenameNode}
        onSetNodeIcon={handleSetNodeIcon}
        onMoveNodes={handleMoveNodes}
        onDeleteNode={handleDeleteNode}
        onBulkDeleteNodes={handleBulkDeleteNodes}
        onRestoreTrash={handleRestoreTrash}
        onDeleteTrash={handleDeleteTrash}
        onEmptyTrash={handleEmptyTrash}
      />

      <main className="sq-main">
        <BreadcrumbBar
          sidebarCollapsed={sidebarCollapsed}
          path={breadcrumbPath}
          apiHealthy={apiHealthy}
          onExpandSidebar={() => setSidebarCollapsed(false)}
          onSelectAll={handleSelectAll}
          onSelectNode={handleSelectNode}
          onOpenAsk={handleOpenAsk}
          onOpenSearch={() => setGlobalSearchOpen(true)}
        />

        <div className="sq-canvas">
          <div className="sq-canvas-inner">
            {(actionError || tree.error || itemsState.error) && (
              <div className="sq-banner-error">
                {actionError ?? tree.error ?? itemsState.error}
              </div>
            )}

            {settingsOpen ? (
              <SettingsView
                geminiToken={geminiToken}
                notifications={notifications}
                shortcuts={shortcuts}
                treeNodes={tree.nodes}
              />
            ) : (
              <>
                <QuickAddBar
                  fixedListId={isListView ? activeNode.id : null}
                  availableLists={branchLists}
                  onSaveItem={handleSaveItem}
                />

                {(isRootView || isFolderView) && (
                  <FolderWorkspace
                    folder={isFolderView ? activeNode : null}
                    childNodes={isFolderView ? activeNode.children : tree.nodes}
                    showBranchItems={showBranchItems}
                    onToggleBranchItems={() => setShowBranchItems((prev) => !prev)}
                    onSelectNode={handleSelectNode}
                    onCreateChild={handleCreateNode}
                  />
                )}

                {isListView && (
                  <div className="sq-page-header">
                    <div>
                      <h1 className="sq-page-title">
                        <NodeIcon
                          itemType="list"
                          iconToken={activeNode.icon_token}
                          size={22}
                        />{' '}
                        {activeNode.name}
                      </h1>
                      <p className="sq-page-subtitle sq-tabular">
                        {activeNode.description ||
                          `${activeNode.item_count} ${copy.entities.itemPlural.toLowerCase()} in this ${copy.entities.list.toLowerCase()}`}
                      </p>
                    </div>
                  </div>
                )}

                {activeNode && (
                  <PropertiesPanel
                    ownerName={activeNode.name}
                    ownerType={activeNode.item_type}
                    properties={effectiveProps.properties}
                    loading={effectiveProps.loading}
                    onAddProperty={async (input) => {
                      await effectiveProps.createProperty(input);
                      await itemsState.refresh();
                    }}
                    onDeleteProperty={async (propertyId) => {
                      await effectiveProps.deleteProperty(propertyId);
                      await itemsState.refresh();
                    }}
                  />
                )}

                {shouldLoadItems && (
                  <SavedItemsView
                    scopeKey={activeNode?.id ?? 'root'}
                    items={itemsState.items}
                    loading={itemsState.loading}
                    sourceFilter={sourceFilter}
                    searchQuery={searchQuery}
                    effectiveProperties={
                      activeNode ? effectiveProps.properties : []
                    }
                    emptyHint={
                      isListView
                        ? 'Paste an Instagram Reel or website URL above to save your first item in this list.'
                        : 'No saved items match your current view or filters.'
                    }
                    onChangeSourceFilter={setSourceFilter}
                    onChangeSearchQuery={setSearchQuery}
                    onToggleRead={handleToggleRead}
                    onDeleteItem={handleDeleteItem}
                    onSetPropertyValue={async (itemId, propertyId, value) => {
                      await itemProps.setPropertyValue(itemId, propertyId, value);
                    }}
                  />
                )}
              </>
            )}
          </div>
        </div>
      </main>

      {inheritPrompt && (
        <InheritPromptModal
          parentName={inheritPrompt.parentName}
          childName={inheritPrompt.name}
          childType={inheritPrompt.itemType}
          propertyCount={inheritPrompt.propertyCount}
          onConfirm={(inherit) => {
            const p = inheritPrompt;
            setInheritPrompt(null);
            void performCreateNode(p.parentId, p.itemType, p.name, inherit);
          }}
          onCancel={() => setInheritPrompt(null)}
        />
      )}

      <GlobalSearchModal
        open={globalSearchOpen}
        searchState={globalSearch}
        onClose={() => setGlobalSearchOpen(false)}
        onSelectStash={(hit) => handleJumpToNodeId(hit.id)}
        onSelectCollection={(hit) => handleJumpToNodeId(hit.id)}
        onSelectAcorn={(hit) => handleJumpToNodeId(hit.list_id)}
        onSelectTrait={(hit) => handleJumpToNodeId(hit.owner_id)}
      />

      <AskModal
        open={askOpen}
        activeNode={activeNode}
        geminiToken={geminiToken}
        askState={askState}
        onClose={() => {
          handleHoverCitation(null);
          setAskOpen(false);
        }}
        onOpenSettings={handleOpenSettings}
        onNavigateCitation={handleNavigateCitation}
        onHoverCitation={handleHoverCitation}
      />

      <StashHealthModal
        open={healthOpen}
        initialTab={healthTab}
        apiClient={apiClient}
        onClose={() => setHealthOpen(false)}
        onSoftDeleteItem={handleDeleteItem}
      />

      {pendingMove && (
        <MoveConfirmModal
          preview={pendingMove.preview}
          submitting={committingMove}
          onConfirm={(strategy, resolveCollisions) => {
            const m = pendingMove;
            setPendingMove(null);
            void commitMoveAction(
              m.itemIds,
              m.targetParentId,
              strategy,
              resolveCollisions,
            );
          }}
          onCancel={() => setPendingMove(null)}
        />
      )}
    </div>
  );
}
