import { CheckCircle2, ImagePlus, Trash2, UploadCloud, Wand2 } from 'lucide-react';
import { useRef, useState } from 'react';
import type { Exam, ExamPartType, ExtractedFileImage } from '../types/study';
import { extractImagesFromFiles } from '../utils/fileExtractor';
import { autoMatchImagesToExam } from '../utils/mediaExtractor';

interface AutoImageImportBoxProps {
  exam: Exam;
  extractedImages: ExtractedFileImage[];
  onChangeExtractedImages: (next: ExtractedFileImage[]) => void;
  onApplyExamUpdate: (updatedExam: Exam, feedback: string) => void;
}

export function AutoImageImportBox({
  exam,
  extractedImages,
  onChangeExtractedImages,
  onApplyExamUpdate,
}: AutoImageImportBoxProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isExtracting, setIsExtracting] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [matchMode, setMatchMode] = useState<'smart' | 'sequential'>('smart');
  const [startPart, setStartPart] = useState<ExamPartType>('part1');
  const [startNumber, setStartNumber] = useState<number>(1);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  const handleIncomingFiles = async (files: FileList | File[]) => {
    if (!files || files.length === 0) return;
    setIsExtracting(true);
    setStatusMessage(null);
    try {
      const newlyExtracted = await extractImagesFromFiles(files);
      if (newlyExtracted.length === 0) {
        setStatusMessage({
          type: 'err',
          text: 'Không tìm thấy ảnh nhúng nào trong tệp vừa chọn. Bạn có thể chọn trực tiếp ảnh (.png, .jpg) hoặc dán ảnh vào từng câu bên dưới.',
        });
        return;
      }

      const combined = [...extractedImages, ...newlyExtracted];
      onChangeExtractedImages(combined);

      // Immediately auto-assign newly extracted images when pushed up
      const { updatedExam, matchedCount } = autoMatchImagesToExam(
        exam,
        newlyExtracted,
        {
          mode: matchMode,
          startPart,
          startNumber,
        }
      );

      onApplyExamUpdate(
        updatedExam,
        `Đã trích xuất ${newlyExtracted.length} ảnh từ tệp và tự động gắn vào ${matchedCount} câu hỏi.`
      );
      setStatusMessage({
        type: 'ok',
        text: `Đã trích xuất ${newlyExtracted.length} ảnh và tự động gắn ${matchedCount} ảnh vào các câu hỏi tương ứng.`,
      });
    } catch (err) {
      setStatusMessage({
        type: 'err',
        text:
          err instanceof Error
            ? err.message
            : 'Không thể đọc ảnh từ tệp đã chọn.',
      });
    } finally {
      setIsExtracting(false);
    }
  };

  const handleAutoAssignAll = () => {
    if (extractedImages.length === 0) return;
    const { updatedExam, matchedCount, assignments } = autoMatchImagesToExam(
      exam,
      extractedImages,
      {
        mode: matchMode,
        startPart,
        startNumber,
      }
    );
    const previewSummary = assignments
      .slice(0, 3)
      .map(
        (a) =>
          `${a.part === 'part1' ? 'Phần I' : a.part === 'part2' ? 'Phần II' : 'Phần III'} Câu ${a.questionNumber}`
      )
      .join(', ');
    const suffix = assignments.length > 3 ? ` và ${assignments.length - 3} câu khác` : '';
    const msg = `Đã tự động nhập ${matchedCount} ảnh vào: ${previewSummary}${suffix}.`;
    onApplyExamUpdate(updatedExam, msg);
    setStatusMessage({ type: 'ok', text: msg });
  };

  const handleManualTargetChange = (
    imageId: string,
    patch: { suggestedPart?: ExamPartType; suggestedQuestionNumber?: number }
  ) => {
    onChangeExtractedImages(
      extractedImages.map((img) =>
        img.id === imageId ? { ...img, ...patch } : img
      )
    );
  };

  const handleAssignSingleImage = (img: ExtractedFileImage) => {
    const targetPart: ExamPartType = img.suggestedPart || 'part1';
    const fallbackList =
      targetPart === 'part1'
        ? exam.part1
        : targetPart === 'part2'
          ? exam.part2
          : exam.part3;
    const targetNum =
      img.suggestedQuestionNumber ?? fallbackList[0]?.number ?? 1;

    const { updatedExam, matchedCount } = autoMatchImagesToExam(
      exam,
      [{ ...img, suggestedPart: targetPart, suggestedQuestionNumber: targetNum }],
      { mode: 'smart' }
    );

    if (matchedCount === 0) {
      setStatusMessage({
        type: 'err',
        text: `Không tìm thấy Câu ${targetNum} ở ${
          targetPart === 'part1'
            ? 'Phần I'
            : targetPart === 'part2'
              ? 'Phần II'
              : 'Phần III'
        } để gắn ảnh.`,
      });
      return;
    }

    const msg = `Đã gắn "${img.label}" vào ${
      targetPart === 'part1'
        ? 'Phần I'
        : targetPart === 'part2'
          ? 'Phần II'
          : 'Phần III'
    } · Câu ${targetNum}.`;
    onApplyExamUpdate(updatedExam, msg);
    setStatusMessage({ type: 'ok', text: msg });
  };

  return (
    <section
      aria-label="Ô tự động nhập ảnh từ file vào các câu hỏi"
      className="rounded-2xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFF7FA] dark:bg-[#2A2026] p-3 space-y-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-bold text-[#1F2937] dark:text-[#FAF4F6] flex items-center gap-1.5">
            <ImagePlus className="h-4 w-4 text-[#C94A7B] dark:text-[#F9A8D4]" />
            <span>Tự động nhập ảnh từ file vào các câu</span>
          </h3>
          <p className="text-[11px] text-[#6B7280] dark:text-[#B6A3AB]">
            Đẩy file Word (.doc/.docx), PDF hoặc nhiều ảnh (ví dụ: cau1.png, p2_c2.jpg) để tự động gắn hình vào đúng câu sau khi đã lên câu hỏi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".doc,.docx,.pdf,image/*"
            multiple
            onChange={(e) => {
              if (e.target.files) void handleIncomingFiles(e.target.files);
              e.target.value = '';
            }}
            className="hidden"
          />
          <button
            type="button"
            disabled={isExtracting}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-white dark:bg-[#211A1E] px-3 py-1.5 text-xs font-semibold text-[#C94A7B] dark:text-[#F9A8D4] hover:bg-[#FDEAF2] cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            <UploadCloud className="h-3.5 w-3.5" />
            <span>{isExtracting ? 'Đang lấy ảnh...' : 'Chọn file lấy ảnh'}</span>
          </button>

          {extractedImages.length > 0 && (
            <button
              type="button"
              onClick={handleAutoAssignAll}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#F9B4CD] dark:bg-[#F48FB1] px-3.5 py-1.5 text-xs font-semibold text-[#4D162C] dark:text-[#2B0D19] hover:bg-[#F59DBE] cursor-pointer whitespace-nowrap shrink-0"
            >
              <Wand2 className="h-3.5 w-3.5" />
              <span>Tự động gắn {extractedImages.length} ảnh vào câu</span>
            </button>
          )}
        </div>
      </div>

      {/* Drop Zone + Mode Selector */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          if (e.dataTransfer.files) void handleIncomingFiles(e.dataTransfer.files);
        }}
        className={`rounded-xl border border-dashed px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 transition-colors ${
          isDragging
            ? 'border-[#F28BB2] bg-[#FDEAF2]/70 dark:bg-[#3D1F2E]/70'
            : 'border-[#F7DCE8] dark:border-[#3C2D35] bg-white/80 dark:bg-[#211A1E]/80'
        }`}
      >
        <span className="text-[11px] text-[#6B7280] dark:text-[#B6A3AB]">
          Kéo thả tệp Word/PDF hoặc bộ ảnh vào ô này để tự động trích xuất & phân bổ vào câu hỏi.
        </span>

        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <label htmlFor="auto-img-mode" className="font-semibold text-[#374151] dark:text-[#E7DCE0]">
            Chế độ gắn:
          </label>
          <select
            id="auto-img-mode"
            value={matchMode}
            onChange={(e) => setMatchMode(e.target.value as 'smart' | 'sequential')}
            className="rounded-lg border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFFDFB] dark:bg-[#161215] px-2 py-1 text-[11px] text-[#374151] dark:text-[#E7DCE0]"
          >
            <option value="smart">Tự động khớp theo tên / vị trí Câu</option>
            <option value="sequential">Gắn lần lượt từ câu...</option>
          </select>

          {matchMode === 'sequential' && (
            <div className="flex items-center gap-1.5">
              <select
                value={startPart}
                onChange={(e) => setStartPart(e.target.value as ExamPartType)}
                aria-label="Phần bắt đầu gắn ảnh lần lượt"
                className="rounded-lg border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFFDFB] dark:bg-[#161215] px-2 py-1 text-[11px] text-[#374151] dark:text-[#E7DCE0]"
              >
                <option value="part1">Phần I</option>
                <option value="part2">Phần II</option>
                <option value="part3">Phần III</option>
              </select>
              <input
                type="number"
                min={1}
                max={100}
                value={startNumber}
                onChange={(e) => setStartNumber(Math.max(1, Number(e.target.value) || 1))}
                aria-label="Số câu bắt đầu gắn ảnh"
                className="w-14 rounded-lg border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFFDFB] dark:bg-[#161215] px-2 py-1 text-[11px] font-mono-tabular text-[#374151] dark:text-[#E7DCE0]"
              />
            </div>
          )}
        </div>
      </div>

      {/* Extracted Images Pool */}
      {extractedImages.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-48 overflow-y-auto pr-1">
          {extractedImages.map((img) => (
            <div
              key={img.id}
              className="flex items-center gap-2.5 rounded-xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-white dark:bg-[#211A1E] p-2"
            >
              <img
                src={img.dataUrl}
                alt={img.label}
                referrerPolicy="no-referrer"
                className="h-14 w-16 shrink-0 rounded-lg border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFFDFB] dark:bg-[#161215] object-contain p-0.5"
              />
              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="truncate text-[11px] font-semibold text-[#1F2937] dark:text-[#FAF4F6]">
                  {img.label}
                </p>
                <div className="flex items-center gap-1">
                  <select
                    value={img.suggestedPart || 'part1'}
                    onChange={(e) =>
                      handleManualTargetChange(img.id, {
                        suggestedPart: e.target.value as ExamPartType,
                      })
                    }
                    aria-label={`Chọn phần cho ${img.label}`}
                    className="rounded-md border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFFDFB] dark:bg-[#161215] px-1.5 py-0.5 text-[11px] text-[#374151] dark:text-[#E7DCE0]"
                  >
                    <option value="part1">P.I</option>
                    <option value="part2">P.II</option>
                    <option value="part3">P.III</option>
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={img.suggestedQuestionNumber ?? 1}
                    onChange={(e) =>
                      handleManualTargetChange(img.id, {
                        suggestedQuestionNumber: Math.max(
                          1,
                          Number(e.target.value) || 1
                        ),
                      })
                    }
                    aria-label={`Số câu cho ${img.label}`}
                    className="w-12 rounded-md border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFFDFB] dark:bg-[#161215] px-1.5 py-0.5 text-[11px] font-mono-tabular text-[#374151] dark:text-[#E7DCE0]"
                  />
                  <button
                    type="button"
                    onClick={() => handleAssignSingleImage(img)}
                    className="rounded-md bg-[#FDEAF2] dark:bg-[#3D1F2E] px-2 py-0.5 text-[11px] font-semibold text-[#C94A7B] dark:text-[#F9A8D4] hover:bg-[#F9B4CD] hover:text-[#4D162C] cursor-pointer whitespace-nowrap"
                  >
                    Gắn
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeExtractedImages(
                        extractedImages.filter((item) => item.id !== img.id)
                      )
                    }
                    aria-label={`Bỏ ${img.label} khỏi danh sách`}
                    className="p-0.5 text-[#9CA3AF] hover:text-[#DC2626] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {statusMessage && (
        <p
          className={`flex items-center gap-1.5 text-[11px] font-semibold ${
            statusMessage.type === 'ok'
              ? 'text-[#059669] dark:text-emerald-400'
              : 'text-[#DC2626] dark:text-rose-400'
          }`}
        >
          {statusMessage.type === 'ok' && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />}
          <span>{statusMessage.text}</span>
        </p>
      )}
    </section>
  );
}
