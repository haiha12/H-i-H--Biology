import type {
  AppDataState,
  BusyPeriod,
  BusySlot,
  StudyDay,
  WeekdayIndex,
} from '../types/study';

export const WEEKDAY_LABELS: Record<WeekdayIndex, string> = {
  0: 'Chủ nhật',
  1: 'Thứ 2',
  2: 'Thứ 3',
  3: 'Thứ 4',
  4: 'Thứ 5',
  5: 'Thứ 6',
  6: 'Thứ 7',
};

export const BUSY_PERIOD_LABELS: Record<BusyPeriod, string> = {
  morning: 'Buổi sáng',
  afternoon: 'Buổi chiều',
  evening: 'Buổi tối',
  all_day: 'Cả ngày',
};

export function toLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysToDateKey(dateKey: string, offsetDays: number): Date {
  const [y, m, d] = dateKey.split('-').map((v) => Number.parseInt(v, 10));
  const base = new Date(y, (m || 1) - 1, d || 1, 8, 0, 0, 0);
  base.setDate(base.getDate() + offsetDays);
  return base;
}

export function formatVietnameseDate(date: Date): string {
  const weekday = WEEKDAY_LABELS[date.getDay() as WeekdayIndex];
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${weekday}, ${day}/${month}`;
}

export interface DayWorkloadInfo {
  date: Date;
  dateLabel: string;
  weekday: WeekdayIndex;
  isLightDay: boolean;
  busyMatches: BusySlot[];
  recommendedMinutes: number;
}

export function evaluateDayWorkload(
  day: StudyDay,
  sprintStartDate: string,
  busySlots: BusySlot[]
): DayWorkloadInfo {
  const date = addDaysToDateKey(sprintStartDate, day.dateOffset);
  const weekday = date.getDay() as WeekdayIndex;
  const busyMatches = busySlots.filter((slot) => slot.weekday === weekday);
  const isLightDay = Boolean(day.manualLightMode) || busyMatches.length > 0;
  const recommendedMinutes = isLightDay
    ? Math.min(day.targetMinutes, 75)
    : day.targetMinutes;

  return {
    date,
    dateLabel: formatVietnameseDate(date),
    weekday,
    isLightDay,
    busyMatches,
    recommendedMinutes,
  };
}

export interface CountdownSnapshot {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isPast: boolean;
  completedDaysCount: number;
  sprintProgressPercent: number;
  elapsedSprintDays: number;
}

export function computeCountdown(
  examDateKey: string,
  roadmap: StudyDay[],
  nowMs: number = Date.now()
): CountdownSnapshot {
  const [y, m, d] = examDateKey.split('-').map((v) => Number.parseInt(v, 10));
  const targetMs = new Date(y, (m || 1) - 1, d || 1, 7, 30, 0, 0).getTime();
  const diff = targetMs - nowMs;

  const completedDaysCount = roadmap.filter((item) => item.status === 'completed').length;
  const sprintProgressPercent = Math.min(
    100,
    Math.round((completedDaysCount / Math.max(1, roadmap.length)) * 100)
  );

  if (diff <= 0) {
    return {
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      isPast: true,
      completedDaysCount,
      sprintProgressPercent,
      elapsedSprintDays: 30,
    };
  }

  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const elapsedSprintDays = Math.max(1, Math.min(30, 30 - days));

  return {
    days,
    hours,
    minutes,
    seconds,
    isPast: false,
    completedDaysCount,
    sprintProgressPercent,
    elapsedSprintDays,
  };
}

export function formatSecondsAsClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;

  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function validateBackupPayload(rawJson: string): {
  ok: true;
  data: AppDataState;
} | {
  ok: false;
  error: string;
} {
  try {
    const parsed = JSON.parse(rawJson) as Partial<AppDataState>;
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'Tệp JSON không hợp lệ.' };
    }
    if (!parsed.settings || !Array.isArray(parsed.roadmap) || !Array.isArray(parsed.exams)) {
      return {
        ok: false,
        error: 'Tệp sao lưu thiếu cấu trúc lộ trình hoặc ngân hàng đề của BioSprint 30.',
      };
    }
    return { ok: true, data: parsed as AppDataState };
  } catch {
    return { ok: false, error: 'Không thể giải mã tệp JSON. Vui lòng kiểm tra lại tệp sao lưu.' };
  }
}
