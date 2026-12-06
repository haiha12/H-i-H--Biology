import type {
  Exam,
  ExamAttempt,
  ExamPartType,
  ExamScoreBreakdown,
  ExtractedFileImage,
  MistakeItem,
  Part1Question,
  Part2Question,
  Part2Statement,
  Part3Question,
  UserExamAnswers,
} from '../types/study';
import { extractInlineMediaFromText } from './mediaExtractor';

export const BIOLOGY_TOPICS = [
  'Cơ chế di truyền & Biến dị',
  'Quy luật di truyền',
  'Di truyền quần thể & Phả hệ',
  'Tiến hóa',
  'Sinh thái học',
  'Sinh lý thực vật & động vật (Sinh 11)',
  'Công nghệ gen & Thực hành thí nghiệm',
] as const;

export function inferTopicFromText(text: string): string {
  const lower = text.toLowerCase();
  if (/adn|dna|arn|rna|phiên mã|dịch mã|operon|đột biến|nhiễm sắc thể|nst/.test(lower)) {
    return 'Cơ chế di truyền & Biến dị';
  }
  if (/menđen|mendel|phân li|liên kết|hoán vị|tương tác|tỉ lệ kiểu hình|lai/.test(lower)) {
    return 'Quy luật di truyền';
  }
  if (/quần thể|hardy|weinberg|phả hệ|tần số alen|cân bằng/.test(lower)) {
    return 'Di truyền quần thể & Phả hệ';
  }
  if (/tiến hóa|chọn lọc tự nhiên|đác-uyn|darwin|hình thành loài|phiêu bạt/.test(lower)) {
    return 'Tiến hóa';
  }
  if (/quần xã|hệ sinh thái|lưới thức ăn|bậc dinh dưỡng|sinh quyển|ổ sinh thái/.test(lower)) {
    return 'Sinh thái học';
  }
  if (/quang hợp|hô hấp|thoát hơi nước|huyết áp|tuần hoàn|tiêu hóa|cảm ứng|auxin|c3|c4|cam/.test(lower)) {
    return 'Sinh lý thực vật & động vật (Sinh 11)';
  }
  return 'Công nghệ gen & Thực hành thí nghiệm';
}

function cleanText(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

interface SectionBlocks {
  part1Text: string;
  part2Text: string;
  part3Text: string;
}

function splitExamSections(rawText: string): SectionBlocks {
  const text = cleanText(rawText);

  const p1Match = text.match(/(?:^|\n)\s*(?:PHẦN|Phần)\s+(?:I|1)\b[^\n]*/i);
  const p2Match = text.match(/(?:^|\n)\s*(?:PHẦN|Phần)\s+(?:II|2)\b[^\n]*/i);
  const p3Match = text.match(/(?:^|\n)\s*(?:PHẦN|Phần)\s+(?:III|3)\b[^\n]*/i);

  const p1Idx = p1Match?.index ?? -1;
  const p2Idx = p2Match?.index ?? -1;
  const p3Idx = p3Match?.index ?? -1;

  if (p1Idx === -1 && p2Idx === -1 && p3Idx === -1) {
    return {
      part1Text: text,
      part2Text: '',
      part3Text: '',
    };
  }

  const markers: Array<{ type: 'p1' | 'p2' | 'p3'; idx: number; headerLen: number }> = [];
  if (p1Idx !== -1 && p1Match) markers.push({ type: 'p1', idx: p1Idx, headerLen: p1Match[0].length });
  if (p2Idx !== -1 && p2Match) markers.push({ type: 'p2', idx: p2Idx, headerLen: p2Match[0].length });
  if (p3Idx !== -1 && p3Match) markers.push({ type: 'p3', idx: p3Idx, headerLen: p3Match[0].length });

  markers.sort((a, b) => a.idx - b.idx);

  let part1Text = '';
  let part2Text = '';
  let part3Text = '';

  for (let i = 0; i < markers.length; i++) {
    const current = markers[i];
    const start = current.idx + current.headerLen;
    const end = i + 1 < markers.length ? markers[i + 1].idx : text.length;
    const slice = text.slice(start, end).trim();
    if (current.type === 'p1') part1Text = slice;
    if (current.type === 'p2') part2Text = slice;
    if (current.type === 'p3') part3Text = slice;
  }

  return { part1Text, part2Text, part3Text };
}

function splitQuestionChunks(sectionText: string): Array<{ number: number; body: string }> {
  if (!sectionText.trim()) return [];
  const regex = /(?:^|\n)\s*Câu\s+(\d+)\s*[.:)]\s*/gi;
  const matches = [...sectionText.matchAll(regex)];

  if (matches.length === 0) {
    return [];
  }

  const chunks: Array<{ number: number; body: string }> = [];
  for (let i = 0; i < matches.length; i++) {
    const match = matches[i];
    const qNum = Number.parseInt(match[1], 10);
    const start = (match.index ?? 0) + match[0].length;
    const end = i + 1 < matches.length ? (matches[i + 1].index ?? sectionText.length) : sectionText.length;
    const body = sectionText.slice(start, end).trim();
    if (body) {
      chunks.push({ number: qNum, body });
    }
  }
  return chunks;
}

