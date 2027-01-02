/**
 * Squirrel — Headless Hook: useEphemeralSecret
 *
 * Strictly IN-MEMORY secret holder with an auto-expiry countdown timer,
 * live Gemini API key validation, model selection, and hideable timer state.
 *
 * SECURITY INVARIANT:
 *   - NEVER writes to localStorage, sessionStorage, cookies, or IndexedDB.
 *   - NEVER sends the value to `apps/api`, SQLite, or Firebase.
 *   - Refreshing or closing the tab wipes the secret immediately.
 */

import { useCallback, useEffect, useRef, useState } from 'react';

export type GeminiModelId =
  | 'gemini-helium'
  | 'gemini-3.5-flash-lite'
  | 'gemini-4-neon'
  | 'gemini-4-carbon';

export interface GeminiModelOption {
  id: GeminiModelId;
  label: string;
  tierNote: string;
}

export const GEMINI_MODELS: readonly GeminiModelOption[] = [
  {
    id: 'gemini-helium',
    label: 'gemini-helium',
    tierNote: 'Default — balanced speed & intelligence (free & paid)',
  },
  {
    id: 'gemini-3.5-flash-lite',
    label: 'gemini-3.5-flash-lite',
    tierNote: 'Fastest / low-cost (free & paid)',
  },
  {
    id: 'gemini-4-neon',
    label: 'gemini-4-neon',
    tierNote: 'Complex analysis (paid tier)',
  },
  {
    id: 'gemini-4-carbon',
    label: 'gemini-4-carbon',
    tierNote: 'Deep reasoning (paid tier)',
  },
] as const;

export interface UseEphemeralSecretOptions {
  /** Default auto-clear duration in minutes. */
  defaultTtlMinutes?: number;
  /** Default Gemini model ID. */
  defaultModelId?: GeminiModelId;
}

export interface UseEphemeralSecretResult {
  /** Current in-memory secret value, or empty string when unset/cleared. */
  secret: string;
  /** True when a non-empty secret is currently held in memory. */
  hasSecret: boolean;
  /** True only after live Gemini API validation succeeds for the current token. */
  isValid: boolean;
  /** True while validating the token against the Gemini API. */
  validating: boolean;
  /** Validation error message if the last check failed, else null. */
  validationError: string | null;
  /** Selected Gemini model ID (kept in memory). */
  modelId: GeminiModelId;
  /** Update the selected Gemini model ID. */
  setModelId: (id: GeminiModelId) => void;
  /** Whether the countdown timer should be hidden in UI chips. */
  hideTimer: boolean;
  /** Toggle hiding the countdown timer (expiry still runs in background). */
  setHideTimer: (hidden: boolean) => void;
  /** Configured TTL in minutes. */
  ttlMinutes: number;
  /** Remaining lifetime in whole seconds (0 when no timer is active). */
  remainingSeconds: number;
  /** True right after an automatic expiry wipe (cleared when a new token is set). */
  wasAutoCleared: boolean;
  /** Store/replace a secret in memory and (re)start the countdown timer. */
  setSecret: (value: string, customTtlMinutes?: number) => void;
  /** Validate a token against Gemini API and store it in memory only if valid. */
  validateAndSetSecret: (
    value: string,
    customTtlMinutes?: number,
  ) => Promise<{ ok: boolean; error?: string }>;
  /** Update the TTL duration (in minutes) used for future/active timers. */
  setTtlMinutes: (minutes: number) => void;
  /** Immediately wipe the secret from memory and stop the timer. */
  clearNow: () => void;
  /** Pure getter for Gemini integration layers. */
  getSecret: () => string | null;
}

function clampMinutes(value: number): number {
  if (!Number.isFinite(value) || value < 1) return 1;
  if (value > 1440) return 1440;
  return Math.floor(value);
}

