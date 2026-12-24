/**
 * Unified Versioned localStorage Manager (schemaVersion: 2)
 * Guarantees non-destructive schema migration across updates (preserving bookmarks,
 * weak points, AI stories, custom cards, overrides, pinned nemesis, and streak),
 * plus automatic URL Hash (#sync=FSE1:...) cross-device restore on boot.
 */

import { restoreProgressBackup } from './progressBackup';

export const STORAGE_SCHEMA_VERSION = 2;
export const STORAGE_SCHEMA_VERSION_KEY = 'fse_storage_schema_version';
export const STORAGE_MIGRATED_AT_KEY = 'fse_storage_migrated_at';
export const URL_SYNC_HASH_PREFIX = '#sync=';

export interface VersionedEnvelope<T> {
  schemaVersion: number;
  updatedAt: number;
  value: T;
}

export interface StorageMigrationReport {
  fromVersion: number;
  toVersion: number;
  migrated: boolean;
  actions: string[];
}

export interface UrlHashSyncResult {
  detected: boolean;
  ok: boolean;
  restoredKeys?: number;
  error?: string;
}

function getStorage(customStorage?: Storage): Storage | null {
  if (customStorage) return customStorage;
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

/**
 * Safely migrate localStorage schema from v0/v1 -> v2 without losing any user data.
 */
export function migrateStorageSchemaIfNeeded(customStorage?: Storage): StorageMigrationReport {
  const store = getStorage(customStorage);
  if (!store) {
    return {
      fromVersion: STORAGE_SCHEMA_VERSION,
      toVersion: STORAGE_SCHEMA_VERSION,
      migrated: false,
      actions: [],
    };
  }

  let currentVersion = 0;
  try {
    const raw = store.getItem(STORAGE_SCHEMA_VERSION_KEY);
    if (raw) {
      const parsed = Number(raw);
      if (Number.isFinite(parsed) && parsed > 0) {
        currentVersion = Math.floor(parsed);
      }
    }
  } catch {}

  if (currentVersion >= STORAGE_SCHEMA_VERSION) {
    return {
      fromVersion: currentVersion,
      toVersion: STORAGE_SCHEMA_VERSION,
      migrated: false,
      actions: [],
    };
  }

  const actions: string[] = [];

  try {
    // Migration step 1 -> 2:
    // 1. Normalize legacy speech speed values (e.g. 1.0 or 0.85) onto unified 0.65 / 0.75 / 0.90 scale
    const rawSpeed = store.getItem('fse_speech_speed');
    if (rawSpeed !== null) {
      const num = Number(rawSpeed);
      if (!Number.isFinite(num) || num > 0.95 || Math.abs(num - 0.85) < 0.02) {
        store.setItem('fse_speech_speed', '0.75');
        actions.push('normalized-legacy-speech-speed-to-0.75');
      }
    } else {
      store.setItem('fse_speech_speed', '0.75');
      actions.push('initialized-default-speech-speed-0.75');
    }

    // 2. Ensure core collections remain valid JSON if corrupted (never delete valid data)
    const jsonCollections: Array<{ key: string; fallback: string }> = [
      { key: 'fse_bookmarks', fallback: '[]' },
      { key: 'fse_weak_sentences_v1', fallback: '{}' },
      { key: 'fse_ai_generated_stories_v1', fallback: '[]' },
      { key: 'fse_card_custom_overrides_v1', fallback: '{}' },
    ];
    for (const item of jsonCollections) {
      const existing = store.getItem(item.key);
      if (existing !== null) {
        try {
          JSON.parse(existing);
        } catch {
          // Only repair if unparseable corrupted string
          store.setItem(item.key, item.fallback);
          actions.push(`repaired-corrupt-${item.key}`);
        }
      }
    }

    // 3. Stamp schemaVersion = 2
    store.setItem(STORAGE_SCHEMA_VERSION_KEY, String(STORAGE_SCHEMA_VERSION));
    store.setItem(STORAGE_MIGRATED_AT_KEY, new Date().toISOString());
    actions.push(`upgraded-v${currentVersion}-to-v${STORAGE_SCHEMA_VERSION}`);
  } catch {}

  return {
    fromVersion: currentVersion,
    toVersion: STORAGE_SCHEMA_VERSION,
    migrated: true,
    actions,
  };
}

/**
 * Read a versioned JSON entry (transparently supports unversioned legacy JSON values).
 */
export function getVersionedItem<T>(key: string, fallback: T, customStorage?: Storage): T {
  const store = getStorage(customStorage);
  if (!store) return fallback;
  try {
    const raw = store.getItem(key);
    if (raw === null) return fallback;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === 'object' &&
      'schemaVersion' in parsed &&
      'value' in parsed
    ) {
      return (parsed as VersionedEnvelope<T>).value;
    }
    return parsed as T;
  } catch {
    return fallback;
  }
}

/**
 * Write a versioned JSON entry stamped with STORAGE_SCHEMA_VERSION.
 */
export function setVersionedItem<T>(key: string, value: T, customStorage?: Storage): boolean {
  const store = getStorage(customStorage);
  if (!store) return false;
  try {
    const envelope: VersionedEnvelope<T> = {
      schemaVersion: STORAGE_SCHEMA_VERSION,
      updatedAt: Date.now(),
      value,
    };
    store.setItem(key, JSON.stringify(envelope));
    return true;
  } catch {
    return false;
  }
}

export function removeVersionedItem(key: string, customStorage?: Storage): void {
  const store = getStorage(customStorage);
  if (!store) return;
  try {
    store.removeItem(key);
  } catch {}
}

/**
 * Detect `#sync=FSE1:...` in URL hash on boot and automatically import progress cleanly.
 */
export function checkAndApplyUrlHashSync(
  hashOverride?: string,
  customStorage?: Storage
): UrlHashSyncResult {
  const rawHash =
    typeof hashOverride === 'string'
      ? hashOverride
      : typeof window !== 'undefined'
        ? window.location.hash || ''
        : '';

  if (!rawHash.startsWith(URL_SYNC_HASH_PREFIX)) {
    return { detected: false, ok: false };
  }

  const encodedPayload = decodeURIComponent(rawHash.slice(URL_SYNC_HASH_PREFIX.length)).trim();
  if (!encodedPayload) {
    return { detected: true, ok: false, error: '同步連結內容為空。' };
  }

  const result = restoreProgressBackup(encodedPayload, customStorage);

  // Clean hash from browser address bar so subsequent refreshes don't re-apply stale sync
  if (typeof window !== 'undefined' && typeof hashOverride !== 'string') {
    try {
      const cleanUrl = `${window.location.pathname}${window.location.search}`;
      window.history.replaceState(null, '', cleanUrl);
    } catch {}
  }

  if (!result.ok) {
    return { detected: true, ok: false, error: result.error };
  }

  return {
    detected: true,
    ok: true,
    restoredKeys: result.restoredKeys,
  };
}