function parsePart1Chunk(
  qNum: number,
  body: string,
  idx: number,
  imageMap?: Map<string, string>
): Part1Question {
  const media = extractInlineMediaFromText(body, imageMap);
  let workingBody = media.cleanText;
  let correctAnswer: 'A' | 'B' | 'C' | 'D' = 'A';
  let explanation = '';

  const explainMatch = workingBody.match(/\n\s*(?:Hướng dẫn|Giải thích|Lời giải)\s*[:.]\s*([\s\S]+)$/i);
  if (explainMatch && explainMatch.index !== undefined) {
    explanation = explainMatch[1].trim();
    workingBody = workingBody.slice(0, explainMatch.index).trim();
  }

  const ansMatch = workingBody.match(/\n\s*(?:Đáp án|ĐA|Chọn)\s*[:.]\s*([ABCD])\b/i);
  if (ansMatch && ansMatch.index !== undefined) {
    correctAnswer = ansMatch[1].toUpperCase() as 'A' | 'B' | 'C' | 'D';
    workingBody = workingBody.slice(0, ansMatch.index).trim();
  }

  // Extract A., B., C., D. (handles both inline and multi-line)
  const optRegex = /(?:^|\s|\n)([ABCD])\s*[.)]\s+/g;
  const optMatches = [...workingBody.matchAll(optRegex)];

  const optionsMap: Record<'A' | 'B' | 'C' | 'D', string> = {
    A: '',
    B: '',
    C: '',
    D: '',
  };

  let prompt = workingBody;
  const validOpts: Array<{ key: 'A' | 'B' | 'C' | 'D'; index: number; len: number }> = [];

  for (const m of optMatches) {
    const key = m[1].toUpperCase() as 'A' | 'B' | 'C' | 'D';
    // Ensure sequential A -> B -> C -> D to avoid false positives inside prose
    const expectedOrder = ['A', 'B', 'C', 'D'][validOpts.length];
    if (key === expectedOrder && m.index !== undefined) {
      validOpts.push({ key, index: m.index, len: m[0].length });
    }
  }

  if (validOpts.length >= 2) {
    prompt = workingBody.slice(0, validOpts[0].index).trim();
    for (let i = 0; i < validOpts.length; i++) {
      const curr = validOpts[i];
      const nextIdx = i + 1 < validOpts.length ? validOpts[i + 1].index : workingBody.length;
      optionsMap[curr.key] = workingBody.slice(curr.index + curr.len, nextIdx).trim();
    }
  }

  return {
    id: `p1_${qNum}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
    part: 'part1',
    number: qNum,
    topic: inferTopicFromText(workingBody),
    prompt: prompt || workingBody,
    tableData: media.tables[0],
    images: media.images.length > 0 ? media.images : undefined,
    options: optionsMap,
    correctAnswer,
    explanation: explanation || 'Chưa có lời giải chi tiết. Hãy kiểm tra lại kiến thức chuyên đề.',
  };
}

function parsePart2Chunk(
  qNum: number,
  body: string,
  idx: number,
  imageMap?: Map<string, string>
): Part2Question {
  const media = extractInlineMediaFromText(body, imageMap);
  let workingBody = media.cleanText;
  let explanation = '';

  const explainMatch = workingBody.match(/\n\s*(?:Hướng dẫn|Giải thích|Lời giải)\s*[:.]\s*([\s\S]+)$/i);
  if (explainMatch && explainMatch.index !== undefined) {
    explanation = explainMatch[1].trim();
    workingBody = workingBody.slice(0, explainMatch.index).trim();
  }

  const stmtRegex = /(?:^|\n)\s*([abcd])\s*[).]\s+/gi;
  const stmtMatches = [...workingBody.matchAll(stmtRegex)];

  const validStmts: Array<{ key: 'a' | 'b' | 'c' | 'd'; index: number; len: number }> = [];
  for (const m of stmtMatches) {
    const key = m[1].toLowerCase() as 'a' | 'b' | 'c' | 'd';
    const expected = ['a', 'b', 'c', 'd'][validStmts.length];
    if (key === expected && m.index !== undefined) {
      validStmts.push({ key, index: m.index, len: m[0].length });
    }
  }

  let leadText = workingBody;
  const statements: Part2Statement[] = (['a', 'b', 'c', 'd'] as const).map((k) => ({
    key: k,
    text: '',
    isTrue: true,
  }));

  if (validStmts.length > 0) {
    leadText = workingBody.slice(0, validStmts[0].index).trim();
    for (let i = 0; i < validStmts.length; i++) {
      const curr = validStmts[i];
      const nextIdx = i + 1 < validStmts.length ? validStmts[i + 1].index : workingBody.length;
      let rawStmt = workingBody.slice(curr.index + curr.len, nextIdx).trim();

      let isTrue = true;
      const tfMatch = rawStmt.match(/\s*(?:\(|\[)?(Đúng|Sai|Đ|S)(?:\)|\])?\s*$/i);
      if (tfMatch && tfMatch.index !== undefined) {
        const token = tfMatch[1].toUpperCase();
        isTrue = token === 'Đ' || token === 'ĐÚNG';
        rawStmt = rawStmt.slice(0, tfMatch.index).trim();
      }

      const target = statements.find((s) => s.key === curr.key);
      if (target) {
        target.text = rawStmt;
        target.isTrue = isTrue;
      }
    }
  }

  // Split passage vs final question prompt if leadText is long (> 180 chars and has multiple paragraphs)
  let passage: string | undefined;
  let prompt = leadText;
  const paragraphs = leadText.split(/\n{2,}/);
  if (paragraphs.length >= 2) {
    passage = paragraphs.slice(0, -1).join('\n\n').trim();
    prompt = paragraphs[paragraphs.length - 1].trim();
  } else if (leadText.length > 260) {
    passage = leadText;
    prompt = 'Dựa vào dữ liệu thí nghiệm / thông tin trên, hãy xác định tính Đúng hoặc Sai của các nhận định sau:';
  }

  return {
    id: `p2_${qNum}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
    part: 'part2',
    number: qNum,
    topic: inferTopicFromText(workingBody),
    prompt,
    passage,
    tableData: media.tables[0],
    images: media.images.length > 0 ? media.images : undefined,
    statements,
    explanation: explanation || 'Đối chiếu số liệu thí nghiệm và cơ chế sinh học liên quan cho từng nhận định a, b, c, d.',
  };
}

