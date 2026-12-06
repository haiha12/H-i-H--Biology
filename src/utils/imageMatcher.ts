import type { Exam, ExamPartType } from '../types/study';

export interface ExtractedQuestionImage {
  part: ExamPartType;
  number: number;
  dataUrl: string;
}

export interface ImageAutoMatchReport {
  updatedExam: Exam;
  matchedCount: number;
  matchedTargets: Array<{ part: ExamPartType; number: number; count: number }>;
  unmatchedNames: string[];
}

function stripDiacritics(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

function decodeBasicHtmlEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

/**
 * Extracts embedded base64/data images from HTML (e.g. mammoth.convertToHtml)
 * and maps each image to the nearest preceding Phần I/II/III and Câu N marker.
 */
export function extractImagesByQuestionFromHtml(html: string): ExtractedQuestionImage[] {
  if (!html || !html.includes('<img')) return [];

  // Remove script/style blocks
  let cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '');

  // Convert block boundaries to newlines while preserving <img> tags
  cleaned = cleaned
    .replace(/<(?:br|hr)\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|div|li|tr|h[1-6]|table|blockquote)>/gi, '\n')
    .replace(/<\/(?:td|th)>/gi, ' ');

  // Tokenize into text segments and <img ...> tags
  const tokenRegex = /(<img\b[^>]*>)/gi;
  const parts = cleaned.split(tokenRegex);

  let currentPart: ExamPartType = 'part1';
  let currentQuestionNumber: number | null = null;
  const results: ExtractedQuestionImage[] = [];

  for (const part of parts) {
    if (!part) continue;

    if (/^<img\b/i.test(part)) {
      const srcMatch =
        part.match(/\bsrc\s*=\s*"([^"]+)"/i) ||
        part.match(/\bsrc\s*=\s*'([^']+)'/i);
      const src = srcMatch?.[1]?.trim();
      if (src && src.startsWith('data:image/') && currentQuestionNumber !== null) {
        results.push({
          part: currentPart,
          number: currentQuestionNumber,
          dataUrl: src,
        });
      }
      continue;
    }

    // Strip remaining HTML tags inside text chunk
    const textChunk = decodeBasicHtmlEntities(part.replace(/<[^>]+>/g, ''))
      .replace(/[ \t]+/g, ' ');

    // Scan chronologically for section markers and question markers
    const markerRegex =
      /(?:^|\n)\s*(?:PHẦN|Phần)\s+(III|II|I|3|2|1)\b|(?:^|\n)\s*(III|II|I)\.\s*(?:TRẮC NGHIỆM|ĐÚNG|TRẢ LỜI|TỰ LUẬN)|\bCâu\s+(\d+)\s*[.:)]/gi;

    let m: RegExpExecArray | null;
    while ((m = markerRegex.exec(textChunk)) !== null) {
      const secToken = (m[1] || m[2] || '').toUpperCase();
      if (secToken) {
        if (secToken === 'I' || secToken === '1') currentPart = 'part1';
        if (secToken === 'II' || secToken === '2') currentPart = 'part2';
        if (secToken === 'III' || secToken === '3') currentPart = 'part3';
        continue;
      }
      if (m[3]) {
        const qNum = Number.parseInt(m[3], 10);
        if (Number.isFinite(qNum) && qNum > 0) {
          currentQuestionNumber = qNum;
        }
      }
    }
  }

  return results;
}

export interface FilenameImageTarget {
  part: ExamPartType;
  number: number;
  explicitPart: boolean;
}

/**
 * Parses question target from an image filename, e.g.:
 * - "cau 12.png" -> { part: defaultPart, number: 12, explicitPart: false }
 * - "phan2_cau1.jpg", "p2_c1.png", "II.1.webp" -> { part: 'part2', number: 1, explicitPart: true }
 * - "III_3.png", "p3-2.png" -> { part: 'part3', number: 3/2, explicitPart: true }
 */
