import { Lesson, LessonQuizQuestion } from '../types';
import { getSentenceComponents } from './lessonSentenceHelper';

function cleanText(text: string | undefined): string {
  if (!text) return '';
  return text
    .replace(/[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F600}-\u{1F64F}\u{1F680}-\u{1F6FF}]/gu, '')
    .replace(/[\(（][^\)）]*[\u4e00-\u9fa5][^\)）]*[\)）]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractChineseGloss(text: string | undefined): string {
  if (!text) return '';
  const parenMatch = text.match(/[\(（]([^\)）]+)[\)）]/);
  const raw = parenMatch ? parenMatch[1] : text;
  return raw
    .replace(/[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F600}-\u{1F64F}\u{1F680}-\u{1F6FF}]/gu, '')
    .replace(/[a-zA-Z0-9_\-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatEmbeddedClause(sentence: string): string {
  const trimmed = (sentence || '').trim().replace(/[.]+$/, '');
  if (!trimmed) return '';
  const firstWordMatch = trimmed.match(/^([A-Za-z0-9'-]+)(.*)$/);
  if (!firstWordMatch) return trimmed;
  const firstWord = firstWordMatch[1];
  const rest = firstWordMatch[2];
  // Preserve "I", "I'm", "I'll", and uppercase technical acronyms/codes (FOUP, AOI, RF, 2D, C4, LOTO, O-ring)
  const keepCase =
    firstWord === 'I' ||
    firstWord.startsWith("I'") ||
    /^[A-Z0-9]{2,}(?:-[A-Za-z0-9]+)?$/.test(firstWord) ||
    /^[A-Z]-/.test(firstWord);
  const normalizedFirst = keepCase ? firstWord : firstWord.charAt(0).toLowerCase() + firstWord.slice(1);
  return `${normalizedFirst}${rest}`;
}

/**
 * Deterministic pseudo-random placement generator based on seed string & range
 */
function getPlacementIndex(seedString: string, max: number): number {
  let hash = 0;
  for (let i = 0; i < seedString.length; i++) {
    hash = (hash * 31 + seedString.charCodeAt(i)) >>> 0;
  }
  return hash % max;
}

export function getLessonPracticeQuestions(lesson: Lesson, cycleNumber: number = 18): LessonQuizQuestion[] {
  // If valid custom practiceQuestions already exist on the lesson, return them
  // (Reject legacy corrupted imported questions where an article like "the" was misclassified as Action V)
  const hasValidSavedQuestions =
    lesson.practiceQuestions &&
    lesson.practiceQuestions.length >= 2 &&
    !lesson.practiceQuestions.some((q) => {
      const correctAns = (q.options?.[q.correctIndex] || '').trim().toLowerCase();
      return (
        /動作\s*\(V\)/.test(q.question || '') &&
        /^(the|a|an|to|for|in|on|at)$/.test(correctAns)
      );
    });
  if (hasValidSavedQuestions && lesson.practiceQuestions) {
    return lesson.practiceQuestions;
  }

  const validatedComp = getSentenceComponents(lesson, {
    id: lesson.id,
    tag: '句型 1 (極簡金句)',
    english: lesson.english_sentence,
    chinese: lesson.chinese_translation,
    phonetic: lesson.phonetic_taiwan || '',
  });
  const cleanSubject = cleanText(validatedComp.subject);
  const cleanAction = cleanText(validatedComp.action) || 'check';
  const cleanBridge = cleanText(validatedComp.bridge);
  const cleanObject = cleanText(validatedComp.object) || 'the machine';
  const isImperative = !cleanSubject;
  const sentence = lesson.english_sentence;
  const scenarioShort = lesson.scenario.replace(/^🎬\s*【[^】]+】\s*/, '').replace(/^🎬\s*情境：/, '').split('，')[0];

  // Rotate question types across 3-day cycles (Every 3 days presents a fresh pedagogical focus)
  const cycleVariation = (cycleNumber + (lesson.id ? lesson.id.length : 0)) % 4;

  let q1: LessonQuizQuestion;
  let q2: LessonQuizQuestion;

  // Semiconductor engineering verbs bank
  const semiconductorVerbs = ['calibrate', 'inspect', 'purge', 'isolate', 'measure', 'replace', 'verify', 'align', 'monitor', 'clean'];
  const otherVerbs = semiconductorVerbs.filter(v => v.toLowerCase() !== cleanAction.toLowerCase());

  // Question 1: Rotates every 3-day cycle between Action Identification, SVO Syntax Order, and Tool Diagnostics
  if (cycleVariation === 0) {
    // Mode 0: 核心動作 (Verb / Action) 辨析
    const rawOptions = [cleanAction, otherVerbs[0] || 'inspect', otherVerbs[1] || 'purge', otherVerbs[2] || 'calibrate'];
    const correctPlacement = getPlacementIndex(`${lesson.id}-q1-c${cycleNumber}`, 4);
    const options = [...rawOptions];
    const temp = options[0];
    options[0] = options[correctPlacement];
    options[correctPlacement] = temp;

    const actionChineseGloss = extractChineseGloss(validatedComp.action);
    q1 = {
      id: `${lesson.id}-c${cycleNumber}-q1`,
      question: actionChineseGloss
        ? `【第 ${cycleNumber} 輪實戰題 1/2】在本關『${sentence}』中，代表「${actionChineseGloss}（動作 V）」的核心工程動詞是哪一個？`
        : `【第 ${cycleNumber} 輪實戰題 1/2】在本關『${sentence}』中，負責執行主要操作（動作 V）的核心工程動詞是哪一個？`,
      options,
      correctIndex: correctPlacement,
      explanation: isImperative
        ? `正確答案為「${cleanAction}」。這是祈使句結構，省略主詞，直接以 ${cleanAction} (動作 V) 接 ${cleanBridge ? `${cleanBridge} (橋樑 B) + ` : ''}${cleanObject} (東西 O)。`
        : `正確答案為「${cleanAction}」。在國小 SVO 結構中，${cleanSubject} (主角 S) 搭配 ${cleanAction} (動作 V)，後面接 ${cleanObject} (受詞/東西 O)。`
    };
  } else if (cycleVariation === 1) {
    // Mode 1: 語序結構 (SVO / VBO vs Chinglish)
    const correctOrderLabel = isImperative
      ? cleanBridge
        ? `${cleanAction} + ${cleanBridge} + ${cleanObject} (動作 + 橋樑 + 東西)`
        : `${cleanAction} + ${cleanObject} (動作 + 東西)`
      : `${cleanSubject} + ${cleanAction} + ${cleanObject} (主角 + 動作 + 東西)`;
    const rawOptions = [
      correctOrderLabel,
      `${cleanObject} + ${cleanAction} (受詞前置倒裝)`,
      `${cleanBridge || 'the'} + ${cleanAction} + ${cleanObject} (橋樑錯置句首)`,
      `${cleanObject} + ${cleanBridge || 'the'} + ${cleanAction} (中文直譯倒裝)`
    ];
    const correctPlacement = getPlacementIndex(`${lesson.id}-q1-c${cycleNumber}`, 4);
    const options = [...rawOptions];
    const temp = options[0];
    options[0] = options[correctPlacement];
    options[correctPlacement] = temp;

    q1 = {
      id: `${lesson.id}-c${cycleNumber}-q1`,
      question: `【第 ${cycleNumber} 輪實戰題 1/2】『${sentence}』符合國小拆解法中的哪一種標準無塵室直覺語序？`,
      options,
      correctIndex: correctPlacement,
      explanation: isImperative
        ? `正確答案為「${correctOrderLabel}」。祈使句省略主詞，直接從動作 (V) 開頭，再接目標機台或組件 (O)。`
        : `正確答案為「${correctOrderLabel}」。先鎖定開口的主角 (S)，立刻接動作 (V)，再說出被處置的機台或組件 (O)。`
    };
  } else if (cycleVariation === 2) {
    // Mode 2: 動作意義與現場處置
    const rawOptions = [
      `對 ${cleanObject} 執行 ${cleanAction} 操作`,
      `放任 ${cleanObject} 繼續運轉`,
      `直接報廢整個模組`,
      `等待外籍技師下週處理`
    ];
    const correctPlacement = getPlacementIndex(`${lesson.id}-q1-c${cycleNumber}`, 4);
    const options = [...rawOptions];
    const temp = options[0];
    options[0] = options[correctPlacement];
    options[correctPlacement] = temp;

    q1 = {
      id: `${lesson.id}-c${cycleNumber}-q1`,
      question: `【第 ${cycleNumber} 輪實戰題 1/2】當向現場副理回報『${sentence}』時，代表目前工程處置為？`,
      options,
      correctIndex: correctPlacement,
      explanation: `正確答案：回報「${sentence}」表示工程團隊正在或已針對「${cleanObject}」落實「${cleanAction}」程序。`
    };
  } else {
    // Mode 3: 受詞東西 (Object) 辨析
    const rawOptions = [
      cleanObject,
      'the cleanroom floor',
      'the office computer',
      'the wafer scrap bin'
    ];
    const correctPlacement = getPlacementIndex(`${lesson.id}-q1-c${cycleNumber}`, 4);
    const options = [...rawOptions];
    const temp = options[0];
    options[0] = options[correctPlacement];
    options[correctPlacement] = temp;

    q1 = {
      id: `${lesson.id}-c${cycleNumber}-q1`,
      question: `【第 ${cycleNumber} 輪實戰題 1/2】在『${sentence}』中，被執行的目標東西（受詞 O）是哪一項？`,
      options,
      correctIndex: correctPlacement,
      explanation: `正確答案為「${cleanObject}」。動作「${cleanAction}」直接作用在此組件上，確保工程團隊清楚受詞標的。`
    };
  }

  // Question 2: Cleanroom Scenario & Communication Application Question (Rotates every cycle)
  const q2Variation = (cycleNumber + 1) % 3;
  if (q2Variation === 0) {
    // 情境口報標準句
    const rawOptions = [
      sentence,
      `I no know ${cleanObject} bad.`,
      `${cleanObject} is broken problem.`,
      `We doing wait tomorrow.`
    ];
    const correctPlacement = getPlacementIndex(`${lesson.id}-q2-c${cycleNumber}`, 4);
    const options = [...rawOptions];
    const temp = options[0];
    options[0] = options[correctPlacement];
    options[correctPlacement] = temp;

    q2 = {
      id: `${lesson.id}-c${cycleNumber}-q2`,
      question: `【第 ${cycleNumber} 輪實戰題 2/2】遇到【${scenarioShort}】時，向交接主管口報最符合標準 SVO 規範的極簡句子是？`,
      options,
      correctIndex: correctPlacement,
      explanation: `正確答案為「${sentence}」。極簡短句清晰好懂，避免使用 Broken English 或「broken」等非正式含糊字眼。`
    };
  } else if (q2Variation === 1) {
    // 資深工程師詢問應對
    const embeddedSentence = formatEmbeddedClause(sentence);
    const rawOptions = [
      `Yes, ${embeddedSentence}.`,
      `No English, please ask PE.`,
      `Machine finish maybe ok.`,
      `I don't care about this.`
    ];
    const correctPlacement = getPlacementIndex(`${lesson.id}-q2-c${cycleNumber}`, 4);
    const options = [...rawOptions];
    const temp = options[0];
    options[0] = options[correctPlacement];
    options[correctPlacement] = temp;

    q2 = {
      id: `${lesson.id}-c${cycleNumber}-q2`,
      question: `【第 ${cycleNumber} 輪實戰題 2/2】若資深設備工程師抵達機台前詢問狀態，你該如何專業應對？`,
      options,
      correctIndex: correctPlacement,
      explanation: `正確答案為「Yes, ${embeddedSentence}.」主動且精確交代主角與動作，建立工程團隊的高度信任感。`
    };
  } else {
    // 工安 LOTO 與防呆互鎖
    const rawOptions = [
      `先落實 LOTO 斷電氣體隔離並口報：${sentence}`,
      `不理會警告標誌直接徒手拆卸`,
      `把警報器靜音後立刻離開無塵室`,
      `交由夜班助理工程師單獨承擔風險`
    ];
    const correctPlacement = getPlacementIndex(`${lesson.id}-q2-c${cycleNumber}`, 4);
    const options = [...rawOptions];
    const temp = options[0];
    options[0] = options[correctPlacement];
    options[correctPlacement] = temp;

    q2 = {
      id: `${lesson.id}-c${cycleNumber}-q2`,
      question: `【第 ${cycleNumber} 輪實戰題 2/2】在執行【${scenarioShort}】作業時，工安（Safety）規範要求的第一準則是？`,
      options,
      correctIndex: correctPlacement,
      explanation: `正確答案為「先落實 LOTO 斷電氣體隔離並口報：${sentence}」。無塵室工安永遠第一，口報明確且落實防護。`
    };
  }

  return [q1, q2];
}
