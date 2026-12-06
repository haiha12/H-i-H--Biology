import { Download, Moon, RotateCcw, Sun, Upload, X } from 'lucide-react';
import { useRef, useState } from 'react';
import type { AppDataState } from '../types/study';
import { toLocalDateKey, validateBackupPayload } from '../utils/roadmapUtils';

interface BackupModalProps {
  data: AppDataState;
  onClose: () => void;
  onImportData: (imported: AppDataState) => void;
  onUpdateTargetSchool: (school: string) => void;
  onToggleDarkMode: () => void;
  onResetAll: () => void;
}

export function BackupModal({
  data,
  onClose,
  onImportData,
  onUpdateTargetSchool,
  onToggleDarkMode,
  onResetAll,
}: BackupModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [targetSchool, setTargetSchool] = useState(data.settings.targetSchool);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleExportJson = () => {
    const jsonString = JSON.stringify(data, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `biobee-backup-${toLocalDateKey()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setFeedback({
      type: 'ok',
      text: 'Đã tải xuống tệp sao lưu JSON thành công!',
    });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const raw = await file.text();
      const validated = validateBackupPayload(raw);
      if (!validated.ok) {
        setFeedback({ type: 'err', text: validated.error });
        return;
      }
      onImportData(validated.data);
      setFeedback({
        type: 'ok',
        text: 'Khôi phục dữ liệu từ bản sao lưu JSON thành công!',
      });
    } catch {
      setFeedback({ type: 'err', text: 'Không thể đọc tệp đã chọn.' });
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveSchool = (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetSchool.trim()) return;
    onUpdateTargetSchool(targetSchool.trim());
    setFeedback({ type: 'ok', text: 'Đã cập nhật mục tiêu xét tuyển.' });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="backup-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
    >
      <div className="w-full max-w-lg rounded-2xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-white dark:bg-[#211A1E] p-6 shadow-xl space-y-5">
        <div className="flex items-center justify-between">
          <h2
            id="backup-modal-title"
            className="text-lg font-bold text-[#1F2937] dark:text-[#FAF4F6]"
          >
            Sao lưu dữ liệu & Cài đặt
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cài đặt"
            className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#FFF7FA] dark:hover:bg-[#2A2026] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Target School & Dark Mode */}
        <form onSubmit={handleSaveSchool} className="space-y-2.5">
          <label htmlFor="target-school-input" className="block text-xs font-semibold text-[#374151] dark:text-[#E7DCE0]">
            Mục tiêu trường / ngành xét tuyển
          </label>
          <div className="flex gap-2">
            <input
              id="target-school-input"
              type="text"
              value={targetSchool}
              onChange={(e) => setTargetSchool(e.target.value)}
              className="flex-1 rounded-xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFFDFB] dark:bg-[#161215] px-3 py-2 text-xs text-[#374151] dark:text-[#E7DCE0]"
            />
            <button
              type="submit"
              className="rounded-xl bg-[#F9B4CD] dark:bg-[#F48FB1] px-4 py-2 text-xs font-semibold text-[#4D162C] dark:text-[#2B0D19] hover:bg-[#F59DBE] dark:hover:bg-[#F9A8D4] cursor-pointer"
            >
              Lưu
            </button>
          </div>
        </form>

        <div className="flex items-center justify-between rounded-2xl bg-[#FFF7FA] dark:bg-[#2A2026] border border-[#F7DCE8] dark:border-[#3C2D35] p-3.5">
          <div>
            <div className="text-xs font-bold text-[#1F2937] dark:text-[#FAF4F6]">
              Giao diện ban đêm dịu mắt
            </div>
            <div className="text-xs text-[#6B7280] dark:text-[#B6A3AB]">
              Giảm chói khi ôn thi và làm đề buổi tối
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleDarkMode}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-white dark:bg-[#211A1E] px-3.5 py-2 text-xs font-semibold text-[#374151] dark:text-[#E7DCE0] cursor-pointer"
          >
            {data.settings.darkMode ? (
              <>
                <Sun className="h-4 w-4 text-amber-400" />
                <span>Chế độ sáng</span>
              </>
            ) : (
              <>
                <Moon className="h-4 w-4 text-[#C94A7B]" />
                <span>Chế độ tối</span>
              </>
            )}
          </button>
        </div>

        {/* Export / Import JSON */}
        <div className="space-y-3 pt-2 border-t border-[#F7DCE8] dark:border-[#3C2D35]">
          <div>
            <h3 className="text-xs font-bold text-[#1F2937] dark:text-[#FAF4F6]">
              Sao lưu & Khôi phục JSON (LocalStorage)
            </h3>
            <p className="mt-0.5 text-xs text-[#6B7280] dark:text-[#B6A3AB]">
              Xuất toàn bộ lộ trình 30 ngày, To-do, đề thi đã nạp, lịch sử làm bài và Sổ tay lỗi sai để giữ an toàn khi đổi trình duyệt.
            </p>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportFile}
            className="hidden"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#F9B4CD] dark:bg-[#F48FB1] px-4 py-2.5 text-xs font-semibold text-[#4D162C] dark:text-[#2B0D19] hover:bg-[#F59DBE] dark:hover:bg-[#F9A8D4] cursor-pointer"
            >
              <Download className="h-4 w-4" />
              <span>Xuất bản sao lưu JSON</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFF7FA] dark:bg-[#2A2026] px-4 py-2.5 text-xs font-semibold text-[#374151] dark:text-[#E7DCE0] hover:bg-[#FDEAF2] dark:hover:bg-[#3D1F2E] cursor-pointer"
            >
              <Upload className="h-4 w-4" />
              <span>Nhập tệp JSON</span>
            </button>
          </div>
        </div>

        {feedback && (
          <p
            className={`text-xs font-semibold ${
              feedback.type === 'ok'
                ? 'text-[#059669] dark:text-emerald-400'
                : 'text-[#DC2626] dark:text-rose-400'
            }`}
          >
            {feedback.text}
          </p>
        )}

        {/* Reset to default */}
        <div className="pt-3 border-t border-[#F7DCE8] dark:border-[#3C2D35] flex items-center justify-between gap-2">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9CA3AF] hover:text-[#DC2626] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Khôi phục dữ liệu mặc định ban đầu</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-[#DC2626]">
                Xác nhận xóa dữ liệu hiện tại?
              </span>
              <button
                type="button"
                onClick={() => {
                  onResetAll();
                  setConfirmReset(false);
                  onClose();
                }}
                className="rounded-lg bg-[#DC2626] px-3 py-1 text-xs font-semibold text-white cursor-pointer"
              >
                Đồng ý
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="text-xs font-semibold text-[#6B7280] cursor-pointer"
              >
                Hủy
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2 text-xs font-semibold text-[#374151] dark:text-[#E7DCE0] hover:bg-[#FFF7FA] dark:hover:bg-[#2A2026] cursor-pointer"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
