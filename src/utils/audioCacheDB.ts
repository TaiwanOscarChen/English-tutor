/**
 * IndexedDB Audio Cache System for Cleanroom DriveMode
 * 提供本地二進位/音訊合成快取與離線高可靠朗讀支援
 */

import { analyzeSpeechContextEmotion, ContextualEmotionLevel } from './contextEmotionAnalyzer';

const DB_NAME = 'CleanroomDriveAudioCacheDB';
const DB_VERSION = 1;
const STORE_NAME = 'audio_snippets';

export interface CachedAudioSnippet {
  id: string; // 唯一快取鍵 (如: lang_tone_style_speedBucket_text)
  text: string;
  lang: string;
  rate: number;
  bakedRate?: number; // 伺服器神經語音原生合成之語速基準（供前端零失真 1.0x 原音播放）
  audioBlob?: Blob; // 二進位音訊資料 (若有音訊流)
  base64Audio?: string;
  timestamp: number;
  hitCount: number;
  durationMs?: number;
}

let dbInstance: IDBDatabase | null = null;
let isOpening = false;
const openWaiters: Array<(db: IDBDatabase | null) => void> = [];

/**
 * 取得或初始化 IndexedDB 資料庫連線
 */
export function getAudioCacheDB(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !window.indexedDB) {
    return Promise.resolve(null);
  }

  if (dbInstance) {
    return Promise.resolve(dbInstance);
  }

  return new Promise((resolve) => {
    if (isOpening) {
      openWaiters.push(resolve);
      return;
    }

    isOpening = true;

    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event: IDBVersionChangeEvent) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          store.createIndex('timestamp', 'timestamp', { unique: false });
          store.createIndex('lang', 'lang', { unique: false });
        }
      };

      request.onsuccess = (event: Event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        db.onclose = () => {
          if (dbInstance === db) dbInstance = null;
        };
        db.onversionchange = () => {
          try {
            db.close();
          } catch {}
          if (dbInstance === db) dbInstance = null;
        };
        dbInstance = db;
        isOpening = false;
        resolve(dbInstance);
        openWaiters.forEach((cb) => cb(dbInstance));
        openWaiters.length = 0;
      };

      request.onerror = (event: Event) => {
        console.warn("IndexedDB open error:", (event.target as IDBOpenDBRequest).error);
        isOpening = false;
        resolve(null);
        openWaiters.forEach((cb) => cb(null));
        openWaiters.length = 0;
      };

      request.onblocked = () => {
        isOpening = false;
        resolve(null);
        openWaiters.forEach((cb) => cb(null));
        openWaiters.length = 0;
      };
    } catch (e) {
      console.warn("IndexedDB initialization exception:", e);
      isOpening = false;
      resolve(null);
      openWaiters.forEach((cb) => cb(null));
      openWaiters.length = 0;
    }
  });
}

/**
 * 產生一致性音訊指紋鍵值 (Cache Key)
 * 統一以標準母語原音鍵值儲存，由前端透過 preservesPitch=true 進行無損變速，讓單一快取支援所有語速 (0.7x ~ 1.2x)
 */
function resolveActiveVoiceTone(explicitTone?: string): 'calm' | 'urgent' | 'friendly' {
  if (explicitTone === 'calm' || explicitTone === 'urgent' || explicitTone === 'friendly') {
    return explicitTone;
  }
  if (typeof window !== 'undefined') {
    try {
      const saved = localStorage.getItem('CLEANROOM_PREFERRED_VOICE_TONE');
      if (saved === 'calm' || saved === 'urgent' || saved === 'friendly') {
        return saved;
      }
    } catch {}
  }
  return 'calm';
}

function resolveActiveSpeechStyle(): 'natural' | 'cleanroom' | 'slow_clarity' {
  if (typeof window !== 'undefined') {
    try {
      const saved = localStorage.getItem('CLEANROOM_SPEECH_STYLE');
      if (saved === 'natural' || saved === 'cleanroom' || saved === 'slow_clarity') {
        return saved;
      }
    } catch {}
  }
  return 'natural';
}

