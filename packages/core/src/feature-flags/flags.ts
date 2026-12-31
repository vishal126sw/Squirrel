/**
 * Squirrel — Feature-Flag & A/B Testing Stub
 *
 * Centralizes typed boolean flags so local experiments, A/B tests, or
 * Firebase Remote Config can be plugged in later without touching UI code.
 *
 * SECURITY RULE: Feature flags must NEVER disable authentication,
 * Firestore authorization checks, or client-side E2EE.
 */

export interface FeatureFlags {
  /** Enable background Firestore cloud sync (when signed in). */
  enableCloudSync: boolean;
  /** Enable rich link preview metadata extraction for website URLs. */
  enableWebLinkPreviews: boolean;
  /** Enable Instagram Reel thumbnail/caption extraction when supported. */
  enableReelMetadata: boolean;
  /** Enable experimental smart-tagging suggestions locally. */
  enableAutoTagging: boolean;
}

/** Conservative defaults for initial local-first development. */
export const DEFAULT_FEATURE_FLAGS: Readonly<FeatureFlags> = Object.freeze({
  enableCloudSync: false,
  enableWebLinkPreviews: true,
  enableReelMetadata: false,
  enableAutoTagging: false,
});

/** Injectable provider interface for future Remote Config / A/B adapters. */
export interface FeatureFlagProvider {
  getFlags(): Promise<FeatureFlags>;
}

/**
 * Merges optional remote/override flags safely over `DEFAULT_FEATURE_FLAGS`.
 * Pure function — trivially unit-testable in `packages/core/tests/`.
 */
export function resolveFeatureFlags(
  overrides: Partial<FeatureFlags> = {},
): FeatureFlags {
  return {
    ...DEFAULT_FEATURE_FLAGS,
    ...overrides,
  };
}
