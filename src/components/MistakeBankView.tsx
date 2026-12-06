import { BookOpenCheck, CheckCircle2, RotateCcw, Search, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { ExamPartType, MistakeItem } from '../types/study';
import { BIOLOGY_TOPICS, formatPartLabel } from '../utils/examParser';
import { QuestionMediaView } from './QuestionMediaView';

interface MistakeBankViewProps {
  mistakes: MistakeItem[];
  onToggleResolved: (mistakeId: string) => void;
  onDeleteMistake: (mistakeId: string) => void;
  onGoToExams: () => void;
}

export function MistakeBankView({
  mistakes,
  onToggleResolved,
  onDeleteMistake,
  onGoToExams,
}: MistakeBankViewProps) {
  const [statusFilter, setStatusFilter] = useState<'unresolved' | 'resolved' | 'all'>('unresolved');
  const [partFilter, setPartFilter] = useState<'all' | ExamPartType>('all');
  const [topicFilter, setTopicFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = mistakes.filter((m) => {
    if (statusFilter === 'unresolved' && m.resolved) return false;
    if (statusFilter === 'resolved' && !m.resolved) return false;
    if (partFilter !== 'all' && m.part !== partFilter) return false;
    if (topicFilter !== 'all' && m.topic !== topicFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        m.prompt.toLowerCase().includes(q) ||
        m.topic.toLowerCase().includes(q) ||
        m.examTitle.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const unresolvedCount = mistakes.filter((m) => !m.resolved).length;
  const resolvedCount = mistakes.filter((m) => m.resolved).length;

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-white dark:bg-[#211A1E] shadow-sm p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-[#1F2937] dark:text-[#FAF4F6]">
              Sổ tay lỗi sai
            </h2>
            <p className="mt-0.5 text-xs sm:text-sm text-[#6B7280] dark:text-[#B6A3AB]">
              Cần ôn lại: {unresolvedCount} câu · Đã khắc phục: {resolvedCount} câu
            </p>
          </div>

          {/* Status Segmented Tabs */}
          <div className="flex items-center gap-1 rounded-xl bg-[#FFF7FA] dark:bg-[#2A2026] p-1 border border-[#F7DCE8] dark:border-[#3C2D35]">
            {(
              [
                { id: 'unresolved', label: `Cần ôn (${unresolvedCount})` },
                { id: 'resolved', label: `Đã vững (${resolvedCount})` },
                { id: 'all', label: `Tất cả (${mistakes.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                  statusFilter === tab.id
                    ? 'bg-white dark:bg-[#211A1E] text-[#C94A7B] dark:text-[#F9A8D4] shadow-sm'
                    : 'text-[#6B7280] dark:text-[#B6A3AB]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Filter Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-2 border-t border-[#F7DCE8] dark:border-[#3C2D35]">
          <div className="sm:col-span-5 relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#9CA3AF]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Tìm kiếm trong sổ tay lỗi sai"
              placeholder="Tìm theo từ khóa câu hỏi hoặc tên đề..."
              className="w-full rounded-xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFFDFB] dark:bg-[#161215] pl-9 pr-3 py-2 text-xs text-[#374151] dark:text-[#E7DCE0]"
            />
          </div>

          <div className="sm:col-span-3">
            <select
              value={partFilter}
              onChange={(e) => setPartFilter(e.target.value as 'all' | ExamPartType)}
              aria-label="Lọc theo phần thi"
              className="w-full rounded-xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFFDFB] dark:bg-[#161215] px-3 py-2 text-xs text-[#374151] dark:text-[#E7DCE0]"
            >
              <option value="all">Tất cả các phần</option>
              <option value="part1">Phần I · Trắc nghiệm</option>
              <option value="part2">Phần II · Đúng/Sai</option>
              <option value="part3">Phần III · Trả lời ngắn</option>
            </select>
          </div>

          <div className="sm:col-span-4">
            <select
              value={topicFilter}
              onChange={(e) => setTopicFilter(e.target.value)}
              aria-label="Lọc theo chuyên đề Sinh học"
              className="w-full rounded-xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFFDFB] dark:bg-[#161215] px-3 py-2 text-xs text-[#374151] dark:text-[#E7DCE0]"
            >
              <option value="all">Tất cả chuyên đề</option>
              {BIOLOGY_TOPICS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Mistakes List */}
      {mistakes.length === 0 ? (
        <div className="rounded-2xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-white dark:bg-[#211A1E] p-10 text-center space-y-3">
          <BookOpenCheck className="mx-auto h-10 w-10 text-[#C94A7B] dark:text-[#F9A8D4]" />
          <h3 className="text-base font-bold text-[#1F2937] dark:text-[#FAF4F6]">
            Sổ tay lỗi sai hiện đang trống
          </h3>
          <p className="mx-auto max-w-md text-xs sm:text-sm text-[#6B7280] dark:text-[#B6A3AB]">
            Mỗi khi bạn nộp bài trong Phòng luyện đề, các câu trả lời sai hoặc chưa đạt điểm tối đa sẽ tự động được lưu tại đây để bạn ôn tập lại.
          </p>
          <button
            type="button"
            onClick={onGoToExams}
            className="mt-2 inline-flex items-center gap-2 rounded-xl bg-[#F9B4CD] dark:bg-[#F48FB1] px-5 py-2.5 text-xs font-semibold text-[#4D162C] dark:text-[#2B0D19] hover:bg-[#F59DBE] cursor-pointer"
          >
            Đi tới Phòng luyện đề
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-white dark:bg-[#211A1E] p-8 text-center text-sm text-[#6B7280] dark:text-[#B6A3AB]">
          Không có câu lỗi sai nào khớp với bộ lọc hiện tại.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="rounded-2xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-white dark:bg-[#211A1E] shadow-sm p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-medium text-[#6B7280] dark:text-[#B6A3AB]">
                  {formatPartLabel(item.part)} · Câu {item.questionNumber} · {item.topic} · {item.examTitle}
                </span>
                <span
                  className={`font-semibold ${
                    item.resolved
                      ? 'text-[#059669] dark:text-emerald-400'
                      : 'text-[#C94A7B] dark:text-[#F9A8D4]'
                  }`}
                >
                  {item.resolved ? 'Đã khắc phục' : `Cần ôn (${item.reviewCount} lần xem)`}
                </span>
              </div>

              {item.passage && (
                <p className="rounded-xl bg-[#FFF7FA] dark:bg-[#2A2026] p-3 text-xs leading-relaxed text-[#4B5563] dark:text-[#C5B3BA] whitespace-pre-line">
                  {item.passage}
                </p>
              )}

              <h3 className="text-sm sm:text-[15px] font-bold leading-relaxed text-[#1F2937] dark:text-[#FAF4F6]">
                {item.prompt}
              </h3>

              <QuestionMediaView tableData={item.tableData} images={item.images} compact />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl bg-[#FFF7FA] dark:bg-[#2A2026] border border-[#F7DCE8] dark:border-[#3C2D35] p-3">
                  <div className="font-semibold text-[#DC2626] dark:text-rose-400">
                    Lựa chọn trước đó của bạn
                  </div>
                  <p className="mt-1 text-[#374151] dark:text-[#E7DCE0]">
                    {item.userAnswerSummary}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F0FDF4] dark:bg-[#172820] border border-emerald-200 dark:border-emerald-900/50 p-3">
                  <div className="font-semibold text-[#059669] dark:text-emerald-400">
                    Đáp án đúng cần ghi nhớ
                  </div>
                  <p className="mt-1 text-[#374151] dark:text-[#E7DCE0]">
                    {item.correctAnswerSummary}
                  </p>
                </div>
              </div>

              <div className="text-xs leading-relaxed text-[#4B5563] dark:text-[#C5B3BA] whitespace-pre-line pt-2 border-t border-[#F7DCE8] dark:border-[#3C2D35]">
                <strong className="text-[#1F2937] dark:text-[#FAF4F6]">Giải thích: </strong>
                {item.explanation}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => onDeleteMistake(item.id)}
                  aria-label={`Xóa lỗi sai câu ${item.questionNumber}`}
                  className="inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold text-[#9CA3AF] hover:text-[#DC2626] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Xóa</span>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleResolved(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                    item.resolved
                      ? 'border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFF7FA] dark:bg-[#2A2026] text-[#374151] dark:text-[#E7DCE0]'
                      : 'bg-[#059669] text-white hover:bg-[#047857]'
                  }`}
                >
                  {item.resolved ? (
                    <>
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Đưa lại vào danh sách ôn</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Đánh dấu đã vững</span>
                    </>
                  )}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
