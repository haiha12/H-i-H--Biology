import { Menu, X } from 'lucide-react';
import { useState } from 'react';

export type ActiveTab = 'overview' | 'roadmap' | 'exams' | 'mistakes';

interface HeaderProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  mistakeCount: number;
  onOpenBackup: () => void;
}

const NAV_ITEMS: Array<{ id: ActiveTab; label: string }> = [
  { id: 'overview', label: 'Tổng quan' },
  { id: 'roadmap', label: 'Lộ trình 30 ngày' },
  { id: 'exams', label: 'Phòng luyện đề' },
  { id: 'mistakes', label: 'Sổ tay lỗi sai' },
];

export function Header({
  activeTab,
  onSelectTab,
  mistakeCount,
  onOpenBackup,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNavClick = (tab: ActiveTab) => {
    onSelectTab(tab);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-30 border-b border-[#F2DFE4] dark:border-[#3C2D35] bg-[#FFFBF7]/95 dark:bg-[#161215]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
        {/* Zone 1: Single-line Brand wordmark */}
        <button
          type="button"
          onClick={() => handleNavClick('overview')}
          className="text-left text-xl font-bold tracking-tight text-[#1F2937] dark:text-[#FAF4F6] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BE185D] rounded-lg"
        >
          BioSprint 30
        </button>

        {/* Zone 2: Concise single-line nav links */}
        <nav
          aria-label="Điều hướng chính"
          className="hidden md:flex items-center gap-6"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            const displayLabel =
              item.id === 'mistakes' && mistakeCount > 0
                ? `${item.label} (${mistakeCount})`
                : item.label;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative py-1.5 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#BE185D] rounded ${
                  isActive
                    ? 'text-[#BE185D] dark:text-[#F472B6]'
                    : 'text-[#4B5563] dark:text-[#C5B3BA] hover:text-[#1F2937] dark:hover:text-[#FAF4F6]'
                }`}
              >
                {displayLabel}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[15px] h-0.5 bg-[#BE185D] dark:bg-[#F472B6]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenBackup}
            className="hidden sm:inline-flex items-center justify-center rounded-xl bg-[#BE185D] dark:bg-[#DB2777] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#9D174D] dark:hover:bg-[#BE185D] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BE185D]"
          >
            Sao lưu & Cài đặt
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Đóng menu điều hướng' : 'Mở menu điều hướng'}
            aria-expanded={mobileMenuOpen}
            className="inline-flex md:hidden h-10 w-10 items-center justify-center rounded-xl border border-[#F2DFE4] dark:border-[#3C2D35] bg-white dark:bg-[#211A1E] text-[#374151] dark:text-[#FAF4F6]"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-[#F2DFE4] dark:border-[#3C2D35] bg-[#FFFBF7] dark:bg-[#161215] px-4 py-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            const displayLabel =
              item.id === 'mistakes' && mistakeCount > 0
                ? `${item.label} (${mistakeCount})`
                : item.label;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`block w-full text-left rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                  isActive
                    ? 'bg-[#FCE7F3] dark:bg-[#3D1F2E] text-[#BE185D] dark:text-[#F472B6]'
                    : 'text-[#374151] dark:text-[#E7DCE0] hover:bg-[#FFF5F7] dark:hover:bg-[#2A2026]'
                }`}
              >
                {displayLabel}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onOpenBackup();
            }}
            className="mt-2 w-full rounded-xl bg-[#BE185D] px-4 py-2.5 text-sm font-semibold text-white"
          >
            Sao lưu & Cài đặt
          </button>
        </div>
      )}
    </header>
  );
}
