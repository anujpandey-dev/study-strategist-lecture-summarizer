import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
import { GoogleGenAI, ThinkingLevel, Type, type Schema } from '@google/genai';
import type { QuizQuestion, SourceType, StudyGuide } from './src/types/studyGuide.ts';
import { extractYouTubeVideoId, getCanonicalYouTubeUrl } from './src/utils/youtube.ts';

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-4-hydrogen';
const MAX_MEDIA_BYTES = 100 * 1024 * 1024; // 100 MB
const INLINE_DATA_LIMIT_BYTES = 15 * 1024 * 1024; // 15 MB

const ALLOWED_EXTENSIONS: Record<string, { mimeType: string; sourceType: 'audio' | 'video' }> = {
  '.mp3': { mimeType: 'audio/mpeg', sourceType: 'audio' },
  '.wav': { mimeType: 'audio/wav', sourceType: 'audio' },
  '.m4a': { mimeType: 'audio/mp4', sourceType: 'audio' },
  '.mp4': { mimeType: 'video/mp4', sourceType: 'video' },
};

const quizQuestionSchema: Schema = {
  type: Type.OBJECT,
  required: ['question', 'options', 'correctIndex', 'explanation', 'topicRef'],
  properties: {
    question: {
      type: Type.STRING,
      description: 'Clear, rigorous, unambiguous multiple-choice question testing conceptual mastery.',
    },
    options: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Exactly 4 distinct, plausible answer choices without letter prefixes (no "A." or "1.").',
    },
    correctIndex: {
      type: Type.INTEGER,
      description: 'Zero-based index (0, 1, 2, or 3) of the single correct option.',
    },
    explanation: {
      type: Type.STRING,
      description: 'Detailed 2-sentence explanation clarifying why the correct option is right and why distractors fail.',
    },
    topicRef: {
      type: Type.STRING,
      description: 'Short label of the lecture topic or concept this question tests.',
    },
  },
};

const studyGuideResponseSchema: Schema = {
  type: Type.OBJECT,
  required: [
    'title',
    'subject',
    'durationOrLength',
    'topics',
    'revisionNotes',
    'flashcards',
    'quiz',
  ],
  properties: {
    title: {
      type: Type.STRING,
      description: 'A clear, academic lecture title.',
    },
    subject: {
      type: Type.STRING,
      description: 'The academic discipline or course subject.',
    },
    durationOrLength: {
      type: Type.STRING,
      description: 'Estimated lecture duration (e.g., "52 min lecture") or reading length summary.',
    },
    topics: {
      type: Type.ARRAY,
      description:
        'Dynamically detect and extract EVERY distinct concept, chapter, or sub-topic covered in the lecture—ranging from 2 topics for a very brief clip up to 30+ topics for a full-length university lecture. Never artificially cap at 6 topics.',
      items: {
        type: Type.OBJECT,
        required: ['order', 'timestamp', 'title', 'summary', 'subPoints', 'keyTerms'],
        properties: {
          order: { type: Type.INTEGER, description: '1-based sequential order of the topic.' },
          timestamp: {
            type: Type.STRING,
            description:
              'Timestamp range when processing video/audio (e.g., "00:00 – 06:15") or section label if transcript without timestamps (e.g., "Section 1").',
          },
          title: { type: Type.STRING, description: 'Clear, descriptive topic or sub-topic heading.' },
          summary: {
            type: Type.STRING,
            description: '2 to 3 clear academic sentences explaining what this topic covers.',
          },
          subPoints: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '3 to 5 specific sub-points, mechanisms, or facts explained within this topic.',
          },
          keyTerms: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '2 to 6 key terminology tags introduced in this topic.',
          },
        },
      },
    },
    revisionNotes: {
      type: Type.OBJECT,
      required: [
        'executiveSummary',
        'learningObjectives',
        'sections',
        'definitions',
        'cheatSheet',
        'commonPitfalls',
      ],
      properties: {
        executiveSummary: {
          type: Type.STRING,
          description:
            'A rich, comprehensive 4 to 6 sentence executive overview synthesizing the lecture thesis, methodology, and big-picture significance.',
        },
        learningObjectives: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: '4 to 6 concrete exam learning objectives a student will master from this lecture.',
        },
        sections: {
          type: Type.ARRAY,
          description:
            'Comprehensive textbook-style section-by-section explanations covering the entire lecture in deep exam-ready detail (at least 4 to 10 thorough sections depending on lecture depth).',
          items: {
            type: Type.OBJECT,
            required: ['heading', 'explanation', 'keyPoints'],
            properties: {
              heading: { type: Type.STRING, description: 'Clear textbook section heading.' },
              explanation: {
                type: Type.STRING,
                description:
                  'Thorough multi-sentence explanation written like an authoritative university study textbook.',
              },
              keyPoints: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description:
                  '4 to 6 structured bulleted breakdowns (use "Term: explanation" formatting where helpful).',
              },
              example: {
                type: Type.STRING,
                description: 'Concrete real-world example, worked case, or illustration from the lecture.',
              },
              formulaOrCode: {
                type: Type.STRING,
                description:
                  'Relevant mathematical formula, equation, pseudocode, or syntax snippet if applicable (omit or empty string if not relevant).',
              },
            },
          },
        },
        definitions: {
          type: Type.ARRAY,
          description: '6 to 12 essential glossary terms and precise definitions.',
          items: {
            type: Type.OBJECT,
            required: ['term', 'definition', 'context'],
            properties: {
              term: { type: Type.STRING, description: 'Academic term being defined.' },
              definition: { type: Type.STRING, description: 'Crisp, exam-ready definition.' },
              context: {
                type: Type.STRING,
                description: 'Brief example or practical significance in the lecture.',
              },
            },
          },
        },
        cheatSheet: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: '6 to 10 high-yield rapid-recall facts, rules, or heuristics for last-minute exam review.',
        },
        commonPitfalls: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: '4 to 6 common student misconceptions, edge cases, or exam traps to avoid.',
        },
      },
    },
    flashcards: {
      type: Type.ARRAY,
      description: '10 to 16 active-recall flashcards covering core concepts, definitions, and applied scenarios.',
      items: {
        type: Type.OBJECT,
        required: ['front', 'back', 'topicRef'],
        properties: {
          front: {
            type: Type.STRING,
            description: 'Concise active-recall question or academic term on the front of the card.',
          },
          back: {
            type: Type.STRING,
            description: 'Clear, thorough answer on the back of the card.',
          },
          topicRef: {
            type: Type.STRING,
            description: 'Short label of the related lecture topic.',
          },
        },
      },
    },
    quiz: {
      type: Type.ARRAY,
      description:
        'EXACTLY 20 distinct, high-craft multiple-choice practice questions testing broad and deep mastery across the entire lecture.',
      items: quizQuestionSchema,
    },
  },
};

