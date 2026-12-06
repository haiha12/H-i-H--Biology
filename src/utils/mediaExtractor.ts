import type {
  Exam,
  ExamPartType,
  ExtractedFileImage,
  Part1Question,
  Part2Question,
  Part3Question,
  QuestionTableData,
} from '../types/study';

export const TABLE_TOKEN_REGEX = /\[\[BIOBEE_TABLE:([A-Za-z0-9+/=]+)\]\]/g;
export const IMAGE_TOKEN_REGEX = /\[\[BIOBEE_IMAGE:([A-Za-z0-9_-]+)\]\]/g;

function toBase64Utf8(str: string): string {
  if (typeof TextEncoder !== 'undefined') {
    const bytes = new TextEncoder().encode(str);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    if (typeof btoa === 'function') {
      return btoa(binary);
    }
    return Buffer.from(bytes).toString('base64');
  }
  return Buffer.from(str, 'utf8').toString('base64');
}

function fromBase64Utf8(b64: string): string {
  if (typeof atob === 'function' && typeof TextDecoder !== 'undefined') {
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder('utf-8').decode(bytes);
  }
  return Buffer.from(b64, 'base64').toString('utf8');
}

export function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode(...slice);
  }
  if (typeof btoa === 'function') {
    return btoa(binary);
  }
  return Buffer.from(bytes).toString('base64');
}

export function encodeInlineTableToken(table: QuestionTableData): string {
  return `[[BIOBEE_TABLE:${toBase64Utf8(JSON.stringify(table))}]]`;
}

export function encodeInlineImageToken(imageId: string): string {
  return `[[BIOBEE_IMAGE:${imageId}]]`;
}

export function extractInlineMediaFromText(
  text: string,
  imageMap?: Map<string, string>
): {
  cleanText: string;
  tables: QuestionTableData[];
  images: string[];
} {
  const tables: QuestionTableData[] = [];
  const images: string[] = [];

  let cleaned = text.replace(TABLE_TOKEN_REGEX, (_full, b64: string) => {
    try {
      const parsed = JSON.parse(fromBase64Utf8(b64)) as QuestionTableData;
      if (parsed && Array.isArray(parsed.headers) && Array.isArray(parsed.rows)) {
        tables.push(parsed);
      }
    } catch {
      // Ignore malformed table token
    }
    return '';
  });

  cleaned = cleaned.replace(IMAGE_TOKEN_REGEX, (_full, imageId: string) => {
    const url = imageMap?.get(imageId);
    if (url && !images.includes(url)) {
      images.push(url);
    }
    return '';
  });

  cleaned = cleaned.replace(/\n{3,}/g, '\n\n').trim();
  return { cleanText: cleaned, tables, images };
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_m, dec: string) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    });
}

function stripTagsToText(htmlFragment: string): string {
  return decodeHtmlEntities(
    htmlFragment
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|li|h[1-6])>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function isLayoutTable(rows: string[][]): boolean {
  if (rows.length < 2) return true;
  const maxCols = Math.max(...rows.map((r) => r.length));
  if (maxCols < 2) return true;

  // Detect Word tables used purely to lay out options (A. / B. / C. / D.) or question numbers
  const flatCells = rows.flat().map((c) => c.trim()).filter(Boolean);
  if (flatCells.length === 0) return true;
  const optionCellCount = flatCells.filter((c) => /^[ABCD]\s*[.)]\s+/.test(c)).length;
  if (optionCellCount >= 2) return true;
  const qHeaderCount = flatCells.filter((c) => /^Câu\s+\d+\s*[.:)]/i.test(c)).length;
  if (qHeaderCount >= 1) return true;

  return false;
}