function parsePart3Chunk(
  qNum: number,
  body: string,
  idx: number,
  imageMap?: Map<string, string>
): Part3Question {
  const media = extractInlineMediaFromText(body, imageMap);
  let workingBody = media.cleanText;
  let expectedAnswer = '';
  let gradingGuide = '';

  const guideMatch = workingBody.match(/\n\s*(?:Hướng dẫn chấm|Giải thích|Lời giải)\s*[:.]\s*([\s\S]+)$/i);
  if (guideMatch && guideMatch.index !== undefined) {
    gradingGuide = guideMatch[1].trim();
    workingBody = workingBody.slice(0, guideMatch.index).trim();
  }

  const ansMatch = workingBody.match(/\n\s*(?:Đáp án|Kết quả)\s*[:.]\s*([^\n]+)$/i);
  if (ansMatch && ansMatch.index !== undefined) {
    expectedAnswer = ansMatch[1].trim();
    workingBody = workingBody.slice(0, ansMatch.index).trim();
  }

  return {
    id: `p3_${qNum}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
    part: 'part3',
    number: qNum,
    topic: inferTopicFromText(workingBody),
    prompt: workingBody,
    tableData: media.tables[0],
    images: media.images.length > 0 ? media.images : undefined,
    expectedAnswer: expectedAnswer || 'Tự đối chiếu theo hướng dẫn chấm',
    gradingGuide: gradingGuide || 'Chưa có hướng dẫn chấm chi tiết.',
    maxPoints: 1.0,
  };
}

export function parseRawExamText(
  rawText: string,
  meta?: {
    title?: string;
    sourceName?: string;
    yearOrTag?: string;
    extractedImages?: ExtractedFileImage[];
  }
): Exam {
  const imageMap = new Map<string, string>();
  if (meta?.extractedImages) {
    for (const img of meta.extractedImages) {
      imageMap.set(img.id, img.dataUrl);
    }
  }

  const { part1Text, part2Text, part3Text } = splitExamSections(rawText);

  const p1Chunks = splitQuestionChunks(part1Text);
  const p2Chunks = splitQuestionChunks(part2Text);
  const p3Chunks = splitQuestionChunks(part3Text);

  const part1 = p1Chunks.map((c, idx) => parsePart1Chunk(c.number, c.body, idx, imageMap));
  const part2 = p2Chunks.map((c, idx) => parsePart2Chunk(c.number, c.body, idx, imageMap));
  const part3 = p3Chunks.map((c, idx) => parsePart3Chunk(c.number, c.body, idx, imageMap));

  return {
    id: `exam_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title: meta?.title?.trim() || 'Đề luyện tập HSG Sinh học 12',
    sourceName: meta?.sourceName?.trim() || 'Tài liệu tải lên',
    yearOrTag: meta?.yearOrTag?.trim() || 'GDPT 2018 · Phú Thọ',
    durationMinutes: 150,
    createdAt: new Date().toISOString(),
    part1,
    part2,
    part3,
  };
}