const regenerateQuizResponseSchema: Schema = {
  type: Type.OBJECT,
  required: ['quiz'],
  properties: {
    quiz: {
      type: Type.ARRAY,
      description:
        'EXACTLY 20 brand-new, non-repeating multiple-choice questions exploring fresh conceptual angles, applications, and edge cases.',
      items: quizQuestionSchema,
    },
  },
};

const SYSTEM_INSTRUCTION = `You are Study Strategist, an elite university professor and instructional designer.
Transform lecture videos, audio recordings, YouTube lectures, or transcripts into a comprehensive, textbook-grade, exam-ready study guide returned strictly as JSON matching the requested schema.

CRITICAL REQUIREMENTS:
1. DYNAMIC TOPIC EXTRACTION (NO ARTIFICIAL 6-TOPIC CAP): Detect and extract EVERY distinct concept, chapter, or sub-topic in the lecture—ranging dynamically from 2 topics for a short 2–4 minute clip up to 20–35 topics for a comprehensive full-length university lecture. Include accurate timestamp ranges for audio/video/YouTube inputs, 3–5 specific sub-points per topic, and key terms.
2. TEXTBOOK-DEPTH REVISION NOTES: Write thorough, deeply informative Revision Notes—NOT brief shallow bullets. Include Executive Overview, Learning Objectives, detailed Section-by-Section explanations with real-world examples and formulas/code where relevant, a comprehensive Key Definitions & Glossary, an Exam Quick-Recall Cheat Sheet, and Common Pitfalls.
3. FLASHCARDS: Generate 10 to 16 crisp active-recall flashcards spanning the lecture's core concepts and edge cases.
4. 20-QUESTION MASTERY QUIZ: Generate EXACTLY 20 distinct, non-repetitive multiple-choice questions with 4 plausible choices each (no "A." or "1." prefixes), accurate zero-based correctIndex (0–3), and clear 2-sentence explanations.`;

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('MISSING_API_KEY');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function stripCodeFences(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('```')) {
    return trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  }
  return trimmed;
}