function parseTableHtml(tableHtml: string): {
  isDataTable: boolean;
  tableData?: QuestionTableData;
  flattenedText: string;
  inlineImages: string[];
} {
  const inlineImages: string[] = [];
  const imgSrcRegex = /<img[^>]+src=["'](data:image\/[^"']+)["'][^>]*>/gi;
  let imgMatch: RegExpExecArray | null;
  while ((imgMatch = imgSrcRegex.exec(tableHtml)) !== null) {
    if (imgMatch[1]) inlineImages.push(imgMatch[1]);
  }

  const rowMatches = [...tableHtml.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)];
  const parsedRows: string[][] = [];

  for (const rowM of rowMatches) {
    const cellMatches = [...rowM[1].matchAll(/<(t[hd])\b[^>]*>([\s\S]*?)<\/\1>/gi)];
    const rowCells = cellMatches.map((cm) => stripTagsToText(cm[2]).replace(/\n+/g, ' ').trim());
    if (rowCells.some((c) => c.length > 0)) {
      parsedRows.push(rowCells);
    }
  }

  if (parsedRows.length === 0) {
    return {
      isDataTable: false,
      flattenedText: stripTagsToText(tableHtml),
      inlineImages,
    };
  }

  const maxCols = Math.max(...parsedRows.map((r) => r.length));
  const normalizedRows = parsedRows.map((r) => {
    const padded = [...r];
    while (padded.length < maxCols) padded.push('');
    return padded;
  });

  if (isLayoutTable(normalizedRows)) {
    return {
      isDataTable: false,
      flattenedText: normalizedRows.map((r) => r.filter(Boolean).join('   ')).join('\n'),
      inlineImages,
    };
  }

  return {
    isDataTable: true,
    tableData: {
      headers: normalizedRows[0],
      rows: normalizedRows.slice(1),
    },
    flattenedText: '',
    inlineImages,
  };
}

function trackContextFromText(
  text: string,
  state: { currentPart?: ExamPartType; currentQuestionNumber?: number }
): void {
  const partMatches = [...text.matchAll(/(?:^|\n)\s*(?:PHẦN|Phần)\s+(I{1,3}|[123])\b/gi)];
  for (const pm of partMatches) {
    const token = pm[1].toUpperCase();
    if (token === 'I' || token === '1') state.currentPart = 'part1';
    else if (token === 'II' || token === '2') state.currentPart = 'part2';
    else if (token === 'III' || token === '3') state.currentPart = 'part3';
    state.currentQuestionNumber = undefined;
  }

  const qMatches = [...text.matchAll(/(?:^|\n)\s*Câu\s+(\d+)\s*[.:)]/gi)];
  for (const qm of qMatches) {
    const num = Number.parseInt(qm[1], 10);
    if (Number.isFinite(num)) {
      state.currentQuestionNumber = num;
    }
  }
}

/**
 * Converts HTML (from mammoth.convertToHtml or HTML .doc) into structured plain text
 * containing inline base64 table tokens and inline image tokens, while returning
 * all extracted images with their detected Phần / Câu context.
 */
