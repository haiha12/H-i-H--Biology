import {
  CheckCircle2,
  Circle,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { PomodoroState, TodoCategory, TodoItem } from '../types/study';
import { formatSecondsAsClock, toLocalDateKey } from '../utils/roadmapUtils';
import { playGentleChime } from '../utils/sound';

interface TodoAndPomodoroProps {
  selectedDayNumber: number;
  todos: TodoItem[];
  pomodoro: PomodoroState;
  onAddTodo: (dayNumber: number, title: string, category: TodoCategory) => void;
  onToggleTodo: (todoId: string) => void;
  onDeleteTodo: (todoId: string) => void;
  onLogPomodoroMinutes: (dateKey: string, minutesToAdd: number) => void;
}

const CATEGORY_TABS: Array<{ id: TodoCategory; label: string }> = [
  { id: 'theory', label: 'Lý thuyết' },
  { id: 'practice', label: 'Bài tập/Thí nghiệm' },
  { id: 'mistakes', label: 'Ôn lỗi sai' },
];

export function TodoAndPomodoro({
  selectedDayNumber,
  todos,
  pomodoro,
  onAddTodo,
  onToggleTodo,
  onDeleteTodo,
  onLogPomodoroMinutes,
}: TodoAndPomodoroProps) {
  const [activeCategory, setActiveCategory] = useState<TodoCategory>('theory');
  const [newTodoTitle, setNewTodoTitle] = useState('');

  // Pomodoro state
  const [phase, setPhase] = useState<'focus' | 'break'>('focus');
  const [secondsLeft, setSecondsLeft] = useState(pomodoro.focusMinutes * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const todayKey = toLocalDateKey();
  const todayMinutes = pomodoro.dailyLog[todayKey] || 0;

  useEffect(() => {
    if (!isRunning) return;

    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          playGentleChime();
          if (phase === 'focus') {
            onLogPomodoroMinutes(todayKey, pomodoro.focusMinutes);
            setPhase('break');
            setStatusNotice(
              `Hoàn thành ${pomodoro.focusMinutes} phút tập trung! Nghỉ ngơi ${pomodoro.breakMinutes} phút nhé.`
            );
            setIsRunning(false);
            return pomodoro.breakMinutes * 60;
          } else {
            setPhase('focus');
            setStatusNotice('Hết giờ nghỉ, sẵn sàng cho phiên tập trung tiếp theo.');
            setIsRunning(false);
            return pomodoro.focusMinutes * 60;
          }
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [
    isRunning,
    phase,
    pomodoro.focusMinutes,
    pomodoro.breakMinutes,
    todayKey,
    onLogPomodoroMinutes,
  ]);

  const handleSwitchPhase = (nextPhase: 'focus' | 'break') => {
    setIsRunning(false);
    setPhase(nextPhase);
    setStatusNotice(null);
    setSecondsLeft(
      (nextPhase === 'focus' ? pomodoro.focusMinutes : pomodoro.breakMinutes) * 60
    );
  };

  const handleResetTimer = () => {
    setIsRunning(false);
    setStatusNotice(null);
    setSecondsLeft(
      (phase === 'focus' ? pomodoro.focusMinutes : pomodoro.breakMinutes) * 60
    );
  };

  const handleCreateTodo = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTodoTitle.trim();
    if (!trimmed) return;
    onAddTodo(selectedDayNumber, trimmed, activeCategory);
    setNewTodoTitle('');
  };

  const dayTodos = todos.filter((t) => t.dayNumber === selectedDayNumber);
  const visibleTodos = dayTodos.filter((t) => t.category === activeCategory);
  const completedCount = dayTodos.filter((t) => t.completed).length;

  const totalPhaseSeconds =
    (phase === 'focus' ? pomodoro.focusMinutes : pomodoro.breakMinutes) * 60;
  const elapsedPct = Math.round(
    ((totalPhaseSeconds - secondsLeft) / Math.max(1, totalPhaseSeconds)) * 100
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left: Categorized Daily To-Do List */}
      <section
        aria-label="Danh sách việc cần làm theo ngày"
        className="lg:col-span-7 rounded-2xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-white dark:bg-[#211A1E] shadow-sm p-5 sm:p-6 flex flex-col justify-between"
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[#1F2937] dark:text-[#FAF4F6]">
                Nhiệm vụ Ngày {selectedDayNumber}
              </h2>
              <p className="text-xs text-[#6B7280] dark:text-[#B6A3AB]">
                Đã xong {completedCount}/{dayTodos.length} đầu việc hôm nay
              </p>
            </div>

            {/* Interactive Category Tabs */}
            <div
              role="tablist"
              aria-label="Phân loại công việc"
              className="flex items-center gap-1 rounded-xl bg-[#FFF7FA] dark:bg-[#2A2026] p-1 border border-[#F7DCE8] dark:border-[#3C2D35]"
            >
              {CATEGORY_TABS.map((tab) => {
                const count = dayTodos.filter((t) => t.category === tab.id).length;
                const active = activeCategory === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveCategory(tab.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-[#211A1E] text-[#C94A7B] dark:text-[#F9A8D4] shadow-sm'
                        : 'text-[#6B7280] dark:text-[#B6A3AB] hover:text-[#1F2937] dark:hover:text-[#FAF4F6]'
                    }`}
                  >
                    {tab.label} ({count})
                  </button>
                );
              })}
            </div>
          </div>

          {/* Add Todo Form */}
          <form onSubmit={handleCreateTodo} className="flex gap-2">
            <label htmlFor="new-todo-input" className="sr-only">
              Thêm công việc mới cho mục {CATEGORY_TABS.find((t) => t.id === activeCategory)?.label}
            </label>
            <input
              id="new-todo-input"
              type="text"
              value={newTodoTitle}
              onChange={(e) => setNewTodoTitle(e.target.value)}
              placeholder={`Thêm việc (${CATEGORY_TABS.find((t) => t.id === activeCategory)?.label})...`}
              className="flex-1 rounded-xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFFDFB] dark:bg-[#161215] px-3.5 py-2.5 text-sm text-[#374151] dark:text-[#E7DCE0] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#E87CA6]/40"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#F9B4CD] dark:bg-[#F48FB1] px-4 py-2.5 text-sm font-semibold text-[#4D162C] dark:text-[#2B0D19] hover:bg-[#F59DBE] dark:hover:bg-[#F9A8D4] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Thêm</span>
            </button>
          </form>

          {/* Todo Items */}
          {visibleTodos.length === 0 ? (
            <div className="py-8 text-center text-sm text-[#6B7280] dark:text-[#B6A3AB] border-t border-[#F7DCE8] dark:border-[#3C2D35]">
              Chưa có đầu việc nào ở mục{' '}
              <span className="font-semibold text-[#374151] dark:text-[#E7DCE0]">
                {CATEGORY_TABS.find((t) => t.id === activeCategory)?.label}
              </span>
              . Hãy thêm nhiệm vụ cụ thể để bắt đầu.
            </div>
          ) : (
            <ul className="divide-y divide-[#F7DCE8] dark:divide-[#3C2D35] border-t border-[#F7DCE8] dark:border-[#3C2D35]">
              {visibleTodos.map((todo) => (
                <li
                  key={todo.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <button
                    type="button"
                    onClick={() => onToggleTodo(todo.id)}
                    className="flex flex-1 items-start gap-3 text-left cursor-pointer group"
                  >
                    {todo.completed ? (
                      <CheckCircle2 className="mt-0.5 h-5 w-5 text-[#059669] dark:text-emerald-400 shrink-0" />
                    ) : (
                      <Circle className="mt-0.5 h-5 w-5 text-[#D1D5DB] dark:text-[#6B7280] group-hover:text-[#E87CA6] shrink-0" />
                    )}
                    <span
                      className={`text-sm leading-snug ${
                        todo.completed
                          ? 'line-through text-[#9CA3AF] dark:text-[#6B7280]'
                          : 'text-[#374151] dark:text-[#E7DCE0]'
                      }`}
                    >
                      {todo.title}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteTodo(todo.id)}
                    aria-label={`Xóa công việc ${todo.title}`}
                    className="rounded-lg p-1.5 text-[#9CA3AF] hover:text-[#DC2626] hover:bg-[#FFF7FA] dark:hover:bg-[#2A2026] transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Right: Pomodoro 50/10 Timer */}
      <section
        aria-label="Đồng hồ tập trung Pomodoro"
        className="lg:col-span-5 rounded-2xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-white dark:bg-[#211A1E] shadow-sm p-5 sm:p-6 flex flex-col justify-between space-y-5"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-[#1F2937] dark:text-[#FAF4F6]">
              Pomodoro Tập Trung
            </h2>
            <p className="text-xs text-[#6B7280] dark:text-[#B6A3AB]">
              Chu kỳ 50 phút học · 10 phút nghỉ
            </p>
          </div>

          <div className="flex items-center gap-1 rounded-xl bg-[#FFF7FA] dark:bg-[#2A2026] p-1 border border-[#F7DCE8] dark:border-[#3C2D35]">
            <button
              type="button"
              onClick={() => handleSwitchPhase('focus')}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer transition-colors ${
                phase === 'focus'
                  ? 'bg-white dark:bg-[#211A1E] text-[#C94A7B] dark:text-[#F9A8D4] shadow-sm'
                  : 'text-[#6B7280] dark:text-[#B6A3AB]'
              }`}
            >
              Học 50p
            </button>
            <button
              type="button"
              onClick={() => handleSwitchPhase('break')}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer transition-colors ${
                phase === 'break'
                  ? 'bg-white dark:bg-[#211A1E] text-[#059669] dark:text-emerald-400 shadow-sm'
                  : 'text-[#6B7280] dark:text-[#B6A3AB]'
              }`}
            >
              Nghỉ 10p
            </button>
          </div>
        </div>

        <div className="py-4 text-center rounded-2xl bg-[#FFF7FA] dark:bg-[#2A2026] border border-[#F7DCE8] dark:border-[#3C2D35]">
          <div
            data-testid="pomodoro-clock"
            className="font-mono-tabular text-4xl sm:text-5xl font-bold tracking-tight text-[#1F2937] dark:text-[#FAF4F6]"
          >
            {formatSecondsAsClock(secondsLeft)}
          </div>
          <p className="mt-1.5 text-xs font-medium text-[#6B7280] dark:text-[#B6A3AB]">
            {phase === 'focus' ? 'Đang trong phiên ôn chuyên sâu' : 'Thư giãn mắt và uống nước'}
          </p>
          <div className="mx-auto mt-3 h-1.5 w-4/5 overflow-hidden rounded-full bg-[#FDEAF2] dark:bg-[#3D1F2E]">
            <div
              className="h-full rounded-full bg-[#F28BB2] dark:bg-[#F9A8D4] transition-all duration-300"
              style={{ width: `${elapsedPct}%` }}
            />
          </div>
        </div>

        {statusNotice && (
          <p className="text-xs font-medium text-[#059669] dark:text-emerald-400 text-center">
            {statusNotice}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsRunning((prev) => !prev)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#F9B4CD] dark:bg-[#F48FB1] px-4 py-2.5 text-sm font-semibold text-[#4D162C] dark:text-[#2B0D19] hover:bg-[#F59DBE] dark:hover:bg-[#F9A8D4] transition-colors cursor-pointer"
            >
              {isRunning ? (
                <>
                  <Pause className="h-4 w-4" />
                  <span>Tạm dừng</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  <span>Bắt đầu</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleResetTimer}
              aria-label="Đặt lại đồng hồ Pomodoro"
              className="inline-flex items-center justify-center rounded-xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFFDFB] dark:bg-[#161215] px-3 py-2.5 text-sm font-semibold text-[#374151] dark:text-[#E7DCE0] hover:bg-[#FFF7FA] dark:hover:bg-[#2A2026] transition-colors cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => onLogPomodoroMinutes(todayKey, 25)}
            className="text-xs font-semibold text-[#C94A7B] dark:text-[#F9A8D4] hover:underline cursor-pointer"
          >
            + Ghi nhận nhanh 25p
          </button>
        </div>

        <div className="pt-3 border-t border-[#F7DCE8] dark:border-[#3C2D35] flex items-center justify-between text-xs text-[#6B7280] dark:text-[#B6A3AB]">
          <span>Tổng thời gian tập trung hôm nay</span>
          <span
            data-testid="pomodoro-today-minutes"
            className="font-mono-tabular font-bold text-[#1F2937] dark:text-[#FAF4F6]"
          >
            {todayMinutes} phút
          </span>
        </div>
      </section>
    </div>
  );
}