function normalizeQuizList(rawQuiz: unknown, round = 1): QuizQuestion[] {
  const list = Array.isArray(rawQuiz) ? rawQuiz : [];
  return list.slice(0, 25).map((item, idx) => {
    const q = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const options = (Array.isArray(q.options) ? q.options : [])
      .filter((opt): opt is string => typeof opt === 'string' && opt.trim().length > 0)
      .map((opt) => opt.trim().replace(/^[A-D][.):]\s+/i, ''))
      .slice(0, 4);

    while (options.length < 4) {
      options.push(`Option ${options.length + 1}`);
    }

    const rawIndex =
      typeof q.correctIndex === 'number' && Number.isInteger(q.correctIndex) ? q.correctIndex : 0;
    const correctIndex = Math.max(0, Math.min(options.length - 1, rawIndex));

    return {
      id: `r${round}-q${idx + 1}-${crypto.randomBytes(3).toString('hex')}`,
      question:
        typeof q.question === 'string' && q.question.trim()
          ? q.question.trim()
          : `Question ${idx + 1}`,
      options,
      correctIndex,
      explanation:
        typeof q.explanation === 'string' && q.explanation.trim()
          ? q.explanation.trim()
          : 'Review the revision notes above for the underlying concept.',
      topicRef:
        typeof q.topicRef === 'string' && q.topicRef.trim() ? q.topicRef.trim() : undefined,
    };
  });
}

function buildLectureContext(guide: {
  title: string;
  subject: string;
  topics: StudyGuide['topics'];
  revisionNotes: StudyGuide['revisionNotes'];
  rawTranscriptExcerpt?: string;
}): string {
  const parts: string[] = [];
  parts.push(`Lecture: ${guide.title} (${guide.subject})`);
  parts.push(`Overview: ${guide.revisionNotes.executiveSummary}`);

  if (guide.topics.length > 0) {
    parts.push(
      'Topics:\n' +
        guide.topics
          .map(
            (t) =>
              `- [${t.timestamp}] ${t.title}: ${t.summary} ${
                t.subPoints.length ? `Sub-points: ${t.subPoints.join('; ')}` : ''
              }`
          )
          .join('\n')
    );
  }

  if (guide.revisionNotes.sections.length > 0) {
    parts.push(
      'Detailed Sections:\n' +
        guide.revisionNotes.sections
          .map(
            (s) =>
              `## ${s.heading}\n${s.explanation}\n${s.keyPoints.join(' | ')}${
                s.example ? `\nExample: ${s.example}` : ''
              }${s.formulaOrCode ? `\nFormula/Code: ${s.formulaOrCode}` : ''}`
          )
          .join('\n\n')
    );
  }

  if (guide.revisionNotes.definitions.length > 0) {
    parts.push(
      'Glossary:\n' +
        guide.revisionNotes.definitions
          .map((d) => `- ${d.term}: ${d.definition}`)
          .join('\n')
    );
  }

  if (guide.rawTranscriptExcerpt) {
    parts.push(`Source Excerpt:\n${guide.rawTranscriptExcerpt.slice(0, 4000)}`);
  }

  return parts.join('\n\n').slice(0, 18500);
}

