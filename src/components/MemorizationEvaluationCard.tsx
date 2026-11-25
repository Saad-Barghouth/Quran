import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Play,
  RotateCcw,
  Sparkles
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Progress } from '@/components/ui/progress';
import {
  MEMORIZE_EVALUATION_STORAGE_KEY,
  generateJuzQuizQuestions,
  getMemorizedJuzSummaries,
  loadMemorizeEvaluations,
  recordJuzEvaluationResult,
  saveMemorizeEvaluations,
  setEvaluationCadence,
  type EvaluationCadence,
  type JuzEvaluationRecord,
  type JuzQuizQuestion,
  type MasteryTier,
  type MemorizeEvaluationState
} from '@/lib/memorize-evaluation';
import { APP_STORAGE_CHANGED_EVENT } from '@/lib/user-storage';

interface MemorizationEvaluationCardProps {
  darkMode: boolean;
  memorizedBySurah: Record<number, number[]>;
  memorizedSurahs: number[];
  onAwardPoints: (points: number) => void;
}

interface ActiveQuizSession {
  juz: number;
  questions: JuzQuizQuestion[];
  currentIndex: number;
  correctCount: number;
  selectedOptionIndex: number | null;
  completedRecord: JuzEvaluationRecord | null;
}

function getMasteryBadgeClass(tier: MasteryTier, darkMode: boolean): string {
  switch (tier) {
    case 'متقن':
      return darkMode
        ? 'bg-emerald-900/50 text-emerald-300 border-emerald-700'
        : 'bg-emerald-100 text-emerald-800 border-emerald-200';
    case 'جيد جدًا':
      return darkMode
        ? 'bg-teal-900/50 text-teal-300 border-teal-700'
        : 'bg-teal-100 text-teal-800 border-teal-200';
    case 'جيد':
      return darkMode
        ? 'bg-sky-900/50 text-sky-300 border-sky-700'
        : 'bg-sky-100 text-sky-800 border-sky-200';
    case 'بحاجة لمراجعة':
      return darkMode
        ? 'bg-amber-900/50 text-amber-300 border-amber-700'
        : 'bg-amber-100 text-amber-800 border-amber-200';
    default:
      return darkMode
        ? 'bg-slate-700 text-slate-200 border-slate-600'
        : 'bg-slate-100 text-slate-700 border-slate-200';
  }
}

function formatArabicDate(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return '';
  }

  return parsed.toLocaleDateString('ar-EG', {
    month: 'short',
    day: 'numeric'
  });
}

