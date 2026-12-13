import { useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  FileAudio,
  FileText,
  FileVideo,
  Link2,
  Loader2,
  Play,
  Sparkles,
  UploadCloud,
  X,
  Youtube,
} from 'lucide-react';
import {
  extractYouTubeVideoId,
  getCanonicalYouTubeUrl,
  getYouTubeThumbnailUrl,
} from '../utils/youtube';

export type InputTab = 'youtube' | 'media' | 'transcript';

interface LectureInputWorkspaceProps {
  isGenerating: boolean;
  generatingMode: InputTab;
  errorMessage: string | null;
  onDismissError: () => void;
  onGenerateFromMedia: (file: File, title?: string) => Promise<void>;
  onGenerateFromYouTube: (url: string, title?: string) => Promise<void>;
  onGenerateFromTranscript: (transcript: string, title?: string) => Promise<void>;
}

interface YouTubePreviewMeta {
  videoId: string;
  title: string | null;
  authorName: string | null;
  unavailable?: boolean;
  unavailableReason?: string;
}

const ACCEPTED_EXTENSIONS = ['.mp3', '.wav', '.m4a', '.mp4'];
const MAX_SIZE_BYTES = 100 * 1024 * 1024;

const YOUTUBE_STEPS = [
  'Connecting to public YouTube lecture...',
  'Analyzing video & lecture audio natively...',
  'Detecting all lecture topics, notes & flashcards...',
  'Building 20-question mastery quiz...',
];

const MEDIA_STEPS = [
  'Uploading lecture media...',
  'Processing audio & transcribing lecture...',
  'Detecting all lecture topics, notes & flashcards...',
  'Building 20-question mastery quiz...',
];

