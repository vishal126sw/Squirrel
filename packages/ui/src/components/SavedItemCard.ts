/**
 * Squirrel — Decoupled Component Contract: SavedItemCard
 *
 * Receives ONLY display-ready values and user-intent callbacks.
 * Knows nothing about Firestore, SQLite, encryption keys, or HTTP fetch URLs.
 */

export type SavedItemCardSource = 'instagram_reel' | 'web';

export interface SavedItemCardProps {
  /** Stable item identifier used for list keys and callbacks. */
  id: string;
  /** Display title (pre-resolved by the app layer; falls back to hostname/URL). */
  title: string;
  /** Safe display URL to open when the user taps the card. */
  url: string;
  /** Source badge hint (e.g., Instagram Reel vs. Web URL). */
  sourceType: SavedItemCardSource;
  /** Optional auto-detected top website name (e.g., "YouTube", "GitHub"). */
  siteLabel?: string;
  /** Optional short notes preview. */
  notes?: string | null;
  /** Optional short tags for pill/chip display. */
  tags?: readonly string[];
  /** Whether the user has marked this item as read/watched. */
  isRead?: boolean;
  /** Human-readable relative or short date string formatted outside the card. */
  savedAtLabel?: string;
  /** Invoked when the user opens the item. */
  onOpen?: (id: string, url: string) => void;
  /** Invoked when the user toggles read/unread state. */
  onToggleRead?: (id: string, nextRead: boolean) => void;
  /** Invoked when the user requests soft-deletion. */
  onDelete?: (id: string) => void;
  /** Optional CSS class hook for web styling overrides. */
  className?: string;
}
