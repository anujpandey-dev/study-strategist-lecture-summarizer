import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Award,
  CheckCircle2,
  Loader2,
  RefreshCw,
  RotateCcw,
  Trophy,
  XCircle,
} from 'lucide-react';
import type { QuizQuestion } from '../types/studyGuide';

interface PracticeQuizViewProps {
  questions: QuizQuestion[];
  quizRound: number;
  perfectSetsCompleted: number;
  lastMasteredRound: number;
  masteredBadgeUnlocked: boolean;
  isRegenerating: boolean;
  regenerateError: string | null;
  onRegenerateQuiz: () => Promise<void>;
  onRecordPerfectSet: (nextPerfectSets: number, currentRound: number) => Promise<void>;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

export function PracticeQuizView({
  questions,
  quizRound,
  perfectSetsCompleted,
  lastMasteredRound,
  masteredBadgeUnlocked,
  isRegenerating,
  regenerateError,
  onRegenerateQuiz,
  onRecordPerfectSet,
}: PracticeQuizViewProps) {
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [justAwardedMastery, setJustAwardedMastery] = useState(false);
  const awardedRoundRef = useRef<number>(lastMasteredRound);

  // Reset local answers only when a new regenerated quiz round arrives
  useEffect(() => {
    setSelectedAnswers({});
    setJustAwardedMastery(false);
  }, [quizRound]);

  useEffect(() => {
    if (lastMasteredRound > awardedRoundRef.current) {
      awardedRoundRef.current = lastMasteredRound;
    }
  }, [lastMasteredRound]);

  const totalQuestions = questions.length;
  const answeredCount = Object.keys(selectedAnswers).length;
  const correctCount = questions.reduce((acc, q) => {
    const picked = selectedAnswers[q.id];
    return picked === q.correctIndex ? acc + 1 : acc;
  }, 0);

  const isComplete = totalQuestions > 0 && answeredCount === totalQuestions;
  const isPerfectScore = isComplete && correctCount === totalQuestions;
  const percentage = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;

  useEffect(() => {
    if (isPerfectScore && quizRound > awardedRoundRef.current) {
      awardedRoundRef.current = quizRound;
      setJustAwardedMastery(true);
      void onRecordPerfectSet(perfectSetsCompleted + 1, quizRound);
    }
  }, [isPerfectScore, quizRound, perfectSetsCompleted, onRecordPerfectSet]);

  const handleSelectOption = (questionId: string, optionIndex: number) => {
    if (selectedAnswers[questionId] !== undefined || isRegenerating) return;
    setSelectedAnswers((prev) => ({ ...prev, [questionId]: optionIndex }));
  };

  const handleRetake = () => {
    setSelectedAnswers({});
  };

  const cappedStreak = Math.min(3, perfectSetsCompleted);

  return (
    <div className="space-y-5">
      {/* 3x Mastery Streak Tracker + Regenerate Quiz Header Card */}
      <div className="bg-white dark:bg-[#1E293B] border border-slate-200/90 dark:border-slate-700/80 rounded-xl p-5 sm:p-6 space-y-5 transition-colors duration-200">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100">
                Mastery Quiz · Set #{quizRound}
              </h2>

              {masteredBadgeUnlocked && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/35 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
                  <Award className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Lecture Mastered</span>
                </span>
              )}
            </div>

            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              Mastery Progress:{' '}
              <strong className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {cappedStreak} / 3 Perfect Sets Completed
              </strong>
              {perfectSetsCompleted > 3 && (
                <span className="ml-1.5 text-xs font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                  ({perfectSetsCompleted} total perfect sets)
                </span>
              )}
            </p>
          </div>

          {/* Top-right Regenerate New 20 Questions + Retake buttons */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleRetake}
              disabled={answeredCount === 0 || isRegenerating}
              className="h-11 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/70 disabled:opacity-45 disabled:cursor-not-allowed text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Retake Set</span>
            </button>

            <button
              type="button"
              onClick={() => void onRegenerateQuiz()}
              disabled={isRegenerating}
              className="h-11 px-4 rounded-lg bg-[#4F46E5] hover:bg-indigo-700 dark:bg-[#6366F1] dark:hover:bg-indigo-500 disabled:opacity-60 text-white text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#1E293B] cursor-pointer"
            >
              {isRegenerating ? (
                <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
              ) : (
                <RefreshCw className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>
                {isRegenerating ? 'Generating 20 New Questions...' : 'Regenerate New 20 Questions'}
              </span>
            </button>
          </div>
        </div>

        {/* 3x Mastery Streak Segments */}
        <div className="grid grid-cols-3 gap-2.5" aria-label="3x mastery streak progress">
          {[1, 2, 3].map((step) => {
            const achieved = perfectSetsCompleted >= step;
            return (
              <div
                key={step}
                className={[
                  'rounded-lg border px-3 py-2.5 flex items-center justify-between gap-2 transition-colors',
                  achieved
                    ? 'bg-emerald-50/80 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-200'
                    : 'bg-slate-50/80 dark:bg-[#0F172A]/60 border-slate-200/80 dark:border-slate-700/80 text-slate-500 dark:text-slate-400',
                ].join(' ')}
              >
                <span className="text-xs font-medium truncate">Perfect Set {step}</span>
                {achieved ? (
                  <CheckCircle2
                    className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0"
                    aria-hidden="true"
                  />
                ) : (
                  <span className="font-mono tabular-nums text-[11px] opacity-75">
                    {totalQuestions}/{totalQuestions}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* Live Round Score Bar */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-700/70 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
            <span className="text-slate-600 dark:text-slate-300">
              {isComplete
                ? `Round #${quizRound} Complete`
                : `${answeredCount} of ${totalQuestions} answered`}
            </span>
            <span className="font-mono tabular-nums font-semibold text-[#4F46E5] dark:text-[#6366F1]">
              Score: {correctCount} / {totalQuestions} ({percentage}%)
            </span>
          </div>

          <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className={[
                'h-full rounded-full transition-all duration-300 ease-out',
                isPerfectScore
                  ? 'bg-emerald-600 dark:bg-emerald-500'
                  : isComplete && percentage < 60
                  ? 'bg-amber-500'
                  : 'bg-[#4F46E5] dark:bg-[#6366F1]',
              ].join(' ')}
              style={{
                width: `${totalQuestions > 0 ? (answeredCount / totalQuestions) * 100 : 0}%`,
              }}
            />
          </div>
        </div>

        {/* Perfect Set Celebration Banner */}
        {(isPerfectScore || justAwardedMastery) && (
          <div
            role="status"
            className="rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-500/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-2.5">
              <Trophy
                className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-semibold text-emerald-950 dark:text-emerald-100">
                  {perfectSetsCompleted >= 3
                    ? 'Lecture Mastered! You achieved 100% across 3 separate quiz sets.'
                    : `Perfect ${totalQuestions}/${totalQuestions} achieved! (${cappedStreak} / 3 Mastery Sets Completed)`}
                </p>
                <p className="mt-0.5 text-xs text-emerald-800 dark:text-emerald-300">
                  {perfectSetsCompleted >= 3
                    ? 'Your mastery badge is saved to your account. Regenerate a new set anytime for continued exam prep.'
                    : 'Click "Regenerate New 20 Questions" to tackle a brand-new set and advance your 3x Mastery Streak.'}
                </p>
              </div>
            </div>
          </div>
        )}

        {regenerateError && (
          <div
            role="alert"
            className="rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-500/40 p-3.5 text-sm text-rose-900 dark:text-rose-200 flex items-start gap-2.5"
          >
            <AlertCircle
              className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span>{regenerateError}</span>
          </div>
        )}
      </div>

      {/* Regenerating Loading Overlay or 20 Question Cards */}
      {isRegenerating ? (
        <div
          role="status"
          className="bg-white dark:bg-[#1E293B] border border-slate-200/90 dark:border-slate-700/80 rounded-xl p-10 text-center space-y-3"
        >
          <Loader2 className="w-7 h-7 mx-auto animate-spin text-[#4F46E5] dark:text-[#6366F1]" />
          <p className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Crafting 20 fresh, non-repeating questions for Set #{quizRound + 1}...
          </p>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Exploring deeper conceptual angles, real-world scenarios, and exam edge cases from this
            lecture.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {questions.map((question, qIndex) => {
            const pickedIndex = selectedAnswers[question.id];
            const isAnswered = pickedIndex !== undefined;
            const isCorrect = pickedIndex === question.correctIndex;

            return (
              <article
                key={question.id}
                className="bg-white dark:bg-[#1E293B] border border-slate-200/90 dark:border-slate-700/80 rounded-xl p-5 sm:p-6 transition-colors duration-200"
              >
                {/* Question Header Row */}
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2 text-xs text-slate-400 dark:text-slate-500">
                    <span className="font-mono tabular-nums font-medium">
                      Question {qIndex + 1} of {totalQuestions}
                    </span>
                    {question.topicRef && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-slate-500 dark:text-slate-400">
                          {question.topicRef}
                        </span>
                      </>
                    )}
                  </div>

                  {isAnswered && (
                    <span
                      className={[
                        'inline-flex items-center gap-1.5 text-xs font-semibold',
                        isCorrect
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-700 dark:text-rose-400',
                      ].join(' ')}
                    >
                      {isCorrect ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>Correct</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>Incorrect</span>
                        </>
                      )}
                    </span>
                  )}
                </div>

                <h3 className="mt-2.5 font-display text-base font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                  {question.question}
                </h3>

                {/* 4 Options (Touch-friendly >= 44px) */}
                <div
                  className="mt-4 space-y-2.5"
                  role="radiogroup"
                  aria-label={`Options for question ${qIndex + 1}`}
                >
                  {question.options.map((option, optIdx) => {
                    const isPicked = pickedIndex === optIdx;
                    const isRightAnswer = optIdx === question.correctIndex;

                    let optionClasses =
                      'bg-white dark:bg-[#0F172A]/60 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-indigo-300 dark:hover:border-indigo-500/70 hover:bg-slate-50/70 dark:hover:bg-slate-800/80';
                    let letterClasses =
                      'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300';

                    if (isAnswered) {
                      if (isRightAnswer) {
                        optionClasses =
                          'bg-emerald-50/75 dark:bg-emerald-950/45 border-emerald-500 dark:border-emerald-500/70 text-emerald-950 dark:text-emerald-100';
                        letterClasses = 'bg-emerald-600 dark:bg-emerald-500 text-white';
                      } else if (isPicked && !isRightAnswer) {
                        optionClasses =
                          'bg-rose-50/75 dark:bg-rose-950/45 border-rose-500 dark:border-rose-500/70 text-rose-950 dark:text-rose-100';
                        letterClasses = 'bg-rose-600 dark:bg-rose-500 text-white';
                      } else {
                        optionClasses =
                          'bg-white dark:bg-[#0F172A]/35 border-slate-200/70 dark:border-slate-800 text-slate-400 dark:text-slate-500';
                        letterClasses =
                          'bg-slate-100 dark:bg-slate-800/70 text-slate-400 dark:text-slate-500';
                      }
                    }

                    return (
                      <button
                        key={optIdx}
                        type="button"
                        disabled={isAnswered}
                        onClick={() => handleSelectOption(question.id, optIdx)}
                        className={[
                          'w-full min-h-[48px] text-left px-4 py-3 rounded-lg border transition-colors flex items-center justify-between gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
                          isAnswered ? 'cursor-default' : 'cursor-pointer',
                          optionClasses,
                        ].join(' ')}
                      >
                        <span className="flex items-start gap-3 min-w-0">
                          <span
                            className={[
                              'w-6 h-6 rounded-md font-mono text-xs font-semibold inline-flex items-center justify-center shrink-0 mt-0.5',
                              letterClasses,
                            ].join(' ')}
                          >
                            {OPTION_LETTERS[optIdx] ?? optIdx + 1}
                          </span>
                          <span className="text-sm leading-relaxed">{option}</span>
                        </span>

                        {isAnswered && isRightAnswer && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400 shrink-0">
                            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                            <span className="hidden sm:inline">
                              {isPicked ? 'Correct' : 'Correct answer'}
                            </span>
                          </span>
                        )}

                        {isAnswered && isPicked && !isRightAnswer && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-700 dark:text-rose-400 shrink-0">
                            <XCircle className="w-4 h-4" aria-hidden="true" />
                            <span className="hidden sm:inline">Your answer</span>
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Detailed Explanation */}
                {isAnswered && (
                  <div className="mt-4 p-4 rounded-lg bg-slate-50 dark:bg-[#0F172A]/75 border border-slate-200/80 dark:border-slate-700/80 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      Explanation:{' '}
                    </span>
                    {question.explanation}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
