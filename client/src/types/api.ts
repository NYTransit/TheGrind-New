// API Response Types for Type Safety
// Replaces unsafe 'as any' type assertions throughout the application

export interface ProgressResponse {
  levels?: {
    english?: { level: number; xp: number };
    math?: { level: number; xp: number };
  };
  streak?: number;
  predictiveScores?: {
    english: number;
    math: number;
    composite: number;
  };
}

export interface DailyDropResponse {
  id: string;
  itemsDone: number;
  completed: boolean;
  targetDate: string;
  section?: string;
  subskill?: string;
  level?: number;
}

export interface WeeklyDropsResponse {
  drops: DailyDropResponse[];
  totalCompleted: number;
  currentStreak: number;
}

export interface UserStatsResponse {
  totalAttempts: number;
  correctAttempts: number;
  averageTime: number;
  recentActivity: {
    date: string;
    completed: boolean;
    score?: number;
  }[];
}

export interface BaselineProgressResponse {
  english: {
    completed: boolean;
    baselineScore: number | null;
  };
  math: {
    completed: boolean;
    baselineScore: number | null;
  };
}

export interface DailyDropInfo {
  dropId: string;
  itemsTotal: number;
  itemsDone: number;
  completed: boolean;
  streakAfter?: number;
  xpAwarded?: number;
  accuracyPercent?: number;
  estimatedMinutes: number;
  mixBreakdown?: {
    growthAreas: number;
    currentLevel: number;
    levelMinus1: number;
  };
}

export interface DailyDropItem {
  item: {
    id: string;
    section: string;
    domain: string;
    subskill: string;
    levelTag: number;
    stemHtml: string;
    stemTex?: string;
    passageHtml?: string;
    choiceA: string;
    choiceB: string;
    choiceC: string;
    choiceD: string;
    correctChoice: string;
    explanationHtml?: string;
    expectedSeconds?: number;
    calculatorAllowed?: boolean;
  };
  orderIndex: number;
}

export interface SubmitResponse {
  correct: boolean;
  correctChoice: string;
  explanation?: string;
  xpEarned: number;
  speedBonus: number;
  timingBucket: string;
  isComplete?: boolean;
  nextQuestion?: DailyDropItem;
}

export interface ItemResponse {
  id: string;
  stemHtml: string;
  stemTex?: string;
  choiceA: string;
  choiceB: string;
  choiceC: string;
  choiceD: string;
  correctChoice: string;
  expectedSeconds: number;
  calculatorAllowed: boolean;
  track: string;
  level: number;
  subskill: string;
}

export interface PassageResponse {
  id: string;
  text: string;
  lengthType: string;
  readingBand?: number;
}

export interface QuestionWithPassageResponse {
  item: ItemResponse;
  passage?: PassageResponse;
}