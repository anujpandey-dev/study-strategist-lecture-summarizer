import { useEffect, useState, type FormEvent } from 'react';
import { Highlighter, Loader2, Plus, Trash2 } from 'lucide-react';
import type { HighlightColor, MarginNote } from '../types/studyGuide';

interface MarginNotesViewProps {
  notes: MarginNote[];
  sectionOptions: string[];
  prefillSection?: string | null;
  prefillHighlight?: string | null;
  onClearPrefill?: () => void;
  onAddNote: (input: {
    sectionRef: string;
    highlightText?: string;
    highlightColor: HighlightColor;
    content: string;
  }) => Promise<void>;
  onDeleteNote: (noteId: string) => Promise<void>;
}

const COLOR_OPTIONS: {
  id: HighlightColor;
  label: string;
  swatch: string;
  box: string;
}[] = [
  {
    id: 'amber',
    label: 'Amber',
    swatch: 'bg-amber-400',
    box: 'bg-amber-50/80 dark:bg-amber-950/35 border-amber-200 dark:border-amber-500/35 text-amber-950 dark:text-amber-100',
  },
  {
    id: 'indigo',
    label: 'Indigo',
    swatch: 'bg-indigo-500',
    box: 'bg-indigo-50/75 dark:bg-indigo-950/35 border-indigo-200 dark:border-indigo-500/35 text-indigo-950 dark:text-indigo-100',
  },
  {
    id: 'emerald',
    label: 'Emerald',
    swatch: 'bg-emerald-500',
    box: 'bg-emerald-50/75 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-500/35 text-emerald-950 dark:text-emerald-100',
  },
  {
    id: 'rose',
    label: 'Rose',
    swatch: 'bg-rose-500',
    box: 'bg-rose-50/75 dark:bg-rose-950/35 border-rose-200 dark:border-rose-500/35 text-rose-950 dark:text-rose-100',
  },
];

function getColorClasses(color: HighlightColor): string {
  return COLOR_OPTIONS.find((c) => c.id === color)?.box ?? COLOR_OPTIONS[0].box;
}

