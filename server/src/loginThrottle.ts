/**
 * Slows down password and PIN guessing. Failures are counted per account and per
 * network address. A 4-digit PIN has only 10,000 values, so the wait doubles with
 * each further failure. Counts are kept in memory and clear on restart.
 */
const FREE_PER_ACCOUNT = 5;
// Higher, because a whole household shares one address.
const FREE_PER_ADDRESS = 20;
const FIRST_WAIT_MS = 30_000;
const MAX_WAIT_MS = 60 * 60_000;
const FORGET_AFTER_MS = 24 * 60 * 60_000;
const MAX_KEYS = 10_000;

interface Entry {
  failures: number;
  blockedUntil: number;
  lastFailure: number;
}

const entries = new Map<string, Entry>();

/** Seconds until another try is allowed, or 0 if it is allowed now. */
export function secondsUntilAllowed(keys: string[], now = Date.now()): number {
  const until = Math.max(0, ...keys.map((k) => entries.get(k)?.blockedUntil ?? 0));
  return until > now ? Math.ceil((until - now) / 1000) : 0;
}

export function recordFailure(keys: string[], now = Date.now()): void {
  if (entries.size > MAX_KEYS) {
    for (const [key, e] of entries) if (e.blockedUntil < now) entries.delete(key);
  }
  for (const key of keys) {
    const prev = entries.get(key);
    const failures = prev && now - prev.lastFailure < FORGET_AFTER_MS ? prev.failures + 1 : 1;
    const free = key.startsWith('ip:') ? FREE_PER_ADDRESS : FREE_PER_ACCOUNT;
    const wait =
      failures < free
        ? 0
        : Math.min(MAX_WAIT_MS, FIRST_WAIT_MS * 2 ** Math.min(failures - free, 20));
    entries.set(key, { failures, blockedUntil: now + wait, lastFailure: now });
  }
}

export function clearFailures(key: string): void {
  entries.delete(key);
}
