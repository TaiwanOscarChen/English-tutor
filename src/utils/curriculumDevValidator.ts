import { PRESET_LESSONS } from '../data/presetLessons';
import { FAB_VOCAB } from '../data/fabVocab';
import { BUILTIN_MINI_STORIES } from '../data/driveMiniStories';
import { FAB_EMERGENCY_PROTOCOLS } from '../data/emergencyProtocols';
import { AOI_HANDWRITTEN_VOCAB } from '../data/aoiHandwrittenData';
import { CORE_WORD_VARIATIONS } from '../data/wordVariations';
import {
  ANTI_MISTRANSLATION_CARDS,
  AOI_SMT_FIELD_DIALOGUES,
  CHINGLISH_QUIZ_BANK,
  FIELD_3SEC_LOOKUP_BANK,
} from '../data/fieldUpgradesData';
import {
  EPISODIC_MINI_SERIALS,
  PARALLEL_UNIVERSE_STORIES,
} from '../data/miniSerialStories';
import { lookupWordDefinition } from './wordDictionary';
import { convertPhoneticToZhuyin } from './zhuyinHelper';

export interface CurriculumValidationReport {
  warnings: string[];
  checkedCounts: {
    lessons: number;
    vocab: number;
    aoiHandwritten: number;
    stories: number;
    aoiSmtDialogues: number;
    wordVariations: number;
    emergencyProtocols: number;
    antiMistranslation: number;
    chinglishQuiz: number;
    fieldLookup: number;
  };
}

const HANZI_REGEX = /[\u4E00-\u9FFF]/;

