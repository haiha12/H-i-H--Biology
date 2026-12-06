import mammoth from 'mammoth';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { ExamPartType, ExtractedFileImage } from '../types/study';
import { detectAndExtractDocRichBuffer } from './docExtractor';
import {
  compressDataUrlIfNeeded,
  encodeInlineImageToken,
  extractStructuredContentFromHtml,
  fileToDataUrl,
  inferQuestionRefFromLabel,
} from './mediaExtractor';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface ExtractedDocument {
  text: string;
  extractedImages: ExtractedFileImage[];
  pageCount?: number;
  fileType: 'doc' | 'docx' | 'pdf' | 'txt';
}

export class ScannedPdfError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ScannedPdfError';
  }
}

async function compressExtractedImages(
  images: ExtractedFileImage[]
): Promise<ExtractedFileImage[]> {
  return Promise.all(
    images.map(async (img) => ({
      ...img,
      dataUrl: await compressDataUrlIfNeeded(img.dataUrl),
    }))
  );
}

async function extractDocxHtmlWithMedia(
  arrayBuffer: ArrayBuffer,
  fileName: string
): Promise<{ text: string; extractedImages: ExtractedFileImage[] }> {
  const htmlResult = await mammoth.convertToHtml({ arrayBuffer });
  const structured = extractStructuredContentFromHtml(
    htmlResult.value || '',
    fileName
  );

  let finalText = structured.text;
  if (!finalText.trim()) {
    const rawFallback = await mammoth.extractRawText({ arrayBuffer });
    finalText = (rawFallback.value || '').trim();
  }

  const compressedImages = await compressExtractedImages(
    structured.extractedImages
  );
  return {
    text: finalText,
    extractedImages: compressedImages,
  };
}

interface PdfImageCandidate {
  objId: string;
  yPdf: number;
}

