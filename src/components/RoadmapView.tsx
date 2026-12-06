import {
  CalendarClock,
  Check,
  Clock,
  Coffee,
  Edit3,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { WEEK_META } from '../data/seedData';
import type {
  BusyPeriod,
  BusySlot,
  StudyDay,
  StudyStatus,
  WeekdayIndex,
  WeekFocusId,
} from '../types/study';
import {
  BUSY_PERIOD_LABELS,
  evaluateDayWorkload,
  WEEKDAY_LABELS,
} from '../utils/roadmapUtils';

interface RoadmapViewProps {
  roadmap: StudyDay[];
  sprintStartDate: string;
  busySlots: BusySlot[];
  selectedDayNumber: number;
  onSelectDayForTodo: (dayNumber: number) => void;
  onUpdateDay: (dayNumber: number, patch: Partial<StudyDay>) => void;
  onAddBusySlot: (weekday: WeekdayIndex, period: BusyPeriod, label: string) => void;
  onRemoveBusySlot: (slotId: string) => void;
}

const STATUS_META: Record<
  StudyStatus,
  { label: string; textClass: string; surfaceClass: string }
> = {
  not_started: {
    label: 'Chưa học',
    textClass: 'text-[#6B7280] dark:text-[#B6A3AB]',
    surfaceClass: 'bg-white dark:bg-[#211A1E] border-[#F7DCE8] dark:border-[#3C2D35]',
  },
  in_progress: {
    label: 'Đang ôn',
    textClass: 'text-[#B45309] dark:text-amber-300',
    surfaceClass: 'bg-[#FFFBEB] dark:bg-[#2A2218] border-amber-200 dark:border-amber-900/50',
  },
  completed: {
    label: 'Hoàn thành',
    textClass: 'text-[#059669] dark:text-emerald-400',
    surfaceClass: 'bg-[#F0FDF4] dark:bg-[#172820] border-emerald-200 dark:border-emerald-900/50',
  },
};

export function RoadmapView({
  roadmap,
  sprintStartDate,
  busySlots,
  selectedDayNumber,
  onSelectDayForTodo,
  onUpdateDay,
  onAddBusySlot,
  onRemoveBusySlot,
}: RoadmapViewProps) {
  const [activeWeek, setActiveWeek] = useState<'all' | WeekFocusId>('all');
  const [editingDay, setEditingDay] = useState<StudyDay | null>(null);
  const [showBusyConfig, setShowBusyConfig] = useState(false);

  // Busy slot form
  const [newWeekday, setNewWeekday] = useState<WeekdayIndex>(3);
  const [newPeriod, setNewPeriod] = useState<BusyPeriod>('evening');
  const [newBusyLabel, setNewBusyLabel] = useState('');

  // Day edit modal local state
  const [editTitle, setEditTitle] = useState('');
  const [editTopicsText, setEditTopicsText] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editMinutes, setEditMinutes] = useState(150);
  const [editStatus, setEditStatus] = useState<StudyStatus>('not_started');
  const [editManualLight, setEditManualLight] = useState(false);

  const openDayEditor = (day: StudyDay) => {
    setEditingDay(day);
    setEditTitle(day.title);
    setEditTopicsText(day.topics.join(', '));
    setEditNotes(day.notes);
    setEditMinutes(day.targetMinutes);
    setEditStatus(day.status);
    setEditManualLight(Boolean(day.manualLightMode));
  };

  const handleSaveDay = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDay) return;
    const topics = editTopicsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    onUpdateDay(editingDay.dayNumber, {
      title: editTitle.trim() || editingDay.title,
      topics,
      notes: editNotes.trim(),
      targetMinutes: Math.max(20, Number(editMinutes) || 90),
      status: editStatus,
      manualLightMode: editManualLight,
    });
    setEditingDay(null);
  };

  const handleCreateBusySlot = (e: React.FormEvent) => {
    e.preventDefault();
    const defaultLabel = `${BUSY_PERIOD_LABELS[newPeriod]} ${WEEKDAY_LABELS[newWeekday]}`;
    onAddBusySlot(newWeekday, newPeriod, newBusyLabel.trim() || defaultLabel);
    setNewBusyLabel('');
  };

  const weekIds: WeekFocusId[] =
    activeWeek === 'all' ? [1, 2, 3, 4] : [activeWeek];

  return (
    <div className="space-y-6">
      {/* Top Controls & Smart Busy Allocation */}
      <section className="rounded-2xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-white dark:bg-[#211A1E] shadow-sm p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-[#1F2937] dark:text-[#FAF4F6]">
              Lộ trình 30 ngày nước rút
            </h2>
            <p className="mt-0.5 text-xs sm:text-sm text-[#6B7280] dark:text-[#B6A3AB]">
              Click từng ngày để chỉnh sửa nội dung, cập nhật trạng thái hoặc chọn làm ngày thực hành To-Do.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowBusyConfig((prev) => !prev)}
            className="inline-flex items-center gap-2 rounded-xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFF7FA] dark:bg-[#2A2026] px-4 py-2 text-xs font-semibold text-[#C94A7B] dark:text-[#F9A8D4] hover:bg-[#FDEAF2] dark:hover:bg-[#3D1F2E] transition-colors cursor-pointer"
          >
            <CalendarClock className="h-4 w-4" />
            <span>Phân bổ lịch bận ({busySlots.length} khung giờ)</span>
          </button>
        </div>

        {/* Week Filter Segmented Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#F7DCE8] dark:border-[#3C2D35]">
          <button
            type="button"
            onClick={() => setActiveWeek('all')}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              activeWeek === 'all'
                ? 'bg-[#F9B4CD] dark:bg-[#F48FB1] text-[#4D162C] dark:text-[#2B0D19]'
                : 'bg-[#FFF7FA] dark:bg-[#2A2026] text-[#374151] dark:text-[#E7DCE0] hover:bg-[#FDEAF2] dark:hover:bg-[#3D1F2E]'
            }`}
          >
            Tất cả 4 tuần
          </button>
          {([1, 2, 3, 4] as WeekFocusId[]).map((wId) => (
            <button
              key={wId}
              type="button"
              onClick={() => setActiveWeek(wId)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                activeWeek === wId
                  ? 'bg-[#F9B4CD] dark:bg-[#F48FB1] text-[#4D162C] dark:text-[#2B0D19]'
                  : 'bg-[#FFF7FA] dark:bg-[#2A2026] text-[#374151] dark:text-[#E7DCE0] hover:bg-[#FDEAF2] dark:hover:bg-[#3D1F2E]'
              }`}
            >
              Tuần {wId}
            </button>
          ))}
        </div>

        {/* Smart Busy Schedule Configurator */}
        {showBusyConfig && (
          <div className="rounded-2xl bg-[#FFF7FA] dark:bg-[#2A2026] border border-[#F7DCE8] dark:border-[#3C2D35] p-4 sm:p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#1F2937] dark:text-[#FAF4F6]">
                  Lịch bận cố định trong tuần (Tự động chuyển sang “Ôn nhẹ / Củng cố”)
                </h3>
                <p className="text-xs text-[#6B7280] dark:text-[#B6A3AB]">
                  Các ngày trùng với lịch học thêm hoặc việc riêng sẽ được giảm tải mục tiêu xuống tối đa 75 phút để tránh quá tải.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBusyConfig(false)}
                aria-label="Đóng bảng cấu hình lịch bận"
                className="p-1 text-[#6B7280] hover:text-[#1F2937] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {busySlots.map((slot) => (
                <div
                  key={slot.id}
                  className="flex items-center justify-between gap-2 rounded-xl bg-white dark:bg-[#211A1E] border border-[#F7DCE8] dark:border-[#3C2D35] px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-[#1F2937] dark:text-[#FAF4F6] truncate">
                      {WEEKDAY_LABELS[slot.weekday]} · {BUSY_PERIOD_LABELS[slot.period]}
                    </div>
                    <div className="text-[#6B7280] dark:text-[#B6A3AB] truncate">
                      {slot.label}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveBusySlot(slot.id)}
                    aria-label={`Xóa lịch bận ${slot.label}`}
                    className="p-1 text-[#9CA3AF] hover:text-[#DC2626] cursor-pointer shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleCreateBusySlot}
              className="flex flex-wrap items-end gap-2.5 pt-2 border-t border-[#F7DCE8] dark:border-[#3C2D35]"
            >
              <div>
                <label htmlFor="busy-weekday" className="block text-xs font-medium text-[#374151] dark:text-[#E7DCE0] mb-1">
                  Thứ trong tuần
                </label>
                <select
                  id="busy-weekday"
                  value={newWeekday}
                  onChange={(e) => setNewWeekday(Number(e.target.value) as WeekdayIndex)}
                  className="rounded-xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-white dark:bg-[#211A1E] px-3 py-2 text-xs text-[#374151] dark:text-[#E7DCE0]"
                >
                  {([1, 2, 3, 4, 5, 6, 0] as WeekdayIndex[]).map((wd) => (
                    <option key={wd} value={wd}>
                      {WEEKDAY_LABELS[wd]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="busy-period" className="block text-xs font-medium text-[#374151] dark:text-[#E7DCE0] mb-1">
                  Khung giờ
                </label>
                <select
                  id="busy-period"
                  value={newPeriod}
                  onChange={(e) => setNewPeriod(e.target.value as BusyPeriod)}
                  className="rounded-xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-white dark:bg-[#211A1E] px-3 py-2 text-xs text-[#374151] dark:text-[#E7DCE0]"
                >
                  {(Object.keys(BUSY_PERIOD_LABELS) as BusyPeriod[]).map((p) => (
                    <option key={p} value={p}>
                      {BUSY_PERIOD_LABELS[p]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex-1 min-w-[180px]">
                <label htmlFor="busy-label" className="block text-xs font-medium text-[#374151] dark:text-[#E7DCE0] mb-1">
                  Ghi chú lịch bận
                </label>
                <input
                  id="busy-label"
                  type="text"
                  value={newBusyLabel}
                  onChange={(e) => setNewBusyLabel(e.target.value)}
                  placeholder="Ví dụ: Học thêm Toán / Thực hành đội tuyển"
                  className="w-full rounded-xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-white dark:bg-[#211A1E] px-3 py-2 text-xs text-[#374151] dark:text-[#E7DCE0]"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#F9B4CD] dark:bg-[#F48FB1] px-4 py-2 text-xs font-semibold text-[#4D162C] dark:text-[#2B0D19] hover:bg-[#F59DBE] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Thêm lịch bận</span>
              </button>
            </form>
          </div>
        )}
      </section>

      {/* Weekly Roadmaps */}
      {weekIds.map((wId) => {
        const meta = WEEK_META[wId];
        const daysInWeek = roadmap.filter((d) => d.week === wId);
        const doneCount = daysInWeek.filter((d) => d.status === 'completed').length;

        return (
          <section key={wId} className="space-y-3.5">
            <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-[#1F2937] dark:text-[#FAF4F6]">
                  {meta.title}
                </h3>
                <p className="text-xs text-[#6B7280] dark:text-[#B6A3AB]">
                  {meta.daysRange} · {meta.subtitle}
                </p>
              </div>
              <span className="text-xs font-semibold font-mono-tabular text-[#C94A7B] dark:text-[#F9A8D4]">
                Hoàn thành {doneCount}/{daysInWeek.length} ngày
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {daysInWeek.map((day) => {
                const workload = evaluateDayWorkload(day, sprintStartDate, busySlots);
                const statusInfo = STATUS_META[day.status];
                const isSelectedToday = selectedDayNumber === day.dayNumber;

                return (
                  <article
                    key={day.dayNumber}
                    className={`rounded-2xl border p-4 shadow-sm flex flex-col justify-between gap-3 transition-colors ${statusInfo.surfaceClass} ${
                      isSelectedToday ? 'ring-2 ring-[#F28BB2]/70 dark:ring-[#F9A8D4]/50' : ''
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-[#1F2937] dark:text-[#FAF4F6]">
                          Ngày {day.dayNumber} · {workload.dateLabel}
                        </span>
                        <span className={`font-semibold ${statusInfo.textClass}`}>
                          {statusInfo.label}
                        </span>
                      </div>

                      <h4 className="text-sm font-bold leading-snug text-[#1F2937] dark:text-[#FAF4F6]">
                        {day.title}
                      </h4>

                      <p className="text-xs leading-relaxed text-[#6B7280] dark:text-[#B6A3AB]">
                        {day.topics.join(' · ')}
                      </p>

                      {workload.isLightDay && (
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#C94A7B] dark:text-[#F9A8D4]">
                          <Coffee className="h-3.5 w-3.5 shrink-0" />
                          <span>
                            Ngày ôn nhẹ / Củng cố ({workload.recommendedMinutes}p)
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="pt-3 border-t border-[#F7DCE8] dark:border-[#3C2D35] flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1 text-xs font-mono-tabular text-[#6B7280] dark:text-[#B6A3AB]">
                        <Clock className="h-3.5 w-3.5" />
                        <span>{workload.recommendedMinutes} phút</span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            const nextStatus: StudyStatus =
                              day.status === 'not_started'
                                ? 'in_progress'
                                : day.status === 'in_progress'
                                  ? 'completed'
                                  : 'not_started';
                            onUpdateDay(day.dayNumber, { status: nextStatus });
                          }}
                          aria-label={`Đổi trạng thái Ngày ${day.dayNumber}`}
                          title="Đổi nhanh trạng thái"
                          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-[#374151] dark:text-[#E7DCE0] hover:bg-[#FDEAF2] dark:hover:bg-[#3D1F2E] cursor-pointer"
                        >
                          <Check className="h-3.5 w-3.5 text-[#059669] dark:text-emerald-400" />
                          <span>Đánh dấu</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => openDayEditor(day)}
                          aria-label={`Chỉnh sửa Ngày ${day.dayNumber}`}
                          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-[#C94A7B] dark:text-[#F9A8D4] hover:bg-[#FDEAF2] dark:hover:bg-[#3D1F2E] cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>Sửa</span>
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectDayForTodo(day.dayNumber)}
                      className={`w-full rounded-xl py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                        isSelectedToday
                          ? 'bg-[#F9B4CD] dark:bg-[#F48FB1] text-[#4D162C] dark:text-[#2B0D19]'
                          : 'bg-[#FFF7FA] dark:bg-[#2A2026] text-[#374151] dark:text-[#E7DCE0] hover:bg-[#FDEAF2] dark:hover:bg-[#3D1F2E]'
                      }`}
                    >
                      {isSelectedToday ? 'Đang chọn làm mục tiêu hôm nay' : 'Chọn làm To-Do ngày này'}
                    </button>
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}

      {/* Day Detail & Edit Modal */}
      {editingDay && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="day-editor-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
        >
          <div className="w-full max-w-lg rounded-2xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-white dark:bg-[#211A1E] p-6 shadow-lg space-y-4">
            <div className="flex items-center justify-between">
              <h3
                id="day-editor-title"
                className="text-lg font-bold text-[#1F2937] dark:text-[#FAF4F6]"
              >
                Chi tiết Ngày {editingDay.dayNumber}
              </h3>
              <button
                type="button"
                onClick={() => setEditingDay(null)}
                aria-label="Đóng hộp thoại chỉnh sửa ngày"
                className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#FFF7FA] dark:hover:bg-[#2A2026] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveDay} className="space-y-4">
              <div>
                <label htmlFor="edit-day-title" className="block text-xs font-semibold text-[#374151] dark:text-[#E7DCE0] mb-1">
                  Chủ đề trọng tâm
                </label>
                <input
                  id="edit-day-title"
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full rounded-xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFFDFB] dark:bg-[#161215] px-3.5 py-2 text-sm text-[#374151] dark:text-[#E7DCE0]"
                />
              </div>

              <div>
                <label htmlFor="edit-day-topics" className="block text-xs font-semibold text-[#374151] dark:text-[#E7DCE0] mb-1">
                  Các mảng kiến thức (ngăn cách bằng dấu phẩy)
                </label>
                <input
                  id="edit-day-topics"
                  type="text"
                  value={editTopicsText}
                  onChange={(e) => setEditTopicsText(e.target.value)}
                  className="w-full rounded-xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFFDFB] dark:bg-[#161215] px-3.5 py-2 text-sm text-[#374151] dark:text-[#E7DCE0]"
                />
              </div>

              <div>
                <label htmlFor="edit-day-notes" className="block text-xs font-semibold text-[#374151] dark:text-[#E7DCE0] mb-1">
                  Ghi chú chuyên sâu & Lưu ý bẫy đề
                </label>
                <textarea
                  id="edit-day-notes"
                  rows={3}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full rounded-xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFFDFB] dark:bg-[#161215] px-3.5 py-2 text-sm text-[#374151] dark:text-[#E7DCE0]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="edit-day-status" className="block text-xs font-semibold text-[#374151] dark:text-[#E7DCE0] mb-1">
                    Trạng thái
                  </label>
                  <select
                    id="edit-day-status"
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as StudyStatus)}
                    className="w-full rounded-xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFFDFB] dark:bg-[#161215] px-3 py-2 text-sm text-[#374151] dark:text-[#E7DCE0]"
                  >
                    <option value="not_started">Chưa học</option>
                    <option value="in_progress">Đang ôn</option>
                    <option value="completed">Hoàn thành</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="edit-day-minutes" className="block text-xs font-semibold text-[#374151] dark:text-[#E7DCE0] mb-1">
                    Thời lượng mục tiêu (phút)
                  </label>
                  <input
                    id="edit-day-minutes"
                    type="number"
                    min={20}
                    max={480}
                    value={editMinutes}
                    onChange={(e) => setEditMinutes(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFFDFB] dark:bg-[#161215] px-3 py-2 text-sm font-mono-tabular text-[#374151] dark:text-[#E7DCE0]"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-xs font-medium text-[#374151] dark:text-[#E7DCE0] cursor-pointer">
                <input
                  type="checkbox"
                  checked={editManualLight}
                  onChange={(e) => setEditManualLight(e.target.checked)}
                  className="h-4 w-4 accent-[#E87CA6] rounded"
                />
                <span>Đánh dấu thủ công là “Ngày ôn nhẹ / Củng cố”</span>
              </label>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#F7DCE8] dark:border-[#3C2D35]">
                <button
                  type="button"
                  onClick={() => setEditingDay(null)}
                  className="rounded-xl px-4 py-2 text-sm font-semibold text-[#6B7280] hover:bg-[#FFF7FA] dark:hover:bg-[#2A2026] cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#F9B4CD] dark:bg-[#F48FB1] px-5 py-2 text-sm font-semibold text-[#4D162C] dark:text-[#2B0D19] hover:bg-[#F59DBE] cursor-pointer"
                >
                  Lưu thay đổi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
