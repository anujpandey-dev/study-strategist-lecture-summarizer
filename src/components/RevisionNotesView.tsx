import { AlertTriangle, CheckCircle2, Code2, Lightbulb, StickyNote, Zap } from 'lucide-react';
import type { RevisionNotes } from '../types/studyGuide';

interface RevisionNotesViewProps {
  notes: RevisionNotes;
  onHighlightSection?: (sectionHeading: string, excerpt?: string) => void;
}

function renderKeyPoint(point: string) {
  const colonIdx = point.indexOf(':');
  if (colonIdx > 0 && colonIdx < 65) {
    const lead = point.slice(0, colonIdx);
    const rest = point.slice(colonIdx + 1);
    return (
      <>
        <strong className="font-semibold text-slate-900 dark:text-slate-100">{lead}:</strong>
        <span>{rest}</span>
      </>
    );
  }
  return <span>{point}</span>;
}

export function RevisionNotesView({ notes, onHighlightSection }: RevisionNotesViewProps) {
  return (
    <div className="bg-white dark:bg-[#1E293B] border border-slate-200/90 dark:border-slate-700/80 rounded-xl divide-y divide-slate-100 dark:divide-slate-700/70 transition-colors duration-200">
      {/* 1. Executive Overview & Learning Objectives */}
      <section className="p-5 sm:p-8" aria-labelledby="executive-summary-heading">
        <div className="flex items-center justify-between gap-3">
          <h2
            id="executive-summary-heading"
            className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100"
          >
            Executive Overview &amp; Learning Objectives
          </h2>
        </div>

        <p className="mt-3 text-[15px] text-slate-700 dark:text-slate-300 leading-[1.75] max-w-3xl">
          {notes.executiveSummary}
        </p>

        {notes.learningObjectives.length > 0 && (
          <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-700/70 max-w-3xl">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 tracking-wide">
              What you should master from this lecture
            </h3>
            <ul className="mt-3 space-y-2.5" role="list">
              {notes.learningObjectives.map((obj, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300 leading-relaxed"
                >
                  <CheckCircle2
                    className="w-4 h-4 text-[#4F46E5] dark:text-[#6366F1] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{obj}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* 2. Comprehensive Section-by-Section Textbook Explanations */}
      {notes.sections.length > 0 && (
        <section className="p-5 sm:p-8 space-y-8" aria-labelledby="detailed-sections-heading">
          <div className="flex items-baseline justify-between gap-4">
            <h2
              id="detailed-sections-heading"
              className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100"
            >
              In-Depth Section-by-Section Study Guide
            </h2>
            <span className="text-xs font-mono tabular-nums text-slate-400 dark:text-slate-500">
              {notes.sections.length} sections
            </span>
          </div>

          <div className="space-y-8">
            {notes.sections.map((section, idx) => (
              <div
                key={`${section.heading}-${idx}`}
                className={
                  idx > 0
                    ? 'pt-7 border-t border-slate-100 dark:border-slate-700/70 space-y-4'
                    : 'space-y-4'
                }
              >
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                    <span className="font-mono tabular-nums text-xs font-semibold text-[#4F46E5] dark:text-[#6366F1] mr-2">
                      {String(idx + 1).padStart(2, '0')}.
                    </span>
                    {section.heading}
                  </h3>

                  {onHighlightSection && (
                    <button
                      type="button"
                      onClick={() =>
                        onHighlightSection(
                          section.heading,
                          section.explanation.slice(0, 260)
                        )
                      }
                      className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-[#4F46E5] dark:hover:text-indigo-300 inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <StickyNote className="w-3.5 h-3.5" aria-hidden="true" />
                      <span className="hidden sm:inline">Add Note</span>
                    </button>
                  )}
                </div>

                <p className="text-sm sm:text-[15px] text-slate-700 dark:text-slate-300 leading-[1.75] max-w-3xl">
                  {section.explanation}
                </p>

                {section.keyPoints.length > 0 && (
                  <ul className="space-y-2.5 max-w-3xl" role="list">
                    {section.keyPoints.map((kp, kpIdx) => (
                      <li
                        key={kpIdx}
                        className="flex items-start gap-3 text-sm text-slate-700 dark:text-slate-300 leading-relaxed"
                      >
                        <span
                          className="mt-2 w-1.5 h-1.5 rounded-full bg-[#4F46E5] dark:bg-[#6366F1] shrink-0"
                          aria-hidden="true"
                        />
                        <span>{renderKeyPoint(kp)}</span>
                      </li>
                    ))}
                  </ul>
                )}

                {/* Real-World Example */}
                {section.example && (
                  <div className="max-w-3xl rounded-lg bg-slate-50 dark:bg-[#0F172A]/70 border border-slate-200/80 dark:border-slate-700/80 p-4">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                      <Lightbulb
                        className="w-3.5 h-3.5 text-amber-500 shrink-0"
                        aria-hidden="true"
                      />
                      <span>Real-World Example</span>
                    </div>
                    <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {section.example}
                    </p>
                  </div>
                )}

                {/* Formula or Code Block */}
                {section.formulaOrCode && (
                  <div className="max-w-3xl rounded-lg bg-slate-900 dark:bg-[#0B1120] border border-slate-800 p-4 overflow-x-auto">
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400 mb-2">
                      <Code2 className="w-3.5 h-3.5 text-indigo-400 shrink-0" aria-hidden="true" />
                      <span>Formula / Reference</span>
                    </div>
                    <pre className="font-mono text-xs sm:text-sm text-slate-100 whitespace-pre-wrap break-words leading-relaxed">
                      {section.formulaOrCode}
                    </pre>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 3. Key Definitions & Glossary */}
      {notes.definitions.length > 0 && (
        <section className="p-5 sm:p-8" aria-labelledby="definitions-heading">
          <div className="flex items-baseline justify-between gap-4">
            <h2
              id="definitions-heading"
              className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100"
            >
              Key Definitions &amp; Glossary
            </h2>
            <span className="text-xs font-mono tabular-nums text-slate-400 dark:text-slate-500">
              {notes.definitions.length} terms
            </span>
          </div>

          <dl className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
            {notes.definitions.map((item, idx) => (
              <div
                key={`${item.term}-${idx}`}
                className="rounded-lg bg-indigo-50/45 dark:bg-indigo-500/10 border border-indigo-100/90 dark:border-indigo-400/20 p-4"
              >
                <dt className="font-display text-sm font-semibold text-indigo-950 dark:text-indigo-200">
                  {item.term}
                </dt>
                <dd className="mt-1.5 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {item.definition}
                </dd>
                {item.context && (
                  <dd className="mt-2 pt-2 border-t border-indigo-100/80 dark:border-indigo-400/15 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    <span className="font-medium text-indigo-800/80 dark:text-indigo-300">
                      Context:{' '}
                    </span>
                    {item.context}
                  </dd>
                )}
              </div>
            ))}
          </dl>
        </section>
      )}

      {/* 4. Exam Quick-Recall Cheat Sheet & Common Pitfalls */}
      {(notes.cheatSheet.length > 0 || notes.commonPitfalls.length > 0) && (
        <section
          className="p-5 sm:p-8 bg-slate-50/50 dark:bg-[#0F172A]/45 rounded-b-xl"
          aria-labelledby="exam-cheat-sheet-heading"
        >
          <h2
            id="exam-cheat-sheet-heading"
            className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100"
          >
            Exam Quick-Recall Cheat Sheet &amp; Common Pitfalls
          </h2>

          <div className="mt-5 grid grid-cols-1 lg:grid-cols-2 gap-5">
            {notes.cheatSheet.length > 0 && (
              <div className="rounded-xl bg-white dark:bg-[#1E293B] border border-indigo-200/80 dark:border-indigo-500/30 p-5">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#4F46E5] dark:text-indigo-300">
                  <Zap className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Quick-Recall Cheat Sheet</span>
                </div>
                <ol className="mt-3.5 space-y-2.5">
                  {notes.cheatSheet.map((fact, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300 leading-relaxed"
                    >
                      <span className="font-mono tabular-nums text-xs font-semibold text-[#4F46E5] dark:text-[#6366F1] mt-0.5 shrink-0">
                        {String(idx + 1).padStart(2, '0')}.
                      </span>
                      <span>{fact}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {notes.commonPitfalls.length > 0 && (
              <div className="rounded-xl bg-white dark:bg-[#1E293B] border border-amber-200/90 dark:border-amber-500/30 p-5">
                <div className="flex items-center gap-2 text-sm font-semibold text-amber-700 dark:text-amber-300">
                  <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Common Pitfalls &amp; Exam Traps</span>
                </div>
                <ul className="mt-3.5 space-y-2.5" role="list">
                  {notes.commonPitfalls.map((pitfall, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300 leading-relaxed"
                    >
                      <span
                        className="mt-2 w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{pitfall}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
