/**
 * Squirrel — Client-Side AES-256-GCM E2EE Interface Stub
 *
 * Pure, framework-agnostic contract for encrypting/decrypting saved item
 * payloads before they leave the device for Firestore.
 *
 * Concrete WebCrypto / native implementations will be wired in later and
 * verified with round-trip unit tests in `packages/core/tests/`.
 */

import type { EncryptedItemEnvelope, SavedItem } from '../types/item';

/** Sensitive fields encrypted inside the AES-256-GCM payload. */
export type EncryptableItemPayload = Pick<
  SavedItem,
  'url' | 'sourceType' | 'title' | 'notes' | 'tags' | 'createdAt'
>;

/** Pure AES-256-GCM encryption output (without sync metadata). */
export interface EncryptedPayload {
  /** Base64-encoded ciphertext. */
  ciphertext: string;
  /** Base64-encoded 12-byte random IV (unique per encryption call). */
  iv: string;
  /** Base64-encoded 16-byte GCM authentication tag. */
  authTag: string;
  /** Key version identifier used to support future key rotation. */
  keyVersion: number;
}

/** Injectable crypto provider contract for easy unit testing and mocking. */
export interface CipherService {
  /**
   * Encrypts a plaintext payload using AES-256-GCM and a raw 256-bit key.
   * Callers must never reuse an IV with the same key.
   */
  encryptPayload(
    payload: EncryptableItemPayload,
    key: Uint8Array,
    keyVersion?: number,
  ): Promise<EncryptedPayload>;

  /**
   * Decrypts and authenticates an AES-256-GCM payload using a raw 256-bit key.
   * Throws if the authentication tag fails verification or the payload is malformed.
   */
  decryptPayload(
    encrypted: EncryptedPayload,
    key: Uint8Array,
  ): Promise<EncryptableItemPayload>;
}

/**
 * Helper to combine an encrypted payload with sync metadata to produce
 * the exact envelope expected by `infra/firebase/firestore.rules`.
 */
export function toEncryptedEnvelope(
  encrypted: EncryptedPayload,
  meta: { updatedAt: string; isDeleted: boolean },
): EncryptedItemEnvelope {
  return {
    ciphertext: encrypted.ciphertext,
    iv: encrypted.iv,
    authTag: encrypted.authTag,
    updatedAt: meta.updatedAt,
    isDeleted: meta.isDeleted,
    keyVersion: encrypted.keyVersion,
  };
}

/**
 * Default stub implementation — intentionally throws until the WebCrypto /
 * native AES-256-GCM adapter is implemented.
 */
export const unimplementedCipherService: CipherService = {
  async encryptPayload(): Promise<EncryptedPayload> {
    throw new Error(
      'CipherService.encryptPayload is not implemented yet. Provide an AES-256-GCM adapter.',
    );
  },
  async decryptPayload(): Promise<EncryptableItemPayload> {
    throw new Error(
      'CipherService.decryptPayload is not implemented yet. Provide an AES-256-GCM adapter.',
    );
  },
};