export function extractStructuredContentFromHtml(
  html: string,
  sourceFileName?: string
): {
  text: string;
  extractedImages: ExtractedFileImage[];
} {
  const cleanedHtml = html
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<head[\s\S]*?<\/head>/gi, '');

  const extractedImages: ExtractedFileImage[] = [];
  const contextState: { currentPart?: ExamPartType; currentQuestionNumber?: number } = {};
  let imgCounter = 0;

  // Replace top-level tables and standalone/inline data-URL images with safe placeholders
  // First extract tables (handling non-nested standard exam tables)
  const tokenRegex = /(<table\b[^>]*>[\s\S]*?<\/table>|<img\b[^>]*src=["'](data:image\/[^"']+)["'][^>]*>)/gi;
  let lastIndex = 0;
  let output = '';
  let match: RegExpExecArray | null;

  const pushImage = (dataUrl: string): string => {
    imgCounter += 1;
    const id = `img_${Date.now()}_${imgCounter}_${Math.random().toString(36).slice(2, 5)}`;
    const partLabel =
      contextState.currentPart === 'part1'
        ? 'Phần I'
        : contextState.currentPart === 'part2'
          ? 'Phần II'
          : contextState.currentPart === 'part3'
            ? 'Phần III'
            : undefined;
    const labelParts = [`Ảnh ${imgCounter}`];
    if (partLabel) labelParts.push(partLabel);
    if (contextState.currentQuestionNumber) {
      labelParts.push(`Câu ${contextState.currentQuestionNumber}`);
    }

    extractedImages.push({
      id,
      dataUrl,
      label: labelParts.join(' · '),
      sourceFileName,
      suggestedPart: contextState.currentPart,
      suggestedQuestionNumber: contextState.currentQuestionNumber,
      docOrder: imgCounter,
    });
    return `\n${encodeInlineImageToken(id)}\n`;
  };

  while ((match = tokenRegex.exec(cleanedHtml)) !== null) {
    const beforeHtml = cleanedHtml.slice(lastIndex, match.index);
    if (beforeHtml) {
      const beforeText = stripTagsToText(beforeHtml);
      if (beforeText) {
        trackContextFromText(beforeText, contextState);
        output += `${beforeText}\n`;
      }
    }

    const matchedTag = match[0];
    if (/^<table/i.test(matchedTag)) {
      const parsedTable = parseTableHtml(matchedTag);
      if (parsedTable.isDataTable && parsedTable.tableData) {
        output += `\n${encodeInlineTableToken(parsedTable.tableData)}\n`;
      } else if (parsedTable.flattenedText) {
        trackContextFromText(parsedTable.flattenedText, contextState);
        output += `\n${parsedTable.flattenedText}\n`;
      }
      for (const inlineSrc of parsedTable.inlineImages) {
        output += pushImage(inlineSrc);
      }
    } else if (match[2]) {
      output += pushImage(match[2]);
    }

    lastIndex = match.index + matchedTag.length;
  }

  const tailHtml = cleanedHtml.slice(lastIndex);
  if (tailHtml) {
    const tailText = stripTagsToText(tailHtml);
    if (tailText) {
      trackContextFromText(tailText, contextState);
      output += `${tailText}\n`;
    }
  }

  return {
    text: output.replace(/\n{3,}/g, '\n\n').trim(),
    extractedImages,
  };
}

/**
 * Extracts PNG / JPEG hex-encoded pictures embedded inside RTF .doc files.
 */
export function extractImagesFromRtf(
  rtf: string,
  sourceFileName?: string
): ExtractedFileImage[] {
  const images: ExtractedFileImage[] = [];
  const pictRegex = /\{\\pict\b([\s\S]*?)\}/gi;
  let m: RegExpExecArray | null;
  let count = 0;

  while ((m = pictRegex.exec(rtf)) !== null) {
    const block = m[1];
    const isPng = /\\pngblip\b/i.test(block);
    const isJpeg = /\\jpegblip\b/i.test(block);
    if (!isPng && !isJpeg) continue;

    // Strip RTF control words and whitespace to isolate trailing hex bytes
    const hexOnly = block
      .replace(/\\[a-zA-Z]+-?\d*\s?/g, ' ')
      .replace(/[^0-9a-fA-F]/g, '');

    if (hexOnly.length < 256) continue;
    const byteLen = Math.floor(hexOnly.length / 2);
    const bytes = new Uint8Array(byteLen);
    for (let i = 0; i < byteLen; i++) {
      bytes[i] = Number.parseInt(hexOnly.slice(i * 2, i * 2 + 2), 16);
    }

    const mime = isPng ? 'image/png' : 'image/jpeg';
    count += 1;
    images.push({
      id: `rtf_img_${Date.now()}_${count}`,
      dataUrl: `data:${mime};base64,${uint8ArrayToBase64(bytes)}`,
      label: `Ảnh ${count}${sourceFileName ? ` · ${sourceFileName}` : ''}`,
      sourceFileName,
      docOrder: count,
    });
  }

  return images;
}

/**
 * Scans binary streams (e.g. OLE2 .doc Data/WordDocument buffers) for embedded PNG and JPEG images.
 */
