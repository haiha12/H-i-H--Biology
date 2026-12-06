import { ClipboardPaste, ImagePlus, Plus, Table2, Trash2, X } from 'lucide-react';
import { useRef, useState } from 'react';
import type { QuestionTableData } from '../types/study';
import {
  compressDataUrlIfNeeded,
  fileToDataUrl,
  parseDelimitedTableText,
} from '../utils/mediaExtractor';

interface QuestionMediaEditorProps {
  questionLabel: string;
  images?: string[];
  tableData?: QuestionTableData;
  onChangeImages: (nextImages: string[]) => void;
  onChangeTable: (nextTable: QuestionTableData | undefined) => void;
}

export function QuestionMediaEditor({
  questionLabel,
  images = [],
  tableData,
  onChangeImages,
  onChangeTable,
}: QuestionMediaEditorProps) {
  const imgInputRef = useRef<HTMLInputElement>(null);
  const [showTableEditor, setShowTableEditor] = useState(Boolean(tableData));
  const [pasteTableText, setPasteTableText] = useState('');
  const [tableParseError, setTableParseError] = useState<string | null>(null);

  const handleUploadImageFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const next = [...images];
    for (const file of Array.from(files)) {
      try {
        const rawUrl = await fileToDataUrl(file);
        const compressed = await compressDataUrlIfNeeded(rawUrl);
        if (!next.includes(compressed)) {
          next.push(compressed);
        }
      } catch {
        // Skip unreadable image file
      }
    }
    onChangeImages(next);
    e.target.value = '';
  };

  const handleInitEmptyTable = () => {
    setShowTableEditor(true);
    if (!tableData) {
      onChangeTable({
        headers: ['Chỉ tiêu', 'Nhóm 1', 'Nhóm 2'],
        rows: [
          ['Mẫu đối chứng', '0', '0'],
          ['Mẫu thí nghiệm', '0', '0'],
        ],
      });
    }
  };

  const handleParseTablePaste = () => {
    setTableParseError(null);
    const parsed = parseDelimitedTableText(pasteTableText);
    if (!parsed) {
      setTableParseError(
        'Chưa nhận diện được bảng (cần tối thiểu 2 dòng và 2 cột ngăn bằng Tab từ Excel/Word hoặc dấu |).'
      );
      return;
    }
    onChangeTable(parsed);
    setShowTableEditor(true);
    setPasteTableText('');
  };

  const updateHeaderCell = (colIdx: number, val: string) => {
    if (!tableData) return;
    onChangeTable({
      ...tableData,
      headers: tableData.headers.map((h, idx) => (idx === colIdx ? val : h)),
    });
  };

  const updateBodyCell = (rowIdx: number, colIdx: number, val: string) => {
    if (!tableData) return;
    onChangeTable({
      ...tableData,
      rows: tableData.rows.map((row, rIdx) =>
        rIdx === rowIdx ? row.map((c, cIdx) => (cIdx === colIdx ? val : c)) : row
      ),
    });
  };

  const addRow = () => {
    if (!tableData) return;
    onChangeTable({
      ...tableData,
      rows: [...tableData.rows, new Array(tableData.headers.length).fill('')],
    });
  };

  const addColumn = () => {
    if (!tableData) return;
    onChangeTable({
      headers: [...tableData.headers, `Cột ${tableData.headers.length + 1}`],
      rows: tableData.rows.map((row) => [...row, '']),
    });
  };

  return (
    <div className="space-y-2.5 pt-2 border-t border-[#F7DCE8]/70 dark:border-[#3C2D35]/70">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-[#6B7280] dark:text-[#B6A3AB]">
          Hình ảnh & Bảng số liệu ({images.length} ảnh{tableData ? ' · 1 bảng' : ''})
        </span>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={imgInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handleUploadImageFiles}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => imgInputRef.current?.click()}
            className="inline-flex items-center gap-1 rounded-lg border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFF7FA] dark:bg-[#2A2026] px-2.5 py-1 text-[11px] font-semibold text-[#C94A7B] dark:text-[#F9A8D4] hover:bg-[#FDEAF2] cursor-pointer whitespace-nowrap shrink-0"
          >
            <ImagePlus className="h-3.5 w-3.5" />
            <span>+ Thêm ảnh</span>
          </button>

          {!tableData ? (
            <button
              type="button"
              onClick={handleInitEmptyTable}
              className="inline-flex items-center gap-1 rounded-lg border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFF7FA] dark:bg-[#2A2026] px-2.5 py-1 text-[11px] font-semibold text-[#374151] dark:text-[#E7DCE0] hover:bg-[#FDEAF2] cursor-pointer whitespace-nowrap shrink-0"
            >
              <Table2 className="h-3.5 w-3.5" />
              <span>+ Thêm bảng</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowTableEditor((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded-lg border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFF7FA] dark:bg-[#2A2026] px-2.5 py-1 text-[11px] font-semibold text-[#374151] dark:text-[#E7DCE0] hover:bg-[#FDEAF2] cursor-pointer whitespace-nowrap shrink-0"
            >
              <Table2 className="h-3.5 w-3.5" />
              <span>{showTableEditor ? 'Thu gọn bảng' : 'Sửa bảng'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Attached Images Strip */}
      {images.length > 0 && (
        <div className="flex flex-wrap gap-2.5">
          {images.map((src, idx) => (
            <div
              key={`${idx}_${src.slice(0, 24)}`}
              className="relative h-20 w-28 overflow-hidden rounded-xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFFDFB] dark:bg-[#161215]"
            >
              <img
                src={src}
                alt={`Ảnh ${idx + 1} của ${questionLabel}`}
                referrerPolicy="no-referrer"
                className="h-full w-full object-contain p-1"
              />
              <button
                type="button"
                onClick={() => onChangeImages(images.filter((_, i) => i !== idx))}
                aria-label={`Xóa ảnh ${idx + 1} của ${questionLabel}`}
                className="absolute top-1 right-1 inline-flex h-5 w-5 items-center justify-center rounded-full bg-black/65 text-white hover:bg-[#DC2626] cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Visual + Paste Table Editor */}
      {showTableEditor && (
        <div className="rounded-xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFF7FA]/70 dark:bg-[#2A2026]/70 p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-[#1F2937] dark:text-[#FAF4F6]">
              Bảng số liệu thí nghiệm · {questionLabel}
            </span>
            <div className="flex items-center gap-2">
              {tableData && (
                <>
                  <button
                    type="button"
                    onClick={addRow}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#F7DCE8] dark:border-[#3C2D35] bg-white dark:bg-[#211A1E] px-2 py-1 text-[11px] font-semibold text-[#374151] dark:text-[#E7DCE0] cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                    <span>Thêm dòng</span>
                  </button>
                  <button
                    type="button"
                    onClick={addColumn}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#F7DCE8] dark:border-[#3C2D35] bg-white dark:bg-[#211A1E] px-2 py-1 text-[11px] font-semibold text-[#374151] dark:text-[#E7DCE0] cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                    <span>Thêm cột</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onChangeTable(undefined);
                      setShowTableEditor(false);
                    }}
                    aria-label={`Xóa bảng của ${questionLabel}`}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-[#DC2626] hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>Xóa bảng</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {tableData && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr>
                    {tableData.headers.map((h, cIdx) => (
                      <th key={cIdx} className="p-1">
                        <input
                          type="text"
                          value={h}
                          onChange={(e) => updateHeaderCell(cIdx, e.target.value)}
                          aria-label={`Tiêu đề cột ${cIdx + 1}`}
                          className="w-full min-w-[84px] rounded-lg border border-[#F7DCE8] dark:border-[#3C2D35] bg-white dark:bg-[#211A1E] px-2 py-1 text-[11px] font-bold text-[#1F2937] dark:text-[#FAF4F6]"
                        />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {tableData.rows.map((row, rIdx) => (
                    <tr key={rIdx}>
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="p-1">
                          <input
                            type="text"
                            value={cell}
                            onChange={(e) => updateBodyCell(rIdx, cIdx, e.target.value)}
                            aria-label={`Ô dòng ${rIdx + 1} cột ${cIdx + 1}`}
                            className="w-full min-w-[84px] rounded-lg border border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFFDFB] dark:bg-[#161215] px-2 py-1 text-[11px] text-[#374151] dark:text-[#E7DCE0]"
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Quick Paste from Word / Excel */}
          <div className="space-y-1.5 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={pasteTableText}
                onChange={(e) => setPasteTableText(e.target.value)}
                onPaste={(e) => {
                  const pasted = e.clipboardData.getData('text');
                  if (pasted.includes('\n') && (pasted.includes('\t') || pasted.includes('|'))) {
                    e.preventDefault();
                    const parsed = parseDelimitedTableText(pasted);
                    if (parsed) {
                      onChangeTable(parsed);
                      setTableParseError(null);
                    } else {
                      setPasteTableText(pasted);
                    }
                  }
                }}
                placeholder="Hoặc dán trực tiếp bảng copy từ Word / Excel vào đây..."
                className="flex-1 min-w-[220px] rounded-lg border border-[#F7DCE8] dark:border-[#3C2D35] bg-white dark:bg-[#211A1E] px-2.5 py-1.5 text-[11px] text-[#374151] dark:text-[#E7DCE0]"
              />
              <button
                type="button"
                onClick={handleParseTablePaste}
                className="inline-flex items-center gap-1 rounded-lg bg-[#F9B4CD] dark:bg-[#F48FB1] px-2.5 py-1.5 text-[11px] font-semibold text-[#4D162C] dark:text-[#2B0D19] hover:bg-[#F59DBE] cursor-pointer whitespace-nowrap shrink-0"
              >
                <ClipboardPaste className="h-3 w-3" />
                <span>Tạo bảng từ dán</span>
              </button>
            </div>
            {tableParseError && (
              <p className="text-[11px] text-[#DC2626] dark:text-rose-400">
                {tableParseError}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
