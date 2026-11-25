import { surahs, versesData, type Surah, type Verse } from '../data/quran';
import { getLocalDateKey } from './reminders';
import { getStoredValue, setStoredValue } from './user-storage';

export const MEMORIZE_EVALUATION_STORAGE_KEY = 'quranMemorizeEvaluations';
export const MAX_EVALUATION_RECORDS = 60;

export type EvaluationCadence = 'daily' | 'weekly';

export type MasteryTier = 'جديد' | 'بحاجة لمراجعة' | 'جيد' | 'جيد جدًا' | 'متقن';

export type JuzQuizQuestionType =
  | 'fill-blank'
  | 'next-verse'
  | 'surah-juz'
  | 'verse-count'
  | 'surah-topic'
  | 'surah-virtue';

export interface JuzQuizQuestion {
  id: string;
  juz: number;
  surahNumber: number;
  surahName: string;
  type: JuzQuizQuestionType;
  prompt: string;
  arabicVerse?: string;
  options: string[];
  correctAnswer: string;
}

export interface JuzEvaluationRecord {
  id: string;
  juz: number;
  cadence: EvaluationCadence;
  scorePercent: number;
  correctCount: number;
  totalQuestions: number;
  evaluatedAt: string;
  periodKey: string;
  masteryTier: MasteryTier;
  pointsEarned: number;
}

export interface JuzEvaluationSummaryStats {
  lastPeriodKey: string;
  lastScorePercent: number;
  bestScorePercent: number;
  attempts: number;
  evaluatedAt: string;
}

export interface MemorizeEvaluationState {
  cadence: EvaluationCadence;
  records: JuzEvaluationRecord[];
  byJuz: Record<number, JuzEvaluationSummaryStats>;
}

export interface MemorizedJuzSummary {
  juz: number;
  name: string;
  memorizedVersesCount: number;
  surahNumbers: number[];
  surahNames: string[];
  isDue: boolean;
  lastScorePercent: number | null;
  bestScorePercent: number | null;
  attempts: number;
  masteryTier: MasteryTier;
  lastEvaluatedAt: string | null;
}

export const DEFAULT_EVALUATION_STATE: MemorizeEvaluationState = {
  cadence: 'daily',
  records: [],
  byJuz: {}
};

const FALLBACK_QURAN_WORDS = [
  'اللَّهُ',
  'الرَّحْمَٰنِ',
  'الرَّحِيمِ',
  'الْحَمْدُ',
  'الْعَالَمِينَ',
  'الْمُسْتَقِيمَ',
  'نَعْبُدُ',
  'نَسْتَعِينُ',
  'الصَّمَدُ',
  'أَحَدٌ',
  'الْفَلَقِ',
  'النَّاسِ',
  'مَلِكِ',
  'خَلَقَ'
];

function stripDiacritics(value: string): string {
  return value.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '').trim();
}

