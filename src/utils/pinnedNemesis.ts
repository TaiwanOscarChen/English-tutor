/**
 * Pinned Nemesis Sentence ("釘選今日死敵句")
 * Lets the learner pin 1 stubborn sentence from anywhere in the app so it
 * always appears at the very top of Home until conquered ("已收服").
 */

import { getVersionedItem, removeVersionedItem, setVersionedItem } from './storage';

export const PINNED_NEMESIS_KEY = 'fse_pinned_nemesis_v2';
export const PINNED_NEMESIS_EVENT = 'fse-pinned-nemesis-changed';

export interface PinnedNemesisItem {
  id: string;
  en: string;
  zh: string;
  coreWord?: string;
  pinnedAt: number;
}

export function loadPinnedNemesis(customStorage?: Storage): PinnedNemesisItem | null {
  const data = getVersionedItem<PinnedNemesisItem | null>(PINNED_NEMESIS_KEY, null, customStorage);
  if (!data || typeof data.en !== 'string' || !data.en.trim()) return null;
  return data;
}

export function pinNemesisSentence(
  input: Omit<PinnedNemesisItem, 'pinnedAt'>,
  customStorage?: Storage
): PinnedNemesisItem {
  const item: PinnedNemesisItem = {
    id: input.id || `nemesis_${Date.now()}`,
    en: input.en.trim(),
    zh: (input.zh || '').trim(),
    coreWord: input.coreWord?.trim() || undefined,
    pinnedAt: Date.now(),
  };
  setVersionedItem(PINNED_NEMESIS_KEY, item, customStorage);
  if (typeof window !== 'undefined' && !customStorage) {
    try {
      window.dispatchEvent(new CustomEvent(PINNED_NEMESIS_EVENT, { detail: item }));
    } catch {}
  }
  return item;
}

export function clearPinnedNemesis(customStorage?: Storage): void {
  removeVersionedItem(PINNED_NEMESIS_KEY, customStorage);
  if (typeof window !== 'undefined' && !customStorage) {
    try {
      window.dispatchEvent(new CustomEvent(PINNED_NEMESIS_EVENT, { detail: null }));
    } catch {}
  }
}
