/* global process, console */
// Builds docs/Sightline_Final_Report.docx from docs/REPORT.md.
//
// The docx package is not a project dependency, so install it without saving it first:
//   npm i --no-save docx
//   node scripts/build-report.js docs/REPORT.md docs/Sightline_Final_Report.docx
// The table of contents is a Word field: open the file in Word, update the table
// (References > Update Table > Update entire table) and save, so its page numbers are filled in.
import fs from 'node:fs';
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  AlignmentType,
  Table,
  TableRow,
  TableCell,
  WidthType,
  BorderStyle,
  PageBreak,
  TableOfContents,
  Footer,
  PageNumber,
  LevelFormat,
} from 'docx';

const [, , mdPath, outPath] = process.argv;
const lines = fs.readFileSync(mdPath, 'utf8').replace(/\r\n/g, '\n').split('\n');

const FONT = 'Times New Roman';
const BODY = 24; // 12 pt
const TABLE_SIZE = 20; // 10 pt
const PAGE_W = 11906; // A4
const PAGE_H = 16838;
const MARGIN = 1440; // 1 inch
const CONTENT_W = PAGE_W - 2 * MARGIN;

// Straight quotes to typographic quotes (same text, nicer type).
function smart(s) {
  return s
    .replace(/(^|\s)'(\d)/g, '$1\u2019$2') // '94 is an apostrophe, not a quote
    .replace(/(^|[\s([{\u2013])"/g, '$1\u201C')
    .replace(/"/g, '\u201D')
    .replace(/(^|[\s([{\u2013])'/g, '$1\u2018')
    .replace(/'/g, '\u2019');
}

// **bold** and *italic* runs.
function runs(text, opts = {}) {
  const out = [];
  const re = /(\*\*[^*]+\*\*|\*[^*\s][^*]*\*)/g;
  let last = 0;
  let m;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(new TextRun({ text: smart(text.slice(last, m.index)), ...opts }));
    const tok = m[0];
    if (tok.startsWith('**'))
      out.push(new TextRun({ text: smart(tok.slice(2, -2)), bold: true, ...opts }));
    else out.push(new TextRun({ text: smart(tok.slice(1, -1)), italics: true, ...opts }));
    last = m.index + tok.length;
  }
  if (last < text.length) out.push(new TextRun({ text: smart(text.slice(last)), ...opts }));
  return out;
}

const plain = (s) => s.replace(/\*\*/g, '').replace(/\*/g, '');
const border = { style: BorderStyle.SINGLE, size: 4, color: '000000' };

// Approximate width of one 10 pt Times New Roman character, in DXA, and the
// horizontal cell padding (left + right margins).
const CHAR_DXA = 92;
const CELL_PAD = 160;

// Lines a cell's text needs at a given column width (simple word wrap).
function cellLines(text, width) {
  const cap = Math.max(1, Math.floor((width - CELL_PAD) / CHAR_DXA));
  let lines = 1;
  let used = 0;
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const len = word.length;
    if (used === 0) used = len;
    else if (used + 1 + len <= cap) used += 1 + len;
    else {
      lines += 1;
      used = len;
    }
    while (used > cap) {
      lines += 1;
      used -= cap;
    }
  }
  return lines;
}

function tableLines(cols, widths) {
  let total = 0;
  for (let r = 0; r < cols[0].length; r++) {
    total += Math.max(...cols.map((col, c) => cellLines(col[r], widths[c])));
  }
  return total;
}

// Start every column at its longest word (capped), then hand out the rest of
// the width in small steps to whichever column saves the most wrapped lines.
function columnWidths(rows) {
  const n = rows[0].length;
  const cols = [];
  const mins = [];
  const weights = [];
  for (let c = 0; c < n; c++) {
    const cells = rows.map((r) => plain(r[c] || ''));
    cols.push(cells);
    const longestWord = Math.max(
      ...cells.map((t) => Math.max(0, ...t.split(/\s+/).map((w) => w.length))),
    );
    mins.push(Math.min(longestWord, 14) * CHAR_DXA + CELL_PAD);
    weights.push(
      Math.max(
        1,
        cells.reduce((a, t) => a + t.length, 0),
      ),
    );
  }
  const minTotal = mins.reduce((a, b) => a + b, 0);
  let widths;
  if (minTotal >= CONTENT_W) {
    widths = mins.map((w) => (w * CONTENT_W) / minTotal);
  } else {
    widths = mins.slice();
    const STEP = 90;
    let extra = CONTENT_W - minTotal;
    while (extra >= STEP) {
      const base = tableLines(cols, widths);
      let best = -1;
      let bestK = 0;
      let bestRate = 0;
      for (let c = 0; c < n; c++) {
        // Smallest widening of column c that saves at least one line.
        for (let k = 1; k * STEP <= extra; k++) {
          widths[c] += k * STEP;
          const l = tableLines(cols, widths);
          widths[c] -= k * STEP;
          if (l < base) {
            const rate = (base - l) / k;
            if (rate > bestRate) {
              bestRate = rate;
              best = c;
              bestK = k;
            }
            break;
          }
        }
      }
      if (best < 0) break;
      widths[best] += bestK * STEP;
      extra -= bestK * STEP;
    }
    // Spread whatever is left in proportion to how much text each column holds.
    const wTotal = weights.reduce((a, b) => a + b, 0);
    widths = widths.map((w, c) => w + (extra * weights[c]) / wTotal);
  }
  widths = widths.map((w) => Math.floor(w));
  widths[widths.length - 1] += CONTENT_W - widths.reduce((a, b) => a + b, 0);
  return widths;
}

function makeTable(rows) {
  const widths = columnWidths(rows);
  return new Table({
    width: { size: CONTENT_W, type: WidthType.DXA },
    columnWidths: widths,
    borders: {
      top: border,
      bottom: border,
      left: border,
      right: border,
      insideHorizontal: border,
      insideVertical: border,
    },
    rows: rows.map(
      (r, ri) =>
        new TableRow({
          tableHeader: ri === 0,
          cantSplit: true,
          children: r.map(
            (cell, ci) =>
              new TableCell({
                width: { size: widths[ci], type: WidthType.DXA },
                margins: { top: 25, bottom: 25, left: 80, right: 80 },
                children: [
                  new Paragraph({
                    spacing: { before: 0, after: 0, line: 240 },
                    children: runs(cell, { size: TABLE_SIZE, bold: ri === 0 ? true : undefined }),
                  }),
                ],
              }),
          ),
        }),
    ),
  });
}

const children = [];
let i = 0;

// ---- Title page: everything before the first page break ----
const titleLines = [];
while (i < lines.length && lines[i].trim() !== '<!-- pagebreak -->') {
  if (lines[i].trim()) titleLines.push(lines[i].trim());
  i++;
}
for (const t of titleLines) {
  if (t.startsWith('# ')) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 2200, after: 480 },
        children: [new TextRun({ text: smart(t.slice(2)), bold: true, size: 40 })],
      }),
    );
  } else if (t === 'Final Project Report') {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 900 },
        children: [new TextRun({ text: t, size: 30 })],
      }),
    );
  } else if (t === '**Group Members**') {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 700, after: 120 },
        children: [new TextRun({ text: 'Group Members', bold: true, size: 26 })],
      }),
    );
  } else if (t.startsWith('Live app:')) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 700, after: 120 },
        children: runs(t, { size: 24 }),
      }),
    );
  } else {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 100 },
        children: runs(t, { size: 26 }),
      }),
    );
  }
}