export function parseImageTargetFromFilename(
  filename: string,
  defaultPart: ExamPartType = 'part1'
): FilenameImageTarget | null {
  const withoutExt = filename.replace(/\.[^.]+$/, '').trim();
  if (!withoutExt) return null;

  const ascii = stripDiacritics(withoutExt).toLowerCase();

  // 1. Explicit "phan 1/2/3" or "part 1/2/3" or "p1/p2/p3" + question number
  const explicitPartMatch = ascii.match(
    /(?:phan|part|p)\s*[-_.]?\s*([123])\s*[-_.\s]+(?:cau|c|q|hinh|bai)?\s*[-_.]?\s*(\d{1,3})\b/i
  );
  if (explicitPartMatch) {
    const pDigit = explicitPartMatch[1];
    const num = Number.parseInt(explicitPartMatch[2], 10);
    if (num > 0) {
      return {
        part: pDigit === '1' ? 'part1' : pDigit === '2' ? 'part2' : 'part3',
        number: num,
        explicitPart: true,
      };
    }
  }

  // 2. Explicit Roman numeral prefix: "I.3", "II_1", "III-2"
  const romanMatch = ascii.match(/^\s*(iii|ii|i)\s*[-_.\s]+\s*(?:cau|c|q)?\s*(\d{1,3})\b/i);
  if (romanMatch) {
    const roman = romanMatch[1].toLowerCase();
    const num = Number.parseInt(romanMatch[2], 10);
    if (num > 0) {
      return {
        part: roman === 'i' ? 'part1' : roman === 'ii' ? 'part2' : 'part3',
        number: num,
        explicitPart: true,
      };
    }
  }

  // 3. Question keyword: "cau 12", "c12", "q12", "hinh 12"
  const qKeywordMatch = ascii.match(/\b(?:cau|c|q|hinh|anh|bai)\s*[-_.]?\s*(\d{1,3})\b/i);
  if (qKeywordMatch) {
    const num = Number.parseInt(qKeywordMatch[1], 10);
    if (num > 0) {
      return { part: defaultPart, number: num, explicitPart: false };
    }
  }

  // 4. Leading or standalone number: "12.png", "12_pha_he.png"
  const leadingNum = ascii.match(/^(\d{1,3})(?:[-_.\s]|$)/);
  if (leadingNum) {
    const num = Number.parseInt(leadingNum[1], 10);
    if (num > 0) {
      return { part: defaultPart, number: num, explicitPart: false };
    }
  }

  // 5. Trailing number: "so_do_12.png"
  const trailingNum = ascii.match(/(?:^|[-_.\s])(\d{1,3})$/);
  if (trailingNum) {
    const num = Number.parseInt(trailingNum[1], 10);
    if (num > 0) {
      return { part: defaultPart, number: num, explicitPart: false };
    }
  }

  return null;
}

export function compareFilenamesNaturally(a: string, b: string): number {
  return a.localeCompare(b, 'vi', { numeric: true, sensitivity: 'base' });
}

function mergeImageLists(
  existing: string[] | undefined,
  incoming: string[],
  mode: 'append' | 'replace'
): string[] {
  const base = mode === 'replace' ? [] : existing || [];
  const merged = [...base];
  for (const url of incoming) {
    if (url && !merged.includes(url)) {
      merged.push(url);
    }
  }
  return merged;
}

/**
 * Applies explicit { part, number, dataUrl } image records onto an Exam immutably.
 */
export function applyMatchedImagesToExam(
  exam: Exam,
  items: ExtractedQuestionImage[],
  options: { mode?: 'append' | 'replace' } = {}
): {
  updatedExam: Exam;
  matchedCount: number;
  matchedTargets: Array<{ part: ExamPartType; number: number; count: number }>;
} {
  const mode = options.mode ?? 'append';
  const grouped = new Map<string, string[]>();

  for (const item of items) {
    if (!item.dataUrl) continue;
    const key = `${item.part}:${item.number}`;
    const list = grouped.get(key) || [];
    list.push(item.dataUrl);
    grouped.set(key, list);
  }

  let matchedCount = 0;
  const matchedTargets: Array<{ part: ExamPartType; number: number; count: number }> = [];

  const updateList = <T extends { number: number; imageUrls?: string[] }>(
    part: ExamPartType,
    questions: T[]
  ): T[] =>
    questions.map((q) => {
      const incoming = grouped.get(`${part}:${q.number}`);
      if (!incoming || incoming.length === 0) return q;
      matchedCount += incoming.length;
      matchedTargets.push({ part, number: q.number, count: incoming.length });
      return {
        ...q,
        imageUrls: mergeImageLists(q.imageUrls, incoming, mode),
      };
    });

  const updatedExam: Exam = {
    ...exam,
    part1: updateList('part1', exam.part1),
    part2: updateList('part2', exam.part2),
    part3: updateList('part3', exam.part3),
  };

  return { updatedExam, matchedCount, matchedTargets };
}