const TEXT_STEPS = [
  'Analyzing lecture transcript...',
  'Detecting all topics & sub-points...',
  'Writing textbook-grade revision notes & flashcards...',
  'Building 20-question mastery quiz...',
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getFileExtension(filename: string): string {
  const dot = filename.lastIndexOf('.');
  return dot >= 0 ? filename.slice(dot).toLowerCase() : '';
}

export function LectureInputWorkspace({
  isGenerating,
  generatingMode,
  errorMessage,
  onDismissError,
  onGenerateFromMedia,
  onGenerateFromYouTube,
  onGenerateFromTranscript,
}: LectureInputWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<InputTab>('youtube');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [ytPreview, setYtPreview] = useState<YouTubePreviewMeta | null>(null);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const [thumbnailError, setThumbnailError] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [lectureTitle, setLectureTitle] = useState('');
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const youtubeVideoId = useMemo(() => extractYouTubeVideoId(youtubeUrl), [youtubeUrl]);

  const steps =
    generatingMode === 'youtube'
      ? YOUTUBE_STEPS
      : generatingMode === 'media'
      ? MEDIA_STEPS
      : TEXT_STEPS;

  useEffect(() => {
    setThumbnailError(false);

    if (!youtubeVideoId) {
      setYtPreview(null);
      setIsLoadingPreview(false);
      return;
    }

    const controller = new AbortController();
    setIsLoadingPreview(true);

    const timer = window.setTimeout(async () => {
      try {
        const canonical = getCanonicalYouTubeUrl(youtubeVideoId);
        const res = await fetch(`/api/youtube/preview?url=${encodeURIComponent(canonical)}`, {
          signal: controller.signal,
        });
        const data = (await res.json().catch(() => ({}))) as {
          title?: string | null;
          authorName?: string | null;
          unavailable?: boolean;
          error?: string;
        };

        if (controller.signal.aborted) return;

        if (!res.ok && data.unavailable) {
          setYtPreview({
            videoId: youtubeVideoId,
            title: null,
            authorName: null,
            unavailable: true,
            unavailableReason: data.error,
          });
        } else {
          setYtPreview({
            videoId: youtubeVideoId,
            title: data.title ?? null,
            authorName: data.authorName ?? null,
          });
        }
      } catch {
        if (!controller.signal.aborted) {
          setYtPreview({
            videoId: youtubeVideoId,
            title: null,
            authorName: null,
          });
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingPreview(false);
        }
      }
    }, 300);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [youtubeVideoId]);

  useEffect(() => {
    if (!isGenerating) {
      setActiveStepIndex(0);
      setElapsedSeconds(0);
      return;
    }

    const startTime = Date.now();
    const timer = window.setInterval(() => {
      const elapsed = Math.floor((Date.now() - startTime) / 1000);
      setElapsedSeconds(elapsed);

      if (elapsed < 4) setActiveStepIndex(0);
      else if (elapsed < 10) setActiveStepIndex(1);
      else if (elapsed < 18) setActiveStepIndex(2);
      else setActiveStepIndex(3);
    }, 500);

    return () => window.clearInterval(timer);
  }, [isGenerating]);

  const validateAndSelectFile = (file: File) => {
    setLocalError(null);
    onDismissError();

    const ext = getFileExtension(file.name);
    if (!ACCEPTED_EXTENSIONS.includes(ext)) {
      setLocalError(
        `Unsupported file type "${ext || 'unknown'}". Please upload an .mp3, .wav, .m4a, or .mp4 lecture recording.`
      );
      return;
    }

    if (file.size === 0) {
      setLocalError('The selected file appears to be empty. Please choose a valid recording.');
      return;
    }

    if (file.size > MAX_SIZE_BYTES) {
      setLocalError(
        `File size (${formatBytes(file.size)}) exceeds the 100 MB limit. Try uploading an audio-only .mp3 or .m4a file.`
      );
      return;
    }

    setSelectedFile(file);
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      validateAndSelectFile(file);
    }
    event.target.value = '';
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      validateAndSelectFile(file);
    }
  };

  const handleSubmitMedia = async () => {
    if (!selectedFile) {
      setLocalError('Please select or drop a lecture audio/video file first.');
      return;
    }
    setLocalError(null);
    await onGenerateFromMedia(selectedFile, lectureTitle.trim() || undefined);
  };

  const handleSubmitYouTube = async () => {
    if (!youtubeVideoId) {
      setLocalError('Please paste a valid public youtube.com or youtu.be lecture link.');
      return;
    }
    setLocalError(null);
    await onGenerateFromYouTube(
      getCanonicalYouTubeUrl(youtubeVideoId),
      lectureTitle.trim() || ytPreview?.title || undefined
    );
  };

  const handleSubmitTranscript = async () => {
    if (transcript.trim().length < 40) {
      setLocalError('Please paste at least 40 characters of lecture transcript or class notes.');
      return;
    }
    setLocalError(null);
    await onGenerateFromTranscript(transcript.trim(), lectureTitle.trim() || undefined);
  };

  const wordCount = transcript.trim() ? transcript.trim().split(/\s+/).filter(Boolean).length : 0;
  const displayedError = localError || errorMessage;
  const isVideoFile = selectedFile ? getFileExtension(selectedFile.name) === '.mp4' : false;
  const hasInvalidYoutubeInput = youtubeUrl.trim().length > 0 && !youtubeVideoId;

  const formattedElapsed = `${String(Math.floor(elapsedSeconds / 60)).padStart(2, '0')}:${String(
    elapsedSeconds % 60
  ).padStart(2, '0')}`;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      {/* Editorial Intro */}
      <div className="mb-7">
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 [text-wrap:balance]">
          Turn any lecture into an exam-ready study guide
        </h1>
        <p className="mt-2.5 text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed max-w-2xl">
          Paste a public YouTube lecture link, upload an audio/video recording, or paste your
          transcript to generate dynamic topic breakdowns, textbook-depth notes, flashcards, and a
          20-question mastery quiz.
        </p>
      </div>

      {/* Main Tabbed Input Card */}
      <div className="bg-white dark:bg-[#1E293B] border border-slate-200/90 dark:border-slate-700/80 rounded-xl overflow-hidden transition-colors duration-200">
        {isGenerating ? (
          /* Step-by-Step Loading Indicator */
          <div className="p-5 sm:p-10" role="status" aria-live="polite">
            <div className="flex items-start justify-between gap-4 pb-6 border-b border-slate-100 dark:border-slate-700/70">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                  Building your complete study guide
                </h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Extracting every lecture topic, writing textbook notes, flashcards, and 20
                  practice questions.
                </p>
              </div>
              <span className="font-mono tabular-nums text-xs font-medium text-slate-500 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 px-2.5 py-1 rounded-md shrink-0">
                {formattedElapsed}
              </span>
            </div>

            <ol className="mt-7 space-y-4">
              {steps.map((label, idx) => {
                const isDone = idx < activeStepIndex;
                const isActive = idx === activeStepIndex;

                return (
                  <li key={label} className="flex items-center gap-3.5">
                    {isDone ? (
                      <CheckCircle2
                        className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0"
                        aria-hidden="true"
                      />
                    ) : isActive ? (
                      <Loader2
                        className="w-5 h-5 text-[#4F46E5] dark:text-[#6366F1] animate-spin shrink-0"
                        aria-hidden="true"
                      />
                    ) : (
                      <span
                        className="w-5 h-5 rounded-full border border-slate-200 dark:border-slate-700 text-[11px] font-mono tabular-nums text-slate-400 dark:text-slate-500 inline-flex items-center justify-center shrink-0"
                        aria-hidden="true"
                      >
                        {idx + 1}
                      </span>
                    )}

                    <span
                      className={[
                        'text-sm transition-colors',
                        isDone
                          ? 'text-slate-500 dark:text-slate-400'
                          : isActive
                          ? 'font-semibold text-slate-900 dark:text-slate-100'
                          : 'text-slate-400 dark:text-slate-500',
                      ].join(' ')}
                    >
                      {label}
                    </span>
                  </li>
                );
              })}
            </ol>

            <div className="mt-8 h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#4F46E5] dark:bg-[#6366F1] rounded-full transition-all duration-500 ease-out"
                style={{ width: `${Math.min(92, (activeStepIndex + 1) * 23)}%` }}
              />
            </div>
          </div>
        ) : (
          <>
            {/* Mobile-Responsive Touch-Friendly 3-Tab Bar */}
            <div
              className="px-4 sm:px-6 pt-4 sm:pt-5 pb-4 border-b border-slate-100 dark:border-slate-700/70"
              role="tablist"
              aria-label="Lecture input method"
            >
              <div className="flex items-center gap-1 p-1 bg-slate-100/90 dark:bg-[#0F172A]/80 rounded-xl overflow-x-auto">
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'youtube'}
                  onClick={() => {
                    setActiveTab('youtube');
                    setLocalError(null);
                  }}
                  className={[
                    'flex-1 min-h-[44px] px-3.5 rounded-lg text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-2 transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
                    activeTab === 'youtube'
                      ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100',
                  ].join(' ')}
                >
                  <Youtube className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>YouTube Lecture URL</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'media'}
                  onClick={() => {
                    setActiveTab('media');
                    setLocalError(null);
                  }}
                  className={[
                    'flex-1 min-h-[44px] px-3.5 rounded-lg text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-2 transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
                    activeTab === 'media'
                      ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100',
                  ].join(' ')}
                >
                  <FileAudio className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Upload Audio / Video</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'transcript'}
                  onClick={() => {
                    setActiveTab('transcript');
                    setLocalError(null);
                  }}
                  className={[
                    'flex-1 min-h-[44px] px-3.5 rounded-lg text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-2 transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
                    activeTab === 'transcript'
                      ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100',
                  ].join(' ')}
                >
                  <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Paste Transcript</span>
                </button>
              </div>
            </div>

            <div className="p-4 sm:p-6 space-y-5">
              {/* Error Banner */}
              {displayedError && (
                <div
                  role="alert"
                  className="flex items-start justify-between gap-3 p-3.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-500/40 text-rose-900 dark:text-rose-200"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertCircle
                      className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <p className="text-sm leading-relaxed">{displayedError}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setLocalError(null);
                      onDismissError();
                    }}
                    aria-label="Dismiss error"
                    className="p-1 rounded text-rose-500 dark:text-rose-400 hover:text-rose-800 dark:hover:text-rose-200 hover:bg-rose-100/70 dark:hover:bg-rose-900/50 transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Optional Lecture Title */}
              <div>
                <label
                  htmlFor="lecture-title-input"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
                >
                  Lecture title{' '}
                  <span className="text-slate-400 dark:text-slate-500 font-normal">
                    (optional — auto-detected if left blank)
                  </span>
                </label>
                <input
                  id="lecture-title-input"
                  type="text"
                  value={lectureTitle}
                  onChange={(e) => setLectureTitle(e.target.value)}
                  placeholder="e.g., CS 161 — Graph Traversal & Shortest Paths"
                  className="w-full h-11 px-3.5 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#4F46E5] dark:focus:border-[#6366F1] focus:ring-2 focus:ring-indigo-500/20 transition-colors"
                />
              </div>

              {activeTab === 'youtube' && (
                <div className="space-y-4">
                  <div>
                    <label
                      htmlFor="youtube-url-input"
                      className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
                    >
                      Public YouTube lecture link
                    </label>
                    <div className="relative">
                      <Link2
                        className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        id="youtube-url-input"
                        type="url"
                        value={youtubeUrl}
                        onChange={(e) => {
                          setYoutubeUrl(e.target.value);
                          if (localError) setLocalError(null);
                          if (errorMessage) onDismissError();
                        }}
                        placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..."
                        className="w-full h-11 pl-10 pr-10 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#4F46E5] dark:focus:border-[#6366F1] focus:ring-2 focus:ring-indigo-500/20 transition-colors"
                      />
                      {youtubeUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            setYoutubeUrl('');
                            setLocalError(null);
                          }}
                          aria-label="Clear YouTube link"
                          className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-md inline-flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {hasInvalidYoutubeInput ? (
                      <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">
                        Enter a valid public youtube.com/watch?v=... or youtu.be/... video URL.
                      </p>
                    ) : (
                      <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                        Processes public YouTube lectures natively without downloading video files.
                      </p>
                    )}
                  </div>

                  {youtubeVideoId && (
                    <div className="rounded-xl bg-slate-50/90 dark:bg-[#0F172A]/80 border border-slate-200/90 dark:border-slate-700 p-3.5 flex flex-col sm:flex-row gap-4 items-start sm:items-center">
                      <div className="relative w-full sm:w-44 aspect-video rounded-lg overflow-hidden bg-slate-200 dark:bg-slate-800 shrink-0">
                        {!thumbnailError ? (
                          <img
                            src={getYouTubeThumbnailUrl(youtubeVideoId)}
                            alt={ytPreview?.title || 'YouTube lecture preview thumbnail'}
                            referrerPolicy="no-referrer"
                            onError={() => setThumbnailError(true)}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-slate-400 dark:text-slate-500">
                            <Youtube className="w-7 h-7" aria-hidden="true" />
                            <span className="font-mono text-[11px]">{youtubeVideoId}</span>
                          </div>
                        )}
                        <span
                          className="absolute inset-0 flex items-center justify-center bg-slate-950/20"
                          aria-hidden="true"
                        >
                          <span className="w-9 h-9 rounded-full bg-slate-950/75 text-white inline-flex items-center justify-center">
                            <Play className="w-4 h-4 fill-current ml-0.5" />
                          </span>
                        </span>
                      </div>

                      <div className="min-w-0 flex-1">
                        {isLoadingPreview ? (
                          <div className="space-y-2">
                            <div className="h-4 w-3/4 rounded bg-slate-200 dark:bg-slate-700 animate-pulse" />
                            <div className="h-3 w-1/2 rounded bg-slate-200 dark:bg-slate-700 animate-pulse" />
                          </div>
                        ) : ytPreview?.unavailable ? (
                          <div className="space-y-1">
                            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400">
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>Video may be private or unavailable</span>
                            </div>
                            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                              {ytPreview.unavailableReason ||
                                'This link appears to be private, unlisted, or removed. Only public YouTube lectures can be summarized.'}
                            </p>
                          </div>
                        ) : (
                          <>
                            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 line-clamp-2 leading-snug">
                              {ytPreview?.title || 'Public YouTube Lecture Ready'}
                            </p>
                            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                              {ytPreview?.authorName && (
                                <>
                                  <span className="truncate">{ytPreview.authorName}</span>
                                  <span aria-hidden="true">·</span>
                                </>
                              )}
                              <span>YouTube</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">{youtubeVideoId}</span>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="pt-1 flex justify-end">
                    <button
                      type="button"
                      onClick={handleSubmitYouTube}
                      disabled={!youtubeVideoId}
                      className="w-full sm:w-auto h-11 px-5 rounded-lg bg-[#4F46E5] hover:bg-indigo-700 dark:bg-[#6366F1] dark:hover:bg-indigo-500 disabled:opacity-45 disabled:cursor-not-allowed text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#1E293B] cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Generate Study Guide</span>
                    </button>
                  </div>
                </div>
              )}

              {activeTab === 'media' && (
                <div className="space-y-4">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".mp3,.wav,.m4a,.mp4,audio/mpeg,audio/wav,audio/mp4,audio/x-m4a,video/mp4"
                    onChange={handleFileChange}
                    className="hidden"
                    aria-label="Upload lecture audio or video file"
                  />

                  <div
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        fileInputRef.current?.click();
                      }
                    }}
                    role="button"
                    tabIndex={0}
                    className={[
                      'rounded-xl border border-dashed p-7 sm:p-10 text-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
                      isDragging
                        ? 'border-[#4F46E5] dark:border-[#6366F1] bg-indigo-50/50 dark:bg-indigo-500/10'
                        : 'border-slate-300 dark:border-slate-600 bg-slate-50/60 dark:bg-[#0F172A]/60 hover:bg-slate-50 dark:hover:bg-[#0F172A] hover:border-slate-400 dark:hover:border-slate-500',
                    ].join(' ')}
                  >
                    <div className="w-11 h-11 mx-auto rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200/90 dark:border-slate-700 flex items-center justify-center text-[#4F46E5] dark:text-[#6366F1]">
                      <UploadCloud className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <p className="mt-3.5 text-sm font-medium text-slate-900 dark:text-slate-100">
                      Drop your lecture file here, or{' '}
                      <span className="text-[#4F46E5] dark:text-indigo-400 underline underline-offset-2">
                        browse files
                      </span>
                    </p>
                    <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                      Supports <span className="font-mono">.mp3</span> ·{' '}
                      <span className="font-mono">.wav</span> ·{' '}
                      <span className="font-mono">.m4a</span> ·{' '}
                      <span className="font-mono">.mp4</span> — up to 100 MB
                    </p>
                  </div>

                  {selectedFile && (
                    <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-lg bg-slate-50 dark:bg-[#0F172A]/70 border border-slate-200/90 dark:border-slate-700">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-9 h-9 rounded-lg bg-indigo-50 dark:bg-indigo-500/15 text-[#4F46E5] dark:text-indigo-400 inline-flex items-center justify-center shrink-0">
                          {isVideoFile ? (
                            <FileVideo className="w-4 h-4" aria-hidden="true" />
                          ) : (
                            <FileAudio className="w-4 h-4" aria-hidden="true" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                            {selectedFile.name}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                            {formatBytes(selectedFile.size)} ·{' '}
                            {isVideoFile ? 'Video recording' : 'Audio recording'}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedFile(null)}
                        aria-label="Remove selected file"
                        className="w-9 h-9 rounded-md inline-flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-700/60 transition-colors shrink-0 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  <div className="pt-1 flex justify-end">
                    <button
                      type="button"
                      onClick={handleSubmitMedia}
                      disabled={!selectedFile}
                      className="w-full sm:w-auto h-11 px-5 rounded-lg bg-[#4F46E5] hover:bg-indigo-700 dark:bg-[#6366F1] dark:hover:bg-indigo-500 disabled:opacity-45 disabled:cursor-not-allowed text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#1E293B] cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Generate Study Guide</span>
                    </button>
                  </div>
                </div>
              )}

              {activeTab === 'transcript' && (
                <div className="space-y-4">
                  <div>
                    <label
                      htmlFor="lecture-transcript-input"
                      className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
                    >
                      Lecture transcript or raw class notes
                    </label>

                    <textarea
                      id="lecture-transcript-input"
                      rows={9}
                      value={transcript}
                      onChange={(e) => {
                        setTranscript(e.target.value);
                        if (localError) setLocalError(null);
                      }}
                      placeholder="Paste your video lecture captions, Zoom/Otter transcript, or raw lecture notes here..."
                      className="w-full p-3.5 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 leading-relaxed resize-y focus:outline-none focus:border-[#4F46E5] dark:focus:border-[#6366F1] focus:ring-2 focus:ring-indigo-500/20 transition-colors"
                    />
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                    <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      {wordCount.toLocaleString()} {wordCount === 1 ? 'word' : 'words'}
                      {transcript.trim().length > 0 && (
                        <>
                          {' '}
                          ·{' '}
                          <button
                            type="button"
                            onClick={() => setTranscript('')}
                            className="font-sans text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 underline underline-offset-2 cursor-pointer"
                          >
                            Clear
                          </button>
                        </>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={handleSubmitTranscript}
                      disabled={transcript.trim().length < 40}
                      className="w-full sm:w-auto h-11 px-5 rounded-lg bg-[#4F46E5] hover:bg-indigo-700 dark:bg-[#6366F1] dark:hover:bg-indigo-500 disabled:opacity-45 disabled:cursor-not-allowed text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#1E293B] cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Generate Study Guide</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Unboxed Feature Overview Strip */}
      <div className="mt-10 pt-8 border-t border-slate-200/80 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div>
          <p className="font-mono text-xs text-[#4F46E5] dark:text-[#6366F1] font-medium">01</p>
          <h3 className="mt-1.5 font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Dynamic Topic Map
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Automatically detects 2 to 30+ chapters with timestamps, sub-points, and key terms.
          </p>
        </div>
        <div>
          <p className="font-mono text-xs text-[#4F46E5] dark:text-[#6366F1] font-medium">02</p>
          <h3 className="mt-1.5 font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Textbook Revision Notes
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            In-depth explanations, real-world examples, glossary, and quick-recall cheat sheets.
          </p>
        </div>
        <div>
          <p className="font-mono text-xs text-[#4F46E5] dark:text-[#6366F1] font-medium">03</p>
          <h3 className="mt-1.5 font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Flashcards &amp; AI Tutor
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Active-recall flip cards, personal margin highlights, and grounded doubt solving.
          </p>
        </div>
        <div>
          <p className="font-mono text-xs text-[#4F46E5] dark:text-[#6366F1] font-medium">04</p>
          <h3 className="mt-1.5 font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            3x Mastery Quiz System
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Regenerable 20-question rounds synced across devices until you complete 3 perfect sets.
          </p>
        </div>
      </div>
    </div>
  );
}