function resolveActiveContextualEmotion(
  text: string,
  explicitEmotion?: ContextualEmotionLevel
): ContextualEmotionLevel {
  if (
    explicitEmotion === 'neutral' ||
    explicitEmotion === 'caution_alert' ||
    explicitEmotion === 'critical_alarm'
  ) {
    return explicitEmotion;
  }
  if (typeof window !== 'undefined') {
    try {
      const enabled = localStorage.getItem('CLEANROOM_CONTEXTUAL_EMOTION_ENABLED');
      if (enabled === 'false') return 'neutral';
    } catch {}
  }
  return analyzeSpeechContextEmotion(text).level;
}

export type FabPressureTier = 'low' | 'moderate' | 'high';

function resolveActiveFabPressureTier(
  tone: 'calm' | 'urgent' | 'friendly',
  explicitPressure?: FabPressureTier
): FabPressureTier {
  if (explicitPressure === 'low' || explicitPressure === 'moderate' || explicitPressure === 'high') {
    return explicitPressure;
  }
  if (typeof window !== 'undefined') {
    try {
      const enabled = localStorage.getItem('CLEANROOM_FAB_AMBIENCE_SIMULATION_ENABLED');
      if (enabled === 'false') return 'low';
    } catch {}
  }
  if (tone === 'urgent') return 'high';
  if (tone === 'friendly') return 'moderate';
  return 'low';
}

export function quantizeSpeedBucket(rawRate: number): string {
  if (!Number.isFinite(rawRate) || rawRate <= 0) return '0.85';
  if (rawRate <= 0.76) return '0.72';
  if (rawRate <= 0.92) return '0.85';
  if (rawRate <= 1.07) return '1.00';
  return '1.15';
}

export function generateAudioCacheKey(
  text: string,
  lang: string,
  rate: number = 0.85,
  tone?: string,
  emotion?: ContextualEmotionLevel,
  pressure?: FabPressureTier
): string {
  const normText = text.trim().toLowerCase().replace(/\s+/g, ' ');
  const safeTone = resolveActiveVoiceTone(tone);
  const safeStyle = resolveActiveSpeechStyle();
  const safeEmotion = resolveActiveContextualEmotion(text, emotion);
  const safePressure = resolveActiveFabPressureTier(safeTone, pressure);
  const speedBucket = quantizeSpeedBucket(rate);
  return `${lang}__${safeTone}__${safeStyle}__emo_${safeEmotion}__prs_${safePressure}__spd${speedBucket}__v12_fab_sim__${normText}`;
}

/**
 * 從 IndexedDB 讀取已快取的音訊片段
 */
export async function getCachedAudioSnippet(
  text: string,
  lang: string,
  rate: number,
  tone?: string,
  emotion?: ContextualEmotionLevel,
  pressure?: FabPressureTier
): Promise<CachedAudioSnippet | null> {
  const db = await getAudioCacheDB();
  if (!db) return null;

  const primaryKey = generateAudioCacheKey(text, lang, rate, tone, emotion, pressure);

  return new Promise((resolve) => {
    let settled = false;
    const finish = (val: CachedAudioSnippet | null) => {
      if (settled) return;
      settled = true;
      resolve(val);
    };
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      tx.onabort = () => finish(null);
      tx.onerror = () => finish(null);
      const store = tx.objectStore(STORE_NAME);
      const request = store.get(primaryKey);

      request.onsuccess = () => {
        const result = request.result as CachedAudioSnippet | undefined;
        if (result && result.audioBlob && result.audioBlob.size > 64) {
          updateHitCount(primaryKey);
          finish(result);
        } else {
          finish(null);
        }
      };

      request.onerror = () => {
        finish(null);
      };
    } catch {
      finish(null);
    }
  });
}