function countEnglishWords(sentence: string): number {
  return String(sentence || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

export function runCurriculumDevValidator(silent = false): CurriculumValidationReport {
  const warnings: string[] = [];

  // 1. Lessons: duplicate IDs & empty text
  const lessonIds = new Set<string>();
  for (const l of PRESET_LESSONS) {
    if (!l.id) warnings.push('[Lesson] Missing id');
    else if (lessonIds.has(l.id)) warnings.push(`[Lesson] Duplicate id: ${l.id}`);
    else lessonIds.add(l.id);

    if (!l.english_sentence?.trim()) warnings.push(`[Lesson ${l.id}] Empty english_sentence`);
    if (!l.chinese_translation?.trim()) warnings.push(`[Lesson ${l.id}] Empty chinese_translation`);
  }

  // 2. Vocab: duplicate IDs, empty translation, KK stress check
  const vocabIds = new Set<string>();
  for (const v of FAB_VOCAB) {
    if (!v.id) warnings.push('[Vocab] Missing id');
    else if (vocabIds.has(v.id)) warnings.push(`[Vocab] Duplicate id: ${v.id}`);
    else vocabIds.add(v.id);

    if (!v.word?.trim() || !v.translation?.trim()) {
      warnings.push(`[Vocab ${v.id}] Missing word or translation`);
    }
    if (v.kkPhonetic && v.kkPhonetic.includes('ˋ')) {
      warnings.push(`[Vocab ${v.id}] Invalid KK stress symbol 'ˋ' in "${v.kkPhonetic}"`);
    }
  }

  // 3. AOI Handwritten Vocab: zero Hanzi inside zhuyinPhonetic
  for (const item of AOI_HANDWRITTEN_VOCAB) {
    if (item.zhuyinPhonetic && HANZI_REGEX.test(item.zhuyinPhonetic)) {
      warnings.push(
        `[AOI Handwritten ${item.id}] Hanzi leaked into zhuyinPhonetic: "${item.zhuyinPhonetic}"`
      );
    }
  }

  // 4. Emergency Protocols: zero 'ˋ' in KK phonetics
  for (const p of FAB_EMERGENCY_PROTOCOLS) {
    if (!p.broadcastScriptEn?.trim() || !p.broadcastScriptZh?.trim()) {
      warnings.push(`[Emergency ${p.id}] Missing broadcast script`);
    }
    for (const step of p.sopSteps || []) {
      if (step.phonetic && step.phonetic.includes('ˋ')) {
        warnings.push(`[Emergency ${p.id} step ${step.stepNumber}] Invalid KK stress 'ˋ' in "${step.phonetic}"`);
      }
    }
    for (const ev of p.essentialVocab || []) {
      if (ev.phonetic && ev.phonetic.includes('ˋ')) {
        warnings.push(`[Emergency ${p.id} vocab ${ev.term}] Invalid KK stress 'ˋ' in "${ev.phonetic}"`);
      }
    }
  }

  // 5. Mini Stories: domain tagging, duplicate IDs, non-fab isolation
  const storyIds = new Set<string>();
  for (const st of BUILTIN_MINI_STORIES) {
    if (!st.id) warnings.push('[Story] Missing id');
    else if (storyIds.has(st.id)) warnings.push(`[Story] Duplicate id: ${st.id}`);
    else storyIds.add(st.id);

    if (!st.domain) {
      warnings.push(`[Story ${st.id}] Missing domain tag`);
    }
    if (st.domain !== 'fab') {
      const joined = `${st.title} ${st.themeLabel}`;
      if (joined.includes('廠區用法') || joined.includes('無塵室現場')) {
        warnings.push(`[Story ${st.id}] Non-fab domain "${st.domain}" contains fab label`);
      }
    }
    if (!st.scenes || st.scenes.length === 0) {
      warnings.push(`[Story ${st.id}] Empty scenes`);
    }
    for (const sc of st.scenes || []) {
      if (!sc.english?.trim() || !sc.chinese?.trim()) {
        warnings.push(`[Story ${st.id}] Scene missing english/chinese`);
      }
    }
  }

  // 6. New AOI / SMT Field Dialogues: strictly 4-6 lines, <= 8 words per sentence
  for (const dlg of AOI_SMT_FIELD_DIALOGUES) {
    if (dlg.domain !== 'fab') {
      warnings.push(`[AOI/SMT Dialogue ${dlg.id}] Expected domain="fab", got "${dlg.domain}"`);
    }
    if (dlg.scenes.length < 4 || dlg.scenes.length > 6) {
      warnings.push(`[AOI/SMT Dialogue ${dlg.id}] Expected 4-6 lines, got ${dlg.scenes.length}`);
    }
    for (const sc of dlg.scenes) {
      const wc = countEnglishWords(sc.english);
      if (wc > 8) {
        warnings.push(
          `[AOI/SMT Dialogue ${dlg.id}] Line exceeds 8 words (${wc}): "${sc.english}"`
        );
      }
    }
  }

  // 7. Word Variations: no empty variation fields
  for (const entry of CORE_WORD_VARIATIONS) {
    if (!entry.word?.trim()) warnings.push(`[WordVariation] Missing word`);
    for (const v of entry.variations || []) {
      if (!v.en?.trim() || !v.zh?.trim() || !v.meaningZh?.trim()) {
        warnings.push(`[WordVariation ${entry.word}] Incomplete variation`);
      }
    }
  }

  // 8. Anti-Mistranslation Cards
  const antiIds = new Set<string>();
  for (const c of ANTI_MISTRANSLATION_CARDS) {
    if (antiIds.has(c.id)) warnings.push(`[AntiMistranslation] Duplicate id: ${c.id}`);
    else antiIds.add(c.id);
    if (!c.domain || !c.term?.trim() || !c.wrongLiteralEn?.trim() || !c.rightEn?.trim()) {
      warnings.push(`[AntiMistranslation ${c.id}] Incomplete fields`);
    }
  }

  // 9. Chinglish Quiz Bank
  const quizIds = new Set<string>();
  for (const q of CHINGLISH_QUIZ_BANK) {
    if (quizIds.has(q.id)) warnings.push(`[ChinglishQuiz] Duplicate id: ${q.id}`);
    else quizIds.add(q.id);
    if (!q.domain || !q.promptZh?.trim() || !q.wrongLiteralEn?.trim() || !q.nativeEn?.trim()) {
      warnings.push(`[ChinglishQuiz ${q.id}] Incomplete fields`);
    }
  }

  // 10. 3-Sec Field Lookup Bank
  const lookupIds = new Set<string>();
  for (const f of FIELD_3SEC_LOOKUP_BANK) {
    if (lookupIds.has(f.id)) warnings.push(`[FieldLookup] Duplicate id: ${f.id}`);
    else lookupIds.add(f.id);
    if (!f.naturalSpokenEn?.trim() || !f.fabTermEn?.trim() || f.keywords.length === 0) {
      warnings.push(`[FieldLookup ${f.id}] Incomplete fields`);
    }
  }

  // 11. Zero '實用詞彙' placeholder & required real Traditional Chinese definitions
  const requiredWords = ['end', 'floor', 'office', 'computer', 'scrap', 'bin', 'no', 'english', 'ask', 'pe', 'check'];
  for (const rw of requiredWords) {
    const def = lookupWordDefinition(rw);
    if (!def.translation || def.translation === '實用詞彙' || def.translation === '日常常用詞') {
      warnings.push(`[Dictionary] Missing real Chinese translation for "${rw}" (got "${def.translation}")`);
    }
  }
  for (const v of FAB_VOCAB) {
    if (v.translation?.includes('實用詞彙')) {
      warnings.push(`[Vocab ${v.id}] Contains forbidden placeholder '實用詞彙'`);
    }
    if (v.mandarinPhonetic?.includes('柴克') || v.taiwanPhonetic?.includes('柴克')) {
      warnings.push(`[Vocab ${v.id}] Contains deprecated phonetic '柴克' (must be '切-克')`);
    }
  }

  // 12. Pure Zhuyin sanity check (zero Hanzi leaks for core words)
  const coreZhuyinSamples = ['切-克', '得-絲', 'ㄜ˙'];
  for (const sample of coreZhuyinSamples) {
    const converted = convertPhoneticToZhuyin(sample);
    if (HANZI_REGEX.test(converted)) {
      warnings.push(`[Zhuyin] Hanzi leaked in "${sample}" -> "${converted}"`);
    }
  }

  // 13. Parallel Universe Multi-Story Matrix & Episodic Mini-Serials
  const puIds = new Set<string>();
  for (const pu of PARALLEL_UNIVERSE_STORIES) {
    if (puIds.has(pu.id)) warnings.push(`[ParallelStory] Duplicate id: ${pu.id}`);
    else puIds.add(pu.id);
    if (!pu.domain) warnings.push(`[ParallelStory ${pu.id}] Missing domain`);
    for (const ln of pu.lines) {
      const wc = countEnglishWords(ln.en);
      if (wc > 7) warnings.push(`[ParallelStory ${pu.id}] Line exceeds 7 words (${wc}): "${ln.en}"`);
    }
  }
  for (const ser of EPISODIC_MINI_SERIALS) {
    if (!ser.domain) warnings.push(`[MiniSerial ${ser.id}] Missing domain`);
    for (const ep of ser.episodes) {
      for (const ln of ep.lines) {
        const wc = countEnglishWords(ln.en);
        if (wc > 7) warnings.push(`[MiniSerial ${ser.id} ep${ep.episodeNumber}] Line exceeds 7 words (${wc}): "${ln.en}"`);
      }
    }
  }

  const report: CurriculumValidationReport = {
    warnings,
    checkedCounts: {
      lessons: PRESET_LESSONS.length,
      vocab: FAB_VOCAB.length,
      aoiHandwritten: AOI_HANDWRITTEN_VOCAB.length,
      stories: BUILTIN_MINI_STORIES.length,
      aoiSmtDialogues: AOI_SMT_FIELD_DIALOGUES.length,
      wordVariations: CORE_WORD_VARIATIONS.length,
      emergencyProtocols: FAB_EMERGENCY_PROTOCOLS.length,
      antiMistranslation: ANTI_MISTRANSLATION_CARDS.length,
      chinglishQuiz: CHINGLISH_QUIZ_BANK.length,
      fieldLookup: FIELD_3SEC_LOOKUP_BANK.length,
    },
  };

  if (!silent) {
    if (warnings.length > 0) {
      console.warn(
        `[FSE Curriculum Dev Validator] Found ${warnings.length} content issue(s):`,
        warnings
      );
    } else {
      console.info(
        `[FSE Curriculum Dev Validator] All built-in curriculum data passed checks cleanly:`,
        report.checkedCounts
      );
    }
  }

  return report;
}