/**
 * Applies quick answer key strings to Part I (e.g. "1A 2B 3C 4D" or "1.A 2.C")
 */
export function applyPart1QuickKey(questions: Part1Question[], keyInput: string): Part1Question[] {
  const pairRegex = /(\d+)\s*[.:=-]?\s*([ABCD])/gi;
  const pairs = [...keyInput.matchAll(pairRegex)];
  const map = new Map<number, 'A' | 'B' | 'C' | 'D'>();

  if (pairs.length > 0) {
    for (const p of pairs) {
      map.set(Number.parseInt(p[1], 10), p[2].toUpperCase() as 'A' | 'B' | 'C' | 'D');
    }
  } else {
    // Support pure string like "ABCDAB..."
    const letters = keyInput.toUpperCase().replace(/[^ABCD]/g, '');
    questions.forEach((q, idx) => {
      if (letters[idx]) {
        map.set(q.number, letters[idx] as 'A' | 'B' | 'C' | 'D');
      }
    });
  }

  return questions.map((q) => {
    const found = map.get(q.number);
    return found ? { ...q, correctAnswer: found } : q;
  });
}

/**
 * Applies quick answer key strings to Part II (e.g. "1: Đ-S-Đ-S  2: S Đ Đ S" or "1: T F T F")
 */
