import { useMemo, useState } from 'react';
import {
  Award,
  BookText,
  CheckSquare,
  Highlighter,
  Layers,
  MessageSquareText,
  WalletCards,
} from 'lucide-react';
import type {
  FlashcardItem,
  HighlightColor,
  MarginNote,
  StudyGuide,
} from '../types/studyGuide';
import { DoubtSolverView } from './DoubtSolverView';
import { FlashcardsView } from './FlashcardsView';
import { MarginNotesView } from './MarginNotesView';
import { PracticeQuizView } from './PracticeQuizView';
import { RevisionNotesView } from './RevisionNotesView';
import { TopicBreakdownView } from './TopicBreakdownView';

type DashboardTab = 'topics' | 'notes' | 'flashcards' | 'quiz' | 'doubt' | 'margin';

interface StudyGuideDashboardProps {
  guide: StudyGuide;
  marginNotes: MarginNote[];
  isRegeneratingQuiz: boolean;
  regenerateQuizError: string | null;
  onUpdateFlashcards: (next: FlashcardItem[]) => Promise<void>;
  onRegenerateQuiz: () => Promise<void>;
  onRecordPerfectSet: (nextPerfectSets: number, currentRound: number) => Promise<void>;
  onAddMarginNote: (input: {
    sectionRef: string;
    highlightText?: string;
    highlightColor: HighlightColor;
    content: string;
  }) => Promise<void>;
  onDeleteMarginNote: (noteId: string) => Promise<void>;
}

function formatFullDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

export function StudyGuideDashboard({
  guide,
  marginNotes,
  isRegeneratingQuiz,
  regenerateQuizError,
  onUpdateFlashcards,
  onRegenerateQuiz,
  onRecordPerfectSet,
  onAddMarginNote,
  onDeleteMarginNote,
}: StudyGuideDashboardProps) {
  const [activeTab, setActiveTab] = useState<DashboardTab>('topics');
  const [prefillSection, setPrefillSection] = useState<string | null>(null);
  const [prefillHighlight, setPrefillHighlight] = useState<string | null>(null);

  const sectionOptions = useMemo(() => {
    const unique = new Set<string>();
    guide.topics.forEach((t) => unique.add(t.title));
    guide.revisionNotes.sections.forEach((s) => unique.add(s.heading));
    return Array.from(unique);
  }, [guide.topics, guide.revisionNotes.sections]);

  const handleOpenAnnotator = (sectionHeading: string, excerpt?: string) => {
    setPrefillSection(sectionHeading);
    setPrefillHighlight(excerpt ?? null);
    setActiveTab('margin');
  };

  const tabs: {
    id: DashboardTab;
    label: string;
    icon: typeof Layers;
    count?: string;
  }[] = [
    { id: 'topics', label: 'Topic Breakdown', icon: Layers, count: String(guide.topics.length) },
    { id: 'notes', label: 'Revision Notes', icon: BookText },
    {
      id: 'flashcards',
      label: 'Flashcards',
      icon: WalletCards,
      count: String(guide.flashcards.length),
    },
    {
      id: 'quiz',
      label: 'Mastery Quiz',
      icon: CheckSquare,
      count: `${Math.min(3, guide.perfectSetsCompleted)}/3`,
    },
    { id: 'doubt', label: 'AI Doubt Solver', icon: MessageSquareText },
    {
      id: 'margin',
      label: 'Margin Notes',
      icon: Highlighter,
      count: marginNotes.length > 0 ? String(marginNotes.length) : undefined,
    },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
      {/* Lecture Header */}
      <header className="pb-6 border-b border-slate-200/90 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
          <span className="font-medium text-[#4F46E5] dark:text-[#6366F1]">{guide.subject}</span>
          <span aria-hidden="true">·</span>
          <span>{guide.durationOrLength}</span>
          <span aria-hidden="true">·</span>
          <span className="truncate max-w-[220px] sm:max-w-md">{guide.sourceLabel}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{formatFullDate(guide.createdAt)}</span>
        </div>

        <div className="mt-2.5 flex flex-wrap items-start justify-between gap-3">
          <h1 className="font-display text-xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 [text-wrap:balance]">
            {guide.title}
          </h1>

          {guide.masteredBadgeUnlocked && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/35 text-emerald-700 dark:text-emerald-300 text-xs font-semibold shrink-0">
              <Award className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Lecture Mastered</span>
            </span>
          )}
        </div>
      </header>

      {/* Touch-Friendly Horizontally Scrollable 6-Tab Workspace Bar */}
      <div
        className="mt-6 flex items-center gap-1 p-1 bg-slate-200/60 dark:bg-[#1E293B] dark:border dark:border-slate-700/80 rounded-xl w-full overflow-x-auto"
        role="tablist"
        aria-label="Study guide tools"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={[
                'min-h-[44px] px-3.5 rounded-lg text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
                isActive
                  ? 'bg-white dark:bg-[#0F172A] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100',
              ].join(' ')}
            >
              <Icon
                className="w-4 h-4 text-[#4F46E5] dark:text-[#6366F1] shrink-0"
                aria-hidden="true"
              />
              <span>{tab.label}</span>
              {tab.count && (
                <span className="font-mono tabular-nums text-[11px] text-slate-400 dark:text-slate-500">
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Active Study Tool Panel */}
      <div className="mt-6" role="tabpanel">
        {activeTab === 'topics' && (
          <TopicBreakdownView
            topics={guide.topics}
            onAnnotateTopic={(title) => handleOpenAnnotator(title)}
          />
        )}

        {activeTab === 'notes' && (
          <RevisionNotesView
            notes={guide.revisionNotes}
            onHighlightSection={(heading, excerpt) => handleOpenAnnotator(heading, excerpt)}
          />
        )}

        {activeTab === 'flashcards' && (
          <FlashcardsView
            key={guide.id}
            flashcards={guide.flashcards}
            onUpdateFlashcards={onUpdateFlashcards}
          />
        )}

        {activeTab === 'quiz' && (
          <PracticeQuizView
            key={guide.id}
            questions={guide.quiz}
            quizRound={guide.quizRound}
            perfectSetsCompleted={guide.perfectSetsCompleted}
            lastMasteredRound={guide.lastMasteredRound}
            masteredBadgeUnlocked={guide.masteredBadgeUnlocked}
            isRegenerating={isRegeneratingQuiz}
            regenerateError={regenerateQuizError}
            onRegenerateQuiz={onRegenerateQuiz}
            onRecordPerfectSet={onRecordPerfectSet}
          />
        )}

        {activeTab === 'doubt' && <DoubtSolverView key={guide.id} guide={guide} />}

        {activeTab === 'margin' && (
          <MarginNotesView
            notes={marginNotes}
            sectionOptions={sectionOptions}
            prefillSection={prefillSection}
            prefillHighlight={prefillHighlight}
            onClearPrefill={() => {
              setPrefillSection(null);
              setPrefillHighlight(null);
            }}
            onAddNote={onAddMarginNote}
            onDeleteNote={onDeleteMarginNote}
          />
        )}
      </div>
    </div>
  );
}