function deterministicShuffle<T>(items: T[], randomFn: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(randomFn() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function getIsoWeekKey(date: Date): string {
  const localNoon = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12, 0, 0, 0);
  const dayOfWeek = localNoon.getDay() === 0 ? 7 : localNoon.getDay();
  localNoon.setDate(localNoon.getDate() + 4 - dayOfWeek);
  const isoYear = localNoon.getFullYear();
  const yearStart = new Date(isoYear, 0, 1, 12, 0, 0, 0);
  const diffDays = Math.floor((localNoon.getTime() - yearStart.getTime()) / 86_400_000);
  const weekNumber = Math.floor(diffDays / 7) + 1;
  return `${isoYear}-W${weekNumber.toString().padStart(2, '0')}`;
}

export function getPeriodKey(cadence: EvaluationCadence, now: Date = new Date()): string {
  return cadence === 'weekly' ? getIsoWeekKey(now) : getLocalDateKey(now);
}

export function getMasteryTier(scorePercent: number | null, attempts: number): MasteryTier {
  if (attempts <= 0 || scorePercent === null || !Number.isFinite(scorePercent)) {
    return 'جديد';
  }
  if (scorePercent >= 90) {
    return 'متقن';
  }
  if (scorePercent >= 75) {
    return 'جيد جدًا';
  }
  if (scorePercent >= 60) {
    return 'جيد';
  }
  return 'بحاجة لمراجعة';
}

export function calculateEvaluationPoints(scorePercent: number): number {
  const safeScore = Math.max(0, Math.min(100, Math.round(scorePercent)));
  return Math.max(10, Math.round(safeScore / 4));
}

export function isJuzEvaluatedInCurrentPeriod(
  stats: JuzEvaluationSummaryStats | undefined,
  cadence: EvaluationCadence,
  now: Date = new Date()
): boolean {
  if (!stats) {
    return false;
  }

  const currentKey = getPeriodKey(cadence, now);
  if (stats.evaluatedAt) {
    const parsedDate = new Date(stats.evaluatedAt);
    if (!Number.isNaN(parsedDate.getTime())) {
      return getPeriodKey(cadence, parsedDate) === currentKey;
    }
  }

  return stats.lastPeriodKey === currentKey;
}

export function normalizeMemorizeEvaluationState(input: unknown): MemorizeEvaluationState {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return DEFAULT_EVALUATION_STATE;
  }

  const raw = input as Partial<MemorizeEvaluationState>;
  const cadence: EvaluationCadence = raw.cadence === 'weekly' ? 'weekly' : 'daily';

  const records: JuzEvaluationRecord[] = Array.isArray(raw.records)
    ? raw.records
        .filter((item): item is JuzEvaluationRecord => {
          return (
            Boolean(item) &&
            typeof item === 'object' &&
            typeof item.id === 'string' &&
            typeof item.juz === 'number' &&
            Number.isInteger(item.juz) &&
            item.juz >= 1 &&
            item.juz <= 30 &&
            typeof item.scorePercent === 'number' &&
            Number.isFinite(item.scorePercent) &&
            typeof item.evaluatedAt === 'string'
          );
        })
        .map((item) => {
          const safeScore = Math.max(0, Math.min(100, Math.round(item.scorePercent)));
          const safeTotal = Math.max(1, Math.trunc(item.totalQuestions || 1));
          const safeCorrect = Math.max(0, Math.min(safeTotal, Math.trunc(item.correctCount || 0)));
          const safeCadence: EvaluationCadence = item.cadence === 'weekly' ? 'weekly' : 'daily';
          return {
            id: item.id,
            juz: item.juz,
            cadence: safeCadence,
            scorePercent: safeScore,
            correctCount: safeCorrect,
            totalQuestions: safeTotal,
            evaluatedAt: item.evaluatedAt,
            periodKey: typeof item.periodKey === 'string' ? item.periodKey : '',
            masteryTier: getMasteryTier(safeScore, 1),
            pointsEarned:
              typeof item.pointsEarned === 'number' && Number.isFinite(item.pointsEarned)
                ? Math.max(0, Math.trunc(item.pointsEarned))
                : calculateEvaluationPoints(safeScore)
          };
        })
        .slice(0, MAX_EVALUATION_RECORDS)
    : [];

  const byJuz: Record<number, JuzEvaluationSummaryStats> = {};
  if (raw.byJuz && typeof raw.byJuz === 'object' && !Array.isArray(raw.byJuz)) {
    Object.entries(raw.byJuz).forEach(([key, value]) => {
      const juzNum = Number.parseInt(key, 10);
      if (!Number.isInteger(juzNum) || juzNum < 1 || juzNum > 30 || !value || typeof value !== 'object') {
        return;
      }

      const candidate = value as Partial<JuzEvaluationSummaryStats>;
      if (typeof candidate.lastScorePercent !== 'number' || !Number.isFinite(candidate.lastScorePercent)) {
        return;
      }

      const lastScore = Math.max(0, Math.min(100, Math.round(candidate.lastScorePercent)));
      const bestScore =
        typeof candidate.bestScorePercent === 'number' && Number.isFinite(candidate.bestScorePercent)
          ? Math.max(lastScore, Math.min(100, Math.round(candidate.bestScorePercent)))
          : lastScore;

      byJuz[juzNum] = {
        lastPeriodKey: typeof candidate.lastPeriodKey === 'string' ? candidate.lastPeriodKey : '',
        lastScorePercent: lastScore,
        bestScorePercent: bestScore,
        attempts:
          typeof candidate.attempts === 'number' && Number.isFinite(candidate.attempts)
            ? Math.max(1, Math.trunc(candidate.attempts))
            : 1,
        evaluatedAt: typeof candidate.evaluatedAt === 'string' ? candidate.evaluatedAt : ''
      };
    });
  }

  return {
    cadence,
    records,
    byJuz
  };
}

