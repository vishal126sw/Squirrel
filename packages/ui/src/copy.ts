/**
 * Squirrel — Centralized UI Copy (Playful Squirrel & Nuts Metaphor)
 *
 * Edit labels here to refine tone across the entire Web and Mobile UI
 * without touching components or headless logic.
 */

export const copy = {
  brand: {
    name: 'Squirrel',
    workspace: 'App',
  },
  nav: {
    allSaved: 'All Acorns',
    sectionLabel: 'Stashes & Collections',
    loading: 'Loading app…',
    dropToRoot: 'Drop here to move to root',
    collapseSidebar: 'Collapse sidebar',
    expandSidebar: 'Expand sidebar',
    settings: 'Settings',
    notifications: 'Notifications',
  },
  entities: {
    folder: 'Stash',
    folderPlural: 'Stashes',
    subfolder: 'Sub-stash',
    subfolderPlural: 'Sub-stashes',
    list: 'Collection',
    listPlural: 'Collections',
    item: 'Acorn',
    itemPlural: 'Acorns',
    property: 'Trait',
    propertyPlural: 'Traits',
  },
  actions: {
    newFolder: '+ New Stash',
    newSubfolder: '+ New Sub-stash',
    newList: '+ New Collection',
    stashIt: 'Stash it',
    saving: 'Stashing…',
    addTrait: '+ Add Trait',
    showTraits: (count: number) => `Traits (${count})`,
    hideTraits: 'Hide Traits',
    viewBranchItems: 'View all acorns in stash',
    hideBranchItems: 'Hide stash acorns',
    rename: 'Rename',
    uploadIcon: 'Upload Icon',
    removeIcon: 'Remove Icon',
    delete: 'Delete',
    confirmDelete: 'Confirm Delete?',
    setDefault: 'Set Default',
    isDefault: 'Default',
    markRead: 'Mark Seen',
    markUnread: 'Unseen',
    tableView: 'Table',
    cardView: 'Cards',
    apply: 'Apply',
    cancel: 'Cancel',
    add: 'Add',
  },
  placeholders: {
    url: 'Paste an Instagram Reel, YouTube, GitHub, X, or web URL…',
    title: 'Optional title (e.g., Motion study)',
    tags: 'Optional tags (comma-separated)',
    search: 'Search acorns…',
    folderName: 'New stash name…',
    subfolderName: 'Sub-stash name…',
    listName: 'Collection name…',
    traitName: 'Trait name (e.g., Priority, Rating)…',
    traitOptions: 'Options (comma-separated)…',
    unfiled: 'Unfiled (App root)',
  },
  empty: {
    folderTitle: 'Nothing here yet—time to forage.',
    folderHint: 'Create a collection or drop an acorn above to get started.',
    itemsTitle: 'Nothing stashed here yet.',
    itemsHint: 'Drop an acorn to get started.',
    searchHint: 'No acorns match your current filters.',
    traitsHint: (ownerType: string) =>
      `No traits on this ${ownerType} yet. Click + Add Trait to define one.`,
    notifications: 'All quiet in the app.',
  },
  inheritance: {
    title: (parentName: string) => `Inherit traits from "${parentName}"?`,
    description: (parentName: string, count: number, childType: string, childName: string) =>
      `"${parentName}" has ${count} active ${count === 1 ? 'trait' : 'traits'}. Should the new ${childType} "${childName}" inherit them automatically?`,
    confirmYes: 'Yes, inherit traits',
    confirmNo: 'No, start fresh',
  },
} as const;