// ---- Body ----
let para = [];
let listInstance = 0;
let inNumbered = false;
let afterTable = false;

function flushPara() {
  if (!para.length) return;
  const text = para.join(' ');
  const isCaption = /^\*\*Table [A-Z]?\d+\.\*\*/.test(text);
  children.push(
    new Paragraph({
      spacing: isCaption
        ? { before: 200, after: 80 }
        : { before: afterTable ? 200 : 0, after: 120, line: 276 },
      keepNext: isCaption || undefined,
      children: runs(text),
    }),
  );
  afterTable = false;
  para = [];
}

while (i < lines.length) {
  const raw = lines[i];
  const line = raw.trim();

  if (line === '<!-- pagebreak -->') {
    flushPara();
    children.push(new Paragraph({ children: [new PageBreak()] }));
    i++;
    continue;
  }
  if (line === '<!-- toc -->') {
    flushPara();
    while (i < lines.length && lines[i].trim() !== '<!-- /toc -->') i++;
    children.push(new TableOfContents('Contents', { hyperlink: true, headingStyleRange: '1-1' }));
    i++;
    continue;
  }
  if (line === '## Contents') {
    flushPara();
    children.push(
      new Paragraph({
        spacing: { before: 0, after: 240 },
        children: [new TextRun({ text: 'Contents', bold: true, size: 32 })],
      }),
    );
    i++;
    continue;
  }
  const h = /^(#{2,4}) (.*)$/.exec(line);
  if (h) {
    flushPara();
    inNumbered = false;
    const level = h[1].length;
    children.push(
      new Paragraph({
        heading:
          level === 2
            ? HeadingLevel.HEADING_1
            : level === 3
              ? HeadingLevel.HEADING_2
              : HeadingLevel.HEADING_3,
        children: [new TextRun({ text: smart(h[2]) })],
      }),
    );
    afterTable = false;
    i++;
    continue;
  }
  if (line.startsWith('|')) {
    flushPara();
    const rows = [];
    while (i < lines.length && lines[i].trim().startsWith('|')) {
      const cells = lines[i]
        .trim()
        .replace(/^\|/, '')
        .replace(/\|$/, '')
        .split('|')
        .map((c) => c.trim());
      if (!cells.every((c) => /^:?-{3,}:?$/.test(c))) rows.push(cells);
      i++;
    }
    children.push(makeTable(rows));
    afterTable = true;
    continue;
  }
  const bullet = /^- (.*)$/.exec(line);
  const numbered = /^(\d+)\. (.*)$/.exec(line);
  if (bullet || numbered) {
    flushPara();
    let text = bullet ? bullet[1] : numbered[2];
    i++;
    while (i < lines.length && /^\s{2,}\S/.test(lines[i]) && !/^\s*(- |\d+\. )/.test(lines[i])) {
      text += ' ' + lines[i].trim();
      i++;
    }
    if (numbered && !inNumbered) {
      listInstance++;
      inNumbered = true;
    }
    children.push(
      new Paragraph({
        numbering: bullet
          ? { reference: 'bullets', level: 0 }
          : { reference: 'numbers', level: 0, instance: listInstance },
        spacing: { before: afterTable ? 200 : 0, after: 80, line: 276 },
        children: runs(text),
      }),
    );
    afterTable = false;
    continue;
  }
  if (!line) {
    flushPara();
    if (!(lines[i + 1] || '').trim().match(/^\d+\. /)) inNumbered = false;
    i++;
    continue;
  }
  para.push(line);
  i++;
}
flushPara();

const headingRun = { font: FONT, bold: true, color: '000000' };
const doc = new Document({
  creator: 'Rudaina Aamir, Aiman Ahmad, Maryam Riaz',
  title: 'Sightline: A Voice-First Scene Description Assistant for Blind Users',
  description: 'CS-337 final project report',
  styles: {
    default: {
      document: { run: { font: FONT, size: BODY, color: '000000' } },
      heading1: {
        run: { ...headingRun, size: 28 },
        paragraph: { spacing: { before: 360, after: 120 }, keepNext: true, keepLines: true },
      },
      heading2: {
        run: { ...headingRun, size: 24 },
        paragraph: { spacing: { before: 240, after: 80 }, keepNext: true, keepLines: true },
      },
      heading3: {
        run: { ...headingRun, size: 24, italics: true },
        paragraph: { spacing: { before: 200, after: 60 }, keepNext: true, keepLines: true },
      },
    },
  },
  numbering: {
    config: [
      {
        reference: 'bullets',
        levels: [
          {
            level: 0,
            format: LevelFormat.BULLET,
            text: '\u2022',
            alignment: AlignmentType.LEFT,
            style: { paragraph: { indent: { left: 540, hanging: 270 } } },
          },
        ],
      },
      {
        reference: 'numbers',
        levels: [
          {
            level: 0,
            format: LevelFormat.DECIMAL,
            text: '%1.',
            alignment: AlignmentType.LEFT,
            style: { paragraph: { indent: { left: 540, hanging: 360 } } },
          },
        ],
      },
    ],
  },
  sections: [
    {
      properties: {
        page: {
          size: { width: PAGE_W, height: PAGE_H },
          margin: { top: MARGIN, bottom: MARGIN, left: MARGIN, right: MARGIN },
        },
        titlePage: true,
      },
      footers: {
        first: new Footer({ children: [new Paragraph({ children: [] })] }),
        default: new Footer({
          children: [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [new TextRun({ children: [PageNumber.CURRENT], size: 20 })],
            }),
          ],
        }),
      },
      children,
    },
  ],
});

Packer.toBuffer(doc).then((buf) => {
  fs.writeFileSync(outPath, buf);
  console.log('wrote', outPath, buf.length, 'bytes');
});