export function loadMemorizeEvaluations(): MemorizeEvaluationState {
  const raw = getStoredValue(MEMORIZE_EVALUATION_STORAGE_KEY);
  if (!raw) {
    return DEFAULT_EVALUATION_STATE;
  }

  try {
    return normalizeMemorizeEvaluationState(JSON.parse(raw));
  } catch {
    return DEFAULT_EVALUATION_STATE;
  }
}

export function saveMemorizeEvaluations(state: MemorizeEvaluationState): MemorizeEvaluationState {
  const normalized = normalizeMemorizeEvaluationState(state);
  setStoredValue(MEMORIZE_EVALUATION_STORAGE_KEY, JSON.stringify(normalized));
  return normalized;
}

function getVerseJuz(surah: Surah, verseNumber: number): number {
  const realVerse = versesData[surah.number]?.find((v) => v.number === verseNumber);
  if (realVerse && realVerse.juz >= 1 && realVerse.juz <= 30) {
    return realVerse.juz;
  }

  if (surah.juz.length === 1) {
    return surah.juz[0];
  }

  const ratio = (verseNumber - 1) / Math.max(1, surah.verses);
  const index = Math.min(surah.juz.length - 1, Math.max(0, Math.floor(ratio * surah.juz.length)));
  return surah.juz[index] || surah.juz[0] || 1;
}

export function getMemorizedJuzSummaries({
  memorizedBySurah,
  memorizedSurahs = [],
  evaluations,
  now = new Date()
}: {
  memorizedBySurah: Record<number, number[]>;
  memorizedSurahs?: number[];
  evaluations: MemorizeEvaluationState;
  now?: Date;
}): MemorizedJuzSummary[] {
  const juzBuckets = new Map<
    number,
    {
      memorizedVersesCount: number;
      surahSet: Set<number>;
    }
  >();

  const ensureBucket = (juz: number) => {
    if (!juzBuckets.has(juz)) {
      juzBuckets.set(juz, {
        memorizedVersesCount: 0,
        surahSet: new Set<number>()
      });
    }
    return juzBuckets.get(juz)!;
  };

  const fullyMemorizedSurahSet = new Set(memorizedSurahs);

  // First track verse-level progress per surah
  Object.entries(memorizedBySurah).forEach(([surahKey, verseNumbers]) => {
    const surahNumber = Number.parseInt(surahKey, 10);
    const surah = surahs.find((s) => s.number === surahNumber);
    if (!surah || !Array.isArray(verseNumbers) || verseNumbers.length === 0) {
      return;
    }

    const uniqueValidVerses = Array.from(
      new Set(
        verseNumbers.filter((v) => Number.isInteger(v) && v >= 1 && v <= surah.verses)
      )
    );

    uniqueValidVerses.forEach((verseNumber) => {
      const juz = getVerseJuz(surah, verseNumber);
      const bucket = ensureBucket(juz);
      bucket.memorizedVersesCount += 1;
      bucket.surahSet.add(surah.number);
    });
  });

  // Ensure any completed surahs in userProgress.memorizedSurahs also register their Juz(s)
  fullyMemorizedSurahSet.forEach((surahNumber) => {
    const surah = surahs.find((s) => s.number === surahNumber);
    if (!surah) {
      return;
    }

    const alreadyTrackedVerses = (memorizedBySurah[surahNumber] || []).length;
    surah.juz.forEach((juz) => {
      const bucket = ensureBucket(juz);
      bucket.surahSet.add(surah.number);
      if (alreadyTrackedVerses === 0) {
        const portion = Math.max(1, Math.round(surah.verses / Math.max(1, surah.juz.length)));
        bucket.memorizedVersesCount += portion;
      }
    });
  });

  const summaries: MemorizedJuzSummary[] = [];

  Array.from(juzBuckets.entries())
    .sort(([a], [b]) => a - b)
    .forEach(([juz, bucket]) => {
      const surahNumbers = Array.from(bucket.surahSet).sort((a, b) => a - b);
      const surahNames = surahNumbers
        .map((num) => surahs.find((s) => s.number === num)?.name)
        .filter((name): name is string => Boolean(name));

      const stats = evaluations.byJuz[juz];
      const evaluatedInCurrentPeriod = isJuzEvaluatedInCurrentPeriod(stats, evaluations.cadence, now);
      const attempts = stats?.attempts ?? 0;
      const lastScorePercent = stats ? stats.lastScorePercent : null;
      const bestScorePercent = stats ? stats.bestScorePercent : null;

      summaries.push({
        juz,
        name: `الجزء ${juz}`,
        memorizedVersesCount: bucket.memorizedVersesCount,
        surahNumbers,
        surahNames,
        isDue: !evaluatedInCurrentPeriod,
        lastScorePercent,
        bestScorePercent,
        attempts,
        masteryTier: getMasteryTier(lastScorePercent, attempts),
        lastEvaluatedAt: stats?.evaluatedAt || null
      });
    });

  return summaries;
}

