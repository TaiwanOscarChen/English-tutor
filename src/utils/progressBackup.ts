/**
 * Zero-Cost ($0) Local Progress Backup & Restore Utility
 * Supports 1-click JSON file download, UTF-8 safe Base64 Sync Code copy/paste,
 * and strict schema validation before modifying localStorage.
 */

export const PROGRESS_BACKUP_SCHEMA_VERSION = 1;
export const PROGRESS_BACKUP_APP_ID = 'FSE Studio';
export const PROGRESS_SYNC_CODE_PREFIX = 'FSE1:';
export const PROGRESS_BACKUP_RESTORED_EVENT = 'fse-progress-backup-restored';

export interface ProgressBackupMeta {
  totalKeys: number;
  streak: number;
  bookmarksCount: number;
  srsCount: number;
  notesCount: number;
  aiStoriesCount: number;
  customOverridesCount?: number;
}

export interface ProgressBackupPayload {
  schemaVersion: number;
  app: string;
  exportedAt: string;
  meta?: ProgressBackupMeta;
  keys: Record<string, string>;
}

export interface BackupValidationResult {
  ok: boolean;
  payload?: ProgressBackupPayload;
  keyCount?: number;
  error?: string;
}

export interface BackupRestoreResult {
  ok: boolean;
  restoredKeys?: number;
  exportedAt?: string;
  error?: string;
}

const EXCLUDED_TRANSIENT_KEYS = new Set<string>([
  'fse_speech_latency_log',
  'fse_debug_trace',
]);

function isManagedBackupKey(key: string): boolean {
  if (!key || typeof key !== 'string') return false;
  if (EXCLUDED_TRANSIENT_KEYS.has(key)) return false;
  return key.startsWith('fse_') || key.startsWith('FSE_');
}

function safeJsonCount(raw: string | undefined): number {
  if (!raw) return 0;
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed.length;
    if (parsed && typeof parsed === 'object') return Object.keys(parsed).length;
  } catch {}
  return 0;
}

export function createProgressBackupPayload(storage?: Storage): ProgressBackupPayload {
  const store = storage || (typeof window !== 'undefined' ? window.localStorage : undefined);
  const keys: Record<string, string> = {};

  if (store) {
    for (let i = 0; i < store.length; i++) {
      const k = store.key(i);
      if (!k || !isManagedBackupKey(k)) continue;
      try {
        const val = store.getItem(k);
        if (typeof val === 'string') {
          keys[k] = val;
        }
      } catch {}
    }
  }

  const streak = Math.max(0, parseInt(keys['fse_streak'] || '0', 10) || 0);
  const bookmarksCount = safeJsonCount(keys['fse_bookmarks']);
  const srsCount = safeJsonCount(keys['fse_srs_scheduler_v1']);
  const notesCount = safeJsonCount(keys['fse_lesson_notes']);
  const aiStoriesCount = safeJsonCount(keys['fse_ai_generated_stories_v1']);
  const customOverridesCount = safeJsonCount(keys['fse_card_custom_overrides_v1']);

  return {
    schemaVersion: PROGRESS_BACKUP_SCHEMA_VERSION,
    app: PROGRESS_BACKUP_APP_ID,
    exportedAt: new Date().toISOString(),
    meta: {
      totalKeys: Object.keys(keys).length,
      streak,
      bookmarksCount,
      srsCount,
      notesCount,
      aiStoriesCount,
      customOverridesCount,
    },
    keys,
  };
}

export function exportProgressBackupJson(storage?: Storage): string {
  const payload = createProgressBackupPayload(storage);
  return JSON.stringify(payload, null, 2);
}

function utf8ToBase64(str: string): string {
  if (typeof TextEncoder !== 'undefined' && typeof btoa === 'function') {
    const bytes = new TextEncoder().encode(str);
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    return btoa(binary);
  }
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(str, 'utf8').toString('base64');
  }
  throw new Error('環境不支援同步碼編碼');
}

function base64ToUtf8(b64: string): string {
  if (typeof TextDecoder !== 'undefined' && typeof atob === 'function') {
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  }
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(b64, 'base64').toString('utf8');
  }
  throw new Error('環境不支援同步碼解碼');
}

export function encodeProgressSyncCode(storage?: Storage): string {
  const payload = createProgressBackupPayload(storage);
  const compactJson = JSON.stringify(payload);
  return `${PROGRESS_SYNC_CODE_PREFIX}${utf8ToBase64(compactJson)}`;
}

export function downloadProgressBackupFile(storage?: Storage): { filename: string; keyCount: number } {
  const payload = createProgressBackupPayload(storage);
  const jsonText = JSON.stringify(payload, null, 2);
  const dateStamp = payload.exportedAt.slice(0, 10);
  const filename = `fse-studio-backup-${dateStamp}.json`;

  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  return { filename, keyCount: Object.keys(payload.keys).length };
}