export function MemorizationEvaluationCard({
  darkMode,
  memorizedBySurah,
  memorizedSurahs,
  onAwardPoints
}: MemorizationEvaluationCardProps) {
  const [evaluationState, setEvaluationState] = useState<MemorizeEvaluationState>(() =>
    loadMemorizeEvaluations()
  );
  const [activeQuiz, setActiveQuiz] = useState<ActiveQuizSession | null>(null);
  const advanceTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const handleStorageChanged = (event: Event) => {
      const customEvent = event as CustomEvent<{ key?: string }>;
      if (customEvent.detail?.key === MEMORIZE_EVALUATION_STORAGE_KEY) {
        setEvaluationState(loadMemorizeEvaluations());
      }
    };

    window.addEventListener(APP_STORAGE_CHANGED_EVENT, handleStorageChanged);
    return () => {
      window.removeEventListener(APP_STORAGE_CHANGED_EVENT, handleStorageChanged);
      if (advanceTimerRef.current !== null) {
        window.clearTimeout(advanceTimerRef.current);
      }
    };
  }, []);

  const juzSummaries = useMemo(
    () =>
      getMemorizedJuzSummaries({
        memorizedBySurah,
        memorizedSurahs,
        evaluations: evaluationState
      }),
    [memorizedBySurah, memorizedSurahs, evaluationState]
  );

  const completedThisPeriodCount = useMemo(
    () => juzSummaries.filter((item) => !item.isDue).length,
    [juzSummaries]
  );

  const averageScore = useMemo(() => {
    const evaluated = juzSummaries.filter((item) => item.lastScorePercent !== null);
    if (evaluated.length === 0) {
      return null;
    }
    const sum = evaluated.reduce((acc, item) => acc + (item.lastScorePercent ?? 0), 0);
    return Math.round(sum / evaluated.length);
  }, [juzSummaries]);

  const handleCadenceChange = (cadence: EvaluationCadence) => {
    if (cadence === evaluationState.cadence) {
      return;
    }
    const nextState = saveMemorizeEvaluations(setEvaluationCadence(evaluationState, cadence));
    setEvaluationState(nextState);
  };

  const clearPendingTimer = () => {
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
  };

  const handleStartJuzQuiz = (juz: number) => {
    clearPendingTimer();
    const questions = generateJuzQuizQuestions({
      juz,
      memorizedBySurah,
      memorizedSurahs,
      questionCount: 5
    });

    if (questions.length === 0) {
      return;
    }

    setActiveQuiz({
      juz,
      questions,
      currentIndex: 0,
      correctCount: 0,
      selectedOptionIndex: null,
      completedRecord: null
    });
  };

  const handleSelectOption = (optionIndex: number) => {
    if (!activeQuiz || activeQuiz.selectedOptionIndex !== null || activeQuiz.completedRecord) {
      return;
    }

    const currentQuestion = activeQuiz.questions[activeQuiz.currentIndex];
    const selectedText = currentQuestion.options[optionIndex];
    const isCorrect = selectedText === currentQuestion.correctAnswer;
    const nextCorrectCount = activeQuiz.correctCount + (isCorrect ? 1 : 0);
    const isLastQuestion = activeQuiz.currentIndex >= activeQuiz.questions.length - 1;

    setActiveQuiz((prev) =>
      prev
        ? {
            ...prev,
            selectedOptionIndex: optionIndex,
            correctCount: nextCorrectCount
          }
        : null
    );

    clearPendingTimer();
    advanceTimerRef.current = window.setTimeout(() => {
      if (isLastQuestion) {
        const { nextState, record } = recordJuzEvaluationResult(evaluationState, {
          juz: activeQuiz.juz,
          correctCount: nextCorrectCount,
          totalQuestions: activeQuiz.questions.length
        });
        const persisted = saveMemorizeEvaluations(nextState);
        setEvaluationState(persisted);
        onAwardPoints(record.pointsEarned);
        setActiveQuiz((prev) =>
          prev
            ? {
                ...prev,
                completedRecord: record
              }
            : null
        );
      } else {
        setActiveQuiz((prev) =>
          prev
            ? {
                ...prev,
                currentIndex: prev.currentIndex + 1,
                selectedOptionIndex: null
              }
            : null
        );
      }
      advanceTimerRef.current = null;
    }, 600);
  };

  const handleCloseQuiz = () => {
    clearPendingTimer();
    setActiveQuiz(null);
  };

  const currentQuestion = activeQuiz ? activeQuiz.questions[activeQuiz.currentIndex] : null;
  const duePeriodLabel = evaluationState.cadence === 'daily' ? 'اليوم' : 'هذا الأسبوع';

  return (
    <>
      <Card
        data-testid="juz-evaluation-card"
        className={darkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-emerald-100'}
      >
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <CardTitle className="flex items-start sm:items-center gap-2 text-base sm:text-lg leading-snug">
                <ClipboardCheck className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5 sm:mt-0" />
                <span>التقييم الدوري لمستوى الحفظ (حسب الأجزاء)</span>
              </CardTitle>
              <p className={`text-xs mt-1.5 leading-relaxed ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                اختبارات قصيرة تُنشأ تلقائيًا لكل جزء تحفظ منه لمراجعة الإتقان وتثبيت الآيات
              </p>
            </div>

            <div
              role="group"
              aria-label="تكرار التقييم"
              className={`w-full grid grid-cols-2 sm:w-auto sm:inline-flex rounded-xl p-1 border self-start sm:self-auto ${
                darkMode ? 'bg-slate-900/60 border-slate-700' : 'bg-emerald-50/80 border-emerald-100'
              }`}
            >
              <button
                type="button"
                aria-pressed={evaluationState.cadence === 'daily'}
                onClick={() => handleCadenceChange('daily')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  evaluationState.cadence === 'daily'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : darkMode
                      ? 'text-slate-300 hover:text-white'
                      : 'text-slate-600 hover:text-emerald-700'
                }`}
              >
                تقييم يومي
              </button>
              <button
                type="button"
                aria-pressed={evaluationState.cadence === 'weekly'}
                onClick={() => handleCadenceChange('weekly')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  evaluationState.cadence === 'weekly'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : darkMode
                      ? 'text-slate-300 hover:text-white'
                      : 'text-slate-600 hover:text-emerald-700'
                }`}
              >
                تقييم أسبوعي
              </button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Summary Stats */}
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className={`rounded-xl p-2.5 ${darkMode ? 'bg-slate-900/50' : 'bg-emerald-50/70'}`}>
              <p className="text-lg font-bold text-emerald-600">{juzSummaries.length}</p>
              <p className={`text-[11px] ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                أجزاء قيد الحفظ
              </p>
            </div>
            <div className={`rounded-xl p-2.5 ${darkMode ? 'bg-slate-900/50' : 'bg-sky-50/70'}`}>
              <p className="text-lg font-bold text-sky-600">
                {completedThisPeriodCount} / {juzSummaries.length}
              </p>
              <p className={`text-[11px] ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                مقيّم {duePeriodLabel}
              </p>
            </div>
            <div className={`rounded-xl p-2.5 ${darkMode ? 'bg-slate-900/50' : 'bg-amber-50/70'}`}>
              <p className="text-lg font-bold text-amber-600">
                {averageScore !== null ? `${averageScore}%` : '--'}
              </p>
              <p className={`text-[11px] ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                متوسط الإتقان
              </p>
            </div>
          </div>

          {/* Per-Juz Evaluation Cards */}
          {juzSummaries.length === 0 ? (
            <div
              className={`rounded-xl border border-dashed p-5 text-center ${
                darkMode
                  ? 'border-slate-700 bg-slate-900/30 text-slate-300'
                  : 'border-emerald-200 bg-emerald-50/40 text-slate-600'
              }`}
            >
              <Sparkles className="w-6 h-6 text-emerald-500 mx-auto mb-2" />
              <p className="text-sm font-semibold mb-1">لا توجد أجزاء محفوظة للتقييم بعد</p>
              <p className={`text-xs ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                علّم أي آيات أو سور كمحفوظة بالأعلى ليتم إنشاء اختبارات قصيرة تلقائيًا لكل جزء تحفظ منه.
              </p>
            </div>
          ) : (
            <div className="space-y-3" data-testid="juz-evaluation-list">
              {juzSummaries.map((summary) => {
                const visibleSurahs = summary.surahNames.slice(0, 3).join('، ');
                const extraSurahsCount = Math.max(0, summary.surahNames.length - 3);

                return (
                  <div
                    key={summary.juz}
                    data-testid={`juz-eval-item-${summary.juz}`}
                    className={`rounded-xl border p-3.5 transition-colors ${
                      darkMode
                        ? 'border-slate-700 bg-slate-900/45'
                        : 'border-emerald-100 bg-emerald-50/25'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-base">{summary.name}</span>
                          <Badge
                            variant="outline"
                            className={
                              summary.isDue
                                ? darkMode
                                  ? 'border-amber-700 bg-amber-900/30 text-amber-300'
                                  : 'border-amber-200 bg-amber-50 text-amber-700'
                                : darkMode
                                  ? 'border-emerald-700 bg-emerald-900/30 text-emerald-300'
                                  : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            }
                          >
                            {summary.isDue ? (
                              <>
                                <Clock className="w-3 h-3 ml-1" />
                                مستحق {duePeriodLabel}
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="w-3 h-3 ml-1" />
                                تم التقييم {duePeriodLabel}
                              </>
                            )}
                          </Badge>
                          <Badge
                            variant="outline"
                            className={getMasteryBadgeClass(summary.masteryTier, darkMode)}
                          >
                            {summary.masteryTier}
                          </Badge>
                        </div>

                        <p className={`text-xs truncate ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                          {summary.memorizedVersesCount} آية محفوظة • {visibleSurahs}
                          {extraSurahsCount > 0 ? ` (+${extraSurahsCount})` : ''}
                        </p>

                        {summary.attempts > 0 && (
                          <p className={`text-[11px] ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                            آخر نتيجة: <strong className="text-emerald-600">{summary.lastScorePercent}%</strong>
                            {' • '}أفضل نتيجة: <strong>{summary.bestScorePercent}%</strong>
                            {' • '}عدد الاختبارات: {summary.attempts}
                          </p>
                        )}
                      </div>

                      <Button
                        size="sm"
                        aria-label={
                          summary.isDue
                            ? `بدء اختبار تقييم ${summary.name}`
                            : `إعادة اختبار ${summary.name}`
                        }
                        onClick={() => handleStartJuzQuiz(summary.juz)}
                        className={
                          summary.isDue
                            ? 'bg-emerald-600 hover:bg-emerald-700 text-white shrink-0'
                            : 'bg-slate-700 hover:bg-slate-800 text-white shrink-0'
                        }
                      >
                        {summary.isDue ? (
                          <>
                            <Play className="w-3.5 h-3.5 ml-1" />
                            بدء الاختبار القصير
                          </>
                        ) : (
                          <>
                            <RotateCcw className="w-3.5 h-3.5 ml-1" />
                            إعادة الاختبار
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Recent Evaluation History */}
          {evaluationState.records.length > 0 && (
            <div className={`pt-3 border-t ${darkMode ? 'border-slate-700' : 'border-emerald-100'}`}>
              <p className={`text-xs font-semibold mb-2 flex items-center gap-1.5 ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>
                <Calendar className="w-3.5 h-3.5 text-emerald-500" />
                سجل آخر التقييمات
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {evaluationState.records.slice(0, 4).map((record) => (
                  <div
                    key={record.id}
                    className={`flex items-center justify-between rounded-lg px-3 py-2 text-xs ${
                      darkMode ? 'bg-slate-900/50 text-slate-300' : 'bg-slate-50 text-slate-700'
                    }`}
                  >
                    <span>
                      الجزء {record.juz} ({record.cadence === 'daily' ? 'يومي' : 'أسبوعي'})
                    </span>
                    <span className="font-semibold text-emerald-600">
                      {record.scorePercent}% • {formatArabicDate(record.evaluatedAt)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Auto-generated Juz Quiz Dialog */}
      <Dialog open={activeQuiz !== null} onOpenChange={(open) => !open && handleCloseQuiz()}>
        <DialogContent
          className={`max-w-lg ${darkMode ? 'bg-slate-800 text-white border-slate-700' : 'bg-white'}`}
        >
          <DialogHeader className="pr-8">
            <DialogTitle className="flex items-center justify-between gap-2 text-base sm:text-lg leading-snug">
              <span>اختبار التقييم — الجزء {activeQuiz?.juz}</span>
              <Badge variant="outline" className="shrink-0">
                {evaluationState.cadence === 'daily' ? 'تقييم يومي' : 'تقييم أسبوعي'}
              </Badge>
            </DialogTitle>
          </DialogHeader>

          {activeQuiz?.completedRecord ? (
            <div className="py-5 text-center space-y-4" data-testid="juz-quiz-result">
              <div className="w-14 h-14 rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 flex items-center justify-center mx-auto">
                <Award className="w-8 h-8" />
              </div>
              <div>
                <h3 className="text-xl font-bold mb-1">تم حفظ تقييم الجزء {activeQuiz.juz}</h3>
                <p className={`text-sm ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                  أجبت على {activeQuiz.completedRecord.correctCount} من{' '}
                  {activeQuiz.completedRecord.totalQuestions} أسئلة بشكل صحيح
                </p>
              </div>
              <div className="text-4xl font-bold text-emerald-600">
                {activeQuiz.completedRecord.scorePercent}%
              </div>
              <div className="flex items-center justify-center gap-2">
                <Badge
                  variant="outline"
                  className={getMasteryBadgeClass(activeQuiz.completedRecord.masteryTier, darkMode)}
                >
                  المستوى: {activeQuiz.completedRecord.masteryTier}
                </Badge>
                <Badge className="bg-amber-500 text-white">
                  +{activeQuiz.completedRecord.pointsEarned} نقطة
                </Badge>
              </div>
              <Button onClick={handleCloseQuiz} className="w-full bg-emerald-600 hover:bg-emerald-700">
                حفظ وإغلاق
              </Button>
            </div>
          ) : (
            activeQuiz &&
            currentQuestion && (
              <div className="space-y-5 pt-2" data-testid="juz-quiz-active">
                <div>
                  <div className="flex items-center justify-between text-xs mb-2 text-slate-500 dark:text-slate-400">
                    <span>
                      السؤال {activeQuiz.currentIndex + 1} من {activeQuiz.questions.length}
                    </span>
                    <span>الإجابات الصحيحة: {activeQuiz.correctCount}</span>
                  </div>
                  <Progress
                    value={((activeQuiz.currentIndex + 1) / activeQuiz.questions.length) * 100}
                    className="h-2"
                  />
                </div>

                <div className="space-y-3 text-center">
                  <p className="text-sm font-semibold">{currentQuestion.prompt}</p>
                  {currentQuestion.arabicVerse && (
                    <div
                      className={`rounded-xl p-4 font-arabic text-xl sm:text-2xl leading-loose ${
                        darkMode ? 'bg-slate-900/60 text-emerald-200' : 'bg-emerald-50/60 text-slate-800'
                      }`}
                    >
                      {currentQuestion.arabicVerse}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-2.5">
                  {currentQuestion.options.map((option, idx) => {
                    const isSelected = activeQuiz.selectedOptionIndex === idx;
                    const isCorrectOption = option === currentQuestion.correctAnswer;
                    const showFeedback = activeQuiz.selectedOptionIndex !== null;

                    let buttonStyle = '';
                    if (showFeedback && isCorrectOption) {
                      buttonStyle = 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-600';
                    } else if (showFeedback && isSelected && !isCorrectOption) {
                      buttonStyle = 'bg-rose-600 text-white border-rose-600 hover:bg-rose-600';
                    }

                    return (
                      <Button
                        key={`${currentQuestion.id}-opt-${idx}`}
                        type="button"
                        variant="outline"
                        disabled={showFeedback}
                        onClick={() => handleSelectOption(idx)}
                        className={`h-auto py-3 px-4 text-sm sm:text-base justify-start text-right whitespace-normal font-arabic ${buttonStyle}`}
                      >
                        {option}
                      </Button>
                    );
                  })}
                </div>
              </div>
            )
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