function buildFourOptions(
  correctAnswer: string,
  candidatePool: string[],
  randomFn: () => number,
  normalizeCompare: (value: string) => string = (v) => v.trim()
): string[] {
  const seen = new Set<string>([normalizeCompare(correctAnswer)]);
  const distractors: string[] = [];

  for (const candidate of deterministicShuffle(candidatePool, randomFn)) {
    const normalized = normalizeCompare(candidate);
    if (!normalized || seen.has(normalized)) {
      continue;
    }
    seen.add(normalized);
    distractors.push(candidate);
    if (distractors.length >= 3) {
      break;
    }
  }

  return deterministicShuffle([correctAnswer, ...distractors], randomFn);
}

function buildFillBlankQuestion({
  juz,
  surah,
  verse,
  allJuzWords,
  randomFn,
  index
}: {
  juz: number;
  surah: Surah;
  verse: Verse;
  allJuzWords: string[];
  randomFn: () => number;
  index: number;
}): JuzQuizQuestion | null {
  const words = verse.text.split(/\s+/).filter(Boolean);
  if (words.length < 2) {
    return null;
  }

  const candidateIndices = words
    .map((word, idx) => ({ word, idx, len: stripDiacritics(word).length }))
    .filter((entry) => entry.len >= 3);

  const chosenEntry =
    candidateIndices.length > 0
      ? candidateIndices[Math.floor(randomFn() * candidateIndices.length)]
      : { word: words[words.length - 1], idx: words.length - 1 };

  const blankWords = [...words];
  blankWords[chosenEntry.idx] = '_____';

  const options = buildFourOptions(
    chosenEntry.word,
    [...allJuzWords, ...FALLBACK_QURAN_WORDS],
    randomFn,
    stripDiacritics
  );

  if (options.length < 2) {
    return null;
  }

  return {
    id: `juz-${juz}-blank-${surah.number}-${verse.number}-${index}`,
    juz,
    surahNumber: surah.number,
    surahName: surah.name,
    type: 'fill-blank',
    prompt: `أكمل الكلمة الناقصة من سورة ${surah.name} (الآية ${verse.number}):`,
    arabicVerse: blankWords.join(' '),
    options,
    correctAnswer: chosenEntry.word
  };
}

