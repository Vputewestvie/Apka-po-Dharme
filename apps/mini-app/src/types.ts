export type MiniAppScreen =
  | "today"
  | "pranayama"
  | "library"
  | "diary"
  | "statistics";

export type PracticeImage = {
  kind: "builtin" | "user";
  ref: string;
};

export type PracticeDto = {
  id: string;
  userId: string;
  title: string;
  description: string;
  category: string;
  defaultDurationMinutes: number;
  color: string;
  icon: string;
  image: PracticeImage;
  source: string;
  notes: string;
  archived: boolean;
};

export type ScheduledPracticeDto = {
  id: string;
  practiceId: string;
  plannedDate: string;
  plannedStartTime: string | null;
  plannedDurationMinutes: number;
  order: number;
  status: string;
  /** Набор (пул), из которого практика попала в план; null — добавлена отдельно. */
  practiceSetId?: string | null;
  /** Факт выполнения из practice_completions; null — практика ещё не завершена. */
  completion?: {
    result: string;
    actualDurationSeconds: number;
    completedAt: string;
  } | null;
};

/** Пул («утренний пул») — набор практик, добавляемых в план одним действием. */
export type PracticeSetItemDto = {
  id: string;
  practiceId: string;
};

export type PracticeSetDto = {
  id: string;
  title: string;
  items: PracticeSetItemDto[];
};

export type ScheduleDto = {
  id: string;
  userId: string;
  date: string;
  source: string;
  title: string;
  items: ScheduledPracticeDto[];
} | null;

export type DiaryEntryDto = {
  id: string;
  userId: string;
  // Обнуляются, когда практика или пункт расписания удалены; название
  // практики сохраняется в practiceTitle — записи дневника не теряются.
  practiceId: string | null;
  scheduledPracticeId: string | null;
  kind: "text" | "voice";
  createdAt: string;
  updatedAt: string;
  text: string;
  voiceFileId: string | null;
  transcription: string | null;
  practiceTitle: string;
};

export type StatisticsDto = {
  period: "today" | "week" | "month" | "year" | "all";
  totalMinutes: number;
  totalHours: number;
  completedCount: number;
  skippedCount: number;
  movedCount: number;
  completionPercent: number;
  streakDays: number;
  favoritePracticeIds: string[];
} | null;

export type DashboardData = {
  userId: string;
  date: string;
  source: "api" | "fallback";
  practices: PracticeDto[];
  practiceSets: PracticeSetDto[];
  schedule: ScheduleDto;
  diary: DiaryEntryDto[];
  statistics: StatisticsDto;
};