export function extractEmbeddedImagesFromBinary(
  bytes: Uint8Array,
  sourceFileName?: string
): ExtractedFileImage[] {
  const images: ExtractedFileImage[] = [];
  const seenOffsets = new Set<number>();
  let count = 0;

  // 1. Scan for PNG signatures: 89 50 4E 47 0D 0A 1A 0A -> IEND AE 42 60 82
  for (let i = 0; i + 32 < bytes.length; i++) {
    if (
      bytes[i] === 0x89 &&
      bytes[i + 1] === 0x50 &&
      bytes[i + 2] === 0x4e &&
      bytes[i + 3] === 0x47 &&
      bytes[i + 4] === 0x0d &&
      bytes[i + 5] === 0x0a &&
      bytes[i + 6] === 0x1a &&
      bytes[i + 7] === 0x0a
    ) {
      let endIdx = -1;
      for (let j = i + 16; j + 8 <= bytes.length && j - i < 5_000_000; j++) {
        if (
          bytes[j] === 0x49 &&
          bytes[j + 1] === 0x45 &&
          bytes[j + 2] === 0x4e &&
          bytes[j + 3] === 0x44 &&
          bytes[j + 4] === 0xae &&
          bytes[j + 5] === 0x42 &&
          bytes[j + 6] === 0x60 &&
          bytes[j + 7] === 0x82
        ) {
          endIdx = j + 8;
          break;
        }
      }
      if (endIdx > i + 128) {
        seenOffsets.add(i);
        count += 1;
        const slice = bytes.subarray(i, endIdx);
        images.push({
          id: `bin_png_${Date.now()}_${count}`,
          dataUrl: `data:image/png;base64,${uint8ArrayToBase64(slice)}`,
          label: `Ảnh ${count}${sourceFileName ? ` · ${sourceFileName}` : ''}`,
          sourceFileName,
          docOrder: count,
        });
        i = endIdx - 1;
      }
    }
  }

  // 2. Scan for JPEG signatures: FF D8 FF (E0/E1/DB) -> FF D9
  for (let i = 0; i + 64 < bytes.length; i++) {
    if (seenOffsets.has(i)) continue;
    if (
      bytes[i] === 0xff &&
      bytes[i + 1] === 0xd8 &&
      bytes[i + 2] === 0xff &&
      (bytes[i + 3] === 0xe0 || bytes[i + 3] === 0xe1 || bytes[i + 3] === 0xdb)
    ) {
      let endIdx = -1;
      for (let j = i + 256; j + 2 <= bytes.length && j - i < 5_000_000; j++) {
        if (bytes[j] === 0xff && bytes[j + 1] === 0xd9) {
          endIdx = j + 2;
          break;
        }
      }
      if (endIdx > i + 512) {
        count += 1;
        const slice = bytes.subarray(i, endIdx);
        images.push({
          id: `bin_jpg_${Date.now()}_${count}`,
          dataUrl: `data:image/jpeg;base64,${uint8ArrayToBase64(slice)}`,
          label: `Ảnh ${count}${sourceFileName ? ` · ${sourceFileName}` : ''}`,
          sourceFileName,
          docOrder: count,
        });
        i = endIdx - 1;
      }
    }
  }

  return images;
}

/**
 * Parses pasted table text (Excel/Word tab-separated, Markdown pipes, or semicolon rows)
 */
export function parseDelimitedTableText(raw: string): QuestionTableData | null {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !/^\|?[\s:-]+\|[\s|:-]*$/.test(l));

  if (lines.length < 2) return null;

  const parseLine = (line: string): string[] => {
    if (line.includes('\t')) {
      return line.split('\t').map((c) => c.trim());
    }
    if (line.includes('|')) {
      return line
        .replace(/^\|/, '')
        .replace(/\|$/, '')
        .split('|')
        .map((c) => c.trim());
    }
    if (line.includes(';')) {
      return line.split(';').map((c) => c.trim());
    }
    return line.split(/\s{2,}/).map((c) => c.trim());
  };

  const rows = lines.map(parseLine).filter((r) => r.length >= 2);
  if (rows.length < 2) return null;

  const maxCols = Math.max(...rows.map((r) => r.length));
  if (maxCols < 2) return null;

  const normalized = rows.map((r) => {
    const padded = [...r];
    while (padded.length < maxCols) padded.push('');
    return padded;
  });

  return {
    headers: normalized[0],
    rows: normalized.slice(1),
  };
}

