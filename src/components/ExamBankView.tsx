import {
  AlertTriangle,
  ClipboardPaste,
  FileText,
  Play,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { useRef, useState } from 'react';
import type { Exam, ExamAttempt, ExtractedFileImage } from '../types/study';
import { parseRawExamText } from '../utils/examParser';
import { extractTextFromFile, ScannedPdfError } from '../utils/fileExtractor';
import { formatSecondsAsClock } from '../utils/roadmapUtils';
import { ExamPreviewModal } from './ExamPreviewModal';

interface ExamBankViewProps {
  exams: Exam[];
  attempts: ExamAttempt[];
  onSaveExam: (exam: Exam) => void;
  onDeleteExam: (examId: string) => void;
  onStartExam: (exam: Exam) => void;
}

export function ExamBankView({
  exams,
  attempts,
  onSaveExam,
  onDeleteExam,
  onStartExam,
}: ExamBankViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewExam, setPreviewExam] = useState<Exam | null>(null);
  const [previewImages, setPreviewImages] = useState<ExtractedFileImage[]>([]);

  // Paste Raw Text Modal
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [pasteTitle, setPasteTitle] = useState('');
  const [pasteText, setPasteText] = useState('');

  const processFile = async (file: File) => {
    setErrorMsg(null);
    setIsParsing(true);
    try {
      const extracted = await extractTextFromFile(file);
      const baseName = file.name.replace(/\.(doc|docx|pdf|txt)$/i, '');
      const parsed = parseRawExamText(extracted.text, {
        title: baseName,
        sourceName: file.name,
        yearOrTag:
          extracted.fileType === 'doc'
            ? 'File Word (.doc)'
            : extracted.fileType === 'docx'
              ? 'File Word (.docx)'
              : extracted.fileType === 'pdf'
                ? 'File PDF'
                : 'Tệp văn bản (.txt)',
        extractedImages: extracted.extractedImages,
      });

      if (
        parsed.part1.length === 0 &&
        parsed.part2.length === 0 &&
        parsed.part3.length === 0
      ) {
        setErrorMsg(
          'Hệ thống đã đọc được chữ nhưng chưa nhận diện thấy cấu trúc "Phần I / Phần II / Phần III" hoặc "Câu 1.". Bạn có thể dùng mục "Dán văn bản đề" để chuẩn hóa tiêu đề rồi tách lại.'
        );
        return;
      }

      setPreviewImages(extracted.extractedImages);
      setPreviewExam(parsed);
    } catch (err) {
      if (err instanceof ScannedPdfError) {
        setErrorMsg(err.message);
      } else if (err instanceof Error) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Không thể đọc tệp này. Vui lòng thử lại.');
      }
    } finally {
      setIsParsing(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void processFile(file);
    }
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
    }
  };

  const handleParsePasted = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!pasteText.trim()) return;

    const parsed = parseRawExamText(pasteText, {
      title: pasteTitle.trim() || 'Đề dán thủ công',
      sourceName: 'Văn bản dán trực tiếp',
      yearOrTag: 'GDPT 2018',
    });

    if (
      parsed.part1.length === 0 &&
      parsed.part2.length === 0 &&
      parsed.part3.length === 0
    ) {
      setErrorMsg(
        'Chưa tìm thấy mẫu "Câu 1.", "Câu 2." trong đoạn văn bản. Hãy đảm bảo mỗi câu bắt đầu bằng "Câu 1." nhé.'
      );
      return;
    }

    setShowPasteBox(false);
    setPasteText('');
    setPasteTitle('');
    setPreviewImages([]);
    setPreviewExam(parsed);
  };

  return (
    <div className="space-y-6">
      {/* Upload & Parser Section */}
      <section className="rounded-2xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-white dark:bg-[#211A1E] shadow-sm p-5 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-[#1F2937] dark:text-[#FAF4F6]">
              Nạp đề thi Word (.doc, .docx) hoặc PDF (.pdf)
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#6B7280] dark:text-[#B6A3AB]">
              Tự động trích xuất trực tiếp trên trình duyệt theo cấu trúc 3 phần GDPT 2018 (Phần I trắc nghiệm, Phần II Đúng/Sai, Phần III trả lời ngắn).
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowPasteBox((prev) => !prev)}
            className="inline-flex items-center gap-2 rounded-xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFF7FA] dark:bg-[#2A2026] px-4 py-2 text-xs font-semibold text-[#C94A7B] dark:text-[#F9A8D4] hover:bg-[#FDEAF2] dark:hover:bg-[#3D1F2E] transition-colors cursor-pointer"
          >
            <ClipboardPaste className="h-4 w-4" />
            <span>Dán văn bản đề</span>
          </button>
        </div>

        {/* Drag & Drop Zone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`rounded-2xl border-2 border-dashed p-6 sm:p-8 text-center transition-colors ${
            isDragging
              ? 'border-[#F28BB2] bg-[#FDEAF2]/50 dark:bg-[#3D1F2E]/50'
              : 'border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFFDFB] dark:bg-[#161215]'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".doc,.docx,.pdf,.txt"
            onChange={handleFileChange}
            className="hidden"
          />
          <UploadCloud className="mx-auto h-9 w-9 text-[#C94A7B] dark:text-[#F9A8D4]" />
          <p className="mt-3 text-sm font-semibold text-[#1F2937] dark:text-[#FAF4F6]">
            {isParsing
              ? 'Đang trích xuất nội dung và tách câu hỏi...'
              : 'Kéo thả tệp đề thi (.doc, .docx hoặc .pdf) vào đây'}
          </p>
          <p className="mt-1 text-xs text-[#6B7280] dark:text-[#B6A3AB]">
            Xử lý 100% trên máy của bạn · Hỗ trợ từ khóa “Phần I”, “Phần II”, “Phần III”, “Câu 1.”, “A/B/C/D”, “a) b) c) d)”
          </p>
          <button
            type="button"
            disabled={isParsing}
            onClick={() => fileInputRef.current?.click()}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#F9B4CD] dark:bg-[#F48FB1] px-5 py-2.5 text-xs font-semibold text-[#4D162C] dark:text-[#2B0D19] hover:bg-[#F59DBE] disabled:opacity-60 cursor-pointer"
          >
            <FileText className="h-4 w-4" />
            <span>Chọn tệp từ máy tính</span>
          </button>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-4 text-xs sm:text-sm text-amber-900 dark:text-amber-200"
          >
            <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
            <p className="leading-relaxed">{errorMsg}</p>
          </div>
        )}

        {showPasteBox && (
          <form
            onSubmit={handleParsePasted}
            className="rounded-2xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFF7FA] dark:bg-[#2A2026] p-4 sm:p-5 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="paste-exam-title" className="text-xs font-bold text-[#1F2937] dark:text-[#FAF4F6]">
                Tách câu hỏi từ văn bản thô
              </label>
              <button
                type="button"
                onClick={() =>
                  setPasteText(
                    `PHẦN I\nCâu 1. Đơn phân cấu tạo nên phân tử DNA là:\nA. Axit amin\nB. Nuclêôtit\nC. Glucôzơ\nD. Axit béo\nĐáp án: B\n\nPHẦN II\nCâu 1. Một thí nghiệm nghiên cứu tốc độ thoát hơi nước qua lá.\na) Thoát hơi nước qua khí khổng có thể điều chỉnh được. (Đúng)\nb) Thoát hơi nước qua cutin chiếm tỉ lệ chủ yếu ở cây trưởng thành. (Sai)\nc) Khi cây thiếu nước, ABA kích thích đóng khí khổng. (Đúng)\nd) Nhiệt độ quá cao kéo dài làm khí khổng mở rộng tối đa. (Sai)\n\nPHẦN III\nCâu 1. Một gen có 3000 nuclêôtit, chiều dài của gen theo đơn vị nm là bao nhiêu?\nĐáp án: 510`
                  )
                }
                className="text-xs font-semibold text-[#C94A7B] dark:text-[#F9A8D4] hover:underline cursor-pointer"
              >
                Điền mẫu thử nhanh
              </button>
            </div>
            <input
              id="paste-exam-title"
              type="text"
              value={pasteTitle}
              onChange={(e) => setPasteTitle(e.target.value)}
              placeholder="Tên đề thi (ví dụ: Đề thi thử Sở GD Phú Thọ lần 2)"
              className="w-full rounded-xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-white dark:bg-[#211A1E] px-3 py-2 text-sm text-[#374151] dark:text-[#E7DCE0]"
            />
            <textarea
              rows={6}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder="Dán toàn bộ nội dung đề có Phần I, Phần II, Phần III vào đây..."
              className="w-full rounded-xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-white dark:bg-[#211A1E] px-3 py-2 text-xs font-mono text-[#374151] dark:text-[#E7DCE0]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowPasteBox(false)}
                className="rounded-xl px-4 py-2 text-xs font-semibold text-[#6B7280] cursor-pointer"
              >
                Đóng
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#F9B4CD] dark:bg-[#F48FB1] px-4 py-2 text-xs font-semibold text-[#4D162C] dark:text-[#2B0D19] hover:bg-[#F59DBE] cursor-pointer"
              >
                Phân tích & Xem trước
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Personal Exam Bank */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between px-1">
          <h3 className="text-lg font-bold text-[#1F2937] dark:text-[#FAF4F6]">
            Ngân hàng đề cá nhân ({exams.length})
          </h3>
          <span className="text-xs text-[#6B7280] dark:text-[#B6A3AB]">
            Sẵn sàng thi thử chuẩn 150 phút
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {exams.map((exam) => {
            const totalQuestions =
              exam.part1.length + exam.part2.length + exam.part3.length;
            const totalImages =
              exam.part1.reduce((sum, q) => sum + (q.images?.length || 0), 0) +
              exam.part2.reduce((sum, q) => sum + (q.images?.length || 0), 0) +
              exam.part3.reduce((sum, q) => sum + (q.images?.length || 0), 0);
            const totalTables =
              exam.part1.filter((q) => Boolean(q.tableData)).length +
              exam.part2.filter((q) => Boolean(q.tableData)).length +
              exam.part3.filter((q) => Boolean(q.tableData)).length;
            const latestAttempt = attempts.find((a) => a.examId === exam.id);

            return (
              <article
                key={exam.id}
                className="rounded-2xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-white dark:bg-[#211A1E] shadow-sm p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <p className="text-xs font-medium text-[#6B7280] dark:text-[#B6A3AB]">
                    {exam.yearOrTag} · {exam.durationMinutes} phút · {totalQuestions} câu
                    {totalImages > 0 ? ` · ${totalImages} ảnh` : ''}
                    {totalTables > 0 ? ` · ${totalTables} bảng` : ''}
                  </p>
                  <h4 className="text-base font-bold leading-snug text-[#1F2937] dark:text-[#FAF4F6]">
                    {exam.title}
                  </h4>
                  <p className="text-xs text-[#6B7280] dark:text-[#B6A3AB]">
                    Phần I: {exam.part1.length} câu · Phần II: {exam.part2.length} câu · Phần III: {exam.part3.length} câu
                  </p>
                  {latestAttempt && (
                    <p className="text-xs font-semibold text-[#059669] dark:text-emerald-400">
                      Lần thi gần nhất: {latestAttempt.breakdown.totalScore}/{latestAttempt.breakdown.maxTotalScore} điểm
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t border-[#F7DCE8] dark:border-[#3C2D35] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPreviewImages([]);
                        setPreviewExam(exam);
                      }}
                      className="rounded-xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFF7FA] dark:bg-[#2A2026] px-3 py-2 text-xs font-semibold text-[#374151] dark:text-[#E7DCE0] hover:bg-[#FDEAF2] dark:hover:bg-[#3D1F2E] cursor-pointer"
                    >
                      Chỉnh sửa đề
                    </button>
                    {!exam.isSample && (
                      <button
                        type="button"
                        onClick={() => onDeleteExam(exam.id)}
                        aria-label={`Xóa đề ${exam.title}`}
                        className="rounded-xl p-2 text-[#9CA3AF] hover:text-[#DC2626] hover:bg-[#FFF7FA] dark:hover:bg-[#2A2026] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onStartExam(exam)}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#F9B4CD] dark:bg-[#F48FB1] px-4 py-2 text-xs font-semibold text-[#4D162C] dark:text-[#2B0D19] hover:bg-[#F59DBE] cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>Vào phòng thi</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Attempt History */}
      {attempts.length > 0 && (
        <section className="rounded-2xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-white dark:bg-[#211A1E] shadow-sm p-5 sm:p-6 space-y-3">
          <h3 className="text-base font-bold text-[#1F2937] dark:text-[#FAF4F6]">
            Lịch sử làm bài thi thử
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#F7DCE8] dark:border-[#3C2D35] text-[#6B7280] dark:text-[#B6A3AB]">
                  <th className="py-2.5 pr-4 font-semibold">Đề thi</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Phần I</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Phần II</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Phần III</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Tổng điểm</th>
                  <th className="py-2.5 pl-3 font-semibold text-right">Thời gian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F7DCE8] dark:divide-[#3C2D35]">
                {attempts.map((att) => (
                  <tr key={att.id}>
                    <td className="py-2.5 pr-4 font-medium text-[#1F2937] dark:text-[#FAF4F6]">
                      {att.examTitle}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular">
                      {att.breakdown.part1Score}đ
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular">
                      {att.breakdown.part2Score}đ
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular">
                      {att.breakdown.part3Score}đ
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular font-bold text-[#C94A7B] dark:text-[#F9A8D4]">
                      {att.breakdown.totalScore}/{att.breakdown.maxTotalScore}
                    </td>
                    <td className="py-2.5 pl-3 text-right font-mono-tabular text-[#6B7280] dark:text-[#B6A3AB]">
                      {formatSecondsAsClock(att.elapsedSeconds)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {previewExam && (
        <ExamPreviewModal
          initialExam={previewExam}
          initialExtractedImages={previewImages}
          onCancel={() => {
            setPreviewExam(null);
            setPreviewImages([]);
          }}
          onSave={(saved) => {
            onSaveExam(saved);
            setPreviewExam(null);
            setPreviewImages([]);
          }}
        />
      )}
    </div>
  );
}