function pdfImageObjToDataUrl(imgObj: unknown): string | null {
  if (typeof document === 'undefined' || !imgObj || typeof imgObj !== 'object') {
    return null;
  }

  const candidate = imgObj as {
    width?: number;
    height?: number;
    kind?: number;
    data?: Uint8ClampedArray | Uint8Array;
    bitmap?: ImageBitmap;
  };

  const width = candidate.width ?? candidate.bitmap?.width ?? 0;
  const height = candidate.height ?? candidate.bitmap?.height ?? 0;
  if (width < 28 || height < 28) {
    // Skip tiny bullet/line artifacts
    return null;
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  if (candidate.bitmap) {
    ctx.drawImage(candidate.bitmap, 0, 0, width, height);
    return canvas.toDataURL('image/jpeg', 0.84);
  }

  if (!candidate.data) return null;

  const rgba = new Uint8ClampedArray(width * height * 4);
  const src = candidate.data;
  const pixelCount = width * height;

  if (src.length === pixelCount * 4) {
    rgba.set(src);
  } else if (src.length === pixelCount * 3) {
    for (let i = 0, j = 0; i < src.length; i += 3, j += 4) {
      rgba[j] = src[i];
      rgba[j + 1] = src[i + 1];
      rgba[j + 2] = src[i + 2];
      rgba[j + 3] = 255;
    }
  } else if (src.length === pixelCount) {
    for (let i = 0, j = 0; i < src.length; i += 1, j += 4) {
      rgba[j] = src[i];
      rgba[j + 1] = src[i];
      rgba[j + 2] = src[i];
      rgba[j + 3] = 255;
    }
  } else {
    return null;
  }

  const imageData = new ImageData(rgba, width, height);
  ctx.putImageData(imageData, 0, 0);
  return canvas.toDataURL('image/jpeg', 0.84);
}

function multiplyMatrices(m1: number[], m2: number[]): number[] {
  return [
    m1[0] * m2[0] + m1[2] * m2[1],
    m1[1] * m2[0] + m1[3] * m2[1],
    m1[0] * m2[2] + m1[2] * m2[3],
    m1[1] * m2[2] + m1[3] * m2[3],
    m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
    m1[1] * m2[4] + m1[3] * m2[5] + m1[5],
  ];
}

async function extractPdfPageImages(
  page: pdfjsLib.PDFPageProxy
): Promise<Array<{ dataUrl: string; yPdf: number }>> {
  const results: Array<{ dataUrl: string; yPdf: number }> = [];
  if (typeof document === 'undefined') return results;

  try {
    // Render page silently to offscreen tiny canvas so pdf.js populates page.objs reliably
    const viewport = page.getViewport({ scale: 0.5 });
    const renderCanvas = document.createElement('canvas');
    renderCanvas.width = Math.max(1, Math.floor(viewport.width));
    renderCanvas.height = Math.max(1, Math.floor(viewport.height));
    const renderCtx = renderCanvas.getContext('2d');
    if (renderCtx) {
      await page.render({ canvasContext: renderCtx, viewport, canvas: renderCanvas }).promise;
    }

    const opList = await page.getOperatorList();
    const { OPS } = pdfjsLib;
    const ctmStack: number[][] = [];
    let ctm = [1, 0, 0, 1, 0, 0];
    const candidates: PdfImageCandidate[] = [];

    for (let i = 0; i < opList.fnArray.length; i++) {
      const fn = opList.fnArray[i];
      const args = opList.argsArray[i];

      if (fn === OPS.save) {
        ctmStack.push([...ctm]);
      } else if (fn === OPS.restore) {
        ctm = ctmStack.pop() || [1, 0, 0, 1, 0, 0];
      } else if (fn === OPS.transform && Array.isArray(args) && args.length >= 6) {
        ctm = multiplyMatrices(ctm, args as number[]);
      } else if (
        fn === OPS.paintImageXObject ||
        fn === OPS.paintImageXObjectRepeat
      ) {
        const objId = Array.isArray(args) ? String(args[0]) : '';
        if (objId) {
          candidates.push({ objId, yPdf: ctm[5] });
        }
      }
    }

    const seenObjIds = new Set<string>();
    for (const cand of candidates) {
      if (seenObjIds.has(cand.objId)) continue;
      seenObjIds.add(cand.objId);

      const obj = await new Promise<unknown>((resolve) => {
        try {
          if (page.objs.has(cand.objId)) {
            resolve(page.objs.get(cand.objId));
            return;
          }
          const timeout = window.setTimeout(() => resolve(null), 500);
          page.objs.get(cand.objId, (val: unknown) => {
            window.clearTimeout(timeout);
            resolve(val);
          });
        } catch {
          resolve(null);
        }
      });

      const rawDataUrl = pdfImageObjToDataUrl(obj);
      if (rawDataUrl) {
        const compressed = await compressDataUrlIfNeeded(rawDataUrl);
        results.push({ dataUrl: compressed, yPdf: cand.yPdf });
      }
    }
  } catch {
    // Graceful fallback if a specific PDF page lacks standard image XObjects
  }

  return results;
}

async function extractPdfDocument(
  arrayBuffer: ArrayBuffer,
  fileName: string
): Promise<ExtractedDocument> {
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;

  const pagesText: string[] = [];
  const extractedImages: ExtractedFileImage[] = [];
  let runningPart: ExamPartType | undefined;
  let runningQNum: number | undefined;
  let imgCounter = 0;

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();

    interface PositionedLine {
      y: number;
      text: string;
    }

    const lines: PositionedLine[] = [];
    let lastY: number | null = null;
    let currentLine = '';

    for (const item of content.items) {
      if (!('str' in item)) continue;
      const y = Array.isArray(item.transform) ? item.transform[5] : null;
      if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
        if (currentLine.trim()) {
          lines.push({ y: lastY, text: currentLine.trim() });
        }
        currentLine = item.str;
      } else {
        currentLine +=
          (currentLine && item.str && !currentLine.endsWith(' ') ? ' ' : '') +
          item.str;
      }
      if (y !== null) lastY = y;
    }
    if (currentLine.trim()) {
      lines.push({ y: lastY ?? 0, text: currentLine.trim() });
    }

    const pageImages = await extractPdfPageImages(page);
    // Match each extracted image on this PDF page to the nearest Câu N above it (higher Y in PDF coords)
    const imageTokensByLineIndex = new Map<number, string[]>();

    for (const pImg of pageImages) {
      let bestPart = runningPart;
      let bestQNum = runningQNum;
      let insertAfterLineIdx = lines.length - 1;

      let tempPart = runningPart;
      let tempQNum = runningQNum;
      for (let li = 0; li < lines.length; li++) {
        const line = lines[li];
        const partMatch = line.text.match(/^\s*(?:PHẦN|Phần)\s+(I{1,3}|[123])\b/i);
        if (partMatch) {
          const t = partMatch[1].toUpperCase();
          tempPart =
            t === 'I' || t === '1'
              ? 'part1'
              : t === 'II' || t === '2'
                ? 'part2'
                : 'part3';
          tempQNum = undefined;
        }
        const qMatch = line.text.match(/^\s*Câu\s+(\d+)\s*[.:)]/i);
        if (qMatch) {
          tempQNum = Number.parseInt(qMatch[1], 10);
        }

        if (line.y >= pImg.yPdf - 12) {
          bestPart = tempPart;
          bestQNum = tempQNum;
          insertAfterLineIdx = li;
        }
      }

      imgCounter += 1;
      const id = `pdf_img_${Date.now()}_${imgCounter}`;
      const partText =
        bestPart === 'part1'
          ? 'Phần I'
          : bestPart === 'part2'
            ? 'Phần II'
            : bestPart === 'part3'
              ? 'Phần III'
              : undefined;
      const labelParts = [`Ảnh ${imgCounter} (Trang ${pageNum})`];
      if (partText) labelParts.push(partText);
      if (bestQNum !== undefined) labelParts.push(`Câu ${bestQNum}`);

      extractedImages.push({
        id,
        dataUrl: pImg.dataUrl,
        label: labelParts.join(' · '),
        sourceFileName: fileName,
        suggestedPart: bestPart,
        suggestedQuestionNumber: bestQNum,
        docOrder: imgCounter,
      });

      const list = imageTokensByLineIndex.get(insertAfterLineIdx) || [];
      list.push(encodeInlineImageToken(id));
      imageTokensByLineIndex.set(insertAfterLineIdx, list);
    }

    // Update running context across page boundary
    for (const line of lines) {
      const partMatch = line.text.match(/^\s*(?:PHẦN|Phần)\s+(I{1,3}|[123])\b/i);
      if (partMatch) {
        const t = partMatch[1].toUpperCase();
        runningPart =
          t === 'I' || t === '1'
            ? 'part1'
            : t === 'II' || t === '2'
              ? 'part2'
              : 'part3';
        runningQNum = undefined;
      }
      const qMatch = line.text.match(/^\s*Câu\s+(\d+)\s*[.:)]/i);
      if (qMatch) {
        runningQNum = Number.parseInt(qMatch[1], 10);
      }
    }

    const pageLinesOut: string[] = [];
    lines.forEach((line, idx) => {
      pageLinesOut.push(line.text);
      const tokens = imageTokensByLineIndex.get(idx);
      if (tokens) {
        pageLinesOut.push(...tokens);
      }
    });
    if (lines.length === 0 && imageTokensByLineIndex.has(-1)) {
      pageLinesOut.push(...(imageTokensByLineIndex.get(-1) || []));
    }

    pagesText.push(pageLinesOut.join('\n'));
  }

  const fullText = pagesText.join('\n\n').trim();
  const meaningfulChars = fullText
    .replace(/\[\[BIOBEE_IMAGE:[^\]]+\]\]/g, '')
    .replace(/\s+/g, '').length;

  if (meaningfulChars < 40) {
    throw new ScannedPdfError(
      'Tệp PDF này có vẻ là bản scan dạng ảnh nên trình duyệt chưa thể trích xuất văn bản trực tiếp. Bạn hãy dùng công cụ chuyển PDF sang Word (.doc/.docx) hoặc PDF có lớp chữ (OCR), hoặc copy nội dung đề vào mục "Dán văn bản đề" nhé.'
    );
  }

  return {
    text: fullText,
    extractedImages,
    pageCount: pdf.numPages,
    fileType: 'pdf',
  };
}

