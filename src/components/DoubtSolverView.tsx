import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertCircle, Loader2, MessageSquareText, Send, Sparkles } from 'lucide-react';
import type { DoubtChatMessage, StudyGuide } from '../types/studyGuide';

interface DoubtSolverViewProps {
  guide: StudyGuide;
}

export function DoubtSolverView({ guide }: DoubtSolverViewProps) {
  const [messages, setMessages] = useState<DoubtChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending]);

  const starterPrompts = [
    guide.topics[0]
      ? `Explain "${guide.topics[0].title}" with a simple analogy.`
      : 'Summarize the core thesis of this lecture in 3 sentences.',
    'What are the top 5 exam questions likely to come from this lecture?',
    guide.revisionNotes.definitions[0]
      ? `Why is "${guide.revisionNotes.definitions[0].term}" important in practice?`
      : 'Clarify the most challenging concept covered in this lecture.',
  ];

  const sendQuestion = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || isSending) return;

    setErrorMessage(null);
    const userMsg: DoubtChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setIsSending(true);

    try {
      const response = await fetch('/api/chat/doubt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: guide.title,
          subject: guide.subject,
          lectureContext:
            guide.lectureContext || guide.revisionNotes.executiveSummary || guide.title,
          history: messages.slice(-8).map((m) => ({ role: m.role, text: m.text })),
          question: trimmed,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        answer?: string;
        error?: string;
      };

      if (!response.ok || !payload.answer) {
        throw new Error(payload.error || 'Could not get a response. Please try again.');
      }

      const assistantMsg: DoubtChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: payload.answer,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Unable to reach the doubt solver right now.'
      );
    } finally {
      setIsSending(false);
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void sendQuestion(input);
  };

  return (
    <div className="bg-white dark:bg-[#1E293B] border border-slate-200/90 dark:border-slate-700/80 rounded-xl overflow-hidden flex flex-col min-h-[500px] max-h-[680px] transition-colors duration-200">
      {/* Header */}
      <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-700/70 flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Ask About This Lecture
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Grounded strictly in &ldquo;{guide.title}&rdquo; for targeted exam clarification.
          </p>
        </div>
        {messages.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setMessages([]);
              setErrorMessage(null);
            }}
            className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer shrink-0"
          >
            Clear chat
          </button>
        )}
      </div>

      {/* Chat Stream */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
        {messages.length === 0 ? (
          <div className="py-6 sm:py-10 max-w-xl mx-auto text-center space-y-5">
            <div className="w-11 h-11 mx-auto rounded-xl bg-indigo-50 dark:bg-indigo-500/15 text-[#4F46E5] dark:text-[#6366F1] flex items-center justify-center">
              <MessageSquareText className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Stuck on a concept, formula, or edge case?
              </h3>
              <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                Ask any follow-up question and get an explanation grounded in this lecture.
              </p>
            </div>

            <div className="space-y-2 text-left">
              {starterPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void sendQuestion(prompt)}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-slate-50 dark:bg-[#0F172A]/80 hover:bg-indigo-50/70 dark:hover:bg-indigo-500/15 border border-slate-200/80 dark:border-slate-700 text-xs sm:text-sm text-slate-700 dark:text-slate-200 flex items-center gap-2.5 transition-colors cursor-pointer"
                >
                  <Sparkles
                    className="w-3.5 h-3.5 text-[#4F46E5] dark:text-[#6366F1] shrink-0"
                    aria-hidden="true"
                  />
                  <span>{prompt}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={msg.role === 'user' ? 'flex justify-end' : 'flex justify-start'}
              >
                <div
                  className={[
                    'max-w-[88%] sm:max-w-[78%] rounded-xl px-4 py-3 text-sm leading-relaxed',
                    msg.role === 'user'
                      ? 'bg-[#4F46E5] dark:bg-[#6366F1] text-white'
                      : 'bg-slate-50 dark:bg-[#0F172A]/80 border border-slate-200/80 dark:border-slate-700 text-slate-800 dark:text-slate-200',
                  ].join(' ')}
                >
                  <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                  <p
                    className={[
                      'mt-1.5 text-[11px] font-mono tabular-nums',
                      msg.role === 'user'
                        ? 'text-indigo-200'
                        : 'text-slate-400 dark:text-slate-500',
                    ].join(' ')}
                  >
                    {msg.role === 'user' ? 'You' : 'Study Tutor'} · {msg.timestamp}
                  </p>
                </div>
              </div>
            ))}

            {isSending && (
              <div className="flex justify-start">
                <div className="rounded-xl px-4 py-3 bg-slate-50 dark:bg-[#0F172A]/80 border border-slate-200/80 dark:border-slate-700 text-sm text-slate-500 dark:text-slate-400 inline-flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-[#4F46E5] dark:text-[#6366F1]" />
                  <span>Thinking through the lecture material...</span>
                </div>
              </div>
            )}
          </>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-500/40 text-rose-900 dark:text-rose-200 text-xs sm:text-sm flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div ref={endRef} />
      </div>

      {/* Composer */}
      <form
        onSubmit={handleSubmit}
        className="p-3 sm:p-4 border-t border-slate-100 dark:border-slate-700/70 bg-slate-50/70 dark:bg-[#0F172A]/50 flex items-center gap-2.5"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={isSending}
          placeholder="Ask a follow-up question about this lecture..."
          aria-label="Ask a follow-up question about this lecture"
          className="flex-1 h-11 px-3.5 rounded-lg bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#4F46E5] dark:focus:border-[#6366F1] focus:ring-2 focus:ring-indigo-500/20"
        />
        <button
          type="submit"
          disabled={isSending || !input.trim()}
          aria-label="Send question"
          className="h-11 px-4 rounded-lg bg-[#4F46E5] hover:bg-indigo-700 dark:bg-[#6366F1] dark:hover:bg-indigo-500 disabled:opacity-45 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors shrink-0 cursor-pointer"
        >
          <Send className="w-4 h-4" aria-hidden="true" />
          <span className="hidden sm:inline">Ask</span>
        </button>
      </form>
    </div>
  );
}
