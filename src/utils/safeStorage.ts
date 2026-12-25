/**
 * Safe localStorage Utility (safeStorage.ts)
 *
 * 1. 所有讀寫皆包裹 try/catch，防止隱私模式 / QuotaExceededError / 損毀 JSON 導致白屏。
 * 2. 支援 schemaVersion 驗證與無損升級（保留所有收藏、弱點紀錄、自訂卡片與連勝紀錄）。
 * 3. 提供統一的型別安全存取介面，並重新匯出 storage.ts 的版本遷移工具。
 */

import {
  STORAGE_SCHEMA_VERSION,
  STORAGE_SCHEMA_VERSION_KEY,
  migrateStorageSchemaIfNeeded,
  getVersionedItem,
  setVersionedItem,
  removeVersionedItem,
  checkAndApplyUrlHashSync,
  type StorageMigrationReport,
  type UrlHashSyncResult,
  type VersionedEnvelope,
} from './storage';

export {
  STORAGE_SCHEMA_VERSION,
  STORAGE_SCHEMA_VERSION_KEY,
  migrateStorageSchemaIfNeeded,
  getVersionedItem,
  setVersionedItem,
  removeVersionedItem,
  checkAndApplyUrlHashSync,
  type StorageMigrationReport,
  type UrlHashSyncResult,
  type VersionedEnvelope,
};

function resolveStorage(customStorage?: Storage): Storage | null {
  if (customStorage) return customStorage;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // 隱私瀏覽或受限環境下忽略存取錯誤
  }
  return null;
}

export function safeGetItem(
  key: string,
  fallback: string | null = null,
  customStorage?: Storage
): string | null {
  const store = resolveStorage(customStorage);
  if (!store) return fallback;
  try {
    const val = store.getItem(key);
    return val === null ? fallback : val;
  } catch {
    return fallback;
  }
}

export function safeSetItem(
  key: string,
  value: string,
  customStorage?: Storage
): boolean {
  const store = resolveStorage(customStorage);
  if (!store) return false;
  try {
    store.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function safeRemoveItem(key: string, customStorage?: Storage): boolean {
  const store = resolveStorage(customStorage);
  if (!store) return false;
  try {
    store.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

export function safeGetJson<T>(
  key: string,
  fallback: T,
  customStorage?: Storage
): T {
  const raw = safeGetItem(key, null, customStorage);
  if (raw === null) return fallback;
  try {
    const parsed = JSON.parse(raw);
    if (parsed === undefined || parsed === null) return fallback;
    if (
      typeof parsed === 'object' &&
      !Array.isArray(parsed) &&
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

export function safeSetJson<T>(
  key: string,
  value: T,
  opts?: { versioned?: boolean; customStorage?: Storage }
): boolean {
  if (opts?.versioned) {
    return setVersionedItem(key, value, opts.customStorage);
  }
  try {
    return safeSetItem(key, JSON.stringify(value), opts?.customStorage);
  } catch {
    return false;
  }
}

export function safeGetNumber(
  key: string,
  fallback: number,
  customStorage?: Storage
): number {
  const raw = safeGetItem(key, null, customStorage);
  if (raw === null) return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export const safeStorage = {
  schemaVersion: STORAGE_SCHEMA_VERSION,
  getItem: safeGetItem,
  setItem: safeSetItem,
  removeItem: safeRemoveItem,
  getJson: safeGetJson,
  setJson: safeSetJson,
  getNumber: safeGetNumber,
  migrateIfNeeded: migrateStorageSchemaIfNeeded,
};
