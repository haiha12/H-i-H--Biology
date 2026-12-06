import { X, ZoomIn } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { QuestionTableData } from '../types/study';

interface QuestionMediaViewProps {
  tableData?: QuestionTableData;
  images?: string[];
  compact?: boolean;
}

export function QuestionMediaView({
  tableData,
  images,
  compact = false,
}: QuestionMediaViewProps) {
  const [zoomedSrc, setZoomedSrc] = useState<string | null>(null);

  useEffect(() => {
    if (!zoomedSrc) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoomedSrc(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zoomedSrc]);

  const hasTable = Boolean(tableData && tableData.headers.length > 0);
  const hasImages = Boolean(images && images.length > 0);

  if (!hasTable && !hasImages) return null;

  return (
    <div className="space-y-3">
      {hasTable && tableData && (
        <div className="overflow-x-auto rounded-xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-white dark:bg-[#211A1E]">
          <table className="w-full text-left text-[11px] sm:text-xs">
            <thead>
              <tr className="border-b border-[#F7DCE8] dark:border-[#3C2D35] bg-[#FFFDFB] dark:bg-[#161215]">
                {tableData.headers.map((h, hIdx) => (
                  <th
                    key={hIdx}
                    className={`px-2 py-2 font-semibold text-[#1F2937] dark:text-[#FAF4F6] ${
                      hIdx === 0 ? '' : 'whitespace-nowrap text-right'
                    }`}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F7DCE8] dark:divide-[#3C2D35]">
              {tableData.rows.map((row, rIdx) => (
                <tr key={rIdx}>
                  {row.map((cell, cIdx) => (
                    <td
                      key={cIdx}
                      className={`px-2 py-2 ${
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
      )}

      {hasImages && images && (
        <div
          className={`grid gap-2.5 ${
            images.length === 1 || compact
              ? 'grid-cols-1 sm:grid-cols-2'
              : 'grid-cols-1 sm:grid-cols-2'
          }`}
        >
          {images.map((src, idx) => (
            <div
              key={`${idx}_${src.slice(0, 24)}`}
              className="group relative overflow-hidden rounded-xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-white dark:bg-[#211A1E] p-2"
            >
              <button
                type="button"
                onClick={() => setZoomedSrc(src)}
                aria-label={`Phóng to hình minh họa ${idx + 1}`}
                className="relative block w-full cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E87CA6] rounded-lg overflow-hidden"
              >
                <img
                  src={src}
                  alt={`Hình minh họa câu hỏi ${idx + 1}`}
                  referrerPolicy="no-referrer"
                  className={`mx-auto w-auto max-w-full object-contain rounded-lg bg-[#FFFDFB] dark:bg-[#161215] ${
                    compact ? 'max-h-48' : 'max-h-72'
                  }`}
                />
                <span className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-lg bg-black/60 px-2 py-1 text-[11px] font-medium text-white opacity-85 group-hover:opacity-100 transition-opacity">
                  <ZoomIn className="h-3 w-3" />
                  <span>Phóng to</span>
                </span>
              </button>
            </div>
          ))}
        </div>
      )}

      {zoomedSrc && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Xem ảnh phóng to"
          onClick={() => setZoomedSrc(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[90vh] max-w-4xl rounded-2xl border border-[#F7DCE8] dark:border-[#3C2D35] bg-white dark:bg-[#211A1E] p-3 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setZoomedSrc(null)}
              aria-label="Đóng ảnh phóng to"
              className="absolute -top-3 -right-3 inline-flex h-8 w-8 items-center justify-center rounded-full bg-white dark:bg-[#211A1E] border border-[#F7DCE8] dark:border-[#3C2D35] text-[#374151] dark:text-[#E7DCE0] shadow-md cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
            <img
              src={zoomedSrc}
              alt="Hình minh họa phóng to"
              referrerPolicy="no-referrer"
              className="max-h-[82vh] max-w-full object-contain rounded-xl"
            />
          </div>
        </div>
      )}
    </div>
  );
}
