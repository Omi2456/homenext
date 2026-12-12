const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 12;
const RECENT_DUPLICATE_TTL_MS = 2_500;

const requestLogByIp = new Map<string, number[]>();
const inFlightKeys = new Set<string>();
const recentCompletedKeys = new Map<string, number>();

export function checkRateLimit(clientKey: string): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  const now = Date.now();
  const timestamps = (requestLogByIp.get(clientKey) ?? []).filter(
    (ts) => now - ts < WINDOW_MS
  );

  if (timestamps.length >= MAX_REQUESTS_PER_WINDOW) {
    const oldest = timestamps[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((WINDOW_MS - (now - oldest)) / 1000));
    requestLogByIp.set(clientKey, timestamps);
    return { allowed: false, retryAfterSeconds };
  }

  timestamps.push(now);
  requestLogByIp.set(clientKey, timestamps);
  return { allowed: true, retryAfterSeconds: 0 };
}

export function tryAcquireSubmissionLock(dedupeKey: string): boolean {
  const now = Date.now();

  for (const [key, expiresAt] of recentCompletedKeys.entries()) {
    if (expiresAt <= now) {
      recentCompletedKeys.delete(key);
    }
  }

  if (inFlightKeys.has(dedupeKey)) {
    return false;
  }

  const recentExpiry = recentCompletedKeys.get(dedupeKey);
  if (recentExpiry && recentExpiry > now) {
    return false;
  }

  inFlightKeys.add(dedupeKey);
  return true;
}

export function releaseSubmissionLock(dedupeKey: string, markCompleted: boolean): void {
  inFlightKeys.delete(dedupeKey);
  if (markCompleted) {
    recentCompletedKeys.set(dedupeKey, Date.now() + RECENT_DUPLICATE_TTL_MS);
  }
}