/**
 * Infers Phần (I/II/III) and Câu number from a filename or caption like:
 * "phan 2 cau 3.png", "p2_c1.jpg", "II.4.png", "cau_12.png", "5.png"
 */
export function inferQuestionRefFromLabel(labelOrFilename: string): {
  suggestedPart?: ExamPartType;
  suggestedQuestionNumber?: number;
} {
  const clean = labelOrFilename
    .replace(/\.(png|jpe?g|webp|gif|bmp|svg)$/i, '')
    .replace(/[_-]+/g, ' ')
    .trim();

  let suggestedPart: ExamPartType | undefined;
  const partMatch = clean.match(/(?:phần|phan|p)\s*(III|II|I|3|2|1)\b/i);
  if (partMatch) {
    const tok = partMatch[1].toUpperCase();
    if (tok === 'I' || tok === '1') suggestedPart = 'part1';
    else if (tok === 'II' || tok === '2') suggestedPart = 'part2';
    else if (tok === 'III' || tok === '3') suggestedPart = 'part3';
  } else if (/^III\s*[.: ]/i.test(clean)) {
    suggestedPart = 'part3';
  } else if (/^II\s*[.: ]/i.test(clean)) {
    suggestedPart = 'part2';
  } else if (/^I\s*[.: ]/i.test(clean)) {
    suggestedPart = 'part1';
  }

  let suggestedQuestionNumber: number | undefined;
  const qMatch = clean.match(/(?:câu|cau|c)\s*(\d+)/i);
  if (qMatch) {
    suggestedQuestionNumber = Number.parseInt(qMatch[1], 10);
  } else {
    const romanDotNum = clean.match(/^(?:III|II|I)\s*[.: ]\s*(\d+)/i);
    if (romanDotNum) {
      suggestedQuestionNumber = Number.parseInt(romanDotNum[1], 10);
    } else if (/^\d{1,3}$/.test(clean)) {
      suggestedQuestionNumber = Number.parseInt(clean, 10);
    }
  }

  return { suggestedPart, suggestedQuestionNumber };
}

export interface ImageAssignmentSummary {
  imageId: string;
  part: ExamPartType;
  questionNumber: number;
  reason: string;
}