export function applyPart2QuickKey(questions: Part2Question[], keyInput: string): Part2Question[] {
  const rowRegex = /(\d+)\s*[:.=)\-]?\s*([ĐSTFđstf][\s,\-/]*[ĐSTFđstf][\s,\-/]*[ĐSTFđstf][\s,\-/]*[ĐSTFđstf])/g;
  const matches = [...keyInput.matchAll(rowRegex)];
  const map = new Map<number, boolean[]>();

  for (const m of matches) {
    const qNum = Number.parseInt(m[1], 10);
    const tokens = m[2].toUpperCase().replace(/[^ĐSTF]/g, '').split('');
    if (tokens.length === 4) {
      map.set(
        qNum,
        tokens.map((t) => t === 'Đ' || t === 'T')
      );
    }
  }

  return questions.map((q) => {
    const flags = map.get(q.number);
    if (!flags) return q;
    return {
      ...q,
      statements: q.statements.map((st, idx) => ({
        ...st,
        isTrue: flags[idx] ?? st.isTrue,
      })),
    };
  });
}

/**
 * Progressive scoring for GDPT 2018 Part II (Trắc nghiệm Đúng/Sai):
 * - 1 ý đúng: 0.1 điểm
 * - 2 ý đúng: 0.25 điểm
 * - 3 ý đúng: 0.50 điểm
 * - 4 ý đúng: 1.00 điểm
 * - 0 ý đúng: 0.00 điểm
 */
export function getPart2ProgressivePoints(correctCount: number): number {
  switch (correctCount) {
    case 1:
      return 0.1;
    case 2:
      return 0.25;
    case 3:
      return 0.5;
    case 4:
      return 1.0;
    default:
      return 0;
  }
}

export function normalizeShortAnswer(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/,/g, '.')
    .replace(/\s+/g, ' ');
}

export function isPart3AutoCorrect(userValue: string, expectedValue: string): boolean {
  const u = normalizeShortAnswer(userValue);
  const e = normalizeShortAnswer(expectedValue);
  if (!u || !e) return false;
  if (u === e) return true;

  // Numeric equivalence (e.g. "0.25" vs "0.250" or "25%" vs "25")
  const uNum = Number(u.replace(/%$/, ''));
  const eNum = Number(e.replace(/%$/, ''));
  if (!Number.isNaN(uNum) && !Number.isNaN(eNum) && Math.abs(uNum - eNum) < 1e-4) {
    return true;
  }
  return false;
}

