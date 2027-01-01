/**
 * Squirrel — Headless Hook: useEphemeralSecret
 *
 * Strictly IN-MEMORY secret holder with an auto-expiry countdown timer.
 * SECURITY INVARIANT:
 *   - NEVER writes to localStorage, sessionStorage, cookies, or IndexedDB.
 *   - NEVER sends the value to `apps/api`, SQLite, or Firebase.
 *   - Refreshing or closing the tab wipes the secret immediately.
 */

import { useCallback, useEffect, useRef, useState } from 'react';

export interface UseEphemeralSecretOptions {
  /** Default auto-clear duration in minutes. */
  defaultTtlMinutes?: number;
}

export interface UseEphemeralSecretResult {
  /** Current in-memory secret value, or empty string when unset/cleared. */
  secret: string;
  /** True when a non-empty secret is currently held in memory. */
  hasSecret: boolean;
  /** Configured TTL in minutes. */
  ttlMinutes: number;
  /** Remaining lifetime in whole seconds (0 when no timer is active). */
  remainingSeconds: number;
  /** True right after an automatic expiry wipe (cleared when a new token is set). */
  wasAutoCleared: boolean;
  /** Store/replace a secret in memory and (re)start the countdown timer. */
  setSecret: (value: string, customTtlMinutes?: number) => void;
  /** Update the TTL duration (in minutes) used for future/active timers. */
  setTtlMinutes: (minutes: number) => void;
  /** Immediately wipe the secret from memory and stop the timer. */
  clearNow: () => void;
  /** Pure getter for future Gemini/MCP integration layers. */
  getSecret: () => string | null;
}

function clampMinutes(value: number): number {
  if (!Number.isFinite(value) || value < 1) return 1;
  if (value > 1440) return 1440;
  return Math.floor(value);
}

export function useEphemeralSecret(
  options: UseEphemeralSecretOptions = {},
): UseEphemeralSecretResult {
  const initialTtl = clampMinutes(options.defaultTtlMinutes ?? 30);

  const [secret, setSecretState] = useState<string>('');
  const [ttlMinutes, setTtlMinutesState] = useState<number>(initialTtl);
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [wasAutoCleared, setWasAutoCleared] = useState<boolean>(false);

  const secretRef = useRef<string>('');
  secretRef.current = secret;

  const clearNow = useCallback(() => {
    secretRef.current = '';
    setSecretState('');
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
      setExpiresAt(deadline);
      setRemainingSeconds(effectiveTtl * 60);
      setWasAutoCleared(false);
    },
    [ttlMinutes, clearNow],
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
    ttlMinutes,
    remainingSeconds,
    wasAutoCleared,
    setSecret,
    setTtlMinutes,
    clearNow,
    getSecret,
  };
}
