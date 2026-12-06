import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectAndExtractDocBuffer,
  EncryptedDocError,
  extractTextFromOle2Doc,
  extractTextFromRtf,
} from './docExtractor';

/**
 * Helper to synthesize a minimal valid Word 97-2003 OLE2 binary (.doc) ArrayBuffer
 * containing UTF-16LE Vietnamese text and an optional compressed ANSI piece.
 */
function buildSyntheticOle2Doc(options: {
  text: string;
  compressed?: boolean;
  encrypted?: boolean;
}): ArrayBuffer {
  const sectorSize = 512;
  // Layout:
  // Sector -1 (file offset 0): Header (512 bytes)
  // Sector 0: FAT (512 bytes)
  // Sector 1: Directory (512 bytes)
  // Sector 2..5: WordDocument stream (2048 bytes, >= 512 so we can test normal FAT chain or > 4096)
  // Wait: miniStreamCutoff = 4096, so let's make WordDocument = 9 sectors (4608 bytes) and 1Table = 9 sectors (4608 bytes)
  const wordSectors = 9;
  const tableSectors = 9;
  const totalSectors = 2 + wordSectors + tableSectors;
  const buf = new ArrayBuffer((1 + totalSectors) * sectorSize);
  const bytes = new Uint8Array(buf);
  const view = new DataView(buf);

  // OLE2 Header
  bytes.set([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1], 0);
  view.setUint16(0x1e, 9, true); // sectorShift = 9 (512B)
  view.setUint16(0x20, 6, true); // miniSectorShift = 6 (64B)
  view.setUint32(0x2c, 1, true); // numFatSectors = 1
  view.setUint32(0x30, 1, true); // firstDirSector = 1
  view.setUint32(0x38, 4096, true); // miniStreamCutoff = 4096
  view.setUint32(0x3c, 0xfffffffe, true); // firstMiniFatSector = ENDOFCHAIN
  view.setUint32(0x44, 0xfffffffe, true); // firstDifatSector = ENDOFCHAIN
  view.setUint32(0x4c, 0, true); // DIFAT[0] = sector 0
  for (let i = 1; i < 109; i++) {
    view.setUint32(0x4c + i * 4, 0xffffffff, true);
  }

  // Sector 0: FAT
  const fatBase = sectorSize;
  const setFat = (sec: number, val: number) => view.setUint32(fatBase + sec * 4, val, true);
  for (let s = 0; s < 128; s++) setFat(s, 0xffffffff);
  setFat(0, 0xfffffffd); // FATSECT
  setFat(1, 0xfffffffe); // Directory
  for (let i = 0; i < wordSectors; i++) {
    setFat(2 + i, i === wordSectors - 1 ? 0xfffffffe : 2 + i + 1);
  }
  for (let i = 0; i < tableSectors; i++) {
    setFat(11 + i, i === tableSectors - 1 ? 0xfffffffe : 11 + i + 1);
  }

  // Sector 1: Directory entries
  const dirBase = 2 * sectorSize;
  const writeDirEntry = (
    index: number,
    name: string,
    type: number,
    startSector: number,
    size: number
  ) => {
    const off = dirBase + index * 128;
    for (let i = 0; i < name.length; i++) {
      view.setUint16(off + i * 2, name.charCodeAt(i), true);
    }
    view.setUint16(off + 0x40, (name.length + 1) * 2, true);
    bytes[off + 0x42] = type;
    view.setUint32(off + 0x74, startSector, true);
    view.setUint32(off + 0x78, size, true);
  };

  writeDirEntry(0, 'Root Entry', 5, 0xfffffffe, 0);
  writeDirEntry(1, 'WordDocument', 2, 2, wordSectors * sectorSize);
  writeDirEntry(2, '1Table', 2, 11, tableSectors * sectorSize);

  // WordDocument stream at sector 2 (file offset 3 * 512)
  const wordBase = 3 * sectorSize;
  const fibFlags = (options.encrypted ? 0x0100 : 0) | 0x0200; // fWhichTblStm = 1Table
  view.setUint16(wordBase + 0x000a, fibFlags, true);
  view.setInt32(wordBase + 0x004c, options.text.length, true); // ccpText

  const textOffsetInWordDoc = 0x200; // byte offset 512 inside WordDocument stream
  if (options.compressed) {
    for (let i = 0; i < options.text.length; i++) {
      bytes[wordBase + textOffsetInWordDoc + i] = options.text.charCodeAt(i) & 0xff;
    }
  } else {
    for (let i = 0; i < options.text.length; i++) {
      view.setUint16(
        wordBase + textOffsetInWordDoc + i * 2,
        options.text.charCodeAt(i),
        true
      );
    }
  }

  // 1Table stream at sector 11 (file offset 12 * 512)
  const tableBase = 12 * sectorSize;
  const fcClx = 0;
  // PlcPcd for 1 piece: 2 CPs (8 bytes) + 1 PCD (8 bytes) = 16 bytes
  const lcbClx = 1 + 4 + 16;
  view.setUint32(wordBase + 0x01a2, fcClx, true);
  view.setUint32(wordBase + 0x01a6, lcbClx, true);

  bytes[tableBase] = 0x02; // clxt = Pcdt
  view.setUint32(tableBase + 1, 16, true); // pcdtSize
  view.setInt32(tableBase + 5, 0, true); // CP[0] = 0
  view.setInt32(tableBase + 9, options.text.length, true); // CP[1] = len
  const fcValue = options.compressed
    ? (textOffsetInWordDoc * 2) | 0x40000000
    : textOffsetInWordDoc;
  view.setUint32(tableBase + 13 + 2, fcValue, true);

  return buf;
}

