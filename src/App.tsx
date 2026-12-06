import { useEffect, useState } from 'react';
import { BackupModal } from './components/BackupModal';
import { ExamBankView } from './components/ExamBankView';
import { ExamRoom } from './components/ExamRoom';
import { Header, type ActiveTab } from './components/Header';
import { MistakeBankView } from './components/MistakeBankView';
import { OverviewDashboard } from './components/OverviewDashboard';
import { RoadmapView } from './components/RoadmapView';
import { createInitialAppData } from './data/seedData';
import type {
  AppDataState,
  BusyPeriod,
  Exam,
  ExamAttempt,
  MistakeItem,
  StudyDay,
  TodoCategory,
  WeekdayIndex,
} from './types/study';

const STORAGE_KEY = 'biosprint30_phutho_v1';

function loadInitialState(): AppDataState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialAppData();
    const parsed = JSON.parse(raw) as Partial<AppDataState>;
    if (!parsed || !parsed.settings || !Array.isArray(parsed.roadmap)) {
      return createInitialAppData();
    }
    const seed = createInitialAppData();
    return {
      ...seed,
      ...parsed,
      settings: { ...seed.settings, ...parsed.settings },
      pomodoro: { ...seed.pomodoro, ...parsed.pomodoro },
      exams: Array.isArray(parsed.exams) && parsed.exams.length > 0 ? parsed.exams : seed.exams,
      quotes: Array.isArray(parsed.quotes) && parsed.quotes.length > 0 ? parsed.quotes : seed.quotes,
    };
  } catch {
    return createInitialAppData();
  }
}