function writeSnippetOnce(
  db: IDBDatabase,
  key: string,
  text: string,
  lang: string,
  rate: number,
  data?: { audioBlob?: Blob; base64Audio?: string; durationMs?: number; bakedRate?: number }
): Promise<{ ok: boolean; quotaExceeded: boolean }> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (ok: boolean, quotaExceeded = false) => {
      if (settled) return;
      settled = true;
      resolve({ ok, quotaExceeded });
    };
    const isQuotaErr = (err: any) =>
      err?.name === 'QuotaExceededError' || err?.code === 22 || err?.code === 1014;

    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.onabort = () => finish(false, isQuotaErr(tx.error));
      tx.onerror = () => finish(false, isQuotaErr(tx.error));
      const store = tx.objectStore(STORE_NAME);
      const getReq = store.get(key);

      getReq.onsuccess = () => {
        const existing = getReq.result as CachedAudioSnippet | undefined;
        const mergedBlob = data?.audioBlob ?? existing?.audioBlob;
        const mergedBase64 = data?.base64Audio ?? existing?.base64Audio;

        // 若既無新音訊 Blob 也無舊音訊 Blob，不寫入空殼紀錄
        if (!mergedBlob && !mergedBase64) {
          finish(false, false);
          return;
        }

        const snippet: CachedAudioSnippet = {
          id: key,
          text,
          lang,
          rate,
          bakedRate: data?.bakedRate ?? existing?.bakedRate,
          audioBlob: mergedBlob,
          base64Audio: mergedBase64,
          durationMs: data?.durationMs ?? existing?.durationMs,
          timestamp: Date.now(),
          hitCount: (existing?.hitCount || 0) + 1
        };

        const putReq = store.put(snippet);
        putReq.onsuccess = () => finish(true, false);
        putReq.onerror = () => finish(false, isQuotaErr(putReq.error));
      };

      getReq.onerror = () => finish(false, isQuotaErr(getReq.error));
    } catch (err) {
      finish(false, isQuotaErr(err));
    }
  });
}

/**
 * 將音訊片段存入 IndexedDB 快取（保留既有 audioBlob，並內建容量滿載自動清理重試保護）
 */
export async function saveAudioSnippetToCache(
  text: string,
  lang: string,
  rate: number,
  data?: { audioBlob?: Blob; base64Audio?: string; durationMs?: number; bakedRate?: number },
  tone?: string,
  emotion?: ContextualEmotionLevel,
  pressure?: FabPressureTier
): Promise<boolean> {
  const db = await getAudioCacheDB();
  if (!db) return false;

  const key = generateAudioCacheKey(text, lang, rate, tone, emotion, pressure);
  const firstAttempt = await writeSnippetOnce(db, key, text, lang, rate, data);
  if (firstAttempt.ok) return true;

  // 若行動裝置 IndexedDB 空間滿載，自動清除最舊且低命中率的 30% 快取後重試一次
  if (firstAttempt.quotaExceeded) {
    try {
      const pruned = await pruneOldestAudioCache(0.3);
      if (pruned.deletedCount > 0) {
        const retryAttempt = await writeSnippetOnce(db, key, text, lang, rate, data);
        return retryAttempt.ok;
      }
    } catch {
      return false;
    }
  }

  return false;
}

/**
 * 更新快取項目的命中次數與最新存取時間
 */
async function updateHitCount(key: string): Promise<void> {
  const db = await getAudioCacheDB();
  if (!db) return;

  try {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const getReq = store.get(key);

    getReq.onsuccess = () => {
      const item = getReq.result as CachedAudioSnippet;
      if (item) {
        item.hitCount = (item.hitCount || 0) + 1;
        item.timestamp = Date.now();
        store.put(item);
      }
    };
  } catch {}
}

/**
 * 取得快取統計資訊 (總數量、可播放音訊片段清單與磁碟占用概況)
 */
