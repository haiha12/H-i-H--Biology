import test from 'node:test';
import assert from 'node:assert/strict';
import {
  autoMatchImagesToExam,
  extractEmbeddedImagesFromBinary,
  extractImagesFromRtf,
  extractStructuredContentFromHtml,
  inferQuestionRefFromLabel,
  parseDelimitedTableText,
} from './mediaExtractor';
import { parseRawExamText, scoreExam } from './examParser';

test('extractStructuredContentFromHtml preserves tables and inline images per question', () => {
  const samplePng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB';
  const html = `
    <p>PHẦN I</p>
    <p>Câu 1. Quan sát hình sau về cấu trúc DNA:</p>
    <p><img src="${samplePng}" /></p>
    <p>A. Mạch kép</p>
    <p>B. Mạch đơn</p>
    <p>C. Vòng tròn</p>
    <p>D. Nhánh</p>
    <p>PHẦN II</p>
    <p>Câu 1. Bảng số liệu thí nghiệm quang hợp:</p>
    <table>
      <tr><th>Cường độ sáng</th><th>Cây C3</th><th>Cây C4</th></tr>
      <tr><td>200</td><td>8,5</td><td>14,2</td></tr>
      <tr><td>800</td><td>12,1</td><td>28,6</td></tr>
    </table>
    <p>a) Cây C4 có cường độ quang hợp cao hơn ở ánh sáng mạnh. (Đúng)</p>
    <p>b) Điểm bão hòa của C3 cao hơn C4. (Sai)</p>
    <p>c) Thực vật C4 không có hô hấp sáng. (Đúng)</p>
    <p>d) PEP-carboxylase có ái lực thấp với CO2. (Sai)</p>
  `;

  const extracted = extractStructuredContentFromHtml(html, 'de_mau.docx');
  assert.equal(extracted.extractedImages.length, 1);
  assert.equal(extracted.extractedImages[0].suggestedPart, 'part1');
  assert.equal(extracted.extractedImages[0].suggestedQuestionNumber, 1);

  const exam = parseRawExamText(extracted.text, {
    title: 'Đề có ảnh và bảng',
    extractedImages: extracted.extractedImages,
  });

  assert.equal(exam.part1.length, 1);
  assert.equal(exam.part1[0].images?.length, 1);
  assert.equal(exam.part1[0].images?.[0], samplePng);

  assert.equal(exam.part2.length, 1);
  assert.ok(exam.part2[0].tableData);
  assert.deepEqual(exam.part2[0].tableData?.headers, [
    'Cường độ sáng',
    'Cây C3',
    'Cây C4',
  ]);
  assert.equal(exam.part2[0].tableData?.rows.length, 2);
});

test('extractStructuredContentFromHtml flattens A/B/C/D option layout tables instead of making fake data tables', () => {
  const html = `
    <p>PHẦN I</p>
    <p>Câu 1. Đơn phân của protein là gì?</p>
    <table>
      <tr><td>A. Axit amin</td><td>B. Nucleotide</td></tr>
      <tr><td>C. Glucose</td><td>D. Axit béo</td></tr>
    </table>
  `;

  const extracted = extractStructuredContentFromHtml(html);
  const exam = parseRawExamText(extracted.text);
  assert.equal(exam.part1.length, 1);
  assert.equal(exam.part1[0].tableData, undefined);
  assert.equal(exam.part1[0].options.A, 'Axit amin');
  assert.equal(exam.part1[0].options.D, 'Axit béo');
});

test('parseDelimitedTableText parses Word/Excel tab-separated and Markdown pipe tables', () => {
  const tsv = 'Nhóm\tNồng độ CO2\tO2 thải ra\nA\t0,03%\t12\nB\t0,10%\t24';
  const parsedTsv = parseDelimitedTableText(tsv);
  assert.ok(parsedTsv);
  assert.deepEqual(parsedTsv.headers, ['Nhóm', 'Nồng độ CO2', 'O2 thải ra']);
  assert.equal(parsedTsv.rows.length, 2);

  const md = '| Loài | Nhịp tim |\n| --- | --- |\n| Chuột | 600 |\n| Voi | 30 |';
  const parsedMd = parseDelimitedTableText(md);
  assert.ok(parsedMd);
  assert.deepEqual(parsedMd.headers, ['Loài', 'Nhịp tim']);
  assert.deepEqual(parsedMd.rows[1], ['Voi', '30']);
});

test('inferQuestionRefFromLabel detects Phần and Câu from filenames cleanly', () => {
  assert.deepEqual(inferQuestionRefFromLabel('phan 2 cau 3.png'), {
    suggestedPart: 'part2',
    suggestedQuestionNumber: 3,
  });
  assert.deepEqual(inferQuestionRefFromLabel('p3_c5.jpg'), {
    suggestedPart: 'part3',
    suggestedQuestionNumber: 5,
  });
  assert.deepEqual(inferQuestionRefFromLabel('cau_12.png'), {
    suggestedPart: undefined,
    suggestedQuestionNumber: 12,
  });
});

test('autoMatchImagesToExam matches smartly by position/filename and sequentially without duplicates', () => {
  const exam = parseRawExamText(`
    PHẦN I
    Câu 1. Câu số 1?
    A. 1  B. 2  C. 3  D. 4
    Câu 2. Câu số 2?
    A. 1  B. 2  C. 3  D. 4
    PHẦN II
    Câu 1. Câu phần II số 1?
    a) Đúng. (Đúng)
    b) Sai. (Sai)
    c) Đúng. (Đúng)
    d) Sai. (Sai)
  `);

  const img1 = 'data:image/png;base64,AAA111';
  const img2 = 'data:image/png;base64,BBB222';
  const smartRes = autoMatchImagesToExam(
    exam,
    [
      {
        id: 'i1',
        dataUrl: img1,
        label: 'p2_c1.png',
        sourceFileName: 'p2_c1.png',
        docOrder: 1,
      },
      {
        id: 'i2',
        dataUrl: img2,
        label: 'cau2.png',
        sourceFileName: 'cau2.png',
        docOrder: 2,
      },
    ],
    { mode: 'smart' }
  );

  assert.equal(smartRes.matchedCount, 2);
  assert.deepEqual(smartRes.updatedExam.part2[0].images, [img1]);
  assert.deepEqual(smartRes.updatedExam.part1[1].images, [img2]);

  // Verify Mistake Bank preserves images & tableData on wrong answers
  const scored = scoreExam(smartRes.updatedExam, {
    part1: { [smartRes.updatedExam.part1[1].id]: 'D' },
    part2: {},
    part3: {},
  });
  const wrongP1 = scored.mistakes.find((m) => m.part === 'part1' && m.questionNumber === 2);
  assert.deepEqual(wrongP1?.images, [img2]);
});

test('extractImagesFromRtf and extractEmbeddedImagesFromBinary decode PNG payloads', () => {
  const fakePngBytes = new Uint8Array(150);
  // PNG header
  fakePngBytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  // IEND chunk at end
  fakePngBytes.set([0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82], 142);

  const binImages = extractEmbeddedImagesFromBinary(fakePngBytes, 'legacy.doc');
  assert.equal(binImages.length, 1);
  assert.ok(binImages[0].dataUrl.startsWith('data:image/png;base64,'));

  const hex = Array.from(fakePngBytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  const rtf = `{\\rtf1{\\pict\\pngblip ${hex}}}`;
  const rtfImages = extractImagesFromRtf(rtf, 'sample.doc');
  assert.equal(rtfImages.length, 1);
  assert.ok(rtfImages[0].dataUrl.startsWith('data:image/png;base64,'));
});
