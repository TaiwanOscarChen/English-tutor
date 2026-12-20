import type { ContentDomain } from '../types';

export interface CustomFieldCard {
  id: string;
  en: string;
  domain: ContentDomain;
  zh: string;
  exampleEn: string;
  includeInDrive: boolean;
  createdAt: number;
}

export const CUSTOM_FIELD_CARDS_STORAGE_KEY = 'fse_custom_field_cards_v1';
export const CUSTOM_FIELD_CARDS_EVENT = 'fse-custom-field-cards-updated';
const BACKUP_NUDGE_DISMISSED_KEY = 'fse_custom_cards_backup_nudge_v1';

export function loadCustomFieldCards(): CustomFieldCard[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(CUSTOM_FIELD_CARDS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (c): c is CustomFieldCard =>
        Boolean(c && typeof c === 'object' && typeof c.id === 'string' && typeof c.en === 'string' && c.en.trim())
    );
  } catch {
    return [];
  }
}

export function saveCustomFieldCards(cards: CustomFieldCard[]): CustomFieldCard[] {
  const safe = cards.slice(0, 120);
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(CUSTOM_FIELD_CARDS_STORAGE_KEY, JSON.stringify(safe));
      window.dispatchEvent(new CustomEvent(CUSTOM_FIELD_CARDS_EVENT, { detail: safe }));
    } catch {
      // ignore storage quota errors
    }
  }
  return safe;
}

export function addCustomFieldCard(input: {
  en: string;
  domain: ContentDomain;
  zh: string;
  exampleEn: string;
  includeInDrive?: boolean;
}): { card: CustomFieldCard; cards: CustomFieldCard[] } {
  const cleanEn = input.en.trim();
  const cleanZh = input.zh.trim();
  const cleanExample = input.exampleEn.trim() || `Check the ${cleanEn}.`;
  const card: CustomFieldCard = {
    id: `custom-field-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    en: cleanEn,
    domain: input.domain,
    zh: cleanZh,
    exampleEn: cleanExample,
    includeInDrive: input.includeInDrive !== false,
    createdAt: Date.now(),
  };
  const next = saveCustomFieldCards([card, ...loadCustomFieldCards()]);
  return { card, cards: next };
}

export function toggleCustomFieldCardDrive(id: string): CustomFieldCard[] {
  const next = loadCustomFieldCards().map((c) =>
    c.id === id ? { ...c, includeInDrive: !c.includeInDrive } : c
  );
  return saveCustomFieldCards(next);
}

export function deleteCustomFieldCard(id: string): CustomFieldCard[] {
  const next = loadCustomFieldCards().filter((c) => c.id !== id);
  return saveCustomFieldCards(next);
}

export function shouldShowCustomCardsBackupNudge(cardCount: number): boolean {
  if (cardCount < 5 || typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(BACKUP_NUDGE_DISMISSED_KEY) !== '1';
  } catch {
    return false;
  }
}

export function dismissCustomCardsBackupNudge(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(BACKUP_NUDGE_DISMISSED_KEY, '1');
  } catch {
    // ignore
  }
}