function normalizeStudyGuide(
  rawJson: unknown,
  meta: {
    sourceType: SourceType;
    sourceLabel: string;
    sourceUrl?: string;
    fallbackTitle?: string;
    rawTranscriptExcerpt?: string;
  }
): StudyGuide {
  if (!rawJson || typeof rawJson !== 'object') {
    throw new Error('The AI returned an unexpected response format. Please try again.');
  }

  const data = rawJson as Record<string, unknown>;
  const rawTopics = Array.isArray(data.topics) ? data.topics : [];
  const topics = rawTopics.slice(0, 50).map((item, idx) => {
    const t = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const rawTerms = Array.isArray(t.keyTerms) ? t.keyTerms : [];
    const rawSubPoints = Array.isArray(t.subPoints) ? t.subPoints : [];
    return {
      order: typeof t.order === 'number' && Number.isFinite(t.order) ? t.order : idx + 1,
      timestamp:
        typeof t.timestamp === 'string' && t.timestamp.trim()
          ? t.timestamp.trim()
          : `Section ${idx + 1}`,
      title: typeof t.title === 'string' && t.title.trim() ? t.title.trim() : `Topic ${idx + 1}`,
      summary:
        typeof t.summary === 'string' && t.summary.trim()
          ? t.summary.trim()
          : 'Core lecture concept summary.',
      subPoints: rawSubPoints
        .filter((sp): sp is string => typeof sp === 'string' && sp.trim().length > 0)
        .map((sp) => sp.trim())
        .slice(0, 8),
      keyTerms: rawTerms
        .filter((term): term is string => typeof term === 'string' && term.trim().length > 0)
        .map((term) => term.trim())
        .slice(0, 8),
    };
  });

  const rawNotes = (data.revisionNotes && typeof data.revisionNotes === 'object'
    ? data.revisionNotes
    : {}) as Record<string, unknown>;

  const learningObjectives = (
    Array.isArray(rawNotes.learningObjectives) ? rawNotes.learningObjectives : []
  )
    .filter((o): o is string => typeof o === 'string' && o.trim().length > 0)
    .map((o) => o.trim())
    .slice(0, 8);

  const sections = (Array.isArray(rawNotes.sections) ? rawNotes.sections : [])
    .map((item) => {
      const s = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
      const kp = (Array.isArray(s.keyPoints) ? s.keyPoints : [])
        .filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
        .map((p) => p.trim())
        .slice(0, 10);
      return {
        heading: typeof s.heading === 'string' ? s.heading.trim() : '',
        explanation: typeof s.explanation === 'string' ? s.explanation.trim() : '',
        keyPoints: kp,
        ...(typeof s.example === 'string' && s.example.trim() ? { example: s.example.trim() } : {}),
        ...(typeof s.formulaOrCode === 'string' && s.formulaOrCode.trim()
          ? { formulaOrCode: s.formulaOrCode.trim() }
          : {}),
      };
    })
    .filter((s) => s.heading || s.explanation)
    .slice(0, 20);

  const definitions = (Array.isArray(rawNotes.definitions) ? rawNotes.definitions : [])
    .map((item) => {
      const d = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
      return {
        term: typeof d.term === 'string' ? d.term.trim() : '',
        definition: typeof d.definition === 'string' ? d.definition.trim() : '',
        ...(typeof d.context === 'string' && d.context.trim()
          ? { context: d.context.trim() }
          : {}),
      };
    })
    .filter((d) => d.term && d.definition)
    .slice(0, 20);

  const cheatSheet = (Array.isArray(rawNotes.cheatSheet) ? rawNotes.cheatSheet : [])
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .map((item) => item.trim())
    .slice(0, 12);

  const commonPitfalls = (Array.isArray(rawNotes.commonPitfalls) ? rawNotes.commonPitfalls : [])
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .map((item) => item.trim())
    .slice(0, 10);

  const rawFlashcards = Array.isArray(data.flashcards) ? data.flashcards : [];
  const flashcards = rawFlashcards
    .slice(0, 30)
    .map((item, idx) => {
      const f = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
      return {
        id: `fc-${idx + 1}-${crypto.randomBytes(3).toString('hex')}`,
        front: typeof f.front === 'string' ? f.front.trim() : '',
        back: typeof f.back === 'string' ? f.back.trim() : '',
        topicRef:
          typeof f.topicRef === 'string' && f.topicRef.trim() ? f.topicRef.trim() : 'Core Concept',
        status: 'unreviewed' as const,
      };
    })
    .filter((f) => f.front && f.back);

  const quiz = normalizeQuizList(data.quiz, 1);

  if (topics.length === 0 || quiz.length === 0) {
    throw new Error(
      'Could not extract enough lecture material to build a complete study guide. Please provide a longer recording, video, or transcript.'
    );
  }

  const title =
    (typeof data.title === 'string' && data.title.trim()) ||
    meta.fallbackTitle ||
    'Untitled Lecture Study Guide';
  const subject =
    typeof data.subject === 'string' && data.subject.trim()
      ? data.subject.trim()
      : 'General Studies';

  const revisionNotes: StudyGuide['revisionNotes'] = {
    executiveSummary:
      typeof rawNotes.executiveSummary === 'string' && rawNotes.executiveSummary.trim()
        ? rawNotes.executiveSummary.trim()
        : 'Comprehensive study guide generated from lecture content.',
    learningObjectives,
    sections,
    definitions,
    cheatSheet,
    commonPitfalls,
  };

  const lectureContext = buildLectureContext({
    title,
    subject,
    topics,
    revisionNotes,
    rawTranscriptExcerpt: meta.rawTranscriptExcerpt,
  });

  const nowIso = new Date().toISOString();

  return {
    id: crypto.randomUUID(),
    title,
    subject,
    sourceType: meta.sourceType,
    sourceLabel: meta.sourceLabel,
    ...(meta.sourceUrl ? { sourceUrl: meta.sourceUrl } : {}),
    durationOrLength:
      typeof data.durationOrLength === 'string' && data.durationOrLength.trim()
        ? data.durationOrLength.trim()
        : 'Study Guide',
    lectureContext,
    topics,
    revisionNotes,
    flashcards,
    quiz,
    quizRound: 1,
    perfectSetsCompleted: 0,
    lastMasteredRound: 0,
    masteredBadgeUnlocked: false,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      const msg = error instanceof Error ? error.message : String(error);
      const isTransient =
        msg.includes('503') ||
        msg.includes('500') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('ETIMEDOUT') ||
        msg.includes('fetch failed');
      if (!isTransient || attempt === maxRetries) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 1000 * Math.pow(2, attempt)));
    }
  }
  throw lastError;
}

