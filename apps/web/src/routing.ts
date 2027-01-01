/**
 * Lightweight client-side History API routing for Squirrel Web.
 * Uses human-readable hierarchy names instead of raw IDs:
 *   - `/`                                -> All Saved
 *   - `/settings`                        -> Settings
 *   - `/folders/<folder>/<subfolder>`    -> Folder / Subfolder
 *   - `/lists/<folder>/<subfolder>/<list>` -> List
 */

import type { FolderTreeNode } from '@squirrel/core';

export type AppRoute =
  | { view: 'home' }
  | { view: 'settings' }
  | { view: 'folder'; segments: string[] }
  | { view: 'list'; segments: string[] };

export function parseRoute(pathname: string): AppRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/settings') {
    return { view: 'settings' };
  }

  const parts = clean.split('/').filter(Boolean).map(decodeURIComponent);
  if (parts[0] === 'folders' && parts.length >= 2) {
    return { view: 'folder', segments: parts.slice(1) };
  }

  if (parts[0] === 'lists' && parts.length >= 2) {
    return { view: 'list', segments: parts.slice(1) };
  }

  return { view: 'home' };
}

/** Convert spaces in folder/list names to hyphens for clean URL pathnames. */
export function slugifySegment(name: string): string {
  return name.trim().replace(/\s+/g, '-');
}

export function buildRoutePath(route: AppRoute): string {
  switch (route.view) {
    case 'settings':
      return '/settings';
    case 'folder':
      return `/folders/${route.segments
        .map((seg) => encodeURIComponent(slugifySegment(seg)))
        .join('/')}`;
    case 'list':
      return `/lists/${route.segments
        .map((seg) => encodeURIComponent(slugifySegment(seg)))
        .join('/')}`;
    case 'home':
    default:
      return '/';
  }
}

export function buildNodeRoute(path: readonly FolderTreeNode[]): AppRoute {
  if (path.length === 0) {
    return { view: 'home' };
  }
  const last = path[path.length - 1];
  const segments = path.map((node) => slugifySegment(node.name));
  return {
    view: last.item_type === 'folder' ? 'folder' : 'list',
    segments,
  };
}

export function findNodeBySegments(
  nodes: readonly FolderTreeNode[],
  segments: readonly string[],
  expectedType?: 'folder' | 'list',
): FolderTreeNode | null {
  if (segments.length === 0) return null;

  let currentLevel: readonly FolderTreeNode[] = nodes;
  let matched: FolderTreeNode | null = null;

  for (let i = 0; i < segments.length; i += 1) {
    const segSlug = slugifySegment(segments[i]).toLowerCase();
    const isLast = i === segments.length - 1;
    const candidate = currentLevel.find((node) => {
      if (slugifySegment(node.name).toLowerCase() !== segSlug) return false;
      if (isLast && expectedType) return node.item_type === expectedType;
      if (!isLast) return node.item_type === 'folder';
      return true;
    });
    if (!candidate) return null;
    matched = candidate;
    currentLevel = candidate.children;
  }

  return matched;
}

export function navigateToRoute(route: AppRoute, replace = false): void {
  const nextPath = buildRoutePath(route);
  if (window.location.pathname === nextPath) {
    return;
  }
  if (replace) {
    window.history.replaceState(null, '', nextPath);
  } else {
    window.history.pushState(null, '', nextPath);
  }
}