function buildNextVerseQuestion({
  juz,
  surah,
  verse,
  nextVerse,
  otherVerses,
  randomFn,
  index
}: {
  juz: number;
  surah: Surah;
  verse: Verse;
  nextVerse: Verse;
  otherVerses: Verse[];
  randomFn: () => number;
  index: number;
}): JuzQuizQuestion | null {
  const candidateTexts = otherVerses
    .filter((v) => v.text !== nextVerse.text && v.text !== verse.text)
    .map((v) => v.text);

  const options = buildFourOptions(nextVerse.text, candidateTexts, randomFn);
  if (options.length < 3) {
    return null;
  }

  return {
    id: `juz-${juz}-next-${surah.number}-${verse.number}-${index}`,
    juz,
    surahNumber: surah.number,
    surahName: surah.name,
    type: 'next-verse',
    prompt: `ما الآية التي تلي الآية ${verse.number} في سورة ${surah.name}؟`,
    arabicVerse: verse.text,
    options,
    correctAnswer: nextVerse.text
  };
}

function buildSurahJuzQuestion({
  juz,
  surah,
  randomFn,
  index
}: {
  juz: number;
  surah: Surah;
  randomFn: () => number;
  index: number;
}): JuzQuizQuestion {
  const correctAnswer = `سورة ${surah.name}`;
  const otherSurahs = surahs
    .filter((s) => !s.juz.includes(juz))
    .map((s) => `سورة ${s.name}`);

  return {
    id: `juz-${juz}-surah-${surah.number}-${index}`,
    juz,
    surahNumber: surah.number,
    surahName: surah.name,
    type: 'surah-juz',
    prompt: `أيّ من السور التالية تنتمي إلى الجزء ${juz}؟`,
    options: buildFourOptions(correctAnswer, otherSurahs, randomFn),
    correctAnswer
  };
}

function buildVerseCountQuestion({
  juz,
  surah,
  randomFn,
  index
}: {
  juz: number;
  surah: Surah;
  randomFn: () => number;
  index: number;
}): JuzQuizQuestion {
  const correctAnswer = `${surah.verses} آية`;
  const distinctCounts = Array.from(
    new Set(
      surahs
        .filter((s) => s.verses !== surah.verses)
        .map((s) => `${s.verses} آية`)
    )
  );

  return {
    id: `juz-${juz}-count-${surah.number}-${index}`,
    juz,
    surahNumber: surah.number,
    surahName: surah.name,
    type: 'verse-count',
    prompt: `كم عدد آيات سورة ${surah.name} ضمن الجزء ${juz}؟`,
    options: buildFourOptions(correctAnswer, distinctCounts, randomFn),
    correctAnswer
  };
}

function buildSurahTopicQuestion({
  juz,
  surah,
  randomFn,
  index
}: {
  juz: number;
  surah: Surah;
  randomFn: () => number;
  index: number;
}): JuzQuizQuestion {
  const correctAnswer = surah.description;
  const otherDescriptions = surahs
    .filter((s) => s.number !== surah.number && s.description !== surah.description)
    .map((s) => s.description);

  return {
    id: `juz-${juz}-topic-${surah.number}-${index}`,
    juz,
    surahNumber: surah.number,
    surahName: surah.name,
    type: 'surah-topic',
    prompt: `ما المحور الرئيسي الذي تتناوله سورة ${surah.name}؟`,
    options: buildFourOptions(correctAnswer, otherDescriptions, randomFn),
    correctAnswer
  };
}

function buildSurahVirtueQuestion({
  juz,
  surah,
  randomFn,
  index
}: {
  juz: number;
  surah: Surah;
  randomFn: () => number;
  index: number;
}): JuzQuizQuestion {
  const correctAnswer = surah.virtues;
  const otherVirtues = surahs
    .filter((s) => s.number !== surah.number && s.virtues !== surah.virtues)
    .map((s) => s.virtues);

  return {
    id: `juz-${juz}-virtue-${surah.number}-${index}`,
    juz,
    surahNumber: surah.number,
    surahName: surah.name,
    type: 'surah-virtue',
    prompt: `ما القيمة أو الفضيلة المرتبطة بسورة ${surah.name}؟`,
    options: buildFourOptions(correctAnswer, otherVirtues, randomFn),
    correctAnswer
  };
}