function mapGeminiError(error: unknown): { status: number; message: string } {
  const raw = error instanceof Error ? error.message : String(error);

  if (raw === 'MISSING_API_KEY') {
    return {
      status: 500,
      message:
        'Gemini API key is not configured. Please verify GEMINI_API_KEY in the Settings > Secrets panel.',
    };
  }
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      message:
        'Unable to authenticate with Gemini API. Please check your API key in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message:
        'Gemini API rate limit or quota reached. Please wait a moment and try again, or check your billing quota in Settings > Secrets.',
    };
  }
  if (raw.includes('INVALID_ARGUMENT') || raw.includes('400')) {
    return {
      status: 400,
      message:
        'The uploaded media or input could not be processed. Please verify the file or URL is valid and try again.',
    };
  }
  return {
    status: 500,
    message: raw || 'An unexpected error occurred while generating the study guide.',
  };
}

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, os.tmpdir());
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `study-strategist-${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`);
    },
  }),
  limits: {
    fileSize: MAX_MEDIA_BYTES,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXTENSIONS[ext]) {
      cb(
        new Error(
          'Unsupported file format. Please upload an .mp3, .wav, .m4a, or .mp4 lecture file.'
        )
      );
      return;
    }
    cb(null, true);
  },
});

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.post('/api/summarize/text', async (req: Request, res: Response) => {
    try {
      const { transcript, title } = req.body as { transcript?: unknown; title?: unknown };

      if (typeof transcript !== 'string' || transcript.trim().length < 40) {
        res.status(400).json({
          error:
            'Please paste at least 40 characters of lecture transcript or notes so a comprehensive study guide can be generated.',
        });
        return;
      }

      if (transcript.length > 250_000) {
        res.status(400).json({
          error:
            'Transcript is too long (maximum 250,000 characters). Please split it into individual lecture sessions.',
        });
        return;
      }

      const trimmedTranscript = transcript.trim();
      const wordCount = trimmedTranscript.split(/\s+/).filter(Boolean).length;
      const customTitle = typeof title === 'string' && title.trim() ? title.trim() : undefined;

      const ai = createGeminiClient();
      const prompt = `${
        customTitle ? `Lecture Title Provided by Student: "${customTitle}"\n\n` : ''
      }Analyze the following lecture transcript/notes deeply and produce the complete structured study guide JSON:
- Dynamically extract EVERY distinct topic or sub-topic (from 2 for a short note up to 30+ for a long university lecture) with sub-points and key terms.
- Write thorough, textbook-grade Revision Notes with Executive Overview, Learning Objectives, Section-by-Section Explanations (with examples & formulas/code where relevant), Glossary, Exam Quick-Recall Cheat Sheet, and Common Pitfalls.
- Create 10 to 16 active-recall flashcards.
- Create EXACTLY 20 distinct multiple-choice practice questions with 4 options and explanations.

Transcript / Notes:
${trimmedTranscript}`;

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: prompt,
          config: {
            systemInstruction: SYSTEM_INSTRUCTION,
            responseMimeType: 'application/json',
            responseSchema: studyGuideResponseSchema,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        })
      );

      const rawText = response.text;
      if (!rawText) {
        throw new Error('Gemini returned an empty response. Please try again.');
      }

      const parsed = JSON.parse(stripCodeFences(rawText));
      const studyGuide = normalizeStudyGuide(parsed, {
        sourceType: 'transcript',
        sourceLabel: `Transcript (${wordCount.toLocaleString()} words)`,
        fallbackTitle: customTitle,
        rawTranscriptExcerpt: trimmedTranscript,
      });

      res.json({ studyGuide });
    } catch (error) {
      const { status, message } = mapGeminiError(error);
      res.status(status).json({ error: message });
    }
  });

  app.post(
    '/api/summarize/media',
    (req: Request, res: Response, next: NextFunction) => {
      upload.single('file')(req, res, (err: unknown) => {
        if (err instanceof multer.MulterError) {
          if (err.code === 'LIMIT_FILE_SIZE') {
            res.status(400).json({
              error:
                'File exceeds the 100 MB limit. Please compress the recording or upload an audio track (.mp3 or .m4a).',
            });
            return;
          }
          res.status(400).json({ error: err.message });
          return;
        }
        if (err instanceof Error) {
          res.status(400).json({ error: err.message });
          return;
        }
        next();
      });
    },
    async (req: Request, res: Response) => {
      const file = req.file;
      if (!file) {
        res
          .status(400)
          .json({ error: 'No audio or video file was received. Please select a lecture file.' });
        return;
      }

      const ext = path.extname(file.originalname).toLowerCase();
      const formatInfo = ALLOWED_EXTENSIONS[ext];
      if (!formatInfo) {
        await fs.unlink(file.path).catch(() => {});
        res.status(400).json({
          error: 'Unsupported file format. Please upload an .mp3, .wav, .m4a, or .mp4 file.',
        });
        return;
      }

      const customTitle =
        typeof req.body?.title === 'string' && req.body.title.trim()
          ? req.body.title.trim()
          : undefined;
      let uploadedRemoteName: string | undefined;

      try {
        const ai = createGeminiClient();
        const textPrompt = `${
          customTitle ? `Lecture Title Provided by Student: "${customTitle}"\n\n` : ''
        }Listen carefully to this recorded lecture and produce the complete structured study guide JSON:
- Dynamically detect and extract EVERY distinct topic and sub-topic with accurate timestamp ranges (from 2 for a short clip up to 30+ for a full lecture), detailed sub-points, and key terms.
- Produce in-depth, textbook-grade Revision Notes (Executive Overview, Learning Objectives, detailed Section-by-Section Explanations with real-world examples and formulas/code if applicable, Glossary, Exam Quick-Recall Cheat Sheet, and Common Pitfalls).
- Generate 10 to 16 active-recall flashcards.
- Generate EXACTLY 20 distinct multiple-choice practice questions with 4 options and explanations.`;

        let mediaPart: Record<string, unknown>;

        if (file.size <= INLINE_DATA_LIMIT_BYTES) {
          const buffer = await fs.readFile(file.path);
          mediaPart = {
            inlineData: {
              mimeType: formatInfo.mimeType,
              data: buffer.toString('base64'),
            },
          };
        } else {
          const uploaded = await ai.files.upload({
            file: file.path,
            config: {
              mimeType: formatInfo.mimeType,
              displayName: file.originalname,
            },
          });

          if (!uploaded.name) {
            throw new Error('Failed to upload lecture file for processing.');
          }
          uploadedRemoteName = uploaded.name;

          let fileState = uploaded;
          const startedAt = Date.now();
          while (fileState.state === 'PROCESSING') {
            if (Date.now() - startedAt > 90_000) {
              throw new Error(
                'Media processing timed out. Try a shorter clip or an audio-only .mp3/.m4a file.'
              );
            }
            await new Promise((resolve) => setTimeout(resolve, 2000));
            fileState = await ai.files.get({ name: uploadedRemoteName });
          }

          if (fileState.state === 'FAILED' || !fileState.uri) {
            throw new Error(
              'The uploaded media file could not be decoded. Please ensure the file is not corrupted.'
            );
          }

          mediaPart = {
            fileData: {
              fileUri: fileState.uri,
              mimeType: fileState.mimeType || formatInfo.mimeType,
            },
          };
        }

        const response = await withRetry(() =>
          ai.models.generateContent({
            model: MODEL_NAME,
            contents: {
              parts: [mediaPart, { text: textPrompt }],
            },
            config: {
              systemInstruction: SYSTEM_INSTRUCTION,
              responseMimeType: 'application/json',
              responseSchema: studyGuideResponseSchema,
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            },
          })
        );

        const rawText = response.text;
        if (!rawText) {
          throw new Error('Gemini returned an empty response. Please try again.');
        }

        const parsed = JSON.parse(stripCodeFences(rawText));
        const baseName = path.basename(file.originalname, ext).replace(/[_-]+/g, ' ').trim();
        const studyGuide = normalizeStudyGuide(parsed, {
          sourceType: formatInfo.sourceType,
          sourceLabel: `${file.originalname} (${formatFileSize(file.size)})`,
          fallbackTitle: customTitle || baseName || 'Lecture Recording',
        });

        res.json({ studyGuide });
      } catch (error) {
        const { status, message } = mapGeminiError(error);
        res.status(status).json({ error: message });
      } finally {
        await fs.unlink(file.path).catch(() => {});
        if (uploadedRemoteName) {
          try {
            const ai = createGeminiClient();
            await ai.files.delete({ name: uploadedRemoteName });
          } catch {
            // Best-effort cleanup
          }
        }
      }
    }
  );

  app.get('/api/youtube/preview', async (req: Request, res: Response) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    const videoId = extractYouTubeVideoId(rawUrl);
    if (!videoId) {
      res.status(400).json({ error: 'Please enter a valid youtube.com or youtu.be URL.' });
      return;
    }

    const canonicalUrl = getCanonicalYouTubeUrl(videoId);
    try {
      const oembedRes = await fetch(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(canonicalUrl)}&format=json`,
        { signal: AbortSignal.timeout(4500) }
      );

      if (oembedRes.status === 401 || oembedRes.status === 403 || oembedRes.status === 404) {
        res.status(404).json({
          videoId,
          canonicalUrl,
          unavailable: true,
          error:
            'This YouTube video appears to be private, unlisted, or unavailable. Only public YouTube lectures can be summarized.',
        });
        return;
      }

      if (!oembedRes.ok) {
        res.json({ videoId, canonicalUrl, title: null, authorName: null });
        return;
      }

      const data = (await oembedRes.json()) as {
        title?: string;
        author_name?: string;
        thumbnail_url?: string;
      };

      res.json({
        videoId,
        canonicalUrl,
        title: typeof data.title === 'string' ? data.title : null,
        authorName: typeof data.author_name === 'string' ? data.author_name : null,
        thumbnailUrl: typeof data.thumbnail_url === 'string' ? data.thumbnail_url : null,
      });
    } catch {
      res.json({ videoId, canonicalUrl, title: null, authorName: null });
    }
  });

  app.post('/api/summarize/youtube', async (req: Request, res: Response) => {
    try {
      const { url, title } = req.body as { url?: unknown; title?: unknown };
      if (typeof url !== 'string' || !url.trim()) {
        res.status(400).json({ error: 'Please paste a public YouTube lecture link.' });
        return;
      }

      const videoId = extractYouTubeVideoId(url);
      if (!videoId) {
        res.status(400).json({
          error: 'Invalid YouTube link. Please paste a full public youtube.com or youtu.be video URL.',
        });
        return;
      }

      const canonicalUrl = getCanonicalYouTubeUrl(videoId);
      const customTitle = typeof title === 'string' && title.trim() ? title.trim() : undefined;

      let detectedVideoTitle: string | undefined;
      try {
        const oembedRes = await fetch(
          `https://www.youtube.com/oembed?url=${encodeURIComponent(canonicalUrl)}&format=json`,
          { signal: AbortSignal.timeout(3500) }
        );
        if (oembedRes.status === 401 || oembedRes.status === 403 || oembedRes.status === 404) {
          res.status(400).json({
            error:
              'This YouTube video appears to be private, unlisted, or unavailable. Please provide a public YouTube lecture URL.',
          });
          return;
        }
        if (oembedRes.ok) {
          const meta = (await oembedRes.json()) as { title?: string };
          if (typeof meta.title === 'string' && meta.title.trim()) {
            detectedVideoTitle = meta.title.trim();
          }
        }
      } catch {
        // Proceed natively with Gemini even if oEmbed lookup times out
      }

      const ai = createGeminiClient();
      const effectiveTitle = customTitle || detectedVideoTitle;
      const textPrompt = `${
        effectiveTitle ? `Lecture Video Title: "${effectiveTitle}"\n\n` : ''
      }Watch and listen carefully to this public YouTube lecture video and produce the complete structured study guide JSON:
- Dynamically detect and extract EVERY distinct concept, chapter, or sub-topic covered in the video—ranging from 2 topics for a short video up to 30+ topics for a full university lecture—with accurate timestamp ranges, 3–5 sub-points, and key terms.
- Write comprehensive, textbook-grade Revision Notes (Executive Overview, Learning Objectives, Section-by-Section Explanations with real-world examples and formulas/code where applicable, Key Definitions & Glossary, Exam Quick-Recall Cheat Sheet, and Common Pitfalls).
- Generate 10 to 16 active-recall flashcards.
- Generate EXACTLY 20 distinct multiple-choice practice questions with 4 options and clear explanations.`;

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: {
            parts: [
              {
                fileData: {
                  fileUri: canonicalUrl,
                },
              },
              {
                text: textPrompt,
              },
            ],
          },
          config: {
            systemInstruction: SYSTEM_INSTRUCTION,
            responseMimeType: 'application/json',
            responseSchema: studyGuideResponseSchema,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        })
      );

      const rawText = response.text;
      if (!rawText) {
        throw new Error('Gemini returned an empty response for this video. Please try again.');
      }

      const parsed = JSON.parse(stripCodeFences(rawText));
      const studyGuide = normalizeStudyGuide(parsed, {
        sourceType: 'youtube',
        sourceLabel: detectedVideoTitle
          ? `YouTube · ${detectedVideoTitle}`
          : `YouTube (${videoId})`,
        sourceUrl: canonicalUrl,
        fallbackTitle: effectiveTitle || 'YouTube Lecture Study Guide',
      });

      res.json({ studyGuide });
    } catch (error) {
      const raw = error instanceof Error ? error.message : String(error);
      if (
        raw.includes('INVALID_ARGUMENT') ||
        raw.includes('NOT_FOUND') ||
        raw.includes('FAILED_PRECONDITION') ||
        /private|unlisted|unavailable|cannot access|youtube/i.test(raw)
      ) {
        res.status(400).json({
          error:
            'We could not access this YouTube video. Make sure the link is a public YouTube lecture—private, unlisted, age-restricted, or live-locked videos cannot be processed.',
        });
        return;
      }
      const { status, message } = mapGeminiError(error);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/quiz/regenerate', async (req: Request, res: Response) => {
    try {
      const { title, subject, lectureContext, previousQuestions, round } = req.body as {
        title?: unknown;
        subject?: unknown;
        lectureContext?: unknown;
        previousQuestions?: unknown;
        round?: unknown;
      };

      if (typeof lectureContext !== 'string' || lectureContext.trim().length < 30) {
        res.status(400).json({ error: 'Missing lecture context for quiz regeneration.' });
        return;
      }

      const nextRound = typeof round === 'number' && Number.isInteger(round) && round >= 2 ? round : 2;
      const prevList = Array.isArray(previousQuestions)
        ? previousQuestions
            .filter((q): q is string => typeof q === 'string' && q.trim().length > 0)
            .slice(-40)
        : [];

      const ai = createGeminiClient();
      const prompt = `Generate Round #${nextRound}: EXACTLY 20 brand-new, non-repeating multiple-choice questions for the lecture "${
        typeof title === 'string' ? title : 'University Lecture'
      }" (${typeof subject === 'string' ? subject : 'Academic Study'}).

Explore fresh conceptual angles, applied problem-solving scenarios, subtle edge cases, comparisons, and deeper synthesis that were NOT tested in earlier questions.

${
  prevList.length > 0
    ? `DO NOT repeat or rephrase any of these previously asked questions:\n${prevList
        .map((q, i) => `${i + 1}. ${q}`)
        .join('\n')}\n\n`
    : ''
}Grounded Lecture Content:
${lectureContext.slice(0, 18500)}`;

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: prompt,
          config: {
            systemInstruction:
              'You are an expert university exam writer. Output strictly valid JSON matching the schema with EXACTLY 20 fresh, non-repeating, unambiguous multiple-choice questions grounded strictly in the provided lecture material.',
            responseMimeType: 'application/json',
            responseSchema: regenerateQuizResponseSchema,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        })
      );

      const rawText = response.text;
      if (!rawText) {
        throw new Error('Could not generate new quiz questions. Please try again.');
      }

      const parsed = JSON.parse(stripCodeFences(rawText)) as { quiz?: unknown };
      const quiz = normalizeQuizList(parsed.quiz, nextRound);

      if (quiz.length === 0) {
        throw new Error('Failed to build a new 20-question set. Please try again.');
      }

      res.json({ quiz, round: nextRound });
    } catch (error) {
      const { status, message } = mapGeminiError(error);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/chat/doubt', async (req: Request, res: Response) => {
    try {
      const { title, subject, lectureContext, history, question } = req.body as {
        title?: unknown;
        subject?: unknown;
        lectureContext?: unknown;
        history?: unknown;
        question?: unknown;
      };

      if (typeof question !== 'string' || !question.trim()) {
        res.status(400).json({ error: 'Please enter a question about this lecture.' });
        return;
      }

      if (typeof lectureContext !== 'string' || lectureContext.trim().length < 20) {
        res.status(400).json({ error: 'Lecture context is unavailable for this study guide.' });
        return;
      }

      const trimmedQuestion = question.trim().slice(0, 1500);
      const chatHistory = Array.isArray(history)
        ? history
            .filter(
              (m): m is { role: string; text: string } =>
                Boolean(m) &&
                typeof m === 'object' &&
                typeof (m as { role?: unknown }).role === 'string' &&
                typeof (m as { text?: unknown }).text === 'string'
            )
            .slice(-10)
        : [];

      const conversationBlock =
        chatHistory.length > 0
          ? `Recent Conversation:\n${chatHistory
              .map((m) => `${m.role === 'user' ? 'Student' : 'Tutor'}: ${m.text.slice(0, 800)}`)
              .join('\n')}\n\n`
          : '';

      const ai = createGeminiClient();
      const response = await withRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: `${conversationBlock}Student Question: ${trimmedQuestion}`,
          config: {
            systemInstruction: `You are an encouraging, crystal-clear university teaching assistant answering doubts specifically about the lecture "${
              typeof title === 'string' ? title : 'this lecture'
            }" (${typeof subject === 'string' ? subject : 'Academic Subject'}).
Ground your answers strictly in the lecture content provided below. If the student asks something outside the lecture, briefly note that it wasn't directly covered in the lecture before offering helpful academic context. Keep answers clear, well-structured, concise, and easy to read on both mobile and desktop.

Lecture Material:
${lectureContext.slice(0, 18500)}`,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        })
      );

      const answer = response.text?.trim();
      if (!answer) {
        throw new Error('No response was generated. Please try asking again.');
      }

      res.json({ answer });
    } catch (error) {
      const { status, message } = mapGeminiError(error);
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Study Strategist server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
