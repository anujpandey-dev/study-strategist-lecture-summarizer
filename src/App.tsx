import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { Loader2 } from 'lucide-react';
import { AuthScreen } from './components/AuthScreen';
import { Header } from './components/Header';
import { LectureInputWorkspace, type InputTab } from './components/LectureInputWorkspace';
import { Sidebar } from './components/Sidebar';
import { StudyGuideDashboard } from './components/StudyGuideDashboard';
import { auth } from './firebase';
import {
  createMarginNote,
  deleteMarginNote,
  deleteStudyGuide,
  ensureUserProfile,
  recordGuidePerfectSet,
  saveNewStudyGuide,
  subscribeMarginNotes,
  subscribeUserStudyGuides,
  updateGuideFlashcards,
  updateGuideQuizRound,
} from './services/firestoreService';
import type {
  FlashcardItem,
  HighlightColor,
  MarginNote,
  QuizQuestion,
  StudyGuide,
} from './types/studyGuide';
import { exportStudyGuide, type ExportFormat } from './utils/exportStudyGuide';

const THEME_STORAGE_KEY = 'study-strategist:theme';

function getInitialTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light';
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Ignore storage read errors
  }
  return 'light';
}

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(getInitialTheme);
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profileReady, setProfileReady] = useState(false);

  const [savedGuides, setSavedGuides] = useState<StudyGuide[]>([]);
  const [activeGuideId, setActiveGuideId] = useState<string | null>(null);
  const [marginNotes, setMarginNotes] = useState<MarginNote[]>([]);

  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatingMode, setGeneratingMode] = useState<InputTab>('youtube');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isRegeneratingQuiz, setIsRegeneratingQuiz] = useState(false);
  const [regenerateQuizError, setRegenerateQuizError] = useState<string | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage write errors
    }
  }, [theme]);

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth < 1024) {
        setIsSidebarOpen(false);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Auth Readiness Gate
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);

      if (firebaseUser && firebaseUser.emailVerified) {
        try {
          await ensureUserProfile(firebaseUser);
          setProfileReady(true);
        } catch {
          setProfileReady(false);
        }
      } else {
        setProfileReady(false);
        setSavedGuides([]);
        setActiveGuideId(null);
        setMarginNotes([]);
      }
    });
    return unsubscribe;
  }, []);

  // Real-time Firestore Study Guides Subscription (gated on verified user + profileReady)
  const uid = user?.uid ?? null;
  const isVerified = Boolean(user?.emailVerified);

  useEffect(() => {
    if (!authReady || !uid || !isVerified || !profileReady) return;
    const unsubscribe = subscribeUserStudyGuides(
      uid,
      (guides) => {
        setSavedGuides(guides);
      },
      (err) => {
        setErrorMessage(
          err.message.includes('Quota exceeded')
            ? 'Daily cloud database quota reached. Please try again tomorrow.'
            : 'Unable to sync your study library right now. Please refresh the page.'
        );
      }
    );
    return unsubscribe;
  }, [authReady, uid, isVerified, profileReady]);

  // Real-time Firestore Margin Notes Subscription for the active guide
  useEffect(() => {
    if (!authReady || !uid || !isVerified || !activeGuideId) {
      setMarginNotes([]);
      return;
    }

    const unsubscribe = subscribeMarginNotes(
      uid,
      activeGuideId,
      (notes) => setMarginNotes(notes),
      () => {
        // Non-blocking fallback
      }
    );
    return unsubscribe;
  }, [authReady, uid, isVerified, activeGuideId]);

  const activeGuide = useMemo(
    () => savedGuides.find((g) => g.id === activeGuideId) ?? null,
    [savedGuides, activeGuideId]
  );

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const handleSignOut = useCallback(async () => {
    setActiveGuideId(null);
    setSavedGuides([]);
    setMarginNotes([]);
    await signOut(auth);
  }, []);

  const handleNewLecture = useCallback(() => {
    setActiveGuideId(null);
    setErrorMessage(null);
    setRegenerateQuizError(null);
  }, []);

  const handleSelectGuide = useCallback((id: string) => {
    setErrorMessage(null);
    setRegenerateQuizError(null);
    setActiveGuideId(id);
  }, []);

  const handleDeleteGuide = useCallback(
    async (id: string) => {
      if (!uid) return;
      try {
        await deleteStudyGuide(uid, id);
        setActiveGuideId((current) => (current === id ? null : current));
      } catch {
        setErrorMessage('Could not delete this study guide. Please try again.');
      }
    },
    [uid]
  );

  const handleExport = useCallback(
    async (format: ExportFormat) => {
      if (!activeGuide) return;
      await exportStudyGuide(activeGuide, format, marginNotes);
    },
    [activeGuide, marginNotes]
  );

  const persistAndOpenGuide = useCallback(
    async (generated: StudyGuide) => {
      if (!uid) return;
      if (!profileReady && auth.currentUser) {
        await ensureUserProfile(auth.currentUser);
        setProfileReady(true);
      }
      const saved = await saveNewStudyGuide(uid, generated);
      setActiveGuideId(saved.id);
    },
    [uid, profileReady]
  );

  const handleGenerateFromMedia = useCallback(
    async (file: File, title?: string) => {
      setErrorMessage(null);
      setGeneratingMode('media');
      setIsGenerating(true);

      try {
        const formData = new FormData();
        formData.append('file', file);
        if (title) formData.append('title', title);

        const response = await fetch('/api/summarize/media', {
          method: 'POST',
          body: formData,
        });

        const payload = (await response.json().catch(() => ({}))) as {
          studyGuide?: StudyGuide;
          error?: string;
        };

        if (!response.ok || !payload.studyGuide) {
          throw new Error(
            payload.error || 'Could not process the uploaded lecture file. Please try again.'
          );
        }

        await persistAndOpenGuide(payload.studyGuide);
      } catch (error) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : 'Network error while uploading the lecture file. Please retry.'
        );
      } finally {
        setIsGenerating(false);
      }
    },
    [persistAndOpenGuide]
  );

  const handleGenerateFromYouTube = useCallback(
    async (url: string, title?: string) => {
      setErrorMessage(null);
      setGeneratingMode('youtube');
      setIsGenerating(true);

      try {
        const response = await fetch('/api/summarize/youtube', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url, title }),
        });

        const payload = (await response.json().catch(() => ({}))) as {
          studyGuide?: StudyGuide;
          error?: string;
        };

        if (!response.ok || !payload.studyGuide) {
          throw new Error(
            payload.error ||
              'Could not process this YouTube lecture. Verify the video is public and try again.'
          );
        }

        await persistAndOpenGuide(payload.studyGuide);
      } catch (error) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : 'Network error while processing the YouTube link. Please retry.'
        );
      } finally {
        setIsGenerating(false);
      }
    },
    [persistAndOpenGuide]
  );

  const handleGenerateFromTranscript = useCallback(
    async (transcript: string, title?: string) => {
      setErrorMessage(null);
      setGeneratingMode('transcript');
      setIsGenerating(true);

      try {
        const response = await fetch('/api/summarize/text', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ transcript, title }),
        });

        const payload = (await response.json().catch(() => ({}))) as {
          studyGuide?: StudyGuide;
          error?: string;
        };

        if (!response.ok || !payload.studyGuide) {
          throw new Error(
            payload.error || 'Could not generate a study guide from the transcript. Please retry.'
          );
        }

        await persistAndOpenGuide(payload.studyGuide);
      } catch (error) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : 'Network error while generating the study guide. Please retry.'
        );
      } finally {
        setIsGenerating(false);
      }
    },
    [persistAndOpenGuide]
  );

  const handleUpdateFlashcards = useCallback(
    async (nextFlashcards: FlashcardItem[]) => {
      if (!uid || !activeGuide) return;
      await updateGuideFlashcards(uid, activeGuide.id, nextFlashcards);
    },
    [uid, activeGuide]
  );

  const handleRegenerateQuiz = useCallback(async () => {
    if (!uid || !activeGuide || isRegeneratingQuiz) return;
    setRegenerateQuizError(null);
    setIsRegeneratingQuiz(true);

    try {
      const nextRound = activeGuide.quizRound + 1;
      const response = await fetch('/api/quiz/regenerate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: activeGuide.title,
          subject: activeGuide.subject,
          lectureContext:
            activeGuide.lectureContext || activeGuide.revisionNotes.executiveSummary,
          previousQuestions: activeGuide.quiz.map((q) => q.question),
          round: nextRound,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        quiz?: QuizQuestion[];
        error?: string;
      };

      if (!response.ok || !payload.quiz || payload.quiz.length === 0) {
        throw new Error(payload.error || 'Could not regenerate 20 new questions. Please try again.');
      }

      await updateGuideQuizRound(uid, activeGuide.id, payload.quiz, nextRound);
    } catch (error) {
      setRegenerateQuizError(
        error instanceof Error ? error.message : 'Unable to regenerate quiz right now.'
      );
    } finally {
      setIsRegeneratingQuiz(false);
    }
  }, [uid, activeGuide, isRegeneratingQuiz]);

  const handleRecordPerfectSet = useCallback(
    async (nextPerfectSets: number, currentRound: number) => {
      if (!uid || !activeGuide) return;
      await recordGuidePerfectSet(uid, activeGuide.id, nextPerfectSets, currentRound);
    },
    [uid, activeGuide]
  );

  const handleAddMarginNote = useCallback(
    async (input: {
      sectionRef: string;
      highlightText?: string;
      highlightColor: HighlightColor;
      content: string;
    }) => {
      if (!uid || !activeGuide) return;
      await createMarginNote(uid, activeGuide.id, input);
    },
    [uid, activeGuide]
  );

  const handleDeleteMarginNote = useCallback(
    async (noteId: string) => {
      if (!uid || !activeGuide) return;
      await deleteMarginNote(uid, activeGuide.id, noteId);
    },
    [uid, activeGuide]
  );

  // Loading Splash while Firebase Auth initializes
  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] dark:bg-[#0F172A] text-slate-600 dark:text-slate-300">
        <div className="flex items-center gap-3 text-sm font-medium">
          <Loader2 className="w-5 h-5 animate-spin text-[#4F46E5] dark:text-[#6366F1]" />
          <span>Loading your study workspace...</span>
        </div>
      </div>
    );
  }

  // Dedicated Login / Registration / Verification Screen
  if (!user || !user.emailVerified) {
    return (
      <AuthScreen
        theme={theme}
        onToggleTheme={handleToggleTheme}
        unverifiedUser={user && !user.emailVerified ? user : null}
        onVerificationComplete={async () => {
          if (auth.currentUser) {
            setUser({ ...auth.currentUser } as User);
            await ensureUserProfile(auth.currentUser);
            setProfileReady(true);
          }
        }}
      />
    );
  }

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] dark:bg-[#0F172A] text-slate-900 dark:text-slate-100 transition-colors duration-200 overflow-x-hidden">
      <Sidebar
        isOpen={isSidebarOpen}
        onCloseMobile={() => {
          if (window.innerWidth < 1024) {
            setIsSidebarOpen(false);
          }
        }}
        user={user}
        savedGuides={savedGuides}
        activeGuideId={activeGuideId}
        onNewLecture={handleNewLecture}
        onSelectGuide={handleSelectGuide}
        onDeleteGuide={(id) => void handleDeleteGuide(id)}
        onSignOut={() => void handleSignOut()}
        isGenerating={isGenerating}
      />

      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        <Header
          isSidebarOpen={isSidebarOpen}
          onToggleSidebar={() => setIsSidebarOpen((open) => !open)}
          activeGuide={activeGuide}
          onExport={handleExport}
          onGoHome={handleNewLecture}
          theme={theme}
          onToggleTheme={handleToggleTheme}
        />

        <main className="flex-1 min-w-0">
          {activeGuide && !isGenerating ? (
            <StudyGuideDashboard
              key={activeGuide.id}
              guide={activeGuide}
              marginNotes={marginNotes}
              isRegeneratingQuiz={isRegeneratingQuiz}
              regenerateQuizError={regenerateQuizError}
              onUpdateFlashcards={handleUpdateFlashcards}
              onRegenerateQuiz={handleRegenerateQuiz}
              onRecordPerfectSet={handleRecordPerfectSet}
              onAddMarginNote={handleAddMarginNote}
              onDeleteMarginNote={handleDeleteMarginNote}
            />
          ) : (
            <LectureInputWorkspace
              isGenerating={isGenerating}
              generatingMode={generatingMode}
              errorMessage={errorMessage}
              onDismissError={() => setErrorMessage(null)}
              onGenerateFromMedia={handleGenerateFromMedia}
              onGenerateFromYouTube={handleGenerateFromYouTube}
              onGenerateFromTranscript={handleGenerateFromTranscript}
            />
          )}
        </main>
      </div>
    </div>
  );
}