export function generateJuzQuizQuestions({
  juz,
  memorizedBySurah,
  memorizedSurahs = [],
  questionCount = 5,
  randomFn = Math.random
}: {
  juz: number;
  memorizedBySurah: Record<number, number[]>;
  memorizedSurahs?: number[];
  questionCount?: number;
  randomFn?: () => number;
}): JuzQuizQuestion[] {
  const targetCount = Math.max(3, Math.min(8, Math.trunc(questionCount)));
  const juzSurahs = surahs.filter((s) => s.juz.includes(juz));
  if (juzSurahs.length === 0) {
    return [];
  }

  const memorizedSurahSet = new Set(memorizedSurahs);
  const prioritizedSurahs = [
    ...juzSurahs.filter(
      (s) => (memorizedBySurah[s.number] || []).length > 0 || memorizedSurahSet.has(s.number)
    ),
    ...juzSurahs.filter(
      (s) => (memorizedBySurah[s.number] || []).length === 0 && !memorizedSurahSet.has(s.number)
    )
  ];

  // Collect real verse candidates inside this Juz, prioritizing user-memorized verses first
  const allRealVersesInApp = Object.values(versesData).flat();
  const allJuzWords = Array.from(
    new Set(
      allRealVersesInApp
        .filter((v) => v.juz === juz)
        .flatMap((v) => v.text.split(/\s+/).filter(Boolean))
    )
  );
  const allRealWordsPool =
    allJuzWords.length >= 8
      ? allJuzWords
      : Array.from(
          new Set(allRealVersesInApp.flatMap((v) => v.text.split(/\s+/).filter(Boolean)))
        );

  const memorizedRealEntries: { surah: Surah; verse: Verse; nextVerse?: Verse }[] = [];
  const supplementalRealEntries: { surah: Surah; verse: Verse; nextVerse?: Verse }[] = [];

  juzSurahs.forEach((surah) => {
    const surahVerses = versesData[surah.number];
    if (!surahVerses || surahVerses.length === 0) {
      return;
    }

    const memorizedSet = new Set(memorizedBySurah[surah.number] || []);
    const wholeSurahMemorized = memorizedSurahSet.has(surah.number);

    surahVerses.forEach((verse, idx) => {
      if (verse.juz !== juz) {
        return;
      }

      const nextVerse = surahVerses[idx + 1]?.juz === juz ? surahVerses[idx + 1] : undefined;
      if (wholeSurahMemorized || memorizedSet.has(verse.number)) {
        memorizedRealEntries.push({ surah, verse, nextVerse });
      } else {
        supplementalRealEntries.push({ surah, verse, nextVerse });
      }
    });
  });

  const questions: JuzQuizQuestion[] = [];
  const usedSignatures = new Set<string>();

  const pushQuestion = (question: JuzQuizQuestion | null) => {
    if (!question || questions.length >= targetCount) {
      return;
    }
    const signature = `${question.type}:${question.surahNumber}:${question.prompt}:${question.arabicVerse || ''}`;
    if (usedSignatures.has(signature)) {
      return;
    }
    usedSignatures.add(signature);
    questions.push(question);
  };

  // 1. Prioritize fill-in-the-blank & next-verse from real memorized verses in this Juz
  const orderedRealEntries = [
    ...deterministicShuffle(memorizedRealEntries, randomFn),
    ...deterministicShuffle(supplementalRealEntries, randomFn)
  ];

  orderedRealEntries.forEach((entry, idx) => {
    if (questions.length >= targetCount) {
      return;
    }

    if (idx % 3 === 1 && entry.nextVerse) {
      pushQuestion(
        buildNextVerseQuestion({
          juz,
          surah: entry.surah,
          verse: entry.verse,
          nextVerse: entry.nextVerse,
          otherVerses: allRealVersesInApp,
          randomFn,
          index: idx
        })
      );
      return;
    }

    pushQuestion(
      buildFillBlankQuestion({
        juz,
        surah: entry.surah,
        verse: entry.verse,
        allJuzWords: allRealWordsPool,
        randomFn,
        index: idx
      })
    );
  });

  // 2. Fill remaining slots with Juz/Surah comprehension questions so every memorized Juz produces a full quiz
  const shuffledPrioritized = [
    ...deterministicShuffle(
      prioritizedSurahs.filter(
        (s) => (memorizedBySurah[s.number] || []).length > 0 || memorizedSurahSet.has(s.number)
      ),
      randomFn
    ),
    ...deterministicShuffle(
      prioritizedSurahs.filter(
        (s) => (memorizedBySurah[s.number] || []).length === 0 && !memorizedSurahSet.has(s.number)
      ),
      randomFn
    )
  ];

  const totalSlots = shuffledPrioritized.length * 4;
  let cycle = 0;
  while (questions.length < targetCount && cycle < totalSlots) {
    const surahIdx = cycle % shuffledPrioritized.length;
    const kind = Math.floor(cycle / shuffledPrioritized.length) % 4;
    const targetSurah = shuffledPrioritized[surahIdx];

    if (kind === 0) {
      pushQuestion(
        buildSurahJuzQuestion({
          juz,
          surah: targetSurah,
          randomFn,
          index: cycle
        })
      );
    } else if (kind === 1) {
      pushQuestion(
        buildVerseCountQuestion({
          juz,
          surah: targetSurah,
          randomFn,
          index: cycle
        })
      );
    } else if (kind === 2) {
      pushQuestion(
        buildSurahTopicQuestion({
          juz,
          surah: targetSurah,
          randomFn,
          index: cycle
        })
      );
    } else {
      pushQuestion(
        buildSurahVirtueQuestion({
          juz,
          surah: targetSurah,
          randomFn,
          index: cycle
        })
      );
    }

    cycle += 1;
  }

  return deterministicShuffle(questions, randomFn);
}

