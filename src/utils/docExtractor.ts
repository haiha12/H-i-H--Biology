import type { ExtractedFileImage } from '../types/study';
import {
  extractEmbeddedImagesFromBinary,
  extractImagesFromRtf,
  extractStructuredContentFromHtml,
} from './mediaExtractor';

export class EncryptedDocError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EncryptedDocError';
  }
}

const OLE2_MAGIC = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
const ZIP_MAGIC = [0x50, 0x4b, 0x03, 0x04];
const ENDOFCHAIN = 0xfffffffe;
const FREESECT = 0xffffffff;

function startsWithBytes(bytes: Uint8Array, prefix: number[]): boolean {
  if (bytes.length < prefix.length) return false;
  for (let i = 0; i < prefix.length; i++) {
    if (bytes[i] !== prefix[i]) return false;
  }
  return true;
}

export function isZipBuffer(buffer: ArrayBuffer): boolean {
  return startsWithBytes(new Uint8Array(buffer, 0, Math.min(4, buffer.byteLength)), ZIP_MAGIC);
}

export function isOle2Buffer(buffer: ArrayBuffer): boolean {
  return startsWithBytes(new Uint8Array(buffer, 0, Math.min(8, buffer.byteLength)), OLE2_MAGIC);
}

/**
 * Decodes RTF text including \uN Unicode escapes and basic paragraph/tab controls.
 */
export function extractTextFromRtf(rtf: string): string {
  let out = '';
  let i = 0;
  let skipGroupDepth = 0;
  let depth = 0;
  const skipDestinations = new Set([
    'fonttbl',
    'colortbl',
    'stylesheet',
    'info',
    'pict',
    'object',
    'header',
    'footer',
    'headerl',
    'headerr',
    'headerf',
    'footerl',
    'footerr',
    'footerf',
    'footnote',
    'xe',
    'tc',
    'rxe',
    'bkmkstart',
    'bkmkend',
  ]);
  const ucStack: number[] = [1];

  while (i < rtf.length) {
    const ch = rtf[i];

    if (ch === '{') {
      depth += 1;
      ucStack.push(ucStack[ucStack.length - 1] ?? 1);
      i += 1;
      continue;
    }

    if (ch === '}') {
      if (skipGroupDepth === depth) {
        skipGroupDepth = 0;
      }
      depth = Math.max(0, depth - 1);
      if (ucStack.length > 1) ucStack.pop();
      i += 1;
      continue;
    }

    if (skipGroupDepth > 0 && depth >= skipGroupDepth) {
      i += 1;
      continue;
    }

    if (ch === '\r' || ch === '\n') {
      i += 1;
      continue;
    }

    if (ch === '\\') {
      const next = rtf[i + 1];
      if (!next) break;

      if (next === '\\' || next === '{' || next === '}') {
        out += next;
        i += 2;
        continue;
      }
      if (next === '~') {
        out += ' ';
        i += 2;
        continue;
      }
      if (next === "'") {
        const hex = rtf.slice(i + 2, i + 4);
        const code = Number.parseInt(hex, 16);
        if (!Number.isNaN(code)) {
          out += String.fromCharCode(code);
        }
        i += 4;
        continue;
      }
      if (next === '*') {
        skipGroupDepth = depth;
        i += 2;
        continue;
      }

      // Parse control word: \word[param][ ]
      const match = rtf.slice(i + 1).match(/^([a-zA-Z]+)(-?\d+)? ?/);
      if (match) {
        const word = match[1];
        const param = match[2] !== undefined ? Number.parseInt(match[2], 10) : undefined;
        i += 1 + match[0].length;

        if (skipDestinations.has(word)) {
          skipGroupDepth = depth;
          continue;
        }
        if (word === 'uc' && param !== undefined) {
          ucStack[ucStack.length - 1] = Math.max(0, param);
          continue;
        }
        if (word === 'u' && param !== undefined) {
          const codePoint = param < 0 ? param + 65536 : param;
          out += String.fromCharCode(codePoint);
          // Skip fallback characters equal to current \ucN
          let toSkip = ucStack[ucStack.length - 1] ?? 1;
          while (toSkip > 0 && i < rtf.length) {
            if (rtf[i] === '\\' && rtf[i + 1] === "'") {
              i += 4;
              toSkip -= 1;
            } else if (rtf[i] === '{' || rtf[i] === '}') {
              break;
            } else {
              i += 1;
              toSkip -= 1;
            }
          }
          continue;
        }
        if (word === 'par' || word === 'line') {
          out += '\n';
        } else if (word === 'tab' || word === 'cell') {
          out += word === 'cell' ? '\t' : ' ';
        } else if (word === 'row') {
          out += '\n';
        }
        continue;
      }

      i += 2;
      continue;
    }

    out += ch;
    i += 1;
  }

  return out.replace(/\n{3,}/g, '\n\n').trim();
}

