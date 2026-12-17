export const AI_WEEKLY_LIMIT = 2;
export const AI_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

const INSTALL_ID_KEY = 'cygnus_install_id';
const USAGE_KEY = 'cygnus_ai_usage_ts';

export interface AiQuotaState {
  used: number;
  remaining: number;
  limit: number;
  resetAt: number | null;
}

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage errors (private mode / restricted WebView)
  }
}

export function getInstallId(): string {
  const existing = readStorage(INSTALL_ID_KEY);
  if (existing && /^[a-zA-Z0-9-]{8,64}$/.test(existing)) {
    return existing;
  }
  const generated = crypto.randomUUID();
  writeStorage(INSTALL_ID_KEY, generated);
  return generated;
}

function readPrunedTimestamps(now: number): number[] {
  const raw = readStorage(USAGE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (t): t is number =>
          typeof t === 'number' &&
          Number.isFinite(t) &&
          now - t >= 0 &&
          now - t < AI_WINDOW_MS
      )
      .sort((a, b) => a - b);
  } catch {
    return [];
  }
}

function toState(timestamps: number[]): AiQuotaState {
  const capped = timestamps.slice(-AI_WEEKLY_LIMIT);
  const used = capped.length;
  const remaining = Math.max(0, AI_WEEKLY_LIMIT - used);
  const resetAt = used >= AI_WEEKLY_LIMIT ? capped[0] + AI_WINDOW_MS : null;
  return { used, remaining, limit: AI_WEEKLY_LIMIT, resetAt };
}

export function getAiQuotaState(now = Date.now()): AiQuotaState {
  return toState(readPrunedTimestamps(now));
}

export function canUseAi(now = Date.now()): boolean {
  return getAiQuotaState(now).remaining > 0;
}

export function recordAiUse(now = Date.now()): AiQuotaState {
  const next = [...readPrunedTimestamps(now), now].slice(-AI_WEEKLY_LIMIT);
  writeStorage(USAGE_KEY, JSON.stringify(next));
  return toState(next);
}

export function syncAiQuotaExhausted(
  resetAt: number | null,
  now = Date.now()
): AiQuotaState {
  const targetReset =
    typeof resetAt === 'number' && resetAt > now ? resetAt : now + AI_WINDOW_MS;
  const oldest = Math.max(0, targetReset - AI_WINDOW_MS);
  const next = [oldest, Math.max(oldest, now)];
  writeStorage(USAGE_KEY, JSON.stringify(next));
  return toState(next);
}

export function formatQuotaReset(
  resetAt: number | null,
  now = Date.now()
): string {
  if (!resetAt || resetAt <= now) return 'Available now';
  const diffHours = Math.ceil((resetAt - now) / (60 * 60 * 1000));
  if (diffHours < 1) return 'Available in under 1 hour';
  if (diffHours < 24) {
    return `Available in ${diffHours} ${diffHours === 1 ? 'hour' : 'hours'}`;
  }
  const diffDays = Math.ceil(diffHours / 24);
  return `Available in ${diffDays} ${diffDays === 1 ? 'day' : 'days'}`;
}