export function MarginNotesView({
  notes,
  sectionOptions,
  prefillSection,
  prefillHighlight,
  onClearPrefill,
  onAddNote,
  onDeleteNote,
}: MarginNotesViewProps) {
  const [sectionRef, setSectionRef] = useState('General Notes');
  const [highlightText, setHighlightText] = useState('');
  const [highlightColor, setHighlightColor] = useState<HighlightColor>('amber');
  const [content, setContent] = useState('');
  const [colorFilter, setColorFilter] = useState<HighlightColor | 'all'>('all');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (prefillSection) {
      setSectionRef(prefillSection);
    }
    if (prefillHighlight) {
      setHighlightText(prefillHighlight);
    }
    if (prefillSection || prefillHighlight) {
      onClearPrefill?.();
    }
  }, [prefillSection, prefillHighlight, onClearPrefill]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!content.trim() || isSaving) return;

    setIsSaving(true);
    try {
      await onAddNote({
        sectionRef,
        highlightText: highlightText.trim() || undefined,
        highlightColor,
        content: content.trim(),
      });
      setHighlightText('');
      setContent('');
    } finally {
      setIsSaving(false);
    }
  };

  const filteredNotes =
    colorFilter === 'all' ? notes : notes.filter((n) => n.highlightColor === colorFilter);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Add Margin Note & Highlight Form */}
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-5 bg-white dark:bg-[#1E293B] border border-slate-200/90 dark:border-slate-700/80 rounded-xl p-5 space-y-4 transition-colors duration-200"
      >
        <div className="flex items-center gap-2">
          <Highlighter className="w-4 h-4 text-[#4F46E5] dark:text-[#6366F1]" aria-hidden="true" />
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Add Margin Note &amp; Highlight
          </h2>
        </div>

        <div>
          <label
            htmlFor="margin-section-select"
            className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
          >
            Linked topic or section
          </label>
          <select
            id="margin-section-select"
            value={sectionRef}
            onChange={(e) => setSectionRef(e.target.value)}
            className="w-full h-11 px-3 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#4F46E5] dark:focus:border-[#6366F1]"
          >
            <option value="General Notes">General Notes</option>
            {sectionOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="margin-highlight-input"
            className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
          >
            Highlighted quote or excerpt{' '}
            <span className="text-slate-400 font-normal">(optional)</span>
          </label>
          <textarea
            id="margin-highlight-input"
            rows={2}
            maxLength={600}
            value={highlightText}
            onChange={(e) => setHighlightText(e.target.value)}
            placeholder="Paste a key line, formula, or definition you want to highlight..."
            className="w-full p-3 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 resize-y focus:outline-none focus:border-[#4F46E5] dark:focus:border-[#6366F1]"
          />
        </div>

        <div>
          <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
            Highlight color
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {COLOR_OPTIONS.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setHighlightColor(c.id)}
                className={[
                  'h-10 px-2.5 rounded-lg border text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer',
                  highlightColor === c.id
                    ? 'border-[#4F46E5] dark:border-[#6366F1] bg-indigo-50/50 dark:bg-indigo-500/15 text-slate-900 dark:text-slate-100'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A] text-slate-600 dark:text-slate-300',
                ].join(' ')}
              >
                <span className={`w-2.5 h-2.5 rounded-full ${c.swatch}`} aria-hidden="true" />
                <span>{c.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <label
            htmlFor="margin-note-content"
            className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
          >
            Your personal study note
          </label>
          <textarea
            id="margin-note-content"
            rows={4}
            required
            maxLength={3000}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Write a mnemonic, exam reminder, or personal insight..."
            className="w-full p-3 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 resize-y focus:outline-none focus:border-[#4F46E5] dark:focus:border-[#6366F1]"
          />
        </div>

        <button
          type="submit"
          disabled={isSaving || !content.trim()}
          className="w-full h-11 px-4 rounded-lg bg-[#4F46E5] hover:bg-indigo-700 dark:bg-[#6366F1] dark:hover:bg-indigo-500 disabled:opacity-45 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          <span>Save Margin Note</span>
        </button>
      </form>

      {/* Saved Margin Notes List */}
      <div className="lg:col-span-7 space-y-4">
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200/90 dark:border-slate-700/80 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Saved Annotations{' '}
            <span className="font-mono tabular-nums text-xs text-slate-400 ml-1">
              ({filteredNotes.length})
            </span>
          </span>

          <div className="flex items-center gap-1.5 overflow-x-auto">
            <button
              type="button"
              onClick={() => setColorFilter('all')}
              className={[
                'h-8 px-2.5 rounded-md text-xs font-medium cursor-pointer',
                colorFilter === 'all'
                  ? 'bg-[#4F46E5] dark:bg-[#6366F1] text-white'
                  : 'bg-slate-100 dark:bg-[#0F172A] text-slate-600 dark:text-slate-300',
              ].join(' ')}
            >
              All
            </button>
            {COLOR_OPTIONS.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setColorFilter(c.id)}
                className={[
                  'h-8 px-2.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer',
                  colorFilter === c.id
                    ? 'bg-[#4F46E5] dark:bg-[#6366F1] text-white'
                    : 'bg-slate-100 dark:bg-[#0F172A] text-slate-600 dark:text-slate-300',
                ].join(' ')}
              >
                <span className={`w-2 h-2 rounded-full ${c.swatch}`} aria-hidden="true" />
                <span>{c.label}</span>
              </button>
            ))}
          </div>
        </div>

        {filteredNotes.length === 0 ? (
          <div className="bg-white dark:bg-[#1E293B] border border-slate-200/90 dark:border-slate-700/80 rounded-xl p-10 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
              No personal annotations saved yet
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Capture highlighted excerpts and margin notes—they sync automatically to your
              account.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredNotes.map((note) => (
              <article
                key={note.id}
                className="bg-white dark:bg-[#1E293B] border border-slate-200/90 dark:border-slate-700/80 rounded-xl p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-[#4F46E5] dark:text-indigo-300">
                      {note.sectionRef}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {new Date(note.createdAt).toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => void onDeleteNote(note.id)}
                    aria-label="Delete margin note"
                    className="w-8 h-8 -mt-1 -mr-1 rounded-md inline-flex items-center justify-center text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {note.highlightText && (
                  <blockquote
                    className={`rounded-lg border px-3.5 py-2.5 text-xs sm:text-sm italic leading-relaxed ${getColorClasses(
                      note.highlightColor
                    )}`}
                  >
                    &ldquo;{note.highlightText}&rdquo;
                  </blockquote>
                )}

                <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                  {note.content}
                </p>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
