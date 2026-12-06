import { Calendar, Moon, Plus, RefreshCw, Sun, Target } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { QuoteItem, StudyDay } from '../types/study';
import { computeCountdown } from '../utils/roadmapUtils';

interface MotivationBannerProps {
  examDate: string;
  targetSchool: string;
  darkMode: boolean;
  roadmap: StudyDay[];
  quotes: QuoteItem[];
  activeQuoteId: string;
  onChangeExamDate: (newDate: string) => void;
  onToggleDarkMode: () => void;
  onRotateQuote: () => void;
  onAddCustomQuote: (text: string, author: string) => void;
}

export function MotivationBanner({
  examDate,
  targetSchool,
  darkMode,
  roadmap,
  quotes,
  activeQuoteId,
  onChangeExamDate,
  onToggleDarkMode,
  onRotateQuote,
  onAddCustomQuote,
}: MotivationBannerProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [addingQuote, setAddingQuote] = useState(false);
  const [customText, setCustomText] = useState('');
  const [customAuthor, setCustomAuthor] = useState('Mục tiêu của tôi');

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const countdown = computeCountdown(examDate, roadmap, nowMs);
  const activeQuote =
    quotes.find((q) => q.id === activeQuoteId) || quotes[0];

  const handleQuoteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customText.trim();
    if (!trimmed) return;
    onAddCustomQuote(trimmed, customAuthor.trim() || 'Mục tiêu cá nhân');
    setCustomText('');
    setAddingQuote(false);
  };

  return (
    <section
      aria-label="Đếm ngược ngày thi và động lực học tập"
      className="rounded-2xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-white dark:bg-[#211A1E] shadow-sm p-5 sm:p-7"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* Left: Countdown & 30-day progress */}
        <div className="lg:col-span-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-[#6B7280] dark:text-[#B6A3AB]">
                Kỳ thi HSG Sinh học 12 Phú Thọ · GDPT 2018
              </p>
              <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[#1F2937] dark:text-[#FAF4F6] text-balance">
                Chặng nước rút 30 ngày
              </h1>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleDarkMode}
                aria-label={darkMode ? 'Chuyển sang giao diện sáng' : 'Chuyển sang chế độ ban đêm'}
                className="inline-flex items-center gap-2 rounded-xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFF7FA] dark:bg-[#2A2026] px-3 py-2 text-xs font-semibold text-[#374151] dark:text-[#E7DCE0] hover:bg-[#FDEAF2] dark:hover:bg-[#3D1F2E] transition-colors cursor-pointer"
              >
                {darkMode ? (
                  <>
                    <Sun className="h-4 w-4 text-amber-400" />
                    <span>Chế độ sáng</span>
                  </>
                ) : (
                  <>
                    <Moon className="h-4 w-4 text-[#C94A7B]" />
                    <span>Học khuya</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Live Countdown Numbers */}
          <div className="grid grid-cols-4 gap-3 py-4 border-y border-[#F7DCE8] dark:border-[#3C2D35]">
            <div>
              <div
                data-testid="countdown-days"
                className="font-mono-tabular text-2xl sm:text-3xl font-bold text-[#C94A7B] dark:text-[#F9A8D4]"
              >
                {String(countdown.days).padStart(2, '0')}
              </div>
              <div className="mt-0.5 text-xs font-medium text-[#6B7280] dark:text-[#B6A3AB]">
                Ngày còn lại
              </div>
            </div>
            <div>
              <div className="font-mono-tabular text-2xl sm:text-3xl font-bold text-[#1F2937] dark:text-[#FAF4F6]">
                {String(countdown.hours).padStart(2, '0')}
              </div>
              <div className="mt-0.5 text-xs font-medium text-[#6B7280] dark:text-[#B6A3AB]">
                Giờ
              </div>
            </div>
            <div>
              <div className="font-mono-tabular text-2xl sm:text-3xl font-bold text-[#1F2937] dark:text-[#FAF4F6]">
                {String(countdown.minutes).padStart(2, '0')}
              </div>
              <div className="mt-0.5 text-xs font-medium text-[#6B7280] dark:text-[#B6A3AB]">
                Phút
              </div>
            </div>
            <div>
              <div className="font-mono-tabular text-2xl sm:text-3xl font-bold text-[#1F2937] dark:text-[#FAF4F6]">
                {String(countdown.seconds).padStart(2, '0')}
              </div>
              <div className="mt-0.5 text-xs font-medium text-[#6B7280] dark:text-[#B6A3AB]">
                Giây
              </div>
            </div>
          </div>

          {/* 30-day progress bar + date selector */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#374151] dark:text-[#E7DCE0]">
                Tiến độ hoàn thành lộ trình: {countdown.completedDaysCount}/{roadmap.length} ngày ({countdown.sprintProgressPercent}%)
              </span>
              <div className="flex items-center gap-2 text-[#6B7280] dark:text-[#B6A3AB]">
                <Calendar className="h-3.5 w-3.5 text-[#C94A7B] dark:text-[#F9A8D4]" />
                <label htmlFor="exam-date-input" className="font-medium">
                  Ngày thi:
                </label>
                <input
                  id="exam-date-input"
                  type="date"
                  value={examDate}
                  onChange={(e) => {
                    if (e.target.value) onChangeExamDate(e.target.value);
                  }}
                  className="rounded-lg border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFFDFB] dark:bg-[#161215] px-2 py-1 text-xs font-mono-tabular text-[#374151] dark:text-[#E7DCE0] focus:outline-none focus:ring-2 focus:ring-[#E87CA6]/40"
                />
              </div>
            </div>

            <div
              role="progressbar"
              aria-valuenow={countdown.sprintProgressPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Tiến độ lộ trình 30 ngày"
              className="h-2.5 w-full overflow-hidden rounded-full bg-[#FDEAF2] dark:bg-[#3D1F2E]"
            >
              <div
                className="h-full rounded-full bg-[#F28BB2] dark:bg-[#F9A8D4] transition-all duration-300"
                style={{ width: `${Math.max(3, countdown.sprintProgressPercent)}%` }}
              />
            </div>

            <div className="flex items-center gap-2 text-xs text-[#6B7280] dark:text-[#B6A3AB]">
              <Target className="h-3.5 w-3.5 text-[#C94A7B] dark:text-[#F9A8D4] shrink-0" />
              <span>Mục tiêu xét tuyển: {targetSchool}</span>
            </div>
          </div>
        </div>

        {/* Right: Daily Quote & Personal Reminder */}
        <div className="lg:col-span-5 flex flex-col justify-between rounded-2xl bg-[#FFF7FA] dark:bg-[#2A2026] border border-[#F7DCE8] dark:border-[#3C2D35] p-5 space-y-4">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#C94A7B] dark:text-[#F9A8D4] whitespace-nowrap">
                Góc truyền động lực
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={onRotateQuote}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#374151] dark:text-[#E7DCE0] hover:bg-white dark:hover:bg-[#211A1E] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Đổi câu mới</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAddingQuote((prev) => !prev)}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#C94A7B] dark:text-[#F9A8D4] hover:bg-white dark:hover:bg-[#211A1E] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Thêm mục tiêu</span>
                </button>
              </div>
            </div>

            <blockquote
              data-testid="daily-quote-text"
              className="text-sm sm:text-[15px] leading-relaxed font-medium text-[#1F2937] dark:text-[#FAF4F6]"
            >
              “{activeQuote?.text}”
            </blockquote>
            <p className="text-xs text-[#6B7280] dark:text-[#B6A3AB]">
              — {activeQuote?.author}
            </p>
          </div>

          {addingQuote && (
            <form
              onSubmit={handleQuoteSubmit}
              className="pt-3 border-t border-[#F7DCE8] dark:border-[#3C2D35] space-y-2.5"
            >
              <label htmlFor="custom-quote-input" className="block text-xs font-semibold text-[#374151] dark:text-[#E7DCE0]">
                Lời nhắc nhở mục tiêu cá nhân
              </label>
              <textarea
                id="custom-quote-input"
                rows={2}
                value={customText}
                onChange={(e) => setCustomText(e.target.value)}
                placeholder="Ví dụ: Phải đạt giải Nhì tỉnh Phú Thọ để xét tuyển thẳng Sư phạm Sinh học!"
                className="w-full rounded-xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-white dark:bg-[#211A1E] px-3 py-2 text-xs text-[#374151] dark:text-[#E7DCE0] focus:outline-none focus:ring-2 focus:ring-[#E87CA6]/40"
              />
              <div className="flex items-center justify-between gap-2">
                <input
                  type="text"
                  value={customAuthor}
                  onChange={(e) => setCustomAuthor(e.target.value)}
                  aria-label="Nguồn hoặc chữ ký"
                  placeholder="Chữ ký của bạn"
                  className="w-40 rounded-lg border border-[#F7DCE8] dark:border-[#3C2D35] bg-white dark:bg-[#211A1E] px-2.5 py-1.5 text-xs text-[#374151] dark:text-[#E7DCE0]"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAddingQuote(false)}
                    className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#6B7280] hover:text-[#374151] cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-[#F9B4CD] dark:bg-[#F48FB1] px-3 py-1.5 text-xs font-semibold text-[#4D162C] dark:text-[#2B0D19] hover:bg-[#F59DBE] dark:hover:bg-[#F9A8D4] cursor-pointer"
                  >
                    Lưu lời nhắc
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
