import mammoth from 'mammoth';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { detectAndExtractDocBuffer } from './docExtractor';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface ExtractedDocument {
  text: string;
  pageCount?: number;
  fileType: 'doc' | 'docx' | 'pdf' | 'txt';
}

export class ScannedPdfError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ScannedPdfError';
  }
}

export async function extractTextFromFile(file: File): Promise<ExtractedDocument> {
  const lowerName = file.name.toLowerCase();

  if (lowerName.endsWith('.doc')) {
    const arrayBuffer = await file.arrayBuffer();
    const detected = detectAndExtractDocBuffer(arrayBuffer);

    if (detected.kind === 'docx_zip') {
      const result = await mammoth.extractRawText({ arrayBuffer });
      const text = (result.value || '').trim();
      if (!text) {
        throw new Error(
          'Tệp Word (.doc) không có nội dung văn bản đọc được. Vui lòng kiểm tra lại tệp.'
        );
      }
      return { text, fileType: 'doc' };
    }

    return { text: detected.text, fileType: 'doc' };
  }

  if (lowerName.endsWith('.docx')) {
    const arrayBuffer = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer });
    const text = (result.value || '').trim();
    if (!text) {
      throw new Error(
        'Tệp Word (.docx) không có nội dung văn bản đọc được. Vui lòng kiểm tra lại tệp.'
      );
    }
    return { text, fileType: 'docx' };
  }

  if (lowerName.endsWith('.pdf')) {
    const arrayBuffer = await file.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
    const pdf = await loadingTask.promise;

    const pages: string[] = [];
    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const content = await page.getTextContent();
      const lines: string[] = [];
      let lastY: number | null = null;
      let currentLine = '';

      for (const item of content.items) {
        if (!('str' in item)) continue;
        const y = Array.isArray(item.transform) ? item.transform[5] : null;
        if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
          if (currentLine.trim()) lines.push(currentLine.trim());
          currentLine = item.str;
        } else {
          currentLine += (currentLine && item.str && !currentLine.endsWith(' ') ? ' ' : '') + item.str;
        }
        if (y !== null) lastY = y;
      }
      if (currentLine.trim()) lines.push(currentLine.trim());
      pages.push(lines.join('\n'));
    }

    const fullText = pages.join('\n\n').trim();
    const meaningfulChars = fullText.replace(/\s+/g, '').length;

    if (meaningfulChars < 40) {
      throw new ScannedPdfError(
        'Tệp PDF này có vẻ là bản scan dạng ảnh nên trình duyệt chưa thể trích xuất văn bản trực tiếp. Bạn hãy dùng công cụ chuyển PDF sang Word (.doc/.docx) hoặc PDF có lớp chữ (OCR), hoặc copy nội dung đề vào mục "Dán văn bản đề" nhé.'
      );
    }

    return { text: fullText, pageCount: pdf.numPages, fileType: 'pdf' };
  }

  if (lowerName.endsWith('.txt')) {
    const text = (await file.text()).trim();
    if (!text) {
      throw new Error('Tệp văn bản trống.');
    }
    return { text, fileType: 'txt' };
  }

  throw new Error(
    'Định dạng tệp chưa hỗ trợ. Vui lòng chọn tệp Word (.doc, .docx), PDF (.pdf) hoặc .txt.'
  );
}