export interface NamedImageInput {
  filename: string;
  dataUrl: string;
}

/**
 * Automatically maps named image files onto exam questions.
 * - Uses filename hints (p2_c1, II.1, cau 12, 12.png, ...).
 * - If a filename gives only a question number and defaultPart doesn't contain that number,
 *   falls back to any part in the exam that has a question with that number.
 * - If `sequentialFallback` is true, unmatched images are assigned sequentially starting from
 *   `sequentialStartNumber` inside `defaultPart`.
 */
export function autoMatchImageFilesToExam(
  exam: Exam,
  files: NamedImageInput[],
  options: {
    defaultPart: ExamPartType;
    mode?: 'append' | 'replace';
    sequentialFallback?: boolean;
    sequentialStartNumber?: number;
  }
): ImageAutoMatchReport {
  const mode = options.mode ?? 'append';
  const sortedFiles = [...files].sort((a, b) =>
    compareFilenamesNaturally(a.filename, b.filename)
  );

  const hasQuestionInPart = (part: ExamPartType, num: number): boolean => {
    const list =
      part === 'part1' ? exam.part1 : part === 'part2' ? exam.part2 : exam.part3;
    return list.some((q) => q.number === num);
  };

  const matchedItems: ExtractedQuestionImage[] = [];
  const unmatched: NamedImageInput[] = [];

  for (const file of sortedFiles) {
    const parsed = parseImageTargetFromFilename(file.filename, options.defaultPart);
    if (!parsed) {
      unmatched.push(file);
      continue;
    }

    let resolvedPart = parsed.part;
    if (!hasQuestionInPart(resolvedPart, parsed.number) && !parsed.explicitPart) {
      // Check other parts (useful when questions are numbered 1..32 in Part I, 33..34 in Part II)
      const candidates: ExamPartType[] = ['part1', 'part2', 'part3'];
      const foundPart = candidates.find((p) => hasQuestionInPart(p, parsed.number));
      if (foundPart) {
        resolvedPart = foundPart;
      }
    }

    if (hasQuestionInPart(resolvedPart, parsed.number)) {
      matchedItems.push({
        part: resolvedPart,
        number: parsed.number,
        dataUrl: file.dataUrl,
      });
    } else {
      unmatched.push(file);
    }
  }

  let remainingUnmatched = unmatched;
  if (options.sequentialFallback && unmatched.length > 0) {
    const targetList =
      options.defaultPart === 'part1'
        ? exam.part1
        : options.defaultPart === 'part2'
          ? exam.part2
          : exam.part3;

    const startIdx = Math.max(
      0,
      options.sequentialStartNumber !== undefined
        ? targetList.findIndex((q) => q.number >= options.sequentialStartNumber!)
        : 0
    );

    const stillUnmatched: NamedImageInput[] = [];
    unmatched.forEach((file, idx) => {
      const q = targetList[startIdx + idx];
      if (q) {
        matchedItems.push({
          part: options.defaultPart,
          number: q.number,
          dataUrl: file.dataUrl,
        });
      } else {
        stillUnmatched.push(file);
      }
    });
    remainingUnmatched = stillUnmatched;
  }

  const applied = applyMatchedImagesToExam(exam, matchedItems, { mode });

  return {
    updatedExam: applied.updatedExam,
    matchedCount: applied.matchedCount,
    matchedTargets: applied.matchedTargets,
    unmatchedNames: remainingUnmatched.map((u) => u.filename),
  };
}