export function scoreExam(
  exam: Exam,
  answers: UserExamAnswers
): {
  breakdown: ExamScoreBreakdown;
  mistakes: MistakeItem[];
} {
  const mistakes: MistakeItem[] = [];
  const nowIso = new Date().toISOString();

  // Part I: 0.25 per MCQ
  let part1Correct = 0;
  for (const q of exam.part1) {
    const selected = answers.part1[q.id];
    if (selected === q.correctAnswer) {
      part1Correct += 1;
    } else {
      mistakes.push({
        id: `mistake_${exam.id}_${q.id}_${Date.now()}`,
        examId: exam.id,
        examTitle: exam.title,
        part: 'part1',
        questionNumber: q.number,
        topic: q.topic,
        prompt: q.prompt,
        passage: q.passage,
        tableData: q.tableData,
        images: q.images,
        userAnswerSummary: selected ? `Chọn ${selected}: ${q.options[selected]}` : 'Chưa trả lời',
        correctAnswerSummary: `Đáp án ${q.correctAnswer}: ${q.options[q.correctAnswer]}`,
        explanation: q.explanation,
        createdAt: nowIso,
        resolved: false,
        reviewCount: 0,
      });
    }
  }
  const part1Score = Number((part1Correct * 0.25).toFixed(2));

  // Part II: Progressive 0.1 / 0.25 / 0.5 / 1.0 per question
  let part2CorrectStatements = 0;
  let part2ScoreRaw = 0;
  for (const q of exam.part2) {
    const userStmts = answers.part2[q.id] || {};
    let qCorrectCount = 0;
    const wrongDetails: string[] = [];
    const correctDetails: string[] = [];

    for (const st of q.statements) {
      const userVal = userStmts[st.key];
      const expectedLabel = st.isTrue ? 'Đúng' : 'Sai';
      correctDetails.push(`${st.key}) ${expectedLabel}`);

      if (userVal === st.isTrue) {
        qCorrectCount += 1;
      } else {
        const userLabel = userVal === undefined ? 'Bỏ trống' : userVal ? 'Đúng' : 'Sai';
        wrongDetails.push(`${st.key}) bạn chọn ${userLabel} (đúng: ${expectedLabel})`);
      }
    }

    part2CorrectStatements += qCorrectCount;
    part2ScoreRaw += getPart2ProgressivePoints(qCorrectCount);

    if (qCorrectCount < 4) {
      mistakes.push({
        id: `mistake_${exam.id}_${q.id}_${Date.now()}`,
        examId: exam.id,
        examTitle: exam.title,
        part: 'part2',
        questionNumber: q.number,
        topic: q.topic,
        prompt: q.prompt,
        passage: q.passage,
        tableData: q.tableData,
        images: q.images,
        userAnswerSummary: `Đúng ${qCorrectCount}/4 ý · ${wrongDetails.join('; ')}`,
        correctAnswerSummary: correctDetails.join(' | '),
        explanation: q.explanation,
        createdAt: nowIso,
        resolved: false,
        reviewCount: 0,
      });
    }
  }
  const part2Score = Number(part2ScoreRaw.toFixed(2));

  // Part III: Auto match or self-assessed score
  let part3ScoreRaw = 0;
  let part3MaxScoreRaw = 0;
  for (const q of exam.part3) {
    part3MaxScoreRaw += q.maxPoints;
    const userText = answers.part3[q.id] ?? '';
    const selfScore = answers.part3SelfScores?.[q.id];
    const earned =
      typeof selfScore === 'number'
        ? Math.min(q.maxPoints, Math.max(0, selfScore))
        : isPart3AutoCorrect(userText, q.expectedAnswer)
          ? q.maxPoints
          : 0;

    part3ScoreRaw += earned;

    if (earned < q.maxPoints) {
      mistakes.push({
        id: `mistake_${exam.id}_${q.id}_${Date.now()}`,
        examId: exam.id,
        examTitle: exam.title,
        part: 'part3',
        questionNumber: q.number,
        topic: q.topic,
        prompt: q.prompt,
        passage: q.passage,
        tableData: q.tableData,
        images: q.images,
        userAnswerSummary: userText.trim() ? userText.trim() : 'Chưa nhập câu trả lời',
        correctAnswerSummary: q.expectedAnswer,
        explanation: q.gradingGuide,
        createdAt: nowIso,
        resolved: false,
        reviewCount: 0,
      });
    }
  }

  const part3Score = Number(part3ScoreRaw.toFixed(2));
  const part3MaxScore = Number(part3MaxScoreRaw.toFixed(2));
  const totalScore = Number((part1Score + part2Score + part3Score).toFixed(2));
  const maxTotalScore = Number(
    (exam.part1.length * 0.25 + exam.part2.length * 1.0 + part3MaxScore).toFixed(2)
  );

  return {
    breakdown: {
      part1Correct,
      part1Total: exam.part1.length,
      part1Score,
      part2CorrectStatements,
      part2TotalQuestions: exam.part2.length,
      part2Score,
      part3Score,
      part3MaxScore,
      totalScore,
      maxTotalScore,
    },
    mistakes,
  };
}

export function formatPartLabel(part: ExamPartType): string {
  switch (part) {
    case 'part1':
      return 'Phần I · Trắc nghiệm';
    case 'part2':
      return 'Phần II · Đúng/Sai';
    case 'part3':
      return 'Phần III · Trả lời ngắn / Tự luận';
  }
}

export function buildAttemptRecord(
  exam: Exam,
  answers: UserExamAnswers,
  elapsedSeconds: number
): { attempt: ExamAttempt; mistakes: MistakeItem[] } {
  const { breakdown, mistakes } = scoreExam(exam, answers);
  return {
    attempt: {
      id: `attempt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      examId: exam.id,
      examTitle: exam.title,
      submittedAt: new Date().toISOString(),
      elapsedSeconds,
      answers,
      breakdown,
    },
    mistakes,
  };
}