export function parseAndValidateBackupInput(rawInput: string): BackupValidationResult {
  try {
    const trimmed = (rawInput || '').trim();
    if (!trimmed) {
      return { ok: false, error: '備份內容為空，請選擇 .json 檔案或貼上同步碼。' };
    }

    let jsonString = trimmed;
    if (trimmed.startsWith(PROGRESS_SYNC_CODE_PREFIX)) {
      const encodedPart = trimmed.slice(PROGRESS_SYNC_CODE_PREFIX.length).replace(/\s+/g, '');
      if (!encodedPart) {
        return { ok: false, error: '同步碼內容不完整，請重新複製完整同步碼。' };
      }
      jsonString = base64ToUtf8(encodedPart);
    }

    const parsed: unknown = JSON.parse(jsonString);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, error: '備份格式錯誤：根結構必須為 JSON 物件。' };
    }

    const candidate = parsed as Partial<ProgressBackupPayload>;
    if (
      typeof candidate.schemaVersion !== 'number' ||
      !Number.isFinite(candidate.schemaVersion) ||
      candidate.schemaVersion < 1 ||
      candidate.schemaVersion > PROGRESS_BACKUP_SCHEMA_VERSION + 2
    ) {
      return { ok: false, error: '備份版本不相容或缺少 schemaVersion 欄位。' };
    }

    if (candidate.app !== PROGRESS_BACKUP_APP_ID) {
      return { ok: false, error: '檔案不是 FSE Studio 的有效備份檔。' };
    }

    if (typeof candidate.exportedAt !== 'string' || !candidate.exportedAt.trim()) {
      return { ok: false, error: '備份缺少匯出時間戳記（exportedAt）。' };
    }

    if (!candidate.keys || typeof candidate.keys !== 'object' || Array.isArray(candidate.keys)) {
      return { ok: false, error: '備份缺少有效資料欄位（keys）。' };
    }

    const validatedKeys: Record<string, string> = {};
    for (const [k, v] of Object.entries(candidate.keys)) {
      if (!isManagedBackupKey(k)) continue;
      if (typeof v !== 'string') {
        return { ok: false, error: `欄位「${k}」資料型別異常，已取消還原以保護現有進度。` };
      }
      validatedKeys[k] = v;
    }

    const keyCount = Object.keys(validatedKeys).length;
    if (keyCount === 0) {
      return { ok: false, error: '備份中找不到任何 FSE Studio 學習資料，未覆蓋現有進度。' };
    }

    return {
      ok: true,
      keyCount,
      payload: {
        schemaVersion: candidate.schemaVersion,
        app: candidate.app,
        exportedAt: candidate.exportedAt,
        meta: candidate.meta,
        keys: validatedKeys,
      },
    };
  } catch (err) {
    const detail = err instanceof Error ? err.message : '無法解析內容';
    return { ok: false, error: `格式驗證失敗（${detail}），現有進度維持不變。` };
  }
}

export function restoreProgressBackup(rawInput: string, storage?: Storage): BackupRestoreResult {
  const validation = parseAndValidateBackupInput(rawInput);
  if (!validation.ok || !validation.payload) {
    return { ok: false, error: validation.error || '備份資料無效。' };
  }

  const store = storage || (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!store) {
    return { ok: false, error: '瀏覽器本機儲存空間無法使用。' };
  }

  // 先暫存現有資料，若寫入中途因容量不足失敗則自動回滾
  const snapshot: Record<string, string | null> = {};
  const entries = Object.entries(validation.payload.keys);

  try {
    for (const [k] of entries) {
      snapshot[k] = store.getItem(k);
    }
    for (const [k, v] of entries) {
      store.setItem(k, v);
    }
  } catch {
    // 回滾避免寫入一半造成資料錯亂
    try {
      for (const [k, prevVal] of Object.entries(snapshot)) {
        if (prevVal === null) {
          store.removeItem(k);
        } else {
          store.setItem(k, prevVal);
        }
      }
    } catch {}
    return { ok: false, error: '本機儲存空間不足，已安全取消還原並保留原資料。' };
  }

  if (typeof window !== 'undefined') {
    try {
      window.dispatchEvent(
        new CustomEvent(PROGRESS_BACKUP_RESTORED_EVENT, {
          detail: {
            restoredKeys: entries.length,
            exportedAt: validation.payload.exportedAt,
          },
        })
      );
      window.dispatchEvent(new Event('fse-custom-field-cards-updated'));
      window.dispatchEvent(new Event('fse-drive-stats-updated'));
    } catch {}
  }

  return {
    ok: true,
    restoredKeys: entries.length,
    exportedAt: validation.payload.exportedAt,
  };
}