export async function getAudioCacheStats(): Promise<{
  count: number;
  playableBlobCount: number;
  totalEstimatedBytes: number;
  cachedIds: string[];
}> {
  const db = await getAudioCacheDB();
  if (!db) return { count: 0, playableBlobCount: 0, totalEstimatedBytes: 0, cachedIds: [] };

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const cursorReq = store.openCursor();
      let count = 0;
      let playableBlobCount = 0;
      let totalEstimatedBytes = 0;
      const cachedIds: string[] = [];

      cursorReq.onsuccess = (event: Event) => {
        const cursor = (event.target as IDBRequest<IDBCursorWithValue | null>).result;
        if (cursor) {
          count++;
          const val = cursor.value as CachedAudioSnippet | undefined;
          if (val?.audioBlob && val.audioBlob.size > 64) {
            playableBlobCount++;
            totalEstimatedBytes += val.audioBlob.size;
            if (val.id) cachedIds.push(val.id);
          } else {
            totalEstimatedBytes += 256;
          }
          cursor.continue();
        } else {
          resolve({ count, playableBlobCount, totalEstimatedBytes, cachedIds });
        }
      };

      cursorReq.onerror = () => {
        resolve({ count: 0, playableBlobCount: 0, totalEstimatedBytes: 0, cachedIds: [] });
      };
    } catch {
      resolve({ count: 0, playableBlobCount: 0, totalEstimatedBytes: 0, cachedIds: [] });
    }
  });
}

/**
 * 智慧空間清理：移除最久未存取且命中率最低的指定比例音檔，釋放手機空間同時保留常用無塵室音訊
 */
export async function pruneOldestAudioCache(fractionToFree: number = 0.3): Promise<{
  deletedCount: number;
  freedBytes: number;
}> {
  const db = await getAudioCacheDB();
  if (!db) return { deletedCount: 0, freedBytes: 0 };

  const clampedFraction = Math.min(0.8, Math.max(0.1, fractionToFree));

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const entries: Array<{ id: string; timestamp: number; hitCount: number; size: number }> = [];
      const cursorReq = store.openCursor();

      cursorReq.onsuccess = (event: Event) => {
        const cursor = (event.target as IDBRequest<IDBCursorWithValue | null>).result;
        if (cursor) {
          const val = cursor.value as CachedAudioSnippet | undefined;
          if (val?.id) {
            entries.push({
              id: val.id,
              timestamp: Number(val.timestamp) || 0,
              hitCount: Number(val.hitCount) || 0,
              size: val.audioBlob?.size || 256,
            });
          }
          cursor.continue();
        } else {
          if (entries.length === 0) {
            resolve({ deletedCount: 0, freedBytes: 0 });
            return;
          }
          // Sort oldest & lowest hitCount first
          entries.sort((a, b) => {
            if (a.timestamp !== b.timestamp) return a.timestamp - b.timestamp;
            return a.hitCount - b.hitCount;
          });
          const toRemoveCount = Math.max(1, Math.floor(entries.length * clampedFraction));
          const targets = entries.slice(0, toRemoveCount);
          let freedBytes = 0;
          for (const target of targets) {
            store.delete(target.id);
            freedBytes += target.size;
          }
          tx.oncomplete = () => resolve({ deletedCount: targets.length, freedBytes });
          tx.onerror = () => resolve({ deletedCount: 0, freedBytes: 0 });
        }
      };

      cursorReq.onerror = () => resolve({ deletedCount: 0, freedBytes: 0 });
    } catch {
      resolve({ deletedCount: 0, freedBytes: 0 });
    }
  });
}

/**
 * 清空所有已快取的音訊資料
 */
export async function clearAllAudioCache(): Promise<boolean> {
  const db = await getAudioCacheDB();
  if (!db) return false;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const request = store.clear();

      request.onsuccess = () => resolve(true);
      request.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}
