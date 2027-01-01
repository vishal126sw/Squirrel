/**
 * Squirrel — Headless Hook: useKeyboardShortcuts
 *
 * Opt-in global keyboard shortcuts persisted locally under
 * `burrow_keyboard_shortcuts_v1`. Disabled by default.
 * Strictly separate from the in-memory ephemeral Gemini API token.
 */

import { useCallback, useEffect, useState } from 'react';

export type ShortcutAction =
  | 'search'
  | 'ask'
  | 'settings'
  | 'home'
  | 'newStash'
  | 'newCollection'
  | 'toggleSidebar';

export type ShortcutBindings = Record<ShortcutAction, string | null>;

export interface ShortcutConfig {
  enabled: boolean;
  bindings: ShortcutBindings;
}

export const SHORTCUT_STORAGE_KEY = 'burrow_keyboard_shortcuts_v2';

export const DEFAULT_SHORTCUT_BINDINGS: ShortcutBindings = {
  search: null,
  ask: null,
  settings: null,
  home: null,
  newStash: null,
  newCollection: null,
  toggleSidebar: null,
};

const RESERVED_BROWSER_COMBOS = new Set([
  'Mod+T',
  'Mod+W',
  'Mod+N',
  'Mod+R',
  'Mod+Q',
  'Mod+K',
  'Mod+F',
]);

const MODAL_TOGGLE_ACTIONS = new Set<ShortcutAction>(['search', 'ask']);

export function isMacPlatform(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);
}

const UNSAFE_BARE_KEYS = new Set([
  'Tab',
  'Enter',
  ' ',
  'Space',
  'Backspace',
  'Delete',
  'CapsLock',
  'NumLock',
  'ScrollLock',
]);

/** Normalize a KeyboardEvent into a portable combo string like `Mod+K` or `Alt+Shift+S`. */
export function eventToCombo(event: KeyboardEvent): string | null {
  const key = event.key;
  if (
    key === 'Control' ||
    key === 'Meta' ||
    key === 'Alt' ||
    key === 'Shift' ||
    key === 'Dead'
  ) {
    return null;
  }

  const hasModifier = event.ctrlKey || event.metaKey || event.altKey;
  if (!hasModifier && UNSAFE_BARE_KEYS.has(key)) {
    return null;
  }

  const parts: string[] = [];
  if (event.ctrlKey || event.metaKey) parts.push('Mod');
  if (event.altKey) parts.push('Alt');
  if (event.shiftKey) parts.push('Shift');

  const normalizedKey =
    key.length === 1 ? key.toUpperCase() : key;
  parts.push(normalizedKey);
  return parts.join('+');
}

/** Format a portable combo string (`Mod+K`) for the current OS. */
export function formatShortcut(combo: string | null): string {
  if (!combo) return '';
  const mac = isMacPlatform();
  return combo
    .split('+')
    .map((part) => {
      if (part === 'Mod') return mac ? '⌘' : 'Ctrl';
      if (part === 'Alt') return mac ? '⌥' : 'Alt';
      if (part === 'Shift') return mac ? '⇧' : 'Shift';
      return part;
    })
    .join(mac ? ' ' : ' + ');
}

export function isReservedBrowserCombo(combo: string): boolean {
  return RESERVED_BROWSER_COMBOS.has(combo);
}

function loadConfig(): ShortcutConfig {
  try {
    const raw = window.localStorage.getItem(SHORTCUT_STORAGE_KEY);
    if (!raw) {
      return { enabled: false, bindings: { ...DEFAULT_SHORTCUT_BINDINGS } };
    }
    const parsed = JSON.parse(raw) as Partial<ShortcutConfig>;
    return {
      enabled: Boolean(parsed.enabled),
      bindings: {
        ...DEFAULT_SHORTCUT_BINDINGS,
        ...(parsed.bindings ?? {}),
      },
    };
  } catch {
    return { enabled: false, bindings: { ...DEFAULT_SHORTCUT_BINDINGS } };
  }
}

function saveConfig(config: ShortcutConfig): void {
  try {
    window.localStorage.setItem(SHORTCUT_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage errors
  }
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return true;
  return target.isContentEditable;
}

export type ShortcutHandlers = Partial<Record<ShortcutAction, () => void>>;

export interface UseKeyboardShortcutsResult {
  enabled: boolean;
  bindings: ShortcutBindings;
  setEnabled: (next: boolean) => void;
  setBinding: (action: ShortcutAction, combo: string | null) => void;
  swapBinding: (
    action: ShortcutAction,
    conflictAction: ShortcutAction,
    combo: string,
  ) => void;
  clearBinding: (action: ShortcutAction) => void;
  clearAll: () => void;
  findConflict: (action: ShortcutAction, combo: string) => ShortcutAction | null;
}

export function useKeyboardShortcuts(
  handlers: ShortcutHandlers,
): UseKeyboardShortcutsResult {
  const [config, setConfig] = useState<ShortcutConfig>(() => loadConfig());

  const updateConfig = useCallback((updater: (prev: ShortcutConfig) => ShortcutConfig) => {
    setConfig((prev) => {
      const next = updater(prev);
      saveConfig(next);
      return next;
    });
  }, []);

  const setEnabled = useCallback(
    (next: boolean) => {
      updateConfig((prev) => ({ ...prev, enabled: next }));
    },
    [updateConfig],
  );

  const setBinding = useCallback(
    (action: ShortcutAction, combo: string | null) => {
      updateConfig((prev) => ({
        ...prev,
        bindings: { ...prev.bindings, [action]: combo },
      }));
    },
    [updateConfig],
  );

  const swapBinding = useCallback(
    (action: ShortcutAction, conflictAction: ShortcutAction, combo: string) => {
      updateConfig((prev) => ({
        ...prev,
        bindings: {
          ...prev.bindings,
          [conflictAction]: prev.bindings[action],
          [action]: combo,
        },
      }));
    },
    [updateConfig],
  );

  const clearBinding = useCallback(
    (action: ShortcutAction) => {
      setBinding(action, null);
    },
    [setBinding],
  );

  const clearAll = useCallback(() => {
    updateConfig((prev) => ({
      ...prev,
      bindings: { ...DEFAULT_SHORTCUT_BINDINGS },
    }));
  }, [updateConfig]);

  const findConflict = useCallback(
    (action: ShortcutAction, combo: string): ShortcutAction | null => {
      const entries = Object.entries(config.bindings) as Array<
        [ShortcutAction, string | null]
      >;
      for (const [key, val] of entries) {
        if (key !== action && val === combo) {
          return key;
        }
      }
      return null;
    },
    [config.bindings],
  );

  useEffect(() => {
    if (!config.enabled) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) return;
      const combo = eventToCombo(event);
      if (!combo) return;

      const entries = Object.entries(config.bindings) as Array<
        [ShortcutAction, string | null]
      >;
      for (const [action, bound] of entries) {
        if (bound && bound === combo) {
          // Allow modal-toggle shortcuts (Search, Ask) even inside inputs.
          if (
            !MODAL_TOGGLE_ACTIONS.has(action) &&
            isEditableTarget(event.target) &&
            event.key !== 'Escape'
          ) {
            return;
          }
          const fn = handlers[action];
          if (fn) {
            event.preventDefault();
            event.stopPropagation();
            fn();
          }
          return;
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [config.enabled, config.bindings, handlers]);

  return {
    enabled: config.enabled,
    bindings: config.bindings,
    setEnabled,
    setBinding,
    swapBinding,
    clearBinding,
    clearAll,
    findConflict,
  };
}
