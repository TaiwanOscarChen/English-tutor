/**
 * 卡片就地微調覆蓋引擎（$0 純前端 localStorage）
 *
 * - Key 以 `fse_` 開頭（`fse_card_custom_overrides_v1`），自動併入現有 JSON 與 FSE1: 同步碼備份還原。
 * - 允許使用者直接在卡片角落微調中文解釋或新增廠區慣用說法，並隨時一鍵「還原預設」。
 */

import { useEffect, useState } from 'react';
import { PROGRESS_BACKUP_RESTORED_EVENT } from './progressBackup';

export const CARD_OVERRIDES_STORAGE_KEY = 'fse_card_custom_overrides_v1';
export const CARD_OVERRIDES_UPDATED_EVENT = 'fse-card-overrides-updated';

export interface CardCustomOverride {
  customZh?: string;
  customFabPhrase?: string;
  updatedAt: number;
}

export type CardCustomOverrideMap = Record<string, CardCustomOverride>;

export function normalizeOverrideKey(englishSentence: string): string {
  return String(englishSentence || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .slice(0, 140);
}

export function loadCardCustomOverrides(storage?: Storage): CardCustomOverrideMap {
  const store = storage || (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!store) return {};
  try {
    const raw = store.getItem(CARD_OVERRIDES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as CardCustomOverrideMap;
  } catch {
    return {};
  }
}

function persistCardCustomOverrides(map: CardCustomOverrideMap, storage?: Storage): void {
  const store = storage || (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!store) return;
  try {
    if (Object.keys(map).length === 0) {
      store.removeItem(CARD_OVERRIDES_STORAGE_KEY);
    } else {
      store.setItem(CARD_OVERRIDES_STORAGE_KEY, JSON.stringify(map));
    }
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent(CARD_OVERRIDES_UPDATED_EVENT));
    }
  } catch {
    // ignore quota error
  }
}

export function getCardCustomOverride(
  englishSentence: string,
  storage?: Storage
): CardCustomOverride | null {
  const key = normalizeOverrideKey(englishSentence);
  if (!key) return null;
  const map = loadCardCustomOverrides(storage);
  return map[key] || null;
}

export function saveCardCustomOverride(
  englishSentence: string,
  patch: { customZh?: string; customFabPhrase?: string },
  storage?: Storage
): CardCustomOverride | null {
  const key = normalizeOverrideKey(englishSentence);
  if (!key) return null;

  const customZh = String(patch.customZh ?? '').trim();
  const customFabPhrase = String(patch.customFabPhrase ?? '').trim();
  const map = loadCardCustomOverrides(storage);

  if (!customZh && !customFabPhrase) {
    delete map[key];
    persistCardCustomOverrides(map, storage);
    return null;
  }

  const next: CardCustomOverride = {
    ...(customZh ? { customZh } : {}),
    ...(customFabPhrase ? { customFabPhrase } : {}),
    updatedAt: Date.now(),
  };
  map[key] = next;
  persistCardCustomOverrides(map, storage);
  return next;
}

export function resetCardCustomOverride(englishSentence: string, storage?: Storage): void {
  const key = normalizeOverrideKey(englishSentence);
  if (!key) return;
  const map = loadCardCustomOverrides(storage);
  if (!(key in map)) return;
  delete map[key];
  persistCardCustomOverrides(map, storage);
}

/**
 * React Hook：即時訂閱單句卡片的自訂微調與備份還原同步
 */
export function useCardCustomOverride(englishSentence: string): {
  override: CardCustomOverride | null;
  saveOverride: (patch: { customZh?: string; customFabPhrase?: string }) => void;
  resetOverride: () => void;
} {
  const [override, setOverride] = useState<CardCustomOverride | null>(() =>
    getCardCustomOverride(englishSentence)
  );

  useEffect(() => {
    setOverride(getCardCustomOverride(englishSentence));
    if (typeof window === 'undefined') return;
    const sync = () => setOverride(getCardCustomOverride(englishSentence));
    window.addEventListener(CARD_OVERRIDES_UPDATED_EVENT, sync);
    window.addEventListener(PROGRESS_BACKUP_RESTORED_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(CARD_OVERRIDES_UPDATED_EVENT, sync);
      window.removeEventListener(PROGRESS_BACKUP_RESTORED_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, [englishSentence]);

  return {
    override,
    saveOverride: (patch) => {
      const saved = saveCardCustomOverride(englishSentence, patch);
      setOverride(saved);
    },
    resetOverride: () => {
      resetCardCustomOverride(englishSentence);
      setOverride(null);
    },
  };
}
