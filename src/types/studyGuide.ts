export interface TopicCard {
  order: number;
  timestamp: string;
  title: string;
  summary: string;
  subPoints: string[];
  keyTerms: string[];
}

export interface RevisionSection {
  heading: string;
  explanation: string;
  keyPoints: string[];
  example?: string;
  formulaOrCode?: string;
}

export interface DefinitionItem {
  term: string;
  definition: string;
  context?: string;
}

export interface RevisionNotes {
  executiveSummary: string;
  learningObjectives: string[];
  sections: RevisionSection[];
  definitions: DefinitionItem[];
  cheatSheet: string[];
  commonPitfalls: string[];
}

export type FlashcardStatus = 'unreviewed' | 'mastered' | 'review';

export interface FlashcardItem {
  id: string;
  front: string;
  back: string;
  topicRef: string;
  status: FlashcardStatus;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  topicRef?: string;
}

export type HighlightColor = 'amber' | 'indigo' | 'emerald' | 'rose';

export interface MarginNote {
  id: string;
  ownerId: string;
  guideId: string;
  sectionRef: string;
  highlightText?: string;
  highlightColor: HighlightColor;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface DoubtChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
}

export type SourceType = 'audio' | 'video' | 'transcript' | 'youtube';

export interface StudyGuide {
  id: string;
  ownerId?: string;
  title: string;
  subject: string;
  sourceType: SourceType;
  sourceLabel: string;
  sourceUrl?: string;
  durationOrLength: string;
  lectureContext: string;
  topics: TopicCard[];
  revisionNotes: RevisionNotes;
  flashcards: FlashcardItem[];
  quiz: QuizQuestion[];
  quizRound: number;
  perfectSetsCompleted: number;
  lastMasteredRound: number;
  masteredBadgeUnlocked: boolean;
  createdAt: string;
  updatedAt: string;
}
