import { ArrowRight, BookMarked, CalendarCheck2, FileSpreadsheet } from 'lucide-react';
import type {
  BusySlot,
  PomodoroState,
  QuoteItem,
  StudyDay,
  TodoCategory,
  TodoItem,
} from '../types/study';
import { evaluateDayWorkload } from '../utils/roadmapUtils';
import type { ActiveTab } from './Header';
import { MotivationBanner } from './MotivationBanner';
import { TodoAndPomodoro } from './TodoAndPomodoro';

interface OverviewDashboardProps {
  examDate: string;
  sprintStartDate: string;
  targetSchool: string;
  darkMode: boolean;
  roadmap: StudyDay[];
  busySlots: BusySlot[];
  quotes: QuoteItem[];
  activeQuoteId: string;
  selectedDayNumber: number;
  todos: TodoItem[];
  pomodoro: PomodoroState;
  examsCount: number;
  unresolvedMistakesCount: number;
  onChangeExamDate: (newDate: string) => void;
  onToggleDarkMode: () => void;
  onRotateQuote: () => void;
  onAddCustomQuote: (text: string, author: string) => void;
  onAddTodo: (dayNumber: number, title: string, category: TodoCategory) => void;
  onToggleTodo: (todoId: string) => void;
  onDeleteTodo: (todoId: string) => void;
  onLogPomodoroMinutes: (dateKey: string, minutesToAdd: number) => void;
  onSelectTab: (tab: ActiveTab) => void;
  onStartSampleExam: () => void;
}

export function OverviewDashboard({
  examDate,
  sprintStartDate,
  targetSchool,
  darkMode,
  roadmap,
  busySlots,
  quotes,
  activeQuoteId,
  selectedDayNumber,
  todos,
  pomodoro,
  examsCount,
  unresolvedMistakesCount,
  onChangeExamDate,
  onToggleDarkMode,
  onRotateQuote,
  onAddCustomQuote,
  onAddTodo,
  onToggleTodo,
  onDeleteTodo,
  onLogPomodoroMinutes,
  onSelectTab,
  onStartSampleExam,
}: OverviewDashboardProps) {
  const focusDay =
    roadmap.find((d) => d.dayNumber === selectedDayNumber) || roadmap[0];
  const workload = evaluateDayWorkload(focusDay, sprintStartDate, busySlots);

  return (
    <div className="space-y-6">
      <MotivationBanner
        examDate={examDate}
        targetSchool={targetSchool}
        darkMode={darkMode}
        roadmap={roadmap}
        quotes={quotes}
        activeQuoteId={activeQuoteId}
        onChangeExamDate={onChangeExamDate}
        onToggleDarkMode={onToggleDarkMode}
        onRotateQuote={onRotateQuote}
        onAddCustomQuote={onAddCustomQuote}
      />

      {/* Quick Action Strip & Today's Focus */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-white dark:bg-[#211A1E] shadow-sm p-5 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#C94A7B] dark:text-[#F9A8D4]">
              <CalendarCheck2 className="h-4 w-4" />
              <span>Trọng tâm Ngày {focusDay.dayNumber} · {workload.dateLabel}</span>
            </div>
            <h2 className="mt-1.5 text-base font-bold text-[#1F2937] dark:text-[#FAF4F6]">
              {focusDay.title}
            </h2>
            <p className="mt-1 text-xs text-[#6B7280] dark:text-[#B6A3AB]">
              {workload.isLightDay
                ? `Ngày ôn nhẹ / Củng cố (${workload.recommendedMinutes} phút)`
                : `Mục tiêu ${workload.recommendedMinutes} phút · ${focusDay.topics.slice(0, 2).join(', ')}`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSelectTab('roadmap')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C94A7B] dark:text-[#F9A8D4] hover:underline cursor-pointer"
          >
            <span>Xem toàn bộ lộ trình 30 ngày</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="rounded-2xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-white dark:bg-[#211A1E] shadow-sm p-5 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#C94A7B] dark:text-[#F9A8D4]">
              <FileSpreadsheet className="h-4 w-4" />
              <span>Phòng luyện đề GDPT 2018</span>
            </div>
            <h2 className="mt-1.5 text-base font-bold text-[#1F2937] dark:text-[#FAF4F6]">
              {examsCount} đề sẵn sàng trong kho
            </h2>
            <p className="mt-1 text-xs text-[#6B7280] dark:text-[#B6A3AB]">
              Tải lên file Word (.doc, .docx) hoặc PDF (.pdf) và thi thử 150 phút với bảng số liệu 2 cột.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onStartSampleExam}
              className="rounded-xl bg-[#F9B4CD] dark:bg-[#F48FB1] px-3.5 py-1.5 text-xs font-semibold text-[#4D162C] dark:text-[#2B0D19] hover:bg-[#F59DBE] cursor-pointer"
            >
              Thi thử đề mẫu ngay
            </button>
            <button
              type="button"
              onClick={() => onSelectTab('exams')}
              className="text-xs font-semibold text-[#374151] dark:text-[#E7DCE0] hover:underline cursor-pointer"
            >
              Nạp file đề
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-white dark:bg-[#211A1E] shadow-sm p-5 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#C94A7B] dark:text-[#F9A8D4]">
              <BookMarked className="h-4 w-4" />
              <span>Sổ tay lỗi sai</span>
            </div>
            <h2 className="mt-1.5 text-base font-bold text-[#1F2937] dark:text-[#FAF4F6]">
              {unresolvedMistakesCount} câu cần rà soát
            </h2>
            <p className="mt-1 text-xs text-[#6B7280] dark:text-[#B6A3AB]">
              Tự động lưu mọi câu làm sai sau khi nộp bài để ôn chắc trước ngày thi tỉnh.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSelectTab('mistakes')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C94A7B] dark:text-[#F9A8D4] hover:underline cursor-pointer"
          >
            <span>Mở Sổ tay lỗi sai</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </section>

      <TodoAndPomodoro
        selectedDayNumber={selectedDayNumber}
        todos={todos}
        pomodoro={pomodoro}
        onAddTodo={onAddTodo}
        onToggleTodo={onToggleTodo}
        onDeleteTodo={onDeleteTodo}
        onLogPomodoroMinutes={onLogPomodoroMinutes}
      />
    </div>
  );
}
