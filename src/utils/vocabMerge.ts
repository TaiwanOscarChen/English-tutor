import { VocabItem } from '../types';

/**
 * Single source of truth for merging and deduplicating vocabulary across
 * built-in FAB_VOCAB, auto-generated 3-day bundle vocab, and user-imported vocab.
 * Ensures the Knowledge tab badge count and FabVocabBank header count always match 100%.
 */
export function mergeDedupedVocab(
  baseVocab: VocabItem[],
  autoVocab?: VocabItem[],
  importedVocab?: VocabItem[]
): VocabItem[] {
  let combined: VocabItem[] = [...(baseVocab || [])];

  if (autoVocab && autoVocab.length > 0) {
    const existingKeys = new Set(combined.map((p) => String(p.word ?? '').toLowerCase()));
    const newItems = autoVocab.filter((v) => {
      const key = String(v.word ?? '').toLowerCase();
      if (!key || existingKeys.has(key)) return false;
      existingKeys.add(key);
      return true;
    });
    combined = [...newItems, ...combined];
  }

  if (importedVocab && importedVocab.length > 0) {
    const seenImported = new Set<string>();
    const userItems: VocabItem[] = [];
    for (const v of importedVocab) {
      const key = String(v.word ?? '').toLowerCase();
      if (!key || seenImported.has(key)) continue;
      seenImported.add(key);
      userItems.push({ ...v, isImported: true });
    }
    const dedupedRest = combined.filter(
      (c) => !seenImported.has(String(c.word ?? '').toLowerCase())
    );
    combined = [...userItems, ...dedupedRest];
  }

  return combined;
}