export default function App() {
  const [data, setData] = useState<AppDataState>(() => loadInitialState());
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [selectedDayNumber, setSelectedDayNumber] = useState<number>(() => {
    const firstInProgress = data.roadmap.find((d) => d.status === 'in_progress');
    return firstInProgress?.dayNumber || 1;
  });
  const [activeExamId, setActiveExamId] = useState<string | null>(null);
  const [showBackupModal, setShowBackupModal] = useState(false);

  // Sync state to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore quota exceeded gracefully
    }
  }, [data]);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (data.settings.darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [data.settings.darkMode]);

  const handleToggleDarkMode = () => {
    setData((prev) => ({
      ...prev,
      settings: { ...prev.settings, darkMode: !prev.settings.darkMode },
    }));
  };

  const handleChangeExamDate = (examDate: string) => {
    setData((prev) => ({
      ...prev,
      settings: { ...prev.settings, examDate },
    }));
  };

  const handleRotateQuote = () => {
    setData((prev) => {
      if (prev.quotes.length <= 1) return prev;
      const idx = prev.quotes.findIndex((q) => q.id === prev.activeQuoteId);
      const nextIdx = (idx + 1) % prev.quotes.length;
      return { ...prev, activeQuoteId: prev.quotes[nextIdx].id };
    });
  };

  const handleAddCustomQuote = (text: string, author: string) => {
    const newId = `quote_${Date.now()}`;
    setData((prev) => ({
      ...prev,
      quotes: [{ id: newId, text, author, isCustom: true }, ...prev.quotes],
      activeQuoteId: newId,
    }));
  };

  const handleUpdateDay = (dayNumber: number, patch: Partial<StudyDay>) => {
    setData((prev) => ({
      ...prev,
      roadmap: prev.roadmap.map((d) =>
        d.dayNumber === dayNumber ? { ...d, ...patch } : d
      ),
    }));
  };

  const handleAddBusySlot = (
    weekday: WeekdayIndex,
    period: BusyPeriod,
    label: string
  ) => {
    setData((prev) => ({
      ...prev,
      busySlots: [
        ...prev.busySlots,
        { id: `busy_${Date.now()}`, weekday, period, label },
      ],
    }));
  };

  const handleRemoveBusySlot = (slotId: string) => {
    setData((prev) => ({
      ...prev,
      busySlots: prev.busySlots.filter((s) => s.id !== slotId),
    }));
  };

  const handleAddTodo = (
    dayNumber: number,
    title: string,
    category: TodoCategory
  ) => {
    setData((prev) => ({
      ...prev,
      todos: [
        {
          id: `todo_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          dayNumber,
          title,
          category,
          completed: false,
          createdAt: new Date().toISOString(),
        },
        ...prev.todos,
      ],
    }));
  };

  const handleToggleTodo = (todoId: string) => {
    setData((prev) => ({
      ...prev,
      todos: prev.todos.map((t) =>
        t.id === todoId ? { ...t, completed: !t.completed } : t
      ),
    }));
  };

  const handleDeleteTodo = (todoId: string) => {
    setData((prev) => ({
      ...prev,
      todos: prev.todos.filter((t) => t.id !== todoId),
    }));
  };

  const handleLogPomodoroMinutes = (dateKey: string, minutesToAdd: number) => {
    setData((prev) => ({
      ...prev,
      pomodoro: {
        ...prev.pomodoro,
        dailyLog: {
          ...prev.pomodoro.dailyLog,
          [dateKey]: (prev.pomodoro.dailyLog[dateKey] || 0) + minutesToAdd,
        },
      },
    }));
  };

  const handleSaveExam = (exam: Exam) => {
    setData((prev) => {
      const exists = prev.exams.some((e) => e.id === exam.id);
      return {
        ...prev,
        exams: exists
          ? prev.exams.map((e) => (e.id === exam.id ? exam : e))
          : [exam, ...prev.exams],
      };
    });
  };

  const handleDeleteExam = (examId: string) => {
    setData((prev) => ({
      ...prev,
      exams: prev.exams.filter((e) => e.id !== examId),
    }));
  };

  const handleCompleteAttempt = (
    attempt: ExamAttempt,
    newMistakes: MistakeItem[]
  ) => {
    setData((prev) => {
      // Avoid duplicate mistake entries for the same exam + part + questionNumber if unresolved
      const existingKeys = new Set(
        prev.mistakes
          .filter((m) => !m.resolved)
          .map((m) => `${m.examId}_${m.part}_${m.questionNumber}`)
      );
      const uniqueNew = newMistakes.filter(
        (m) => !existingKeys.has(`${m.examId}_${m.part}_${m.questionNumber}`)
      );
      return {
        ...prev,
        attempts: [attempt, ...prev.attempts],
        mistakes: [...uniqueNew, ...prev.mistakes],
      };
    });
  };

  const handleToggleMistakeResolved = (mistakeId: string) => {
    setData((prev) => ({
      ...prev,
      mistakes: prev.mistakes.map((m) =>
        m.id === mistakeId
          ? { ...m, resolved: !m.resolved, reviewCount: m.reviewCount + 1 }
          : m
      ),
    }));
  };

  const handleDeleteMistake = (mistakeId: string) => {
    setData((prev) => ({
      ...prev,
      mistakes: prev.mistakes.filter((m) => m.id !== mistakeId),
    }));
  };

  const activeExam = activeExamId
    ? data.exams.find((e) => e.id === activeExamId) || null
    : null;

  const unresolvedMistakesCount = data.mistakes.filter((m) => !m.resolved).length;

  return (
    <div className="min-h-screen bg-[#FFFBF7] dark:bg-[#161215] text-[#374151] dark:text-[#E7DCE0] transition-colors">
      <Header
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveExamId(null);
          setActiveTab(tab);
        }}
        mistakeCount={unresolvedMistakesCount}
        onOpenBackup={() => setShowBackupModal(true)}
      />

      <main
        className={`mx-auto px-4 py-6 sm:px-6 sm:py-8 ${
          activeExam ? 'max-w-[1380px]' : 'max-w-[1200px]'
        }`}
      >
        {activeExam ? (
          <ExamRoom
            exam={activeExam}
            darkMode={data.settings.darkMode}
            onToggleDarkMode={handleToggleDarkMode}
            onExit={() => setActiveExamId(null)}
            onCompleteAttempt={handleCompleteAttempt}
            onOpenMistakeBank={() => {
              setActiveExamId(null);
              setActiveTab('mistakes');
            }}
          />
        ) : (
          <>
            {activeTab === 'overview' && (
              <OverviewDashboard
                examDate={data.settings.examDate}
                sprintStartDate={data.settings.sprintStartDate}
                targetSchool={data.settings.targetSchool}
                darkMode={data.settings.darkMode}
                roadmap={data.roadmap}
                busySlots={data.busySlots}
                quotes={data.quotes}
                activeQuoteId={data.activeQuoteId}
                selectedDayNumber={selectedDayNumber}
                todos={data.todos}
                pomodoro={data.pomodoro}
                examsCount={data.exams.length}
                unresolvedMistakesCount={unresolvedMistakesCount}
                onChangeExamDate={handleChangeExamDate}
                onToggleDarkMode={handleToggleDarkMode}
                onRotateQuote={handleRotateQuote}
                onAddCustomQuote={handleAddCustomQuote}
                onAddTodo={handleAddTodo}
                onToggleTodo={handleToggleTodo}
                onDeleteTodo={handleDeleteTodo}
                onLogPomodoroMinutes={handleLogPomodoroMinutes}
                onSelectTab={setActiveTab}
                onStartSampleExam={() => {
                  const sample = data.exams[0];
                  if (sample) {
                    setActiveTab('exams');
                    setActiveExamId(sample.id);
                  }
                }}
              />
            )}

            {activeTab === 'roadmap' && (
              <RoadmapView
                roadmap={data.roadmap}
                sprintStartDate={data.settings.sprintStartDate}
                busySlots={data.busySlots}
                selectedDayNumber={selectedDayNumber}
                onSelectDayForTodo={(dayNum) => {
                  setSelectedDayNumber(dayNum);
                  setActiveTab('overview');
                }}
                onUpdateDay={handleUpdateDay}
                onAddBusySlot={handleAddBusySlot}
                onRemoveBusySlot={handleRemoveBusySlot}
              />
            )}

            {activeTab === 'exams' && (
              <ExamBankView
                exams={data.exams}
                attempts={data.attempts}
                onSaveExam={handleSaveExam}
                onDeleteExam={handleDeleteExam}
                onStartExam={(exam) => setActiveExamId(exam.id)}
              />
            )}

            {activeTab === 'mistakes' && (
              <MistakeBankView
                mistakes={data.mistakes}
                onToggleResolved={handleToggleMistakeResolved}
                onDeleteMistake={handleDeleteMistake}
                onGoToExams={() => setActiveTab('exams')}
              />
            )}
          </>
        )}
      </main>

      <footer className="mx-auto max-w-[1200px] px-4 py-6 sm:px-6 border-t border-[#F2DFE4] dark:border-[#3C2D35] flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B7280] dark:text-[#B6A3AB]">
        <span>BioSprint 30 · Lộ trình ôn thi HSG Sinh học 12 tỉnh Phú Thọ (GDPT 2018)</span>
        <span>Dữ liệu được lưu cục bộ trên trình duyệt của bạn</span>
      </footer>

      {showBackupModal && (
        <BackupModal
          data={data}
          onClose={() => setShowBackupModal(false)}
          onImportData={(imported) => setData(imported)}
          onUpdateTargetSchool={(school) =>
            setData((prev) => ({
              ...prev,
              settings: { ...prev.settings, targetSchool: school },
            }))
          }
          onToggleDarkMode={handleToggleDarkMode}
          onResetAll={() => setData(createInitialAppData())}
        />
      )}
    </div>
  );
}
