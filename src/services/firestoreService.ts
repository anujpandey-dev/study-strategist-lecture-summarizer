import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  FlashcardItem,
  HighlightColor,
  MarginNote,
  QuizQuestion,
  StudyGuide,
} from '../types/studyGuide';

function timestampToIso(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string' && value) {
    return value;
  }
  return new Date().toISOString();
}

function sanitizeId(raw: string): string {
  const clean = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
  return clean || `id-${Date.now()}`;
}

const inFlightProfileSync = new Map<string, Promise<void>>();

async function syncUserProfileOnce(user: User, fallbackDisplayName?: string): Promise<void> {
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  const displayName = (
    fallbackDisplayName?.trim() ||
    user.displayName?.trim() ||
    user.email?.split('@')[0] ||
    'Student'
  ).slice(0, 120);
  const email = (user.email || '').trim().slice(0, 254);
  const photoURL = user.photoURL ? user.photoURL.slice(0, 500) : undefined;

  const updateExistingProfile = async (existing: Record<string, unknown>) => {
    const needsNameUpdate = Boolean(displayName) && existing.displayName !== displayName;
    const needsPhotoUpdate = Boolean(photoURL) && existing.photoURL !== photoURL;
    if (needsNameUpdate || needsPhotoUpdate) {
      const updatePayload: Record<string, unknown> = {
        displayName,
        updatedAt: serverTimestamp(),
      };
      if (photoURL) {
        updatePayload.photoURL = photoURL;
      }
      await updateDoc(userRef, updatePayload);
    }
  };

  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      const payload: Record<string, unknown> = {
        uid: user.uid,
        displayName,
        email,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (photoURL) {
        payload.photoURL = photoURL;
      }
      try {
        await setDoc(userRef, payload);
      } catch (createError) {
        // Recover cleanly if another tab/session created the profile doc simultaneously
        const retrySnap = await getDoc(userRef);
        if (retrySnap.exists()) {
          await updateExistingProfile(retrySnap.data() as Record<string, unknown>);
          return;
        }
        throw createError;
      }
    } else {
      await updateExistingProfile(snap.data() as Record<string, unknown>);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export function ensureUserProfile(user: User, fallbackDisplayName?: string): Promise<void> {
  const existingPromise = inFlightProfileSync.get(user.uid);
  if (existingPromise) {
    return existingPromise;
  }

  const syncPromise = syncUserProfileOnce(user, fallbackDisplayName).finally(() => {
    inFlightProfileSync.delete(user.uid);
  });
  inFlightProfileSync.set(user.uid, syncPromise);
  return syncPromise;
}

function mapDocToStudyGuide(raw: Record<string, unknown>, id: string): StudyGuide {
  const rev = (raw.revisionNotes && typeof raw.revisionNotes === 'object'
    ? raw.revisionNotes
    : {}) as Record<string, unknown>;

  return {
    id,
    ownerId: typeof raw.ownerId === 'string' ? raw.ownerId : undefined,
    title: typeof raw.title === 'string' ? raw.title : 'Untitled Study Guide',
    subject: typeof raw.subject === 'string' ? raw.subject : 'General Studies',
    sourceType: (raw.sourceType as StudyGuide['sourceType']) || 'transcript',
    sourceLabel: typeof raw.sourceLabel === 'string' ? raw.sourceLabel : 'Lecture',
    sourceUrl: typeof raw.sourceUrl === 'string' ? raw.sourceUrl : undefined,
    durationOrLength:
      typeof raw.durationOrLength === 'string' ? raw.durationOrLength : 'Study Guide',
    lectureContext: typeof raw.lectureContext === 'string' ? raw.lectureContext : '',
    topics: Array.isArray(raw.topics) ? (raw.topics as StudyGuide['topics']) : [],
    revisionNotes: {
      executiveSummary: typeof rev.executiveSummary === 'string' ? rev.executiveSummary : '',
      learningObjectives: Array.isArray(rev.learningObjectives)
        ? (rev.learningObjectives as string[])
        : [],
      sections: Array.isArray(rev.sections) ? (rev.sections as StudyGuide['revisionNotes']['sections']) : [],
      definitions: Array.isArray(rev.definitions)
        ? (rev.definitions as StudyGuide['revisionNotes']['definitions'])
        : [],
      cheatSheet: Array.isArray(rev.cheatSheet) ? (rev.cheatSheet as string[]) : [],
      commonPitfalls: Array.isArray(rev.commonPitfalls) ? (rev.commonPitfalls as string[]) : [],
    },
    flashcards: Array.isArray(raw.flashcards) ? (raw.flashcards as FlashcardItem[]) : [],
    quiz: Array.isArray(raw.quiz) ? (raw.quiz as QuizQuestion[]) : [],
    quizRound: typeof raw.quizRound === 'number' ? raw.quizRound : 1,
    perfectSetsCompleted:
      typeof raw.perfectSetsCompleted === 'number' ? raw.perfectSetsCompleted : 0,
    lastMasteredRound: typeof raw.lastMasteredRound === 'number' ? raw.lastMasteredRound : 0,
    masteredBadgeUnlocked: Boolean(raw.masteredBadgeUnlocked),
    createdAt: timestampToIso(raw.createdAt),
    updatedAt: timestampToIso(raw.updatedAt),
  };
}

export function subscribeUserStudyGuides(
  userId: string,
  onChange: (guides: StudyGuide[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `users/${userId}/studyGuides`;
  const q = query(
    collection(db, 'users', userId, 'studyGuides'),
    where('ownerId', '==', userId),
    limit(50)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const guides = snapshot.docs
        .map((docSnap) =>
          mapDocToStudyGuide(docSnap.data() as Record<string, unknown>, docSnap.id)
        )
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onChange(guides);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object' && !(value instanceof Timestamp)) {
    const cleaned: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (entry !== undefined) {
        cleaned[key] = stripUndefinedDeep(entry);
      }
    }
    return cleaned as T;
  }
  return value;
}

export async function saveNewStudyGuide(userId: string, guide: StudyGuide): Promise<StudyGuide> {
  const safeId = sanitizeId(guide.id);
  const path = `users/${userId}/studyGuides/${safeId}`;
  const docRef = doc(db, 'users', userId, 'studyGuides', safeId);

  const boundedTopics = stripUndefinedDeep(
    guide.topics.length > 0
      ? guide.topics.slice(0, 50)
      : [
          {
            order: 1,
            timestamp: '00:00',
            title: guide.title || 'Core Lecture Overview',
            summary: guide.revisionNotes?.executiveSummary || 'Summary of core lecture concepts.',
            subPoints: ['Key concepts extracted from the lecture.'],
            keyTerms: ['Core Concept'],
          },
        ]
  );
  const boundedFlashcards = stripUndefinedDeep(guide.flashcards.slice(0, 40));
  const boundedQuiz = stripUndefinedDeep(
    guide.quiz.length > 0
      ? guide.quiz.slice(0, 25)
      : [
          {
            id: 'q-1',
            question: 'Which statement best captures the main focus of this lecture?',
            options: [
              'Core concepts and foundational principles covered in the session.',
              'Unrelated historical trivia outside the lecture scope.',
              'None of the presented definitions apply.',
              'The lecture contained no structured concepts.',
            ],
            correctIndex: 0,
            explanation: 'Review the Topic Breakdown and Revision Notes for complete details.',
          },
        ]
  );
  const cleanedRevisionNotes = stripUndefinedDeep(guide.revisionNotes);

  const allowedSourceTypes: StudyGuide['sourceType'][] = [
    'audio',
    'video',
    'transcript',
    'youtube',
  ];
  const safeSourceType = allowedSourceTypes.includes(guide.sourceType)
    ? guide.sourceType
    : 'transcript';

  const payload: Record<string, unknown> = {
    id: safeId,
    ownerId: userId,
    title: guide.title.trim().slice(0, 240) || 'Untitled Lecture Study Guide',
    subject: guide.subject.trim().slice(0, 140) || 'General Studies',
    sourceType: safeSourceType,
    sourceLabel: guide.sourceLabel.trim().slice(0, 300) || 'Lecture',
    durationOrLength: guide.durationOrLength.trim().slice(0, 100) || 'Study Guide',
    lectureContext:
      (guide.lectureContext || guide.revisionNotes.executiveSummary || guide.title)
        .trim()
        .slice(0, 20000) || 'Lecture study guide',
    topics: boundedTopics,
    revisionNotes: cleanedRevisionNotes,
    flashcards: boundedFlashcards,
    quiz: boundedQuiz,
    quizRound: 1,
    perfectSetsCompleted: 0,
    lastMasteredRound: 0,
    masteredBadgeUnlocked: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (guide.sourceUrl) {
    payload.sourceUrl = guide.sourceUrl.slice(0, 500);
  }

  try {
    await setDoc(docRef, payload);
    return {
      ...guide,
      id: safeId,
      ownerId: userId,
      sourceType: safeSourceType,
      topics: boundedTopics,
      revisionNotes: cleanedRevisionNotes,
      flashcards: boundedFlashcards,
      quiz: boundedQuiz,
      quizRound: 1,
      perfectSetsCompleted: 0,
      lastMasteredRound: 0,
      masteredBadgeUnlocked: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteStudyGuide(userId: string, guideId: string): Promise<void> {
  const path = `users/${userId}/studyGuides/${guideId}`;
  try {
    // Delete any margin notes subcollection docs first (bounded cleanup)
    const notesSnap = await getDocs(
      query(
        collection(db, 'users', userId, 'studyGuides', guideId, 'marginNotes'),
        where('ownerId', '==', userId),
        limit(100)
      )
    );
    await Promise.all(notesSnap.docs.map((noteDoc) => deleteDoc(noteDoc.ref)));
    await deleteDoc(doc(db, 'users', userId, 'studyGuides', guideId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function updateGuideFlashcards(
  userId: string,
  guideId: string,
  flashcards: FlashcardItem[]
): Promise<void> {
  const path = `users/${userId}/studyGuides/${guideId}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'studyGuides', guideId), {
      flashcards: stripUndefinedDeep(flashcards.slice(0, 40)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateGuideQuizRound(
  userId: string,
  guideId: string,
  nextQuiz: QuizQuestion[],
  nextRound: number
): Promise<void> {
  const path = `users/${userId}/studyGuides/${guideId}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'studyGuides', guideId), {
      quiz: stripUndefinedDeep(nextQuiz.slice(0, 25)),
      quizRound: nextRound,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function recordGuidePerfectSet(
  userId: string,
  guideId: string,
  nextPerfectSets: number,
  currentQuizRound: number
): Promise<void> {
  const path = `users/${userId}/studyGuides/${guideId}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'studyGuides', guideId), {
      perfectSetsCompleted: nextPerfectSets,
      lastMasteredRound: currentQuizRound,
      masteredBadgeUnlocked: nextPerfectSets >= 3,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeMarginNotes(
  userId: string,
  guideId: string,
  onChange: (notes: MarginNote[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `users/${userId}/studyGuides/${guideId}/marginNotes`;
  const q = query(
    collection(db, 'users', userId, 'studyGuides', guideId, 'marginNotes'),
    where('ownerId', '==', userId),
    limit(100)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const notes: MarginNote[] = snapshot.docs
        .map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            ownerId: String(d.ownerId || userId),
            guideId: String(d.guideId || guideId),
            sectionRef: String(d.sectionRef || 'General Notes'),
            highlightText: typeof d.highlightText === 'string' ? d.highlightText : undefined,
            highlightColor: (d.highlightColor as HighlightColor) || 'amber',
            content: String(d.content || ''),
            createdAt: timestampToIso(d.createdAt),
            updatedAt: timestampToIso(d.updatedAt),
          };
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onChange(notes);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function createMarginNote(
  userId: string,
  guideId: string,
  input: {
    sectionRef: string;
    highlightText?: string;
    highlightColor: HighlightColor;
    content: string;
  }
): Promise<void> {
  const noteId = sanitizeId(`note-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
  const path = `users/${userId}/studyGuides/${guideId}/marginNotes/${noteId}`;

  const payload: Record<string, unknown> = {
    id: noteId,
    ownerId: userId,
    guideId,
    sectionRef: input.sectionRef.trim().slice(0, 140) || 'General Notes',
    highlightColor: input.highlightColor,
    content: input.content.trim().slice(0, 3000),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (input.highlightText && input.highlightText.trim()) {
    payload.highlightText = input.highlightText.trim().slice(0, 600);
  }

  try {
    await setDoc(doc(db, 'users', userId, 'studyGuides', guideId, 'marginNotes', noteId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteMarginNote(
  userId: string,
  guideId: string,
  noteId: string
): Promise<void> {
  const path = `users/${userId}/studyGuides/${guideId}/marginNotes/${noteId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'studyGuides', guideId, 'marginNotes', noteId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