export function autoMatchImagesToExam(
  exam: Exam,
  images: ExtractedFileImage[],
  options?: {
    mode?: 'smart' | 'sequential';
    startPart?: ExamPartType;
    startNumber?: number;
  }
): {
  updatedExam: Exam;
  matchedCount: number;
  assignments: ImageAssignmentSummary[];
} {
  if (images.length === 0) {
    return { updatedExam: exam, matchedCount: 0, assignments: [] };
  }

  const mode = options?.mode ?? 'smart';
  const clonePart1: Part1Question[] = exam.part1.map((q) => ({
    ...q,
    images: q.images ? [...q.images] : [],
  }));
  const clonePart2: Part2Question[] = exam.part2.map((q) => ({
    ...q,
    images: q.images ? [...q.images] : [],
  }));
  const clonePart3: Part3Question[] = exam.part3.map((q) => ({
    ...q,
    images: q.images ? [...q.images] : [],
  }));

  const orderedRefs: Array<{ part: ExamPartType; number: number }> = [
    ...clonePart1.map((q) => ({ part: 'part1' as const, number: q.number })),
    ...clonePart2.map((q) => ({ part: 'part2' as const, number: q.number })),
    ...clonePart3.map((q) => ({ part: 'part3' as const, number: q.number })),
  ];

  if (orderedRefs.length === 0) {
    return { updatedExam: exam, matchedCount: 0, assignments: [] };
  }

  const attachToQuestion = (
    part: ExamPartType,
    qNumber: number,
    dataUrl: string
  ): boolean => {
    const targetList =
      part === 'part1' ? clonePart1 : part === 'part2' ? clonePart2 : clonePart3;
    const found = targetList.find((q) => q.number === qNumber);
    if (!found) return false;
    if (!found.images) found.images = [];
    if (!found.images.includes(dataUrl)) {
      found.images.push(dataUrl);
    }
    return true;
  };

  const findQuestionByNumber = (
    preferredPart: ExamPartType | undefined,
    qNumber: number
  ): ExamPartType | undefined => {
    if (preferredPart) {
      const list =
        preferredPart === 'part1'
          ? clonePart1
          : preferredPart === 'part2'
            ? clonePart2
            : clonePart3;
      if (list.some((q) => q.number === qNumber)) return preferredPart;
    }
    if (clonePart1.some((q) => q.number === qNumber)) return 'part1';
    if (clonePart2.some((q) => q.number === qNumber)) return 'part2';
    if (clonePart3.some((q) => q.number === qNumber)) return 'part3';
    return undefined;
  };

  let seqCursor = 0;
  if (options?.startPart && options?.startNumber !== undefined) {
    const foundIdx = orderedRefs.findIndex(
      (r) => r.part === options.startPart && r.number === options.startNumber
    );
    if (foundIdx >= 0) seqCursor = foundIdx;
  }

  const assignments: ImageAssignmentSummary[] = [];

  for (const img of images) {
    if (mode === 'smart') {
      const fromName = img.sourceFileName
        ? inferQuestionRefFromLabel(img.sourceFileName)
        : {};
      const targetNum = img.suggestedQuestionNumber ?? fromName.suggestedQuestionNumber;
      const preferredPart = img.suggestedPart ?? fromName.suggestedPart;

      if (targetNum !== undefined) {
        const resolvedPart = findQuestionByNumber(preferredPart, targetNum);
        if (resolvedPart && attachToQuestion(resolvedPart, targetNum, img.dataUrl)) {
          assignments.push({
            imageId: img.id,
            part: resolvedPart,
            questionNumber: targetNum,
            reason:
              img.suggestedQuestionNumber !== undefined
                ? 'Khớp theo vị trí trong file'
                : 'Khớp theo tên tệp/nhãn ảnh',
          });
          continue;
        }
      }
    }

    // Sequential fallback or sequential mode
    const ref = orderedRefs[Math.min(seqCursor, orderedRefs.length - 1)];
    if (attachToQuestion(ref.part, ref.number, img.dataUrl)) {
      assignments.push({
        imageId: img.id,
        part: ref.part,
        questionNumber: ref.number,
        reason: 'Gắn lần lượt theo thứ tự câu',
      });
      if (seqCursor < orderedRefs.length - 1) {
        seqCursor += 1;
      }
    }
  }

  return {
    updatedExam: {
      ...exam,
      part1: clonePart1,
      part2: clonePart2,
      part3: clonePart3,
    },
    matchedCount: assignments.length,
    assignments,
  };
}

/**
 * Compresses large data URLs in browser to keep LocalStorage under quota.
 */
export async function compressDataUrlIfNeeded(
  dataUrl: string,
  maxWidth = 1100,
  quality = 0.82
): Promise<string> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return dataUrl;
  }
  if (!dataUrl.startsWith('data:image/') || dataUrl.length < 160_000) {
    return dataUrl;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const targetW = Math.max(1, Math.round(img.width * scale));
        const targetH = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const compressed = canvas.toDataURL('image/jpeg', quality);
        resolve(compressed.length < dataUrl.length ? compressed : dataUrl);
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Không thể đọc tệp ảnh.'));
      }
    };
    reader.onerror = () => reject(new Error('Lỗi khi đọc tệp ảnh.'));
    reader.readAsDataURL(file);
  });
}
