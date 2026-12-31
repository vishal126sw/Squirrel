/**
 * Squirrel — Placeholder Component Contract: SavedItemCard
 *
 * Demonstrates strict headless UI separation:
 * - Receives ONLY display-ready values and user-intent callbacks.
 * - Knows nothing about Firestore, local SQLite, encryption keys, or sync APIs.
 * - A future UX designer can build or swap Web (React/PWA) and Mobile views
 *   against this exact contract without modifying `packages/core/`.
 */

export type SavedItemCardSource = 'instagram_reel' | 'web';

export interface SavedItemCardProps {
  /** Stable item identifier used for list keys and callbacks. */
  id: string;
  /** Display title (pre-resolved by the app layer; falls back to hostname). */
  title: string;
  /** Safe display URL to open when the user taps the card. */
  url: string;
  /** Source badge hint (e.g. Reel vs. generic web link). */
  sourceType: SavedItemCardSource;
  /** Optional short tags for pill/chip display. */
  tags?: readonly string[];
  /** Human-readable relative date string (formatted outside the component). */
  savedAtLabel?: string;
  /** Indicates whether the item is waiting to sync (pure visual state). */
  isPendingSync?: boolean;
  /** Invoked when the user selects/opens the item. */
  onOpen?: (id: string, url: string) => void;
  /** Invoked when the user requests soft-deletion. */
  onDelete?: (id: string) => void;
  /** Optional CSS class hook for web styling overrides. */
  className?: string;
}