export async function extractTextFromFile(
  file: File
): Promise<ExtractedDocument> {
  const lowerName = file.name.toLowerCase();

  if (lowerName.endsWith('.doc')) {
    const arrayBuffer = await file.arrayBuffer();
    const detected = detectAndExtractDocRichBuffer(arrayBuffer, file.name);

    if (detected.kind === 'docx_zip') {
      const rich = await extractDocxHtmlWithMedia(arrayBuffer, file.name);
      if (!rich.text) {
        throw new Error(
          'Tệp Word (.doc) không có nội dung văn bản đọc được. Vui lòng kiểm tra lại tệp.'
        );
      }
      return {
        text: rich.text,
        extractedImages: rich.extractedImages,
        fileType: 'doc',
      };
    }

    return {
      text: detected.text,
      extractedImages: await compressExtractedImages(detected.extractedImages),
      fileType: 'doc',
    };
  }

  if (lowerName.endsWith('.docx')) {
    const arrayBuffer = await file.arrayBuffer();
    const rich = await extractDocxHtmlWithMedia(arrayBuffer, file.name);
    if (!rich.text) {
      throw new Error(
        'Tệp Word (.docx) không có nội dung văn bản đọc được. Vui lòng kiểm tra lại tệp.'
      );
    }
    return {
      text: rich.text,
      extractedImages: rich.extractedImages,
      fileType: 'docx',
    };
  }

  if (lowerName.endsWith('.pdf')) {
    const arrayBuffer = await file.arrayBuffer();
    return extractPdfDocument(arrayBuffer, file.name);
  }

  if (lowerName.endsWith('.txt')) {
    const text = (await file.text()).trim();
    if (!text) {
      throw new Error('Tệp văn bản trống.');
    }
    return { text, extractedImages: [], fileType: 'txt' };
  }

  throw new Error(
    'Định dạng tệp chưa hỗ trợ. Vui lòng chọn tệp Word (.doc, .docx), PDF (.pdf) hoặc .txt.'
  );
}