export function setEvaluationCadence(
  state: MemorizeEvaluationState,
  cadence: EvaluationCadence
): MemorizeEvaluationState {
  return {
    ...state,
    cadence
  };
}

export function recordJuzEvaluationResult(
  state: MemorizeEvaluationState,
  params: {
    juz: number;
    correctCount: number;
    totalQuestions: number;
  },
  now: Date = new Date()
): {
  nextState: MemorizeEvaluationState;
  record: JuzEvaluationRecord;
} {
  const safeTotal = Math.max(1, Math.trunc(params.totalQuestions));
  const safeCorrect = Math.max(0, Math.min(safeTotal, Math.trunc(params.correctCount)));
  const scorePercent = Math.round((safeCorrect / safeTotal) * 100);
  const periodKey = getPeriodKey(state.cadence, now);
  const evaluatedAt = now.toISOString();
  const pointsEarned = calculateEvaluationPoints(scorePercent);
  const masteryTier = getMasteryTier(scorePercent, 1);

  const record: JuzEvaluationRecord = {
    id: `eval-${params.juz}-${now.getTime()}-${Math.floor(Math.random() * 1000)}`,
    juz: params.juz,
    cadence: state.cadence,
    scorePercent,
    correctCount: safeCorrect,
    totalQuestions: safeTotal,
    evaluatedAt,
    periodKey,
    masteryTier,
    pointsEarned
  };

  const prevStats = state.byJuz[params.juz];
  const nextStats: JuzEvaluationSummaryStats = {
    lastPeriodKey: periodKey,
    lastScorePercent: scorePercent,
    bestScorePercent: prevStats ? Math.max(prevStats.bestScorePercent, scorePercent) : scorePercent,
    attempts: (prevStats?.attempts ?? 0) + 1,
    evaluatedAt
  };

  const nextState: MemorizeEvaluationState = {
    ...state,
    records: [record, ...state.records].slice(0, MAX_EVALUATION_RECORDS),
    byJuz: {
      ...state.byJuz,
      [params.juz]: nextStats
    }
  };

  return { nextState, record };
}
