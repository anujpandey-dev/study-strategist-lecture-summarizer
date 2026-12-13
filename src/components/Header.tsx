import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Download,
  FileCode2,
  FileText,
  FileType2,
  GraduationCap,
  Loader2,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
} from 'lucide-react';
import type { StudyGuide } from '../types/studyGuide';
import type { ExportFormat } from '../utils/exportStudyGuide';

interface HeaderProps {
  isSidebarOpen: boolean;
  onToggleSidebar: () => void;
  activeGuide: StudyGuide | null;
  onExport: (format: ExportFormat) => Promise<void>;
  onGoHome: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

const EXPORT_OPTIONS: {
  format: ExportFormat;
  label: string;
  extension: string;
  icon: typeof FileText;
}[] = [
  { format: 'pdf', label: 'Download as PDF', extension: '.pdf', icon: FileType2 },
  { format: 'docx', label: 'Download as Word Document', extension: '.docx', icon: FileText },
  { format: 'md', label: 'Download as Markdown', extension: '.md', icon: FileCode2 },
  { format: 'txt', label: 'Download as Plain Text', extension: '.txt', icon: FileText },
];

export function Header({
  isSidebarOpen,
  onToggleSidebar,
  activeGuide,
  onExport,
  onGoHome,
  theme,
  onToggleTheme,
}: HeaderProps) {
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);
  const [exportingFormat, setExportingFormat] = useState<ExportFormat | null>(null);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isExportMenuOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsExportMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsExportMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isExportMenuOpen]);

  const handleSelectFormat = async (format: ExportFormat) => {
    setExportingFormat(format);
    try {
      await onExport(format);
    } finally {
      setExportingFormat(null);
      setIsExportMenuOpen(false);
    }
  };

  return (
    <header className="sticky top-0 z-20 h-16 bg-white/95 dark:bg-[#1E293B]/95 backdrop-blur-xs border-b border-slate-200/90 dark:border-slate-700/80 px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4 transition-colors duration-200">
      {/* Left Zone: Mobile Hamburger / Desktop Sidebar Toggle + App Title */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label={isSidebarOpen ? 'Close navigation menu' : 'Open navigation menu'}
          title={isSidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
          className="w-11 h-11 -ml-1.5 rounded-lg inline-flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700/60 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 cursor-pointer"
        >
          <Menu className="w-5 h-5 lg:hidden" aria-hidden="true" />
          <span className="hidden lg:inline-flex">
            {isSidebarOpen ? (
              <PanelLeftClose className="w-[18px] h-[18px]" aria-hidden="true" />
            ) : (
              <PanelLeftOpen className="w-[18px] h-[18px]" aria-hidden="true" />
            )}
          </span>
        </button>

        <button
          type="button"
          onClick={onGoHome}
          className="flex items-center gap-2.5 min-w-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-md cursor-pointer"
        >
          <span className="w-8 h-8 rounded-lg bg-[#4F46E5] dark:bg-[#6366F1] text-white inline-flex items-center justify-center shrink-0">
            <GraduationCap className="w-[18px] h-[18px]" aria-hidden="true" />
          </span>
          <span className="flex items-baseline gap-2 min-w-0">
            <span className="font-display font-bold text-sm sm:text-base tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
              Study Strategist
            </span>
            <span
              className="hidden md:inline text-slate-300 dark:text-slate-600"
              aria-hidden="true"
            >
              /
            </span>
            <span className="hidden md:inline text-sm font-normal text-slate-500 dark:text-slate-400 truncate">
              Video Lecture Summarizer
            </span>
          </span>
        </button>
      </div>

      {/* Right Zone: Export Study Guide Dropdown + Light/Dark Theme Toggle */}
      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            disabled={!activeGuide || exportingFormat !== null}
            aria-expanded={isExportMenuOpen}
            aria-haspopup="menu"
            onClick={() => setIsExportMenuOpen((open) => !open)}
            title={
              activeGuide
                ? 'Export study guide in PDF, DOCX, Markdown, or TXT'
                : 'Select or generate a study guide to export'
            }
            className="h-10 sm:h-10 px-3 sm:px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/70 disabled:opacity-45 disabled:cursor-not-allowed text-slate-800 dark:text-slate-100 text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 cursor-pointer"
          >
            {exportingFormat ? (
              <Loader2 className="w-4 h-4 animate-spin text-[#4F46E5] dark:text-[#6366F1] shrink-0" />
            ) : (
              <Download
                className="w-4 h-4 text-[#4F46E5] dark:text-[#6366F1] shrink-0"
                aria-hidden="true"
              />
            )}
            <span className="hidden sm:inline">Export Study Guide</span>
            <span className="sm:hidden">Export</span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
          </button>

          {isExportMenuOpen && activeGuide && (
            <div
              role="menu"
              aria-label="Export study guide formats"
              className="absolute right-0 mt-2 w-64 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 shadow-lg py-1.5 z-40"
            >
              {EXPORT_OPTIONS.map((item) => {
                const Icon = item.icon;
                const isBusy = exportingFormat === item.format;
                return (
                  <button
                    key={item.format}
                    type="button"
                    role="menuitem"
                    disabled={exportingFormat !== null}
                    onClick={() => void handleSelectFormat(item.format)}
                    className="w-full min-h-[44px] px-3.5 py-2 text-left text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/80 flex items-center justify-between gap-3 transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      {isBusy ? (
                        <Loader2 className="w-4 h-4 animate-spin text-[#4F46E5] dark:text-[#6366F1] shrink-0" />
                      ) : (
                        <Icon
                          className="w-4 h-4 text-[#4F46E5] dark:text-[#6366F1] shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <span className="truncate">{item.label}</span>
                    </span>
                    <span className="font-mono text-xs text-slate-400 dark:text-slate-500 shrink-0">
                      {item.extension}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className="w-10 h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/70 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 inline-flex items-center justify-center transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 cursor-pointer"
        >
          {theme === 'dark' ? (
            <Sun className="w-4 h-4 text-amber-400" aria-hidden="true" />
          ) : (
            <Moon className="w-4 h-4 text-slate-600" aria-hidden="true" />
          )}
        </button>
      </div>
    </header>
  );
}
