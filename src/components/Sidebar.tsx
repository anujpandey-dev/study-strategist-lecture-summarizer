import type { User } from 'firebase/auth';
import {
  Award,
  FileAudio,
  FileText,
  FileVideo,
  LogOut,
  Plus,
  Trash2,
  X,
  Youtube,
} from 'lucide-react';
import type { StudyGuide } from '../types/studyGuide';

interface SidebarProps {
  isOpen: boolean;
  onCloseMobile: () => void;
  user: User;
  savedGuides: StudyGuide[];
  activeGuideId: string | null;
  onNewLecture: () => void;
  onSelectGuide: (id: string) => void;
  onDeleteGuide: (id: string) => void;
  onSignOut: () => void;
  isGenerating: boolean;
}

function formatShortDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '';
  }
}

function SourceIcon({ sourceType }: { sourceType: StudyGuide['sourceType'] }) {
  if (sourceType === 'youtube') {
    return (
      <Youtube
        className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0"
        aria-hidden="true"
      />
    );
  }
  if (sourceType === 'video') {
    return (
      <FileVideo
        className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0"
        aria-hidden="true"
      />
    );
  }
  if (sourceType === 'audio') {
    return (
      <FileAudio
        className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0"
        aria-hidden="true"
      />
    );
  }
  return (
    <FileText
      className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0"
      aria-hidden="true"
    />
  );
}

export function Sidebar({
  isOpen,
  onCloseMobile,
  user,
  savedGuides,
  activeGuideId,
  onNewLecture,
  onSelectGuide,
  onDeleteGuide,
  onSignOut,
  isGenerating,
}: SidebarProps) {
  const displayName = user.displayName || user.email?.split('@')[0] || 'Student';
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  return (
    <>
      {/* Mobile & Tablet Slide-Over Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/35 dark:bg-slate-950/65 backdrop-blur-[1px] lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Study guides navigation"
        className={[
          'fixed lg:static inset-y-0 left-0 z-40 flex flex-col bg-white dark:bg-[#1E293B] border-r border-slate-200/90 dark:border-slate-700/80 transition-all duration-200 ease-out shrink-0 overflow-hidden',
          isOpen
            ? 'w-[288px] max-w-[85vw] translate-x-0'
            : 'w-[288px] max-w-[85vw] -translate-x-full lg:w-0 lg:translate-x-0 lg:border-r-0',
        ].join(' ')}
      >
        <div className="w-[288px] max-w-[85vw] flex flex-col h-full">
          {/* Mobile / Tablet Drawer Header */}
          <div className="flex items-center justify-between h-16 px-4 border-b border-slate-100 dark:border-slate-700/70 lg:hidden">
            <span className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100">
              Your Study Library
            </span>
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="w-11 h-11 inline-flex items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700/60 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Primary Action: New Lecture */}
          <div className="p-4 border-b border-slate-100 dark:border-slate-700/70">
            <button
              type="button"
              onClick={() => {
                onNewLecture();
                onCloseMobile();
              }}
              disabled={isGenerating}
              className="w-full h-11 px-4 rounded-lg bg-[#4F46E5] hover:bg-indigo-700 dark:bg-[#6366F1] dark:hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#1E293B] cursor-pointer"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>New Lecture</span>
            </button>
          </div>

          {/* Cloud-Synced Saved Study Guides */}
          <div className="flex-1 flex flex-col min-h-0">
            <div className="px-4 pt-4 pb-2 flex items-center justify-between">
              <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400 tracking-wide">
                Saved Study Guides
              </h2>
              <span className="text-xs font-mono tabular-nums text-slate-400 dark:text-slate-500">
                {savedGuides.length}
              </span>
            </div>

            <div className="flex-1 overflow-y-auto px-2.5 pb-4">
              {savedGuides.length === 0 ? (
                <div className="px-3 py-8 text-center">
                  <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    No saved study guides yet
                  </p>
                  <p className="mt-1 text-xs text-slate-400 dark:text-slate-500 leading-relaxed">
                    Paste a YouTube lecture link, upload audio/video, or paste a transcript to build
                    your first cloud-synced study guide.
                  </p>
                </div>
              ) : (
                <ul className="space-y-1" role="list">
                  {savedGuides.map((guide) => {
                    const isActive = guide.id === activeGuideId;
                    return (
                      <li key={guide.id} className="group relative flex items-center">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectGuide(guide.id);
                            onCloseMobile();
                          }}
                          className={[
                            'w-full min-h-[56px] text-left pl-3 pr-10 py-2.5 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 cursor-pointer',
                            isActive
                              ? 'bg-indigo-50/80 dark:bg-indigo-500/15 text-indigo-950 dark:text-indigo-100'
                              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80',
                          ].join(' ')}
                        >
                          <div className="flex items-center gap-2">
                            <SourceIcon sourceType={guide.sourceType} />
                            <span
                              className={[
                                'text-sm truncate block flex-1',
                                isActive
                                  ? 'font-semibold text-indigo-950 dark:text-indigo-100'
                                  : 'font-medium text-slate-800 dark:text-slate-200',
                              ].join(' ')}
                            >
                              {guide.title}
                            </span>
                            {guide.masteredBadgeUnlocked && (
                              <Award
                                className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0"
                                aria-label="Lecture mastered"
                              />
                            )}
                          </div>
                          <div className="mt-1 pl-5.5 flex items-center gap-1.5 text-xs text-slate-400 dark:text-slate-500 truncate">
                            <span className="font-mono tabular-nums">{guide.topics.length} topics</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {Math.min(3, guide.perfectSetsCompleted)}/3 mastery
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums shrink-0">
                              {formatShortDate(guide.createdAt)}
                            </span>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteGuide(guide.id);
                          }}
                          aria-label={`Delete ${guide.title}`}
                          title="Delete study guide"
                          className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-md inline-flex items-center justify-center text-slate-400 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>

          {/* Authenticated User Profile & Sign Out Footer */}
          <div className="p-3.5 border-t border-slate-100 dark:border-slate-700/70 space-y-2.5 bg-slate-50/50 dark:bg-[#0F172A]/40">
            <div className="flex items-center gap-2.5 min-w-0">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={displayName}
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                />
              ) : (
                <span className="w-9 h-9 rounded-full bg-indigo-100 dark:bg-indigo-500/20 text-[#4F46E5] dark:text-indigo-300 font-display text-xs font-bold inline-flex items-center justify-center shrink-0">
                  {initials || 'S'}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {displayName}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {user.email}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onSignOut}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/70 text-slate-700 dark:text-slate-200 text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
