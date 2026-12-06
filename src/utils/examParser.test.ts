import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyPart1QuickKey,
  applyPart2QuickKey,
  getPart2ProgressivePoints,
  parseRawExamText,
  scoreExam,
} from './examParser';
import {
  computeCountdown,
  evaluateDayWorkload,
  validateBackupPayload,
} from './roadmapUtils';
import type { BusySlot, StudyDay } from '../types/study';

const SAMPLE_RAW_EXAM = `
PHẦN I. Câu trắc nghiệm nhiều phương án lựa chọn.
Câu 1. Trong cơ chế nhân đôi ADN, enzim nào tháo xoắn phân tử ADN?
A. ADN polimeraza
B. Ligaza
C. Helicaza
D. ARN polimeraza
Đáp án: C
Giải thích: Helicaza cắt đứt liên kết hiđrô để tháo xoắn.

Câu 2. Đột biến điểm dạng thay thế một cặp nuclêôtit thường dẫn đến:
A. Thay đổi toàn bộ khung đọc từ vị trí đột biến
B. Có thể không làm thay đổi axit amin nào trong chuỗi pôlipeptit
C. Luôn gây chết cho cơ thể sinh vật
D. Làm tăng số lượng nhiễm sắc thể

PHẦN II. Câu trắc nghiệm đúng sai.
Câu 1. Một thí nghiệm đo cường độ quang hợp của cây C3 và cây C4 theo nồng độ CO2 cho thấy cây C4 bão hòa CO2 ở nồng độ thấp hơn.
a) Cây C4 có điểm bù CO2 thấp hơn cây C3.
b) Enzim cố định CO2 đầu tiên ở cây C4 là Rubisco.
c) Cây C4 hầu như không có hô hấp sáng.
d) Khi tăng nhiệt độ lên 38 độ C, hiệu suất quang hợp của cây C3 giảm mạnh hơn cây C4.

PHẦN III. Câu trắc nghiệm trả lời ngắn.
Câu 1. Một quần thể cân bằng Hardy-Weinberg có tần số alen a là 0,2. Tỉ lệ kiểu gen dị hợp Aa trong quần thể là bao nhiêu?
Đáp án: 0,32
Hướng dẫn chấm: 2pq = 2 x 0.8 x 0.2 = 0,32.
`;

test('parseRawExamText splits Phần I, Phần II, and Phần III accurately', () => {
  const exam = parseRawExamText(SAMPLE_RAW_EXAM, { title: 'Đề test Phú Thọ' });
  assert.equal(exam.part1.length, 2);
  assert.equal(exam.part2.length, 1);
  assert.equal(exam.part3.length, 1);

  assert.equal(exam.part1[0].correctAnswer, 'C');
  assert.equal(exam.part1[0].options.C, 'Helicaza');
  assert.equal(exam.part2[0].statements.length, 4);
  assert.match(exam.part2[0].statements[0].text, /điểm bù CO2/i);
  assert.equal(exam.part3[0].expectedAnswer, '0,32');
});

test('applyPart1QuickKey and applyPart2QuickKey update answers cleanly', () => {
  const exam = parseRawExamText(SAMPLE_RAW_EXAM);
  const updatedP1 = applyPart1QuickKey(exam.part1, '1C 2B');
  assert.equal(updatedP1[0].correctAnswer, 'C');
  assert.equal(updatedP1[1].correctAnswer, 'B');

  const updatedP2 = applyPart2QuickKey(exam.part2, '1: Đ-S-Đ-Đ');
  assert.deepEqual(
    updatedP2[0].statements.map((s) => s.isTrue),
    [true, false, true, true]
  );
});

test('getPart2ProgressivePoints matches GDPT 2018 rubric', () => {
  assert.equal(getPart2ProgressivePoints(0), 0);
  assert.equal(getPart2ProgressivePoints(1), 0.1);
  assert.equal(getPart2ProgressivePoints(2), 0.25);
  assert.equal(getPart2ProgressivePoints(3), 0.5);
  assert.equal(getPart2ProgressivePoints(4), 1.0);
});

test('scoreExam calculates progressive Part II score and logs wrong items to Mistake Bank', () => {
  const parsed = parseRawExamText(SAMPLE_RAW_EXAM);
  parsed.part1 = applyPart1QuickKey(parsed.part1, '1C 2B');
  parsed.part2 = applyPart2QuickKey(parsed.part2, '1: Đ-S-Đ-Đ');

  const q1 = parsed.part1[0];
  const q2 = parsed.part1[1];
  const p2 = parsed.part2[0];
  const p3 = parsed.part3[0];

  const { breakdown, mistakes } = scoreExam(parsed, {
    part1: {
      [q1.id]: 'C', // correct (0.25)
      [q2.id]: 'A', // wrong -> mistake
    },
    part2: {
      [p2.id]: {
        a: true,  // correct
        b: false, // correct
        c: false, // wrong (expected true)
        d: true,  // correct -> 3/4 correct = 0.50 -> mistake logged
      },
    },
    part3: {
      [p3.id]: '0.32', // numeric equivalence with 0,32 -> 1.0
    },
  });

  assert.equal(breakdown.part1Correct, 1);
  assert.equal(breakdown.part1Score, 0.25);
  assert.equal(breakdown.part2CorrectStatements, 3);
  assert.equal(breakdown.part2Score, 0.5);
  assert.equal(breakdown.part3Score, 1);
  assert.equal(breakdown.totalScore, 1.75);
  assert.equal(mistakes.length, 2);
});

test('evaluateDayWorkload marks busy weekdays as light consolidation days', () => {
  const day: StudyDay = {
    dayNumber: 2,
    week: 1,
    dateOffset: 1, // If start is 2026-12-07 (Monday), offset 1 is Tuesday (weekday 2)
    title: 'Phiên mã & Dịch mã',
    topics: ['Cơ chế di truyền'],
    notes: '',
    targetMinutes: 150,
    status: 'not_started',
  };
  const busySlots: BusySlot[] = [
    { id: 'b1', weekday: 2, period: 'evening', label: 'Học thêm tối Thứ 3' },
  ];

  const info = evaluateDayWorkload(day, '2026-12-07', busySlots);
  assert.equal(info.weekday, 2);
  assert.equal(info.isLightDay, true);
  assert.equal(info.recommendedMinutes, 75);
});

test('computeCountdown and validateBackupPayload return deterministic results', () => {
  const now = new Date(2026, 11, 6, 7, 30, 0).getTime(); // Dec 6, 2026
  const roadmap: StudyDay[] = [
    { dayNumber: 1, week: 1, dateOffset: 0, title: 'D1', topics: [], notes: '', targetMinutes: 120, status: 'completed' },
    { dayNumber: 2, week: 1, dateOffset: 1, title: 'D2', topics: [], notes: '', targetMinutes: 120, status: 'not_started' },
  ];
  const snap = computeCountdown('2026-12-16', roadmap, now);
  assert.equal(snap.days, 10);
  assert.equal(snap.completedDaysCount, 1);
  assert.equal(snap.sprintProgressPercent, 50);

  const invalid = validateBackupPayload('{not-json');
  assert.equal(invalid.ok, false);
});
