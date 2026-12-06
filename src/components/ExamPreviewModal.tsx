import { Check, Plus, Trash2, Wand2, X } from 'lucide-react';
import { useState } from 'react';
import type {
  Exam,
  ExamPartType,
  ExtractedFileImage,
  Part1Question,
  Part2Question,
  Part3Question,
} from '../types/study';
import {
  applyPart1QuickKey,
  applyPart2QuickKey,
  BIOLOGY_TOPICS,
} from '../utils/examParser';
import { AutoImageImportBox } from './AutoImageImportBox';
import { QuestionMediaEditor } from './QuestionMediaEditor';

interface ExamPreviewModalProps {
  initialExam: Exam;
  initialExtractedImages?: ExtractedFileImage[];
  onCancel: () => void;
  onSave: (exam: Exam) => void;
}

export function ExamPreviewModal({
  initialExam,
  initialExtractedImages = [],
  onCancel,
  onSave,
}: ExamPreviewModalProps) {
  const [exam, setExam] = useState<Exam>(initialExam);
  const [extractedImages, setExtractedImages] = useState<ExtractedFileImage[]>(
    initialExtractedImages
  );
  const [activePart, setActivePart] = useState<ExamPartType>('part1');
  const [quickKeyP1, setQuickKeyP1] = useState('');
  const [quickKeyP2, setQuickKeyP2] = useState('');
  const [quickFeedback, setQuickFeedback] = useState<string | null>(null);

  const handleApplyP1Key = () => {
    if (!quickKeyP1.trim()) return;
    setExam((prev) => ({
      ...prev,
      part1: applyPart1QuickKey(prev.part1, quickKeyP1),
    }));
    setQuickFeedback('Đã áp dụng chuỗi đáp án nhanh cho Phần I.');
  };

  const handleApplyP2Key = () => {
    if (!quickKeyP2.trim()) return;
    setExam((prev) => ({
      ...prev,
      part2: applyPart2QuickKey(prev.part2, quickKeyP2),
    }));
    setQuickFeedback('Đã áp dụng đáp án Đúng/Sai nhanh cho Phần II.');
  };

  const updatePart1Question = (id: string, patch: Partial<Part1Question>) => {
    setExam((prev) => ({
      ...prev,
      part1: prev.part1.map((q) => (q.id === id ? { ...q, ...patch } : q)),
    }));
  };

  const updatePart2Question = (id: string, patch: Partial<Part2Question>) => {
    setExam((prev) => ({
      ...prev,
      part2: prev.part2.map((q) => (q.id === id ? { ...q, ...patch } : q)),
    }));
  };

  const updatePart3Question = (id: string, patch: Partial<Part3Question>) => {
    setExam((prev) => ({
      ...prev,
      part3: prev.part3.map((q) => (q.id === id ? { ...q, ...patch } : q)),
    }));
  };

  const addEmptyQuestion = (part: ExamPartType) => {
    if (part === 'part1') {
      const nextNum = exam.part1.length + 1;
      setExam((prev) => ({
        ...prev,
        part1: [
          ...prev.part1,
          {
            id: `p1_new_${Date.now()}`,
            part: 'part1',
            number: nextNum,
            topic: BIOLOGY_TOPICS[0],
            prompt: '',
            options: { A: '', B: '', C: '', D: '' },
            correctAnswer: 'A',
            explanation: '',
          },
        ],
      }));
    } else if (part === 'part2') {
      const nextNum = exam.part2.length + 1;
      setExam((prev) => ({
        ...prev,
        part2: [
          ...prev.part2,
          {
            id: `p2_new_${Date.now()}`,
            part: 'part2',
            number: nextNum,
            topic: BIOLOGY_TOPICS[0],
            prompt: '',
            passage: '',
            statements: [
              { key: 'a', text: '', isTrue: true },
              { key: 'b', text: '', isTrue: false },
              { key: 'c', text: '', isTrue: true },
              { key: 'd', text: '', isTrue: false },
            ],
            explanation: '',
          },
        ],
      }));
    } else {
      const nextNum = exam.part3.length + 1;
      setExam((prev) => ({
        ...prev,
        part3: [
          ...prev.part3,
          {
            id: `p3_new_${Date.now()}`,
            part: 'part3',
            number: nextNum,
            topic: BIOLOGY_TOPICS[0],
            prompt: '',
            expectedAnswer: '',
            gradingGuide: '',
            maxPoints: 1.0,
          },
        ],
      }));
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="preview-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-6"
    >
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col rounded-2xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFFDFB] dark:bg-[#161215] shadow-xl overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-4 border-b border-[#F7DCE8] dark:border-[#3C2D35] bg-white dark:bg-[#211A1E] px-5 py-4">
          <div>
            <h2
              id="preview-modal-title"
              className="text-lg font-bold text-[#1F2937] dark:text-[#FAF4F6]"
            >
              Kiểm tra & Hiệu đính đề trước khi lưu
            </h2>
            <p className="text-xs text-[#6B7280] dark:text-[#B6A3AB]">
              Đã nhận diện: Phần I ({exam.part1.length} câu) · Phần II ({exam.part2.length} câu) · Phần III ({exam.part3.length} câu)
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Đóng cửa sổ xem trước đề"
            className="rounded-xl p-2 text-[#6B7280] hover:bg-[#FFF7FA] dark:hover:bg-[#2A2026] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Exam Metadata & Quick Key Bar */}
        <div className="border-b border-[#F7DCE8] dark:border-[#3C2D35] bg-white dark:bg-[#211A1E] px-5 py-3.5 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-6">
              <label htmlFor="preview-exam-title" className="block text-xs font-semibold text-[#374151] dark:text-[#E7DCE0] mb-1">
                Tên đề thi
              </label>
              <input
                id="preview-exam-title"
                type="text"
                value={exam.title}
                onChange={(e) => setExam((prev) => ({ ...prev, title: e.target.value }))}
                className="w-full rounded-xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFFDFB] dark:bg-[#161215] px-3 py-1.5 text-sm text-[#374151] dark:text-[#E7DCE0]"
              />
            </div>
            <div className="sm:col-span-4">
              <label htmlFor="preview-exam-tag" className="block text-xs font-semibold text-[#374151] dark:text-[#E7DCE0] mb-1">
                Nhãn / Năm học
              </label>
              <input
                id="preview-exam-tag"
                type="text"
                value={exam.yearOrTag}
                onChange={(e) => setExam((prev) => ({ ...prev, yearOrTag: e.target.value }))}
                className="w-full rounded-xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFFDFB] dark:bg-[#161215] px-3 py-1.5 text-sm text-[#374151] dark:text-[#E7DCE0]"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="preview-exam-duration" className="block text-xs font-semibold text-[#374151] dark:text-[#E7DCE0] mb-1">
                Thời gian (phút)
              </label>
              <input
                id="preview-exam-duration"
                type="number"
                min={15}
                max={240}
                value={exam.durationMinutes}
                onChange={(e) =>
                  setExam((prev) => ({ ...prev, durationMinutes: Number(e.target.value) || 150 }))
                }
                className="w-full rounded-xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFFDFB] dark:bg-[#161215] px-3 py-1.5 text-sm font-mono-tabular text-[#374151] dark:text-[#E7DCE0]"
              />
            </div>
          </div>

          {/* Part Switcher & Quick Answer Key */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-1 rounded-xl bg-[#FFF7FA] dark:bg-[#2A2026] p-1 border border-[#F7DCE8] dark:border-[#3C2D35]">
              {(['part1', 'part2', 'part3'] as ExamPartType[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setActivePart(p)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                    activePart === p
                      ? 'bg-white dark:bg-[#211A1E] text-[#C94A7B] dark:text-[#F9A8D4] shadow-sm'
                      : 'text-[#6B7280] dark:text-[#B6A3AB]'
                  }`}
                >
                  {p === 'part1'
                    ? `Phần I (${exam.part1.length})`
                    : p === 'part2'
                      ? `Phần II (${exam.part2.length})`
                      : `Phần III (${exam.part3.length})`}
                </button>
              ))}
            </div>

            {activePart === 'part1' && (
              <div className="flex flex-1 min-w-[260px] max-w-md items-center gap-2">
                <input
                  type="text"
                  value={quickKeyP1}
                  onChange={(e) => setQuickKeyP1(e.target.value)}
                  aria-label="Nhập nhanh chuỗi đáp án Phần I"
                  placeholder="Nhập nhanh đáp án: 1A 2B 3C 4D..."
                  className="flex-1 rounded-xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFFDFB] dark:bg-[#161215] px-3 py-1.5 text-xs text-[#374151] dark:text-[#E7DCE0]"
                />
                <button
                  type="button"
                  onClick={handleApplyP1Key}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#FFF7FA] dark:bg-[#2A2026] border border-[#F7DCE8] dark:border-[#3C2D35] px-3 py-1.5 text-xs font-semibold text-[#C94A7B] dark:text-[#F9A8D4] hover:bg-[#FDEAF2] cursor-pointer whitespace-nowrap"
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  <span>Áp dụng</span>
                </button>
              </div>
            )}

            {activePart === 'part2' && (
              <div className="flex flex-1 min-w-[260px] max-w-md items-center gap-2">
                <input
                  type="text"
                  value={quickKeyP2}
                  onChange={(e) => setQuickKeyP2(e.target.value)}
                  aria-label="Nhập nhanh chuỗi đáp án Phần II"
                  placeholder="Nhập nhanh Đ/S: 1: Đ-S-Đ-S  2: S-Đ-Đ-Đ..."
                  className="flex-1 rounded-xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFFDFB] dark:bg-[#161215] px-3 py-1.5 text-xs text-[#374151] dark:text-[#E7DCE0]"
                />
                <button
                  type="button"
                  onClick={handleApplyP2Key}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#FFF7FA] dark:bg-[#2A2026] border border-[#F7DCE8] dark:border-[#3C2D35] px-3 py-1.5 text-xs font-semibold text-[#C94A7B] dark:text-[#F9A8D4] hover:bg-[#FDEAF2] cursor-pointer whitespace-nowrap"
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  <span>Áp dụng</span>
                </button>
              </div>
            )}
          </div>

          {quickFeedback && (
            <p className="text-xs font-medium text-[#059669] dark:text-emerald-400">
              {quickFeedback}
            </p>
          )}
        </div>

        {/* Scrollable Question Editor Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <AutoImageImportBox
            exam={exam}
            extractedImages={extractedImages}
            onChangeExtractedImages={setExtractedImages}
            onApplyExamUpdate={(updated, feedback) => {
              setExam(updated);
              setQuickFeedback(feedback);
            }}
          />

          {activePart === 'part1' && (
            <>
              {exam.part1.map((q) => (
                <div
                  key={q.id}
                  className="rounded-2xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-white dark:bg-[#211A1E] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#C94A7B] dark:text-[#F9A8D4]">
                      Câu {q.number} · Phần I
                    </span>
                    <div className="flex items-center gap-2">
                      <select
                        value={q.topic}
                        onChange={(e) => updatePart1Question(q.id, { topic: e.target.value })}
                        aria-label={`Chuyên đề câu ${q.number}`}
                        className="rounded-lg border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFFDFB] dark:bg-[#161215] px-2.5 py-1 text-xs text-[#374151] dark:text-[#E7DCE0]"
                      >
                        {BIOLOGY_TOPICS.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          setExam((prev) => ({
                            ...prev,
                            part1: prev.part1.filter((item) => item.id !== q.id),
                          }))
                        }
                        aria-label={`Xóa câu ${q.number}`}
                        className="p-1 text-[#9CA3AF] hover:text-[#DC2626] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <textarea
                    rows={2}
                    value={q.prompt}
                    onChange={(e) => updatePart1Question(q.id, { prompt: e.target.value })}
                    placeholder="Nội dung câu hỏi..."
                    className="w-full rounded-xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFFDFB] dark:bg-[#161215] px-3 py-2 text-sm text-[#374151] dark:text-[#E7DCE0]"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {(['A', 'B', 'C', 'D'] as const).map((optKey) => (
                      <div key={optKey} className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => updatePart1Question(q.id, { correctAnswer: optKey })}
                          className={`h-8 w-8 rounded-lg text-xs font-bold shrink-0 cursor-pointer transition-colors ${
                            q.correctAnswer === optKey
                              ? 'bg-[#059669] text-white'
                              : 'bg-[#FFF7FA] dark:bg-[#2A2026] text-[#374151] dark:text-[#E7DCE0] border border-[#F7DCE8] dark:border-[#3C2D35]'
                          }`}
                          title="Chọn làm đáp án đúng"
                        >
                          {optKey}
                        </button>
                        <input
                          type="text"
                          value={q.options[optKey]}
                          onChange={(e) =>
                            updatePart1Question(q.id, {
                              options: { ...q.options, [optKey]: e.target.value },
                            })
                          }
                          placeholder={`Phương án ${optKey}`}
                          className="flex-1 rounded-xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFFDFB] dark:bg-[#161215] px-2.5 py-1.5 text-xs text-[#374151] dark:text-[#E7DCE0]"
                        />
                      </div>
                    ))}
                  </div>

                  <QuestionMediaEditor
                    questionLabel={`Phần I · Câu ${q.number}`}
                    images={q.images}
                    tableData={q.tableData}
                    onChangeImages={(nextImages) =>
                      updatePart1Question(q.id, {
                        images: nextImages.length > 0 ? nextImages : undefined,
                      })
                    }
                    onChangeTable={(nextTable) =>
                      updatePart1Question(q.id, { tableData: nextTable })
                    }
                  />
                </div>
              ))}

              <button
                type="button"
                onClick={() => addEmptyQuestion('part1')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-[#F28BB2]/60 px-4 py-2 text-xs font-semibold text-[#C94A7B] dark:text-[#F9A8D4] hover:bg-[#FFF7FA] dark:hover:bg-[#2A2026] cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Thêm câu Phần I</span>
              </button>
            </>
          )}

          {activePart === 'part2' && (
            <>
              {exam.part2.map((q) => (
                <div
                  key={q.id}
                  className="rounded-2xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-white dark:bg-[#211A1E] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#C94A7B] dark:text-[#F9A8D4]">
                      Câu {q.number} · Phần II (Đúng/Sai)
                    </span>
                    <div className="flex items-center gap-2">
                      <select
                        value={q.topic}
                        onChange={(e) => updatePart2Question(q.id, { topic: e.target.value })}
                        className="rounded-lg border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFFDFB] dark:bg-[#161215] px-2.5 py-1 text-xs text-[#374151] dark:text-[#E7DCE0]"
                      >
                        {BIOLOGY_TOPICS.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          setExam((prev) => ({
                            ...prev,
                            part2: prev.part2.filter((item) => item.id !== q.id),
                          }))
                        }
                        aria-label={`Xóa câu ${q.number} phần II`}
                        className="p-1 text-[#9CA3AF] hover:text-[#DC2626] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <textarea
                    rows={2}
                    value={q.passage || ''}
                    onChange={(e) => updatePart2Question(q.id, { passage: e.target.value })}
                    placeholder="Đoạn dẫn / Bối cảnh thí nghiệm (hiển thị ở cột trái khi làm bài)..."
                    className="w-full rounded-xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFFDFB] dark:bg-[#161215] px-3 py-2 text-xs text-[#374151] dark:text-[#E7DCE0]"
                  />

                  <input
                    type="text"
                    value={q.prompt}
                    onChange={(e) => updatePart2Question(q.id, { prompt: e.target.value })}
                    placeholder="Câu dẫn chính..."
                    className="w-full rounded-xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFFDFB] dark:bg-[#161215] px-3 py-1.5 text-sm text-[#374151] dark:text-[#E7DCE0]"
                  />

                  <div className="space-y-2">
                    {q.statements.map((st, sIdx) => (
                      <div key={st.key} className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[#6B7280] w-5">
                          {st.key})
                        </span>
                        <input
                          type="text"
                          value={st.text}
                          onChange={(e) => {
                            const updated = q.statements.map((item, idx) =>
                              idx === sIdx ? { ...item, text: e.target.value } : item
                            );
                            updatePart2Question(q.id, { statements: updated });
                          }}
                          className="flex-1 rounded-xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFFDFB] dark:bg-[#161215] px-2.5 py-1.5 text-xs text-[#374151] dark:text-[#E7DCE0]"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const updated = q.statements.map((item, idx) =>
                              idx === sIdx ? { ...item, isTrue: !item.isTrue } : item
                            );
                            updatePart2Question(q.id, { statements: updated });
                          }}
                          className={`w-16 rounded-lg py-1.5 text-xs font-bold cursor-pointer ${
                            st.isTrue
                              ? 'bg-[#059669] text-white'
                              : 'bg-[#DC2626] text-white'
                          }`}
                        >
                          {st.isTrue ? 'Đúng' : 'Sai'}
                        </button>
                      </div>
                    ))}
                  </div>

                  <QuestionMediaEditor
                    questionLabel={`Phần II · Câu ${q.number}`}
                    images={q.images}
                    tableData={q.tableData}
                    onChangeImages={(nextImages) =>
                      updatePart2Question(q.id, {
                        images: nextImages.length > 0 ? nextImages : undefined,
                      })
                    }
                    onChangeTable={(nextTable) =>
                      updatePart2Question(q.id, { tableData: nextTable })
                    }
                  />
                </div>
              ))}

              <button
                type="button"
                onClick={() => addEmptyQuestion('part2')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-[#F28BB2]/60 px-4 py-2 text-xs font-semibold text-[#C94A7B] dark:text-[#F9A8D4] hover:bg-[#FFF7FA] dark:hover:bg-[#2A2026] cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Thêm câu Phần II</span>
              </button>
            </>
          )}

          {activePart === 'part3' && (
            <>
              {exam.part3.map((q) => (
                <div
                  key={q.id}
                  className="rounded-2xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-white dark:bg-[#211A1E] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#C94A7B] dark:text-[#F9A8D4]">
                      Câu {q.number} · Phần III (Trả lời ngắn / Tự luận)
                    </span>
                    <div className="flex items-center gap-2">
                      <select
                        value={q.topic}
                        onChange={(e) => updatePart3Question(q.id, { topic: e.target.value })}
                        className="rounded-lg border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFFDFB] dark:bg-[#161215] px-2.5 py-1 text-xs text-[#374151] dark:text-[#E7DCE0]"
                      >
                        {BIOLOGY_TOPICS.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          setExam((prev) => ({
                            ...prev,
                            part3: prev.part3.filter((item) => item.id !== q.id),
                          }))
                        }
                        aria-label={`Xóa câu ${q.number} phần III`}
                        className="p-1 text-[#9CA3AF] hover:text-[#DC2626] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <textarea
                    rows={2}
                    value={q.prompt}
                    onChange={(e) => updatePart3Question(q.id, { prompt: e.target.value })}
                    placeholder="Đề bài câu trả lời ngắn / tự luận..."
                    className="w-full rounded-xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFFDFB] dark:bg-[#161215] px-3 py-2 text-sm text-[#374151] dark:text-[#E7DCE0]"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#6B7280] mb-1">
                        Đáp án chuẩn (đối chiếu tự động)
                      </label>
                      <input
                        type="text"
                        value={q.expectedAnswer}
                        onChange={(e) =>
                          updatePart3Question(q.id, { expectedAnswer: e.target.value })
                        }
                        className="w-full rounded-xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFFDFB] dark:bg-[#161215] px-3 py-1.5 text-xs text-[#374151] dark:text-[#E7DCE0]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#6B7280] mb-1">
                        Hướng dẫn chấm chi tiết
                      </label>
                      <input
                        type="text"
                        value={q.gradingGuide}
                        onChange={(e) =>
                          updatePart3Question(q.id, { gradingGuide: e.target.value })
                        }
                        className="w-full rounded-xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFFDFB] dark:bg-[#161215] px-3 py-1.5 text-xs text-[#374151] dark:text-[#E7DCE0]"
                      />
                    </div>
                  </div>

                  <QuestionMediaEditor
                    questionLabel={`Phần III · Câu ${q.number}`}
                    images={q.images}
                    tableData={q.tableData}
                    onChangeImages={(nextImages) =>
                      updatePart3Question(q.id, {
                        images: nextImages.length > 0 ? nextImages : undefined,
                      })
                    }
                    onChangeTable={(nextTable) =>
                      updatePart3Question(q.id, { tableData: nextTable })
                    }
                  />
                </div>
              ))}

              <button
                type="button"
                onClick={() => addEmptyQuestion('part3')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-[#F28BB2]/60 px-4 py-2 text-xs font-semibold text-[#C94A7B] dark:text-[#F9A8D4] hover:bg-[#FFF7FA] dark:hover:bg-[#2A2026] cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Thêm câu Phần III</span>
              </button>
            </>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between gap-3 border-t border-[#F7DCE8] dark:border-[#3C2D35] bg-white dark:bg-[#211A1E] px-5 py-3.5">
          <span className="text-xs text-[#6B7280] dark:text-[#B6A3AB]">
            Đề sẽ được lưu vào Ngân hàng đề cá nhân trên trình duyệt.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-xl px-4 py-2 text-sm font-semibold text-[#6B7280] hover:bg-[#FFF7FA] dark:hover:bg-[#2A2026] cursor-pointer"
            >
              Hủy bỏ
            </button>
            <button
              type="button"
              onClick={() => onSave(exam)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#F9B4CD] dark:bg-[#F48FB1] px-5 py-2 text-sm font-semibold text-[#4D162C] dark:text-[#2B0D19] hover:bg-[#F59DBE] cursor-pointer"
            >
              <Check className="h-4 w-4" />
              <span>Lưu vào Ngân hàng đề</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