test('extractTextFromOle2Doc decodes UTF-16LE Vietnamese exam text and strips Word field codes', () => {
  const sample =
    'PHẦN I\rCâu 1. Enzim \x13 HYPERLINK "x" \x14Helicaza\x15 tháo xoắn ADN.\rA. Đúng\x07B. Sai\x07\x07';
  const buffer = buildSyntheticOle2Doc({ text: sample, compressed: false });
  const extracted = extractTextFromOle2Doc(buffer);

  assert.match(extracted, /PHẦN I/);
  assert.match(extracted, /Câu 1\. Enzim Helicaza tháo xoắn ADN\./);
  assert.doesNotMatch(extracted, /HYPERLINK/);
});

test('extractTextFromOle2Doc decodes compressed ANSI pieces', () => {
  const sample = 'PHAN I\rCau 1. ADN nhan doi.\rA. Co\rB. Khong';
  const buffer = buildSyntheticOle2Doc({ text: sample, compressed: true });
  const extracted = extractTextFromOle2Doc(buffer);
  assert.match(extracted, /Cau 1\. ADN nhan doi\./);
});

test('extractTextFromOle2Doc throws EncryptedDocError when document is password-protected', () => {
  const buffer = buildSyntheticOle2Doc({ text: 'Protected', encrypted: true });
  assert.throws(() => extractTextFromOle2Doc(buffer), EncryptedDocError);
});

test('extractTextFromRtf decodes Vietnamese Unicode escapes inside RTF .doc files', () => {
  const rtf =
    '{\\rtf1\\ansi{\\fonttbl{\\f0 Times New Roman;}} PH\\u7846?N I\\par C\\u226?u 1. Quang h\\u7907?p\\par A. C3\\par B. C4}';
  const text = extractTextFromRtf(rtf);
  assert.match(text, /PHẦN I/);
  assert.match(text, /Câu 1\. Quang hợp/);
});

test('detectAndExtractDocBuffer handles HTML saved with .doc extension', () => {
  const html =
    '<html><head><style>body{color:#000}</style></head><body><p>PHẦN I</p><p>Câu 1. Di truyền học.</p></body></html>';
  const buf = new TextEncoder().encode(html).buffer;
  const res = detectAndExtractDocBuffer(buf);
  assert.equal(res.kind, 'text');
  if (res.kind === 'text') {
    assert.match(res.text, /PHẦN I/);
    assert.match(res.text, /Câu 1\. Di truyền học\./);
  }
});
