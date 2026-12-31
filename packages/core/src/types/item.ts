/**
 * Squirrel — Core Domain Types
 *
 * Headless shared types used by apps/api, apps/web, and apps/mobile.
 * Must NOT import UI frameworks, styling libraries, or database drivers.
 */

/** Supported origin platforms for a saved item. */
export type ItemSourceType = 'instagram_reel' | 'web';

/** Client-side sync state relative to the local DB and Firestore relay. */
export type SyncStatus = 'local_only' | 'pending_push' | 'synced' | 'conflict';

/** Sync bookkeeping metadata attached to a local saved item. */
export interface SyncMetadata {
  /** ISO-8601 UTC timestamp of the last local mutation. */
  updatedAt: string;
  /** Soft-delete tombstone flag so offline clients converge cleanly. */
  isDeleted: boolean;
  /** Current sync lifecycle status. */
  status: SyncStatus;
  /** Optional version counter for conflict detection. */
  revision?: number;
}

/**
 * Decrypted plaintext domain representation of a saved item.
 * Never persisted directly to Firestore — must be encrypted into
 * an `EncryptedItemEnvelope` via `packages/core/src/e2ee` first.
 */
export interface SavedItem {
  id: string;
  url: string;
  sourceType: ItemSourceType;
  title?: string;
  notes?: string;
  tags: string[];
  createdAt: string;
  sync: SyncMetadata;
}

/**
 * Firestore-compatible zero-knowledge envelope matching
 * `infra/firebase/firestore.rules`.
 *
 * All sensitive fields (url, title, notes, tags) live exclusively inside
 * the AES-256-GCM `ciphertext` payload.
 */
export interface EncryptedItemEnvelope {
  /** Base64-encoded AES-256-GCM ciphertext (<= 65,536 chars). */
  ciphertext: string;
  /** Base64-encoded 96-bit (12-byte) initialization vector. */
  iv: string;
  /** Base64-encoded 128-bit (16-byte) GCM authentication tag. */
  authTag: string;
  /** Timestamp matching Firestore `timestamp` (ISO string before serialization). */
  updatedAt: string;
  /** Soft-delete tombstone flag mirrored in plaintext for delta-sync queries. */
  isDeleted: boolean;
  /** Optional key rotation version (1–1000). */
  keyVersion?: number;
}
