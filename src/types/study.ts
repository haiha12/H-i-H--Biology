export type StudyStatus = 'not_started' | 'in_progress' | 'completed';

export type TodoCategory = 'theory' | 'practice' | 'mistakes';

export type ExamPartType = 'part1' | 'part2' | 'part3';

export type WeekFocusId = 1 | 2 | 3 | 4;

export type WeekdayIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = Chủ nhật, 1 = Thứ 2 ... 6 = Thứ 7

export type BusyPeriod = 'morning' | 'afternoon' | 'evening' | 'all_day';

export interface BusySlot {
  id: string;
  weekday: WeekdayIndex;
  period: BusyPeriod;
  label: string;
}

export interface StudyDay {
  dayNumber: number; // 1..30
  week: WeekFocusId;
  dateOffset: number; // 0..29 from sprint start date
  title: string;
  topics: string[];
  notes: string;
  targetMinutes: number;
  status: StudyStatus;
  manualLightMode?: boolean;
}

export interface TodoItem {
  id: string;
  dayNumber: number;
  title: string;
  category: TodoCategory;
  completed: boolean;
  createdAt: string;
}

export interface PomodoroState {
  mode: 'focus' | 'break';
  focusMinutes: number;
  breakMinutes: number;
  dailyLog: Record<string, number>; // YYYY-MM-DD -> total focus minutes
}

export interface QuestionTableData {
  headers: string[];
  rows: string[][];
}

export interface ExtractedFileImage {
  id: string;
  dataUrl: string;
  label: string;
  sourceFileName?: string;
  suggestedPart?: ExamPartType;
  suggestedQuestionNumber?: number;
  docOrder: number;
}

export interface Part1Question {
  id: string;
  part: 'part1';
  number: number;
  topic: string;
  prompt: string;
  passage?: string;
  tableData?: QuestionTableData;
  images?: string[];
  options: {
    A: string;
    B: string;
    C: string;
    D: string;
  };
  correctAnswer: 'A' | 'B' | 'C' | 'D';
  explanation: string;
}

export interface Part2Statement {
  key: 'a' | 'b' | 'c' | 'd';
  text: string;
  isTrue: boolean;
}

export interface Part2Question {
  id: string;
  part: 'part2';
  number: number;
  topic: string;
  prompt: string;
  passage?: string;
  tableData?: QuestionTableData;
  images?: string[];
  statements: Part2Statement[];
  explanation: string;
}

export interface Part3Question {
  id: string;
  part: 'part3';
  number: number;
  topic: string;
  prompt: string;
  passage?: string;
  tableData?: QuestionTableData;
  images?: string[];
  expectedAnswer: string;
  gradingGuide: string;
  maxPoints: number;
}

export type ExamQuestion = Part1Question | Part2Question | Part3Question;

export interface Exam {
  id: string;
  title: string;
  sourceName: string;
  yearOrTag: string;
  durationMinutes: number;
  createdAt: string;
  isSample?: boolean;
  part1: Part1Question[];
  part2: Part2Question[];
  part3: Part3Question[];
}

export interface UserExamAnswers {
  part1: Record<string, 'A' | 'B' | 'C' | 'D' | undefined>;
  part2: Record<string, Partial<Record<'a' | 'b' | 'c' | 'd', boolean>>>;
  part3: Record<string, string>;
  part3SelfScores?: Record<string, number>; // optional user adjustment after review
}

export interface ExamScoreBreakdown {
  part1Correct: number;
  part1Total: number;
  part1Score: number;
  part2CorrectStatements: number;
  part2TotalQuestions: number;
  part2Score: number;
  part3Score: number;
  part3MaxScore: number;
  totalScore: number;
  maxTotalScore: number;
}

export interface ExamAttempt {
  id: string;
  examId: string;
  examTitle: string;
  submittedAt: string;
  elapsedSeconds: number;
  answers: UserExamAnswers;
  breakdown: ExamScoreBreakdown;
}

export interface MistakeItem {
  id: string;
  examId: string;
  examTitle: string;
  part: ExamPartType;
  questionNumber: number;
  topic: string;
  prompt: string;
  passage?: string;
  tableData?: QuestionTableData;
  images?: string[];
  userAnswerSummary: string;
  correctAnswerSummary: string;
  explanation: string;
  createdAt: string;
  resolved: boolean;
  reviewCount: number;
}

export interface QuoteItem {
  id: string;
  text: string;
  author: string;
  isCustom?: boolean;
}

export interface AppSettings {
  examDate: string; // YYYY-MM-DD
  sprintStartDate: string; // YYYY-MM-DD
  targetSchool: string;
  darkMode: boolean;
}

export interface AppDataState {
  version: number;
  settings: AppSettings;
  quotes: QuoteItem[];
  activeQuoteId: string;
  roadmap: StudyDay[];
  busySlots: BusySlot[];
  todos: TodoItem[];
  pomodoro: PomodoroState;
  exams: Exam[];
  attempts: ExamAttempt[];
  mistakes: MistakeItem[];
}