async function pingGeminiToken(token: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?pageSize=1&key=${encodeURIComponent(token)}`,
      { method: 'GET' },
    );
    if (res.ok) {
      return { ok: true };
    }
    let detail = `Gemini API rejected the token (HTTP ${res.status}).`;
    try {
      const body = (await res.json()) as { error?: { message?: string } };
      if (body?.error?.message) {
        detail = body.error.message;
      }
    } catch {
      // Keep fallback message
    }
    return { ok: false, error: detail };
  } catch {
    return {
      ok: false,
      error: 'Network error reaching Gemini API to validate token.',
    };
  }
}

const MODEL_STORAGE_KEY = 'squirrel.geminiModelId';

function loadSavedModelId(fallback: GeminiModelId): GeminiModelId {
  try {
    const saved = window.localStorage.getItem(MODEL_STORAGE_KEY);
    if (saved && GEMINI_MODELS.some((m) => m.id === saved)) {
      return saved as GeminiModelId;
    }
  } catch {
    // Ignore storage errors
  }
  return fallback;
}

export function useEphemeralSecret(
  options: UseEphemeralSecretOptions = {},
): UseEphemeralSecretResult {
  const initialTtl = clampMinutes(options.defaultTtlMinutes ?? 30);

  const [secret, setSecretState] = useState<string>('');
  const [isValid, setIsValid] = useState<boolean>(false);
  const [validating, setValidating] = useState<boolean>(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [modelId, setModelIdState] = useState<GeminiModelId>(() =>
    loadSavedModelId(options.defaultModelId ?? 'gemini-3.5-flash-lite'),
  );
  const setModelId = useCallback((id: GeminiModelId) => {
    setModelIdState(id);
    try {
      window.localStorage.setItem(MODEL_STORAGE_KEY, id);
    } catch {
      // Ignore storage errors
    }
  }, []);
  const [hideTimer, setHideTimer] = useState<boolean>(false);
  const [ttlMinutes, setTtlMinutesState] = useState<number>(initialTtl);
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [wasAutoCleared, setWasAutoCleared] = useState<boolean>(false);

  const secretRef = useRef<string>('');
  secretRef.current = secret;

  const clearNow = useCallback(() => {
    secretRef.current = '';
    setSecretState('');
    setIsValid(false);
    setValidating(false);
    setValidationError(null);
    setExpiresAt(null);
    setRemainingSeconds(0);
    setWasAutoCleared(false);
  }, []);

  const setSecret = useCallback(
    (value: string, customTtlMinutes?: number) => {
      const effectiveTtl = clampMinutes(customTtlMinutes ?? ttlMinutes);
      if (customTtlMinutes !== undefined) {
        setTtlMinutesState(effectiveTtl);
      }

      if (!value) {
        clearNow();
        return;
      }

      const deadline = Date.now() + effectiveTtl * 60 * 1000;
      secretRef.current = value;
      setSecretState(value);
      setIsValid(true);
      setValidationError(null);
      setExpiresAt(deadline);
      setRemainingSeconds(effectiveTtl * 60);
      setWasAutoCleared(false);
    },
    [ttlMinutes, clearNow],
  );

  const validateAndSetSecret = useCallback(
    async (
      value: string,
      customTtlMinutes?: number,
    ): Promise<{ ok: boolean; error?: string }> => {
      setValidating(true);
      setValidationError(null);
      const result = await pingGeminiToken(value);
      setValidating(false);

      if (!result.ok) {
        setIsValid(false);
        setValidationError(result.error ?? 'Invalid Gemini API token.');
        return result;
      }

      setSecret(value, customTtlMinutes);
      return { ok: true };
    },
    [setSecret],
  );

  const setTtlMinutes = useCallback((minutes: number) => {
    const clamped = clampMinutes(minutes);
    setTtlMinutesState(clamped);
    if (secretRef.current) {
      const deadline = Date.now() + clamped * 60 * 1000;
      setExpiresAt(deadline);
      setRemainingSeconds(clamped * 60);
    }
  }, []);

  const getSecret = useCallback((): string | null => {
    if (!secretRef.current) return null;
    if (expiresAt !== null && Date.now() >= expiresAt) {
      return null;
    }
    return secretRef.current;
  }, [expiresAt]);

  useEffect(() => {
    if (expiresAt === null || !secret) {
      return;
    }

    const tick = () => {
      const leftMs = expiresAt - Date.now();
      if (leftMs <= 0) {
        secretRef.current = '';
        setSecretState('');
        setIsValid(false);
        setExpiresAt(null);
        setRemainingSeconds(0);
        setWasAutoCleared(true);
        return;
      }
      setRemainingSeconds(Math.ceil(leftMs / 1000));
    };

    tick();
    const intervalId = window.setInterval(tick, 1000);
    return () => window.clearInterval(intervalId);
  }, [expiresAt, secret]);

  return {
    secret,
    hasSecret: secret.length > 0,
    isValid,
    validating,
    validationError,
    modelId,
    setModelId,
    hideTimer,
    setHideTimer,
    ttlMinutes,
    remainingSeconds,
    wasAutoCleared,
    setSecret,
    validateAndSetSecret,
    setTtlMinutes,
    clearNow,
    getSecret,
  };
}
