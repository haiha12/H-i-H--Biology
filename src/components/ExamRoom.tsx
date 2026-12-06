import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Clock,
  Moon,
  Send,
  Sun,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type {
  Exam,
  ExamAttempt,
  ExamQuestion,
  MistakeItem,
  UserExamAnswers,
} from '../types/study';
import {
  buildAttemptRecord,
  getPart2ProgressivePoints,
  isPart3AutoCorrect,
} from '../utils/examParser';
import { formatSecondsAsClock } from '../utils/roadmapUtils';

interface ExamRoomProps {
  exam: Exam;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onExit: () => void;
  onCompleteAttempt: (attempt: ExamAttempt, newMistakes: MistakeItem[]) => void;
  onOpenMistakeBank: () => void;
}

interface FlatQuestionItem {
  key: string;
  partLabel: string;
  shortLabel: string;
  question: ExamQuestion;
}

export function ExamRoom({
  exam,
  darkMode,
  onToggleDarkMode,
  onExit,
  onCompleteAttempt,
  onOpenMistakeBank,
}: ExamRoomProps) {
  const flatItems = useMemo<FlatQuestionItem[]>(() => {
    const list: FlatQuestionItem[] = [];
    exam.part1.forEach((q) =>
      list.push({
        key: q.id,
        partLabel: 'Phần I · Trắc nghiệm 4 lựa chọn',
        shortLabel: `I.${q.number}`,
        question: q,
      })
    );
    exam.part2.forEach((q) =>
      list.push({
        key: q.id,
        partLabel: 'Phần II · Trắc nghiệm Đúng/Sai',
        shortLabel: `II.${q.number}`,
        question: q,
      })
    );
    exam.part3.forEach((q) =>
      list.push({
        key: q.id,
        partLabel: 'Phần III · Trả lời ngắn / Tự luận',
        shortLabel: `III.${q.number}`,
        question: q,
      })
    );
    return list;
  }, [exam]);

  const [currentIdx, setCurrentIdx] = useState(0);
  const [secondsRemaining, setSecondsRemaining] = useState(
    exam.durationMinutes * 60
  );
  const [answers, setAnswers] = useState<UserExamAnswers>({
    part1: {},
    part2: {},
    part3: {},
    part3SelfScores: {},
  });
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [submittedResult, setSubmittedResult] = useState<{
    attempt: ExamAttempt;
    mistakesLogged: number;
  } | null>(null);

  useEffect(() => {
    if (submittedResult) return;
    const timer = window.setInterval(() => {
      setSecondsRemaining((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [submittedResult]);

  const handleFinalizeSubmit = () => {
    const elapsedSeconds = Math.max(
      1,
      exam.durationMinutes * 60 - secondsRemaining
    );
    const { attempt, mistakes } = buildAttemptRecord(
      exam,
      answers,
      elapsedSeconds
    );
    setConfirmSubmit(false);
    setSubmittedResult({ attempt, mistakesLogged: mistakes.length });
    onCompleteAttempt(attempt, mistakes);

    if (
      attempt.breakdown.maxTotalScore > 0 &&
      attempt.breakdown.totalScore / attempt.breakdown.maxTotalScore >= 0.7
    ) {
      try {
        confetti({
          particleCount: 70,
          spread: 60,
          origin: { y: 0.7 },
        });
      } catch {
        // Ignore confetti errors in headless browsers
      }
    }
  };

  const isQuestionAnswered = (q: ExamQuestion): boolean => {
    if (q.part === 'part1') {
      return Boolean(answers.part1[q.id]);
    }
    if (q.part === 'part2') {
      const map = answers.part2[q.id];
      return Boolean(map && Object.keys(map).length === 4);
    }
    return Boolean(answers.part3[q.id]?.trim());
  };

  const currentItem = flatItems[currentIdx];

  if (!currentItem) {
    return (
      <div className="rounded-2xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-white dark:bg-[#211A1E] p-8 text-center space-y-4">
        <p className="text-sm text-[#6B7280] dark:text-[#B6A3AB]">
          Đề thi này chưa có câu hỏi nào.
        </p>
        <button
          type="button"
          onClick={onExit}
          className="rounded-xl bg-[#F9B4CD] dark:bg-[#F48FB1] px-4 py-2 text-sm font-semibold text-[#4D162C] dark:text-[#2B0D19] cursor-pointer"
        >
          Quay lại Ngân hàng đề
        </button>
      </div>
    );
  }

  // Results & Detailed Solution Screen
  if (submittedResult) {
    const { attempt, mistakesLogged } = submittedResult;
    const { breakdown } = attempt;

    return (
      <div className="space-y-6">
        <section className="rounded-2xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-white dark:bg-[#211A1E] shadow-sm p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#C94A7B] dark:text-[#F9A8D4]">
                Kết quả chấm điểm tự động · {exam.title}
              </p>
              <h2 className="mt-1 text-2xl sm:text-3xl font-bold text-[#1F2937] dark:text-[#FAF4F6]">
                Tổng điểm:{' '}
                <span className="font-mono-tabular text-[#C94A7B] dark:text-[#F9A8D4]">
                  {breakdown.totalScore} / {breakdown.maxTotalScore}
                </span>
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onOpenMistakeBank}
                className="inline-flex items-center gap-2 rounded-xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFF7FA] dark:bg-[#2A2026] px-4 py-2 text-xs font-semibold text-[#C94A7B] dark:text-[#F9A8D4] hover:bg-[#FDEAF2] cursor-pointer"
              >
                <BookOpen className="h-4 w-4" />
                <span>Xem Sổ tay lỗi sai ({mistakesLogged} câu mới)</span>
              </button>
              <button
                type="button"
                onClick={onExit}
                className="inline-flex items-center gap-2 rounded-xl bg-[#F9B4CD] dark:bg-[#F48FB1] px-4 py-2 text-xs font-semibold text-[#4D162C] dark:text-[#2B0D19] hover:bg-[#F59DBE] cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Về Phòng luyện đề</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-y border-[#F7DCE8] dark:border-[#3C2D35] py-4">
            <div>
              <div className="text-xs text-[#6B7280] dark:text-[#B6A3AB]">
                Phần I (Trắc nghiệm 4 lựa chọn)
              </div>
              <div className="mt-1 font-mono-tabular text-lg font-bold text-[#1F2937] dark:text-[#FAF4F6]">
                {breakdown.part1Score} điểm ({breakdown.part1Correct}/{breakdown.part1Total} câu)
              </div>
            </div>
            <div>
              <div className="text-xs text-[#6B7280] dark:text-[#B6A3AB]">
                Phần II (Đúng/Sai lũy tiến 0,1 · 0,25 · 0,5 · 1,0)
              </div>
              <div className="mt-1 font-mono-tabular text-lg font-bold text-[#1F2937] dark:text-[#FAF4F6]">
                {breakdown.part2Score} điểm ({breakdown.part2CorrectStatements}/{breakdown.part2TotalQuestions * 4} ý đúng)
              </div>
            </div>
            <div>
              <div className="text-xs text-[#6B7280] dark:text-[#B6A3AB]">
                Phần III (Trả lời ngắn / Tự luận)
              </div>
              <div className="mt-1 font-mono-tabular text-lg font-bold text-[#1F2937] dark:text-[#FAF4F6]">
                {breakdown.part3Score} / {breakdown.part3MaxScore} điểm
              </div>
            </div>
          </div>

          {/* Detailed Question Review */}
          <div className="space-y-4">
            <h3 className="text-base font-bold text-[#1F2937] dark:text-[#FAF4F6]">
              Đáp án đối chiếu & Lời giải chi tiết
            </h3>

            {exam.part1.map((q) => {
              const userChoice = answers.part1[q.id];
              const isOk = userChoice === q.correctAnswer;
              return (
                <div
                  key={q.id}
                  className="rounded-2xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFFDFB] dark:bg-[#161215] p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#1F2937] dark:text-[#FAF4F6]">
                      Phần I · Câu {q.number} · {q.topic}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 font-semibold ${
                        isOk
                          ? 'text-[#059669] dark:text-emerald-400'
                          : 'text-[#DC2626] dark:text-rose-400'
                      }`}
                    >
                      {isOk ? (
                        <>
                          <CheckCircle2 className="h-4 w-4" />
                          <span>Đúng (+0,25đ)</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="h-4 w-4" />
                          <span>Sai (Đã lưu Sổ tay lỗi sai)</span>
                        </>
                      )}
                    </span>
                  </div>
                  <p className="text-sm text-[#374151] dark:text-[#E7DCE0]">{q.prompt}</p>
                  <p className="text-xs text-[#6B7280] dark:text-[#B6A3AB]">
                    Bạn chọn: <strong>{userChoice || 'Bỏ trống'}</strong> · Đáp án đúng:{' '}
                    <strong className="text-[#059669] dark:text-emerald-400">
                      {q.correctAnswer}. {q.options[q.correctAnswer]}
                    </strong>
                  </p>
                  <p className="text-xs leading-relaxed text-[#4B5563] dark:text-[#C5B3BA] pt-1 border-t border-[#F7DCE8] dark:border-[#3C2D35]">
                    {q.explanation}
                  </p>
                </div>
              );
            })}

            {exam.part2.map((q) => {
              const userMap = answers.part2[q.id] || {};
              const correctCount = q.statements.filter(
                (st) => userMap[st.key] === st.isTrue
              ).length;
              const pts = getPart2ProgressivePoints(correctCount);

              return (
                <div
                  key={q.id}
                  className="rounded-2xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFFDFB] dark:bg-[#161215] p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#1F2937] dark:text-[#FAF4F6]">
                      Phần II · Câu {q.number} · {q.topic}
                    </span>
                    <span className="font-mono-tabular font-bold text-[#C94A7B] dark:text-[#F9A8D4]">
                      Đúng {correctCount}/4 ý (+{pts}đ)
                    </span>
                  </div>
                  {q.passage && (
                    <p className="text-xs text-[#6B7280] dark:text-[#B6A3AB] whitespace-pre-line">
                      {q.passage}
                    </p>
                  )}
                  <div className="space-y-1.5">
                    {q.statements.map((st) => {
                      const userVal = userMap[st.key];
                      const ok = userVal === st.isTrue;
                      return (
                        <div
                          key={st.key}
                          className="flex flex-wrap items-center justify-between gap-2 text-xs py-1 border-b border-[#F7DCE8]/60 dark:border-[#3C2D35]/60 last:border-none"
                        >
                          <span className="text-[#374151] dark:text-[#E7DCE0]">
                            <strong>{st.key})</strong> {st.text}
                          </span>
                          <span
                            className={`font-semibold whitespace-nowrap ${
                              ok
                                ? 'text-[#059669] dark:text-emerald-400'
                                : 'text-[#DC2626] dark:text-rose-400'
                            }`}
                          >
                            Chọn: {userVal === undefined ? '—' : userVal ? 'Đúng' : 'Sai'} · Đáp án: {st.isTrue ? 'Đúng' : 'Sai'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                  <p className="text-xs leading-relaxed text-[#4B5563] dark:text-[#C5B3BA] whitespace-pre-line pt-1">
                    {q.explanation}
                  </p>
                </div>
              );
            })}

            {exam.part3.map((q) => {
              const userText = answers.part3[q.id] || '';
              const ok = isPart3AutoCorrect(userText, q.expectedAnswer);
              return (
                <div
                  key={q.id}
                  className="rounded-2xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFFDFB] dark:bg-[#161215] p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#1F2937] dark:text-[#FAF4F6]">
                      Phần III · Câu {q.number} · {q.topic}
                    </span>
                    <span
                      className={`font-semibold ${
                        ok
                          ? 'text-[#059669] dark:text-emerald-400'
                          : 'text-[#B45309] dark:text-amber-300'
                      }`}
                    >
                      {ok ? `Khớp đáp án (+${q.maxPoints}đ)` : 'Cần đối chiếu hướng dẫn chấm'}
                    </span>
                  </div>
                  <p className="text-sm text-[#374151] dark:text-[#E7DCE0]">{q.prompt}</p>
                  <p className="text-xs text-[#6B7280] dark:text-[#B6A3AB]">
                    Bài làm của bạn: <strong>{userText || 'Chưa nhập'}</strong> · Đáp án chuẩn:{' '}
                    <strong className="text-[#059669] dark:text-emerald-400">
                      {q.expectedAnswer}
                    </strong>
                  </p>
                  <p className="text-xs leading-relaxed text-[#4B5563] dark:text-[#C5B3BA] whitespace-pre-line pt-1 border-t border-[#F7DCE8] dark:border-[#3C2D35]">
                    {q.gradingGuide}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    );
  }

  // Active Exam Taking Interface
  const q = currentItem.question;
  const hasSplitContext =
    (q.part === 'part2' || q.part === 'part3') &&
    Boolean(q.passage || q.tableData);

  return (
    <div className="space-y-4">
      {/* Top Exam Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-white dark:bg-[#211A1E] px-4 py-3 shadow-sm">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#F7DCE8] dark:border-[#3C2D35] px-3 py-1.5 text-xs font-semibold text-[#374151] dark:text-[#E7DCE0] hover:bg-[#FFF7FA] dark:hover:bg-[#2A2026] cursor-pointer shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Thoát</span>
          </button>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-[#1F2937] dark:text-[#FAF4F6] truncate">
              {exam.title}
            </h2>
            <p className="text-xs text-[#6B7280] dark:text-[#B6A3AB]">
              {currentItem.partLabel} · Câu {currentIdx + 1}/{flatItems.length}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div
            data-testid="exam-timer"
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 font-mono-tabular text-sm font-bold ${
              secondsRemaining < 600
                ? 'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300'
                : 'border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFF7FA] dark:bg-[#2A2026] text-[#1F2937] dark:text-[#FAF4F6]'
            }`}
          >
            <Clock className="h-4 w-4 text-[#C94A7B] dark:text-[#F9A8D4]" />
            <span>{formatSecondsAsClock(secondsRemaining)}</span>
          </div>

          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label="Chuyển chế độ sáng/tối khi làm đề"
            className="rounded-xl border border-[#F7DCE8] dark:border-[#3C2D35] p-2 text-[#374151] dark:text-[#E7DCE0] hover:bg-[#FFF7FA] dark:hover:bg-[#2A2026] cursor-pointer"
          >
            {darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => setConfirmSubmit(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#F9B4CD] dark:bg-[#F48FB1] px-4 py-2 text-xs font-semibold text-[#4D162C] dark:text-[#2B0D19] hover:bg-[#F59DBE] cursor-pointer"
          >
            <Send className="h-3.5 w-3.5" />
            <span>Nộp bài</span>
          </button>
        </div>
      </div>

      {/* Main Split Area + Palette */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Question Workspace (9 cols on desktop) */}
        <div className="lg:col-span-9 rounded-2xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-white dark:bg-[#211A1E] shadow-sm p-5 sm:p-6">
          <div
            className={`grid gap-6 ${
              hasSplitContext ? 'grid-cols-1 xl:grid-cols-12' : 'grid-cols-1'
            }`}
          >
            {/* Left Split Column: Passage & Experimental Table */}
            {hasSplitContext && (q.part === 'part2' || q.part === 'part3') && (
              <div className="xl:col-span-6 min-w-0 rounded-2xl bg-[#FFF7FA] dark:bg-[#2A2026] p-4 sm:p-5 space-y-4">
                <div className="text-xs font-bold text-[#C94A7B] dark:text-[#F9A8D4]">
                  Dữ liệu thí nghiệm / Đoạn dẫn · {q.topic}
                </div>
                {q.passage && (
                  <p className="text-sm leading-relaxed text-[#374151] dark:text-[#E7DCE0] whitespace-pre-line">
                    {q.passage}
                  </p>
                )}
                {q.tableData && (
                  <div className="space-y-1.5">
                    <div className="overflow-x-auto rounded-xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-white dark:bg-[#211A1E]">
                      <table className="w-full text-left text-[11px] sm:text-xs">
                        <thead>
                          <tr className="border-b border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFFDFB] dark:bg-[#161215]">
                            {q.tableData.headers.map((h, hIdx) => (
                              <th
                                key={hIdx}
                                className={`px-1.5 py-2 font-semibold text-[#1F2937] dark:text-[#FAF4F6] ${
                                  hIdx === 0 ? '' : 'whitespace-nowrap text-right'
                                }`}
                              >
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F7DCE8] dark:divide-[#3C2D35]">
                          {q.tableData.rows.map((row, rIdx) => (
                            <tr key={rIdx}>
                              {row.map((cell, cIdx) => (
                                <td
                                  key={cIdx}
                                  className={`px-1.5 py-2 ${
                                    cIdx === 0
                                      ? 'font-semibold text-[#1F2937] dark:text-[#FAF4F6]'
                                      : 'font-mono-tabular text-[#374151] dark:text-[#E7DCE0] whitespace-nowrap text-right'
                                  }`}
                                >
                                  {cell}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Right Split Column (or Full Column): Interactive Question */}
            <div className={hasSplitContext ? 'xl:col-span-6 min-w-0 space-y-5' : 'space-y-5'}>
              <div className="space-y-2">
                <p className="text-xs font-medium text-[#6B7280] dark:text-[#B6A3AB]">
                  {currentItem.partLabel} · Câu {q.number} · {q.topic}
                </p>
                <h3 className="text-base sm:text-lg font-bold leading-relaxed text-[#1F2937] dark:text-[#FAF4F6]">
                  {q.prompt}
                </h3>
              </div>

              {/* Part 1 Options */}
              {q.part === 'part1' && (
                <div className="space-y-2.5">
                  {(['A', 'B', 'C', 'D'] as const).map((optKey) => {
                    const selected = answers.part1[q.id] === optKey;
                    return (
                      <button
                        key={optKey}
                        type="button"
                        onClick={() =>
                          setAnswers((prev) => ({
                            ...prev,
                            part1: { ...prev.part1, [q.id]: optKey },
                          }))
                        }
                        className={`w-full flex items-start gap-3 rounded-2xl border p-3.5 text-left transition-colors cursor-pointer ${
                          selected
                            ? 'border-[#F28BB2] bg-[#FDEAF2]/80 dark:border-[#F9A8D4] dark:bg-[#3D1F2E]'
                            : 'border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFFDFB] dark:bg-[#161215] hover:bg-[#FFF7FA] dark:hover:bg-[#2A2026]'
                        }`}
                      >
                        <span
                          className={`inline-flex h-7 w-7 items-center justify-center rounded-lg text-xs font-bold shrink-0 ${
                            selected
                              ? 'bg-[#F9B4CD] dark:bg-[#F48FB1] text-[#4D162C] dark:text-[#2B0D19]'
                              : 'bg-white dark:bg-[#211A1E] border border-[#F7DCE8] dark:border-[#3C2D35] text-[#374151] dark:text-[#E7DCE0]'
                          }`}
                        >
                          {optKey}
                        </span>
                        <span className="text-sm leading-relaxed text-[#374151] dark:text-[#E7DCE0]">
                          {q.options[optKey]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Part 2 Statements */}
              {q.part === 'part2' && (
                <div className="space-y-3">
                  {q.statements.map((st) => {
                    const currentVal = answers.part2[q.id]?.[st.key];
                    return (
                      <div
                        key={st.key}
                        className="rounded-2xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFFDFB] dark:bg-[#161215] p-3.5 space-y-2.5"
                      >
                        <p className="text-sm leading-relaxed text-[#374151] dark:text-[#E7DCE0]">
                          <strong className="text-[#1F2937] dark:text-[#FAF4F6]">
                            {st.key})
                          </strong>{' '}
                          {st.text}
                        </p>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setAnswers((prev) => ({
                                ...prev,
                                part2: {
                                  ...prev.part2,
                                  [q.id]: {
                                    ...(prev.part2[q.id] || {}),
                                    [st.key]: true,
                                  },
                                },
                              }))
                            }
                            className={`rounded-xl px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                              currentVal === true
                                ? 'bg-[#059669] text-white'
                                : 'bg-white dark:bg-[#211A1E] border border-[#F7DCE8] dark:border-[#3C2D35] text-[#374151] dark:text-[#E7DCE0]'
                            }`}
                          >
                            Đúng
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setAnswers((prev) => ({
                                ...prev,
                                part2: {
                                  ...prev.part2,
                                  [q.id]: {
                                    ...(prev.part2[q.id] || {}),
                                    [st.key]: false,
                                  },
                                },
                              }))
                            }
                            className={`rounded-xl px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                              currentVal === false
                                ? 'bg-[#DC2626] text-white'
                                : 'bg-white dark:bg-[#211A1E] border border-[#F7DCE8] dark:border-[#3C2D35] text-[#374151] dark:text-[#E7DCE0]'
                            }`}
                          >
                            Sai
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Part 3 Short Answer / Essay */}
              {q.part === 'part3' && (
                <div className="space-y-2">
                  <label
                    htmlFor={`part3-input-${q.id}`}
                    className="block text-xs font-semibold text-[#374151] dark:text-[#E7DCE0]"
                  >
                    Nhập đáp án số hoặc nội dung phân tích ngắn gọn:
                  </label>
                  <textarea
                    id={`part3-input-${q.id}`}
                    rows={4}
                    value={answers.part3[q.id] || ''}
                    onChange={(e) =>
                      setAnswers((prev) => ({
                        ...prev,
                        part3: { ...prev.part3, [q.id]: e.target.value },
                      }))
                    }
                    placeholder="Ví dụ: 0,05 hoặc giải thích ngắn gọn theo cơ chế sinh học..."
                    className="w-full rounded-2xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFFDFB] dark:bg-[#161215] p-3.5 text-sm text-[#374151] dark:text-[#E7DCE0] focus:outline-none focus:ring-2 focus:ring-[#E87CA6]/40"
                  />
                </div>
              )}

              {/* Prev / Next Navigation */}
              <div className="flex items-center justify-between pt-4 border-t border-[#F7DCE8] dark:border-[#3C2D35]">
                <button
                  type="button"
                  disabled={currentIdx === 0}
                  onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                  className="rounded-xl border border-[#F7DCE8] dark:border-[#3C2D35] px-4 py-2 text-xs font-semibold text-[#374151] dark:text-[#E7DCE0] disabled:opacity-40 cursor-pointer"
                >
                  Câu trước
                </button>
                <button
                  type="button"
                  disabled={currentIdx >= flatItems.length - 1}
                  onClick={() =>
                    setCurrentIdx((i) => Math.min(flatItems.length - 1, i + 1))
                  }
                  className="rounded-xl bg-[#F9B4CD] dark:bg-[#F48FB1] px-4 py-2 text-xs font-semibold text-[#4D162C] dark:text-[#2B0D19] disabled:opacity-40 hover:bg-[#F59DBE] dark:hover:bg-[#F9A8D4] cursor-pointer"
                >
                  Câu tiếp theo
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Question Palette Sidebar (3 cols on desktop) */}
        <aside
          aria-label="Bảng điều hướng câu hỏi"
          className="lg:col-span-3 rounded-2xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-white dark:bg-[#211A1E] shadow-sm p-4 space-y-4"
        >
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-[#1F2937] dark:text-[#FAF4F6]">
              Bảng câu hỏi
            </span>
            <span className="font-mono-tabular text-[#6B7280] dark:text-[#B6A3AB]">
              {flatItems.filter((item) => isQuestionAnswered(item.question)).length}/{flatItems.length} đã làm
            </span>
          </div>

          <div className="grid grid-cols-5 sm:grid-cols-7 lg:grid-cols-4 gap-2">
            {flatItems.map((item, idx) => {
              const answered = isQuestionAnswered(item.question);
              const isCurrent = idx === currentIdx;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setCurrentIdx(idx)}
                  aria-label={`Chuyển đến ${item.shortLabel}`}
                  className={`rounded-xl py-2 text-xs font-mono-tabular font-semibold transition-colors cursor-pointer ${
                    isCurrent
                      ? 'bg-[#F9B4CD] dark:bg-[#F48FB1] text-[#4D162C] dark:text-[#2B0D19] ring-2 ring-[#F28BB2]/40'
                      : answered
                        ? 'bg-[#FDEAF2] dark:bg-[#3D1F2E] text-[#C94A7B] dark:text-[#F9A8D4]'
                        : 'bg-[#FFFDFB] dark:bg-[#161215] border border-[#F7DCE8] dark:border-[#3C2D35] text-[#6B7280] dark:text-[#B6A3AB]'
                  }`}
                >
                  {item.shortLabel}
                </button>
              );
            })}
          </div>
        </aside>
      </div>

      {/* Submit Confirmation Dialog */}
      {confirmSubmit && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="submit-confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-white dark:bg-[#211A1E] p-6 shadow-xl space-y-4">
            <h3
              id="submit-confirm-title"
              className="text-lg font-bold text-[#1F2937] dark:text-[#FAF4F6]"
            >
              Xác nhận nộp bài thi?
            </h3>
            <p className="text-sm text-[#6B7280] dark:text-[#B6A3AB]">
              Bạn đã hoàn thành{' '}
              <strong className="text-[#1F2937] dark:text-[#FAF4F6]">
                {flatItems.filter((item) => isQuestionAnswered(item.question)).length}/{flatItems.length}
              </strong>{' '}
              câu hỏi. Hệ thống sẽ chấm điểm tự động và tự động lưu các câu chưa đạt tối đa vào Sổ tay lỗi sai.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmSubmit(false)}
                className="rounded-xl px-4 py-2 text-sm font-semibold text-[#6B7280] hover:bg-[#FFF7FA] dark:hover:bg-[#2A2026] cursor-pointer"
              >
                Làm tiếp
              </button>
              <button
                type="button"
                onClick={handleFinalizeSubmit}
                className="rounded-xl bg-[#F9B4CD] dark:bg-[#F48FB1] px-5 py-2 text-sm font-semibold text-[#4D162C] dark:text-[#2B0D19] hover:bg-[#F59DBE] cursor-pointer"
              >
                Nộp bài & Chấm điểm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
