import { useMemo, useState } from 'react';
import { Clock, Search, StickyNote, X } from 'lucide-react';
import type { TopicCard } from '../types/studyGuide';

interface TopicBreakdownViewProps {
  topics: TopicCard[];
  onAnnotateTopic?: (topicTitle: string) => void;
}

export function TopicBreakdownView({ topics, onAnnotateTopic }: TopicBreakdownViewProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredTopics = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return topics;
    return topics.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.summary.toLowerCase().includes(q) ||
        t.timestamp.toLowerCase().includes(q) ||
        t.subPoints.some((sp) => sp.toLowerCase().includes(q)) ||
        t.keyTerms.some((term) => term.toLowerCase().includes(q))
    );
  }, [topics, searchQuery]);

  const scrollToTopic = (order: number) => {
    const el = document.getElementById(`topic-card-${order}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Count & Search/Filter Toolbar */}
      <div className="bg-white dark:bg-[#1E293B] border border-slate-200/90 dark:border-slate-700/80 rounded-xl p-4 sm:p-5 space-y-4 transition-colors duration-200">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-indigo-50 dark:bg-indigo-500/15 text-[#4F46E5] dark:text-indigo-300 font-mono tabular-nums text-xs font-semibold">
              {topics.length} {topics.length === 1 ? 'Topic' : 'Topics'} Detected
            </span>
            {searchQuery.trim() && (
              <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                Showing {filteredTopics.length} of {topics.length}
              </span>
            )}
          </div>

          <div className="relative w-full sm:w-80">
            <Search
              className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter topics, sub-points, or terms..."
              aria-label="Filter lecture topics"
              className="w-full h-11 pl-10 pr-9 rounded-lg bg-slate-50 dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#4F46E5] dark:focus:border-[#6366F1] focus:ring-2 focus:ring-indigo-500/20"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear topic filter"
                className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-md inline-flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Quick-Jump Chapter Strip when lecture has many topics */}
        {topics.length > 4 && !searchQuery.trim() && (
          <div className="pt-3 border-t border-slate-100 dark:border-slate-700/70">
            <p className="text-xs font-medium text-slate-400 dark:text-slate-500 mb-2">
              Quick jump
            </p>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {topics.map((topic) => (
                <button
                  key={`jump-${topic.order}-${topic.title}`}
                  type="button"
                  onClick={() => scrollToTopic(topic.order)}
                  className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0F172A]/80 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 border border-slate-200/80 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 hover:text-[#4F46E5] dark:hover:text-indigo-300 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  <span className="font-mono tabular-nums text-[11px] font-semibold text-[#4F46E5] dark:text-[#6366F1]">
                    {String(topic.order).padStart(2, '0')}
                  </span>
                  <span className="max-w-[160px] truncate">{topic.title}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Topic Cards Grid */}
      {filteredTopics.length === 0 ? (
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200/90 dark:border-slate-700/80 rounded-xl p-10 text-center">
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
            No topics match &ldquo;{searchQuery}&rdquo;
          </p>
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="mt-3 text-xs font-medium text-[#4F46E5] dark:text-indigo-400 hover:underline cursor-pointer"
          >
            Reset search filter
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filteredTopics.map((topic) => (
            <article
              key={`${topic.order}-${topic.title}`}
              id={`topic-card-${topic.order}`}
              className="scroll-mt-24 bg-white dark:bg-[#1E293B] border border-slate-200/90 dark:border-slate-700/80 rounded-xl p-5 sm:p-6 flex flex-col transition-colors duration-200"
            >
              {/* Order & Timestamp Row */}
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-500/15 text-[#4F46E5] dark:text-indigo-300 font-mono tabular-nums text-xs font-semibold">
                  {String(topic.order).padStart(2, '0')}
                </span>

                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                    <Clock
                      className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{topic.timestamp}</span>
                  </span>

                  {onAnnotateTopic && (
                    <button
                      type="button"
                      onClick={() => onAnnotateTopic(topic.title)}
                      title="Add personal margin note for this topic"
                      className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-[#4F46E5] dark:hover:text-indigo-300 inline-flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <StickyNote className="w-3.5 h-3.5" aria-hidden="true" />
                      <span className="hidden sm:inline">Note</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Topic Title & Summary */}
              <h3 className="mt-3.5 font-display text-base font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                {topic.title}
              </h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {topic.summary}
              </p>

              {/* Detailed Sub-Points */}
              {topic.subPoints && topic.subPoints.length > 0 && (
                <ul className="mt-3.5 space-y-1.5 flex-1" role="list">
                  {topic.subPoints.map((point, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed"
                    >
                      <span
                        className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#4F46E5]/70 dark:bg-[#6366F1]/80 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              )}

              {/* Key Terms */}
              {topic.keyTerms.length > 0 && (
                <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-700/70">
                  <p className="text-xs leading-relaxed">
                    <span className="font-medium text-slate-400 dark:text-slate-500 mr-2">
                      Key terms:
                    </span>
                    {topic.keyTerms.map((term, idx) => (
                      <span
                        key={`${term}-${idx}`}
                        className="text-slate-700 dark:text-slate-200 font-medium"
                      >
                        {term}
                        {idx < topic.keyTerms.length - 1 && (
                          <span
                            className="mx-1.5 text-slate-300 dark:text-slate-600 font-normal"
                            aria-hidden="true"
                          >
                            ·
                          </span>
                        )}
                      </span>
                    ))}
                  </p>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
