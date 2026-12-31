import { useEffect, useMemo, useState } from 'react';
import { createSquirrelApiClient, type FolderTreeNode } from '@squirrel/core';
import { useFolderTree, useItems, useLists } from '@squirrel/core/hooks';
import { BreadcrumbBar } from './components/BreadcrumbBar';
import { FolderWorkspace } from './components/FolderWorkspace';
import { QuickAddBar } from './components/QuickAddBar';
import { SavedItemsView, type SourceFilter } from './components/SavedItemsView';
import { Sidebar } from './components/Sidebar';

export function App() {
  const apiClient = useMemo(() => createSquirrelApiClient(), []);

  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showBranchItems, setShowBranchItems] = useState<boolean>(false);
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [apiHealthy, setApiHealthy] = useState<boolean | null>(null);

  const tree = useFolderTree(apiClient);
  const rootLists = useLists(apiClient, { item_type: 'list' });

  const activeNode = tree.findNode(selectedId);
  const breadcrumbPath = tree.getBreadcrumbPath(selectedId);

  const isRootView = activeNode === null;
  const isFolderView = activeNode?.item_type === 'folder';
  const isListView = activeNode?.item_type === 'list';

  const shouldLoadItems = isRootView || isListView || (isFolderView && showBranchItems);

  const itemsState = useItems(apiClient, {
    enabled: shouldLoadItems,
    list_id: isListView ? activeNode.id : undefined,
    folder_id: isFolderView && showBranchItems ? activeNode.id : undefined,
    source_type: sourceFilter === 'all' ? undefined : sourceFilter,
    q: searchQuery.trim() || undefined,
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

  const handleSelectNode = (node: FolderTreeNode) => {
    setSelectedId(node.id);
    setShowBranchItems(false);
  };

  const handleSelectAll = () => {
    setSelectedId(null);
    setShowBranchItems(false);
  };

  const handleCreateNode = async (
    parentId: string | null,
    itemType: 'folder' | 'list',
    name: string,
  ) => {
    const created =
      itemType === 'folder'
        ? await tree.createFolder(name, parentId)
        : await tree.createList(name, parentId);
    await rootLists.refresh();
    setSelectedId(created.id);
  };

  const handleDeleteNode = async (id: string) => {
    await tree.deleteNode(id);
    await rootLists.refresh();
    if (selectedId === id) {
      setSelectedId(null);
    }
    await itemsState.refresh();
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
        loading={tree.loading}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        onSelectAll={handleSelectAll}
        onSelectNode={handleSelectNode}
        onCreateNode={handleCreateNode}
        onDeleteNode={handleDeleteNode}
      />

      <main className="sq-main">
        <BreadcrumbBar
          sidebarCollapsed={sidebarCollapsed}
          path={breadcrumbPath}
          apiHealthy={apiHealthy}
          onExpandSidebar={() => setSidebarCollapsed(false)}
          onSelectAll={handleSelectAll}
          onSelectNode={handleSelectNode}
        />

        <div className="sq-canvas">
          <div className="sq-canvas-inner">
            {(tree.error || itemsState.error) && (
              <div className="sq-banner-error">
                {tree.error ?? itemsState.error}
              </div>
            )}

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
                  <h1 className="sq-page-title">📑 {activeNode.name}</h1>
                  <p className="sq-page-subtitle">
                    {activeNode.description ||
                      `${activeNode.item_count} saved item(s) in this list`}
                  </p>
                </div>
              </div>
            )}

            {shouldLoadItems && (
              <SavedItemsView
                items={itemsState.items}
                loading={itemsState.loading}
                sourceFilter={sourceFilter}
                searchQuery={searchQuery}
                emptyHint={
                  isListView
                    ? 'Paste an Instagram Reel or website URL above to save your first item in this list.'
                    : 'No saved items match your current view or filters.'
                }
                onChangeSourceFilter={setSourceFilter}
                onChangeSearchQuery={setSearchQuery}
                onToggleRead={handleToggleRead}
                onDeleteItem={handleDeleteItem}
              />
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