/**
 * Extracts images specifically for the "Auto-import images from file" box
 * inside ExamPreviewModal — accepts .docx, .doc, .pdf, or direct image files.
 */
export async function extractImagesFromFiles(
  files: FileList | File[]
): Promise<ExtractedFileImage[]> {
  const fileArray = Array.from(files);
  const allImages: ExtractedFileImage[] = [];
  let orderOffset = 0;

  for (const file of fileArray) {
    const lower = file.name.toLowerCase();

    if (/\.(png|jpe?g|webp|gif|bmp)$/i.test(lower)) {
      const rawUrl = await fileToDataUrl(file);
      const dataUrl = await compressDataUrlIfNeeded(rawUrl);
      const hint = inferQuestionRefFromLabel(file.name);
      orderOffset += 1;
      allImages.push({
        id: `upload_img_${Date.now()}_${orderOffset}_${Math.random().toString(36).slice(2, 5)}`,
        dataUrl,
        label: file.name,
        sourceFileName: file.name,
        suggestedPart: hint.suggestedPart,
        suggestedQuestionNumber: hint.suggestedQuestionNumber,
        docOrder: orderOffset,
      });
      continue;
    }

    if (lower.endsWith('.docx')) {
      const arrayBuffer = await file.arrayBuffer();
      const rich = await extractDocxHtmlWithMedia(arrayBuffer, file.name);
      for (const img of rich.extractedImages) {
        orderOffset += 1;
        allImages.push({ ...img, docOrder: orderOffset });
      }
      continue;
    }

    if (lower.endsWith('.doc')) {
      const arrayBuffer = await file.arrayBuffer();
      const detected = detectAndExtractDocRichBuffer(arrayBuffer, file.name);
      if (detected.kind === 'docx_zip') {
        const rich = await extractDocxHtmlWithMedia(arrayBuffer, file.name);
        for (const img of rich.extractedImages) {
          orderOffset += 1;
          allImages.push({ ...img, docOrder: orderOffset });
        }
      } else {
        const compressed = await compressExtractedImages(detected.extractedImages);
        for (const img of compressed) {
          orderOffset += 1;
          allImages.push({ ...img, docOrder: orderOffset });
        }
      }
      continue;
    }

    if (lower.endsWith('.pdf')) {
      const arrayBuffer = await file.arrayBuffer();
      const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
      const pdf = await loadingTask.promise;
      let runningPart: ExamPartType | undefined;
      let runningQNum: number | undefined;

      for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
        const page = await pdf.getPage(pageNum);
        const content = await page.getTextContent();
        const lines: Array<{ y: number; text: string }> = [];
        let lastY: number | null = null;
        let currentLine = '';

        for (const item of content.items) {
          if (!('str' in item)) continue;
          const y = Array.isArray(item.transform) ? item.transform[5] : null;
          if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
            if (currentLine.trim()) lines.push({ y: lastY, text: currentLine.trim() });
            currentLine = item.str;
          } else {
            currentLine +=
              (currentLine && item.str && !currentLine.endsWith(' ') ? ' ' : '') +
              item.str;
          }
          if (y !== null) lastY = y;
        }
        if (currentLine.trim()) lines.push({ y: lastY ?? 0, text: currentLine.trim() });

        const pageImages = await extractPdfPageImages(page);
        for (const pImg of pageImages) {
          let bestPart = runningPart;
          let bestQNum = runningQNum;
          let tempPart = runningPart;
          let tempQNum = runningQNum;

          for (const line of lines) {
            const pm = line.text.match(/^\s*(?:PHẦN|Phần)\s+(I{1,3}|[123])\b/i);
            if (pm) {
              const t = pm[1].toUpperCase();
              tempPart = t === 'I' || t === '1' ? 'part1' : t === 'II' || t === '2' ? 'part2' : 'part3';
              tempQNum = undefined;
            }
            const qm = line.text.match(/^\s*Câu\s+(\d+)\s*[.:)]/i);
            if (qm) tempQNum = Number.parseInt(qm[1], 10);
            if (line.y >= pImg.yPdf - 12) {
              bestPart = tempPart;
              bestQNum = tempQNum;
            }
          }

          orderOffset += 1;
          const partLabel =
            bestPart === 'part1'
              ? 'Phần I'
              : bestPart === 'part2'
                ? 'Phần II'
                : bestPart === 'part3'
                  ? 'Phần III'
                  : undefined;
          const labelParts = [`Ảnh ${orderOffset} (Trang ${pageNum})`];
          if (partLabel) labelParts.push(partLabel);
          if (bestQNum !== undefined) labelParts.push(`Câu ${bestQNum}`);

          allImages.push({
            id: `pdf_img_${Date.now()}_${orderOffset}`,
            dataUrl: pImg.dataUrl,
            label: labelParts.join(' · '),
            sourceFileName: file.name,
            suggestedPart: bestPart,
            suggestedQuestionNumber: bestQNum,
            docOrder: orderOffset,
          });
        }

        for (const line of lines) {
          const pm = line.text.match(/^\s*(?:PHẦN|Phần)\s+(I{1,3}|[123])\b/i);
          if (pm) {
            const t = pm[1].toUpperCase();
            runningPart = t === 'I' || t === '1' ? 'part1' : t === 'II' || t === '2' ? 'part2' : 'part3';
            runningQNum = undefined;
          }
          const qm = line.text.match(/^\s*Câu\s+(\d+)\s*[.:)]/i);
          if (qm) runningQNum = Number.parseInt(qm[1], 10);
        }
      }
    }
  }

  return allImages;
}
