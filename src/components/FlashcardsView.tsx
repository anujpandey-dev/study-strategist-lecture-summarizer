import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Shuffle,
} from 'lucide-react';
import type { FlashcardItem, FlashcardStatus } from '../types/studyGuide';

interface FlashcardsViewProps {
  flashcards: FlashcardItem[];
  onUpdateFlashcards: (next: FlashcardItem[]) => Promise<void>;
}

type DeckFilter = 'all' | 'review' | 'mastered' | 'unreviewed';

export function FlashcardsView({ flashcards, onUpdateFlashcards }: FlashcardsViewProps) {
  const [filter, setFilter] = useState<DeckFilter>('all');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [shuffledOrder, setShuffledOrder] = useState<string[] | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const orderedCards = useMemo(() => {
    if (!shuffledOrder) return flashcards;
    const map = new Map(flashcards.map((c) => [c.id, c]));
    const ordered = shuffledOrder
      .map((id) => map.get(id))
      .filter((c): c is FlashcardItem => Boolean(c));
    const missing = flashcards.filter((c) => !shuffledOrder.includes(c.id));
    return [...ordered, ...missing];
  }, [flashcards, shuffledOrder]);

  const filteredCards = useMemo(() => {
    if (filter === 'all') return orderedCards;
    return orderedCards.filter((c) => c.status === filter);
  }, [orderedCards, filter]);

  const safeIndex = filteredCards.length > 0 ? Math.min(currentIndex, filteredCards.length - 1) : 0;
  const activeCard = filteredCards[safeIndex] ?? null;

  const masteredCount = flashcards.filter((c) => c.status === 'mastered').length;
  const reviewCount = flashcards.filter((c) => c.status === 'review').length;
  const unreviewedCount = flashcards.filter((c) => c.status === 'unreviewed').length;
  const progressPct =
    flashcards.length > 0 ? Math.round((masteredCount / flashcards.length) * 100) : 0;

  const handleSetStatus = async (cardId: string, status: FlashcardStatus) => {
    const nextCards = flashcards.map((c) => (c.id === cardId ? { ...c, status } : c));
    setIsSaving(true);
    try {
      await onUpdateFlashcards(nextCards);
      setIsFlipped(false);
      if (filter === 'all' && safeIndex < filteredCards.length - 1) {
        setCurrentIndex(safeIndex + 1);
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleShuffle = () => {
    const ids = flashcards.map((c) => c.id);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    setShuffledOrder(ids);
    setCurrentIndex(0);
    setIsFlipped(false);
  };

  const handleResetDeck = async () => {
    const reset = flashcards.map((c) => ({ ...c, status: 'unreviewed' as const }));
    setIsSaving(true);
    try {
      await onUpdateFlashcards(reset);
      setFilter('all');
      setCurrentIndex(0);
      setIsFlipped(false);
    } finally {
      setIsSaving(false);
    }
  };

  if (flashcards.length === 0) {
    return (
      <div className="bg-white dark:bg-[#1E293B] border border-slate-200/90 dark:border-slate-700/80 rounded-xl p-10 text-center">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          No flashcards were generated for this study guide.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Progress & Filter Header */}
      <div className="bg-white dark:bg-[#1E293B] border border-slate-200/90 dark:border-slate-700/80 rounded-xl p-5 space-y-4 transition-colors duration-200">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-baseline gap-2.5">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Active Recall Flashcards
              </h2>
              <span className="font-mono tabular-nums text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                {masteredCount} / {flashcards.length} Mastered ({progressPct}%)
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Tap the card to flip between prompt and detailed explanation. Progress syncs to your
              account.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleShuffle}
              className="h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/70 text-slate-700 dark:text-slate-200 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Shuffle</span>
            </button>

            <button
              type="button"
              onClick={() => void handleResetDeck()}
              disabled={isSaving || masteredCount + reviewCount === 0}
              className="h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/70 disabled:opacity-45 text-slate-700 dark:text-slate-200 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        {/* Mastery Bar */}
        <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
          <div
            className="h-full bg-emerald-600 dark:bg-emerald-500 rounded-full transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Filter Buttons */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {(
            [
              { id: 'all', label: `All (${flashcards.length})` },
              { id: 'unreviewed', label: `Unreviewed (${unreviewedCount})` },
              { id: 'review', label: `Review Again (${reviewCount})` },
              { id: 'mastered', label: `Mastered (${masteredCount})` },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setFilter(item.id);
                setCurrentIndex(0);
                setIsFlipped(false);
              }}
              className={[
                'h-9 px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer',
                filter === item.id
                  ? 'bg-[#4F46E5] dark:bg-[#6366F1] text-white'
                  : 'bg-slate-100 dark:bg-[#0F172A] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100',
              ].join(' ')}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Active Flip Card Stage */}
      {!activeCard ? (
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200/90 dark:border-slate-700/80 rounded-xl p-10 text-center">
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
            No cards in this filter group.
          </p>
          <button
            type="button"
            onClick={() => setFilter('all')}
            className="mt-3 text-xs font-medium text-[#4F46E5] dark:text-indigo-400 hover:underline cursor-pointer"
          >
            View all {flashcards.length} flashcards
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <button
            type="button"
            onClick={() => setIsFlipped((f) => !f)}
            aria-label={isFlipped ? 'Show flashcard front' : 'Reveal flashcard answer'}
            className="w-full min-h-[260px] sm:min-h-[300px] text-left bg-white dark:bg-[#1E293B] border border-slate-200/90 dark:border-slate-700/80 hover:border-indigo-300 dark:hover:border-indigo-500/70 rounded-2xl p-6 sm:p-10 flex flex-col justify-between transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <div className="flex items-center justify-between gap-3 w-full">
              <span className="text-xs font-medium text-[#4F46E5] dark:text-indigo-300">
                {isFlipped ? 'Answer' : 'Prompt / Term'} · {activeCard.topicRef}
              </span>
              <span className="font-mono tabular-nums text-xs text-slate-400 dark:text-slate-500">
                {safeIndex + 1} / {filteredCards.length}
              </span>
            </div>

            <div className="my-6">
              {isFlipped ? (
                <p className="text-base sm:text-lg text-slate-800 dark:text-slate-100 leading-relaxed">
                  {activeCard.back}
                </p>
              ) : (
                <h3 className="font-display text-xl sm:text-2xl font-semibold text-slate-900 dark:text-slate-100 leading-snug [text-wrap:balance]">
                  {activeCard.front}
                </h3>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 w-full pt-4 border-t border-slate-100 dark:border-slate-700/70 text-xs text-slate-500 dark:text-slate-400">
              <span>{isFlipped ? 'Tap card to return to prompt' : 'Tap card to reveal answer'}</span>
              <span className="font-medium capitalize">
                Status:{' '}
                <span
                  className={
                    activeCard.status === 'mastered'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : activeCard.status === 'review'
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }
                >
                  {activeCard.status === 'review' ? 'Review Again' : activeCard.status}
                </span>
              </span>
            </div>
          </button>

          {/* Touch-Friendly Controls (44px+) */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setCurrentIndex((i) => Math.max(0, i - 1));
                  setIsFlipped(false);
                }}
                disabled={safeIndex === 0}
                className="flex-1 sm:flex-initial h-11 px-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 text-slate-700 dark:text-slate-200 text-sm font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setCurrentIndex((i) => Math.min(filteredCards.length - 1, i + 1));
                  setIsFlipped(false);
                }}
                disabled={safeIndex >= filteredCards.length - 1}
                className="flex-1 sm:flex-initial h-11 px-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 text-slate-700 dark:text-slate-200 text-sm font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => void handleSetStatus(activeCard.id, 'review')}
                className="flex-1 sm:flex-initial h-11 px-4 rounded-lg border border-amber-300 dark:border-amber-500/50 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-950/70 text-amber-900 dark:text-amber-200 text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Review Again</span>
              </button>

              <button
                type="button"
                disabled={isSaving}
                onClick={() => void handleSetStatus(activeCard.id, 'mastered')}
                className="flex-1 sm:flex-initial h-11 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>Mastered</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