function extractTextFromHtmlString(html: string): string {
  // Use DOMParser when running in browser, with safe tag-stripping fallback in Node tests
  if (typeof DOMParser !== 'undefined') {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    doc.querySelectorAll('style, script, head').forEach((el) => el.remove());
    doc.querySelectorAll('p, div, br, tr, li, h1, h2, h3, h4').forEach((el) => {
      if (el.tagName === 'BR') {
        el.replaceWith('\n');
      }
    });
    const raw = (doc.body?.innerText || doc.body?.textContent || '').trim();
    if (raw) return raw.replace(/\n{3,}/g, '\n\n');
  }

  return html
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<(br|\/p|\/div|\/tr|\/li|\/h[1-6])[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

interface Ole2DirEntry {
  name: string;
  type: number; // 1 = storage, 2 = stream, 5 = root
  startSector: number;
  size: number;
}

function readUtf16LeString(bytes: Uint8Array): string {
  const decoder = new TextDecoder('utf-16le');
  return decoder.decode(bytes);
}

function cleanWordControlChars(raw: string): string {
  // Handle Word field codes: \x13 <instruction> \x14 <display> \x15 -> keep display text
  let result = '';
  let inFieldInstruction = false;
  let fieldDepth = 0;

  for (let i = 0; i < raw.length; i++) {
    const code = raw.charCodeAt(i);
    if (code === 0x13) {
      fieldDepth += 1;
      inFieldInstruction = true;
      continue;
    }
    if (code === 0x14) {
      inFieldInstruction = false;
      continue;
    }
    if (code === 0x15) {
      fieldDepth = Math.max(0, fieldDepth - 1);
      if (fieldDepth === 0) inFieldInstruction = false;
      continue;
    }
    if (inFieldInstruction) {
      continue;
    }

    if (code === 0x0d || code === 0x0b || code === 0x0c) {
      result += '\n';
    } else if (code === 0x07) {
      // Cell/row end marker in Word tables
      result += raw.charCodeAt(i + 1) === 0x07 ? '\n' : '  ';
    } else if (code === 0x09) {
      result += ' ';
    } else if (code === 0x01 || code === 0x08 || code < 0x20) {
      // Skip non-printable object anchors / footnotes / control markers
      continue;
    } else {
      result += raw[i];
    }
  }

  return result
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Pure TypeScript reader for Microsoft Word 97-2003 OLE2 binary (.doc) files.
 */
export function extractTextFromOle2Doc(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);

  if (!isOle2Buffer(buffer) || buffer.byteLength < 512) {
    throw new Error('Không phải cấu trúc tệp Word 97–2003 (.doc) hợp lệ.');
  }

  const sectorShift = view.getUint16(0x1e, true);
  const sectorSize = 1 << sectorShift;
  const miniSectorShift = view.getUint16(0x20, true);
  const miniSectorSize = 1 << miniSectorShift;

  const firstDirSector = view.getUint32(0x30, true);
  const miniStreamCutoff = view.getUint32(0x38, true);
  const firstMiniFatSector = view.getUint32(0x3c, true);
  const firstDifatSector = view.getUint32(0x44, true);

  const sectorOffset = (secId: number): number => (secId + 1) * sectorSize;

  const readSector = (secId: number): Uint8Array => {
    const off = sectorOffset(secId);
    if (off < 0 || off + sectorSize > bytes.length) {
      return new Uint8Array(0);
    }
    return bytes.subarray(off, off + sectorSize);
  };

  // Build DIFAT -> list of FAT sector IDs
  const fatSectorIds: number[] = [];
  for (let i = 0; i < 109; i++) {
    const sid = view.getUint32(0x4c + i * 4, true);
    if (sid !== FREESECT && sid !== ENDOFCHAIN) {
      fatSectorIds.push(sid);
    }
  }

  let difatSec = firstDifatSector;
  let difatGuard = 0;
  while (difatSec !== ENDOFCHAIN && difatSec !== FREESECT && difatGuard < 1024) {
    difatGuard += 1;
    const off = sectorOffset(difatSec);
    if (off + sectorSize > bytes.length) break;
    const entriesPerSector = sectorSize / 4 - 1;
    for (let i = 0; i < entriesPerSector; i++) {
      const sid = view.getUint32(off + i * 4, true);
      if (sid !== FREESECT && sid !== ENDOFCHAIN) {
        fatSectorIds.push(sid);
      }
    }
    difatSec = view.getUint32(off + entriesPerSector * 4, true);
  }

  // Build FAT table
  const fat: number[] = [];
  for (const fatSid of fatSectorIds) {
    const off = sectorOffset(fatSid);
    if (off + sectorSize > bytes.length) continue;
    for (let i = 0; i < sectorSize; i += 4) {
      fat.push(view.getUint32(off + i, true));
    }
  }

  const readChain = (startSector: number, maxBytes?: number): Uint8Array => {
    const chunks: Uint8Array[] = [];
    let current = startSector;
    let total = 0;
    const visited = new Set<number>();

    while (
      current !== ENDOFCHAIN &&
      current !== FREESECT &&
      current < fat.length &&
      !visited.has(current)
    ) {
      visited.add(current);
      const sec = readSector(current);
      if (sec.length === 0) break;
      chunks.push(sec);
      total += sec.length;
      if (maxBytes !== undefined && total >= maxBytes) break;
      current = fat[current];
    }

    const combined = new Uint8Array(maxBytes !== undefined ? Math.min(total, maxBytes) : total);
    let pos = 0;
    for (const chunk of chunks) {
      const remaining = combined.length - pos;
      if (remaining <= 0) break;
      const slice = chunk.length > remaining ? chunk.subarray(0, remaining) : chunk;
      combined.set(slice, pos);
      pos += slice.length;
    }
    return combined;
  };

  // Read Directory Entries
  const dirBytes = readChain(firstDirSector);
  const dirView = new DataView(dirBytes.buffer, dirBytes.byteOffset, dirBytes.byteLength);
  const entries: Ole2DirEntry[] = [];

  for (let off = 0; off + 128 <= dirBytes.length; off += 128) {
    const nameByteLen = dirView.getUint16(off + 0x40, true);
    const entryType = dirBytes[off + 0x42];
    if (entryType === 0 || nameByteLen < 2 || nameByteLen > 64) continue;
    const rawName = dirBytes.subarray(off, off + Math.max(0, nameByteLen - 2));
    const name = readUtf16LeString(rawName);
    const startSector = dirView.getUint32(off + 0x74, true);
    const size = dirView.getUint32(off + 0x78, true);
    entries.push({ name, type: entryType, startSector, size });
  }

  const rootEntry = entries.find((e) => e.type === 5);
  const miniStreamBytes =
    rootEntry && rootEntry.startSector !== ENDOFCHAIN && rootEntry.size > 0
      ? readChain(rootEntry.startSector, rootEntry.size)
      : new Uint8Array(0);

  const miniFatBytes =
    firstMiniFatSector !== ENDOFCHAIN && firstMiniFatSector !== FREESECT
      ? readChain(firstMiniFatSector)
      : new Uint8Array(0);
  const miniFatView = new DataView(
    miniFatBytes.buffer,
    miniFatBytes.byteOffset,
    miniFatBytes.byteLength
  );
  const miniFat: number[] = [];
  for (let i = 0; i + 4 <= miniFatBytes.length; i += 4) {
    miniFat.push(miniFatView.getUint32(i, true));
  }

  const readEntryStream = (entry: Ole2DirEntry): Uint8Array => {
    if (entry.size === 0) return new Uint8Array(0);
    if (entry.size < miniStreamCutoff && miniStreamBytes.length > 0 && miniFat.length > 0) {
      const out = new Uint8Array(entry.size);
      let current = entry.startSector;
      let pos = 0;
      const visited = new Set<number>();
      while (
        current !== ENDOFCHAIN &&
        current !== FREESECT &&
        current < miniFat.length &&
        pos < entry.size &&
        !visited.has(current)
      ) {
        visited.add(current);
        const start = current * miniSectorSize;
        const end = Math.min(start + miniSectorSize, miniStreamBytes.length);
        const chunk = miniStreamBytes.subarray(start, end);
        const copyLen = Math.min(chunk.length, entry.size - pos);
        out.set(chunk.subarray(0, copyLen), pos);
        pos += copyLen;
        current = miniFat[current];
      }
      return out;
    }
    return readChain(entry.startSector, entry.size);
  };

  const wordDocEntry = entries.find((e) => e.name === 'WordDocument');
  if (!wordDocEntry) {
    throw new Error('Tệp .doc này không chứa luồng dữ liệu WordDocument.');
  }

  const wordBytes = readEntryStream(wordDocEntry);
  if (wordBytes.length < 0x1a8) {
    throw new Error('Cấu trúc tệp Word .doc bị hỏng hoặc không đầy đủ.');
  }

  const wView = new DataView(wordBytes.buffer, wordBytes.byteOffset, wordBytes.byteLength);
  const fibFlags = wView.getUint16(0x000a, true);
  const isEncrypted = (fibFlags & 0x0100) !== 0;
  if (isEncrypted) {
    throw new EncryptedDocError(
      'Tệp .doc này đang được đặt mật khẩu bảo vệ nên trình duyệt không thể giải mã. Vui lòng bỏ mật khẩu hoặc lưu sang .docx rồi tải lại.'
    );
  }

  const useTable1 = (fibFlags & 0x0200) !== 0;
  const tableName = useTable1 ? '1Table' : '0Table';
  const tableEntry =
    entries.find((e) => e.name === tableName) ||
    entries.find((e) => e.name === '1Table' || e.name === '0Table');

  const ccpText = wView.getInt32(0x004c, true);
  const fcMin = wView.getInt32(0x0018, true);

  // Locate fcClx and lcbClx in FibRgFcLcb97 (entry index 33 -> offset 0x9A + 33 * 8 = 0x1A2)
  const fcClx = wordBytes.length >= 0x1aa ? wView.getUint32(0x01a2, true) : 0;
  const lcbClx = wordBytes.length >= 0x1aa ? wView.getUint32(0x01a6, true) : 0;

  if (tableEntry && lcbClx > 0) {
    const tableBytes = readEntryStream(tableEntry);
    if (fcClx + lcbClx <= tableBytes.length) {
      let pos = fcClx;
      const clxEnd = fcClx + lcbClx;
      const tView = new DataView(
        tableBytes.buffer,
        tableBytes.byteOffset,
        tableBytes.byteLength
      );

      // Skip Prc blocks (clxt == 0x01)
      while (pos < clxEnd && tableBytes[pos] === 0x01) {
        if (pos + 3 > clxEnd) break;
        const cbGrpprl = tView.getInt16(pos + 1, true);
        pos += 3 + Math.max(0, cbGrpprl);
      }

      // Read Pcdt (clxt == 0x02)
      if (pos + 5 <= clxEnd && tableBytes[pos] === 0x02) {
        const pcdtSize = tView.getUint32(pos + 1, true);
        const plcStart = pos + 5;
        const plcEnd = Math.min(clxEnd, plcStart + pcdtSize);
        const plcLen = plcEnd - plcStart;

        // PlcPcd has (n + 1) * 4 bytes of CPs and n * 8 bytes of PCDs => plcLen = 12*n + 4
        if (plcLen >= 16) {
          const pieceCount = Math.floor((plcLen - 4) / 12);
          const cpsOffset = plcStart;
          const pcdsOffset = plcStart + (pieceCount + 1) * 4;
          const cpLimit = ccpText > 0 ? ccpText : Number.MAX_SAFE_INTEGER;
          let rawDocText = '';

          for (let i = 0; i < pieceCount; i++) {
            const cpStart = tView.getInt32(cpsOffset + i * 4, true);
            const cpEnd = tView.getInt32(cpsOffset + (i + 1) * 4, true);
            if (cpStart >= cpLimit) break;

            const clampedEnd = Math.min(cpEnd, cpLimit);
            const charCount = clampedEnd - cpStart;
            if (charCount <= 0) continue;

            const fcRaw = tView.getUint32(pcdsOffset + i * 8 + 2, true);
            const isCompressedAnsi = (fcRaw & 0x40000000) !== 0;

            if (isCompressedAnsi) {
              const byteStart = (fcRaw & ~0x40000000) >>> 1;
              const byteEnd = Math.min(wordBytes.length, byteStart + charCount);
              if (byteStart < wordBytes.length) {
                const slice = wordBytes.subarray(byteStart, byteEnd);
                // Decode compressed CP1252/Latin1 bytes cleanly
                let chunk = '';
                for (let b = 0; b < slice.length; b++) {
                  chunk += String.fromCharCode(slice[b]);
                }
                rawDocText += chunk;
              }
            } else {
              const byteStart = fcRaw;
              const byteEnd = Math.min(wordBytes.length, byteStart + charCount * 2);
              if (byteStart < wordBytes.length) {
                rawDocText += readUtf16LeString(wordBytes.subarray(byteStart, byteEnd));
              }
            }
          }

          const cleaned = cleanWordControlChars(rawDocText);
          if (cleaned) return cleaned;
        }
      }
    }
  }

  // Fallback for non-piece-table simple Word files
  if (fcMin > 0 && ccpText > 0 && fcMin + ccpText <= wordBytes.length) {
    const slice = wordBytes.subarray(fcMin, fcMin + ccpText);
    let chunk = '';
    for (let b = 0; b < slice.length; b++) {
      chunk += String.fromCharCode(slice[b]);
    }
    const cleaned = cleanWordControlChars(chunk);
    if (cleaned) return cleaned;
  }

  throw new Error('Không tìm thấy văn bản đọc được trong tệp .doc này.');
}

export function detectAndExtractDocBuffer(
  buffer: ArrayBuffer
): { kind: 'docx_zip' } | { kind: 'text'; text: string } {
  if (isZipBuffer(buffer)) {
    return { kind: 'docx_zip' };
  }

  if (isOle2Buffer(buffer)) {
    return { kind: 'text', text: extractTextFromOle2Doc(buffer) };
  }

  // Check if .doc is actually RTF or HTML saved with .doc extension
  const headText = new TextDecoder('utf-8', { fatal: false })
    .decode(new Uint8Array(buffer, 0, Math.min(1024, buffer.byteLength)))
    .trimStart();

  if (headText.startsWith('{\\rtf')) {
    const fullText = new TextDecoder('latin1').decode(new Uint8Array(buffer));
    const extracted = extractTextFromRtf(fullText);
    if (!extracted) {
      throw new Error('Tệp Word (.doc / RTF) không có nội dung văn bản.');
    }
    return { kind: 'text', text: extracted };
  }

  if (
    /<html/i.test(headText) ||
    /<!doctype\s+html/i.test(headText) ||
    /xmlns:w=/i.test(headText) ||
    /MIME-Version:/i.test(headText)
  ) {
    const fullHtml = new TextDecoder('utf-8', { fatal: false }).decode(
      new Uint8Array(buffer)
    );
    const extracted = extractTextFromHtmlString(fullHtml);
    if (!extracted) {
      throw new Error('Tệp Word (.doc / HTML) không có nội dung văn bản.');
    }
    return { kind: 'text', text: extracted };
  }

  throw new Error(
    'Tệp .doc này không đúng định dạng Word 97–2003, RTF hoặc HTML. Bạn hãy mở bằng Word và lưu lại dưới dạng .docx rồi tải lên nhé.'
  );
}

export function detectAndExtractDocRichBuffer(
  buffer: ArrayBuffer,
  sourceFileName?: string
):
  | { kind: 'docx_zip' }
  | { kind: 'rich'; text: string; extractedImages: ExtractedFileImage[] } {
  if (isZipBuffer(buffer)) {
    return { kind: 'docx_zip' };
  }

  if (isOle2Buffer(buffer)) {
    const text = extractTextFromOle2Doc(buffer);
    const extractedImages = extractEmbeddedImagesFromBinary(
      new Uint8Array(buffer),
      sourceFileName
    );
    return { kind: 'rich', text, extractedImages };
  }

  const headText = new TextDecoder('utf-8', { fatal: false })
    .decode(new Uint8Array(buffer, 0, Math.min(1024, buffer.byteLength)))
    .trimStart();

  if (headText.startsWith('{\\rtf')) {
    const fullText = new TextDecoder('latin1').decode(new Uint8Array(buffer));
    const extracted = extractTextFromRtf(fullText);
    if (!extracted) {
      throw new Error('Tệp Word (.doc / RTF) không có nội dung văn bản.');
    }
    const extractedImages = extractImagesFromRtf(fullText, sourceFileName);
    return { kind: 'rich', text: extracted, extractedImages };
  }

  if (
    /<html/i.test(headText) ||
    /<!doctype\s+html/i.test(headText) ||
    /xmlns:w=/i.test(headText) ||
    /MIME-Version:/i.test(headText)
  ) {
    const fullHtml = new TextDecoder('utf-8', { fatal: false }).decode(
      new Uint8Array(buffer)
    );
    const structured = extractStructuredContentFromHtml(fullHtml, sourceFileName);
    if (!structured.text) {
      throw new Error('Tệp Word (.doc / HTML) không có nội dung văn bản.');
    }
    return {
      kind: 'rich',
      text: structured.text,
      extractedImages: structured.extractedImages,
    };
  }

  throw new Error(
    'Tệp .doc này không đúng định dạng Word 97–2003, RTF hoặc HTML. Bạn hãy mở bằng Word và lưu lại dưới dạng .docx rồi tải lên nhé.'
  );
}
