// Writes a real .xlsx file with working formulas. No library: an .xlsx is a zip of small XML files, stored uncompressed.
const TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const x = (s) =>
  String(s)
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '')
    .replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const STYLE = { text: 0, head: 1, input: 2, result: 3, total: 4, note: 5 };

const CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
const crc32 = (d) => {
  let c = ~0;
  for (const b of d) c = CRC[(c ^ b) & 255] ^ (c >>> 8);
  return ~c >>> 0;
};
function zip(files) {
  const enc = new TextEncoder();
  const parts = [];
  const dir = [];
  let at = 0;
  for (const [name, text] of files) {
    const n = enc.encode(name);
    const d = enc.encode(text);
    const common = new DataView(new ArrayBuffer(26));
    [20, 0x0800, 0, 0, 0x21].forEach((v, i) => common.setUint16(i * 2, v, true)); // version, UTF-8 names, stored, time, date
    common.setUint32(10, crc32(d), true);
    common.setUint32(14, d.length, true);
    common.setUint32(18, d.length, true);
    common.setUint16(22, n.length, true);
    const local = new Uint8Array(30);
    local.set([0x50, 0x4b, 3, 4]);
    local.set(new Uint8Array(common.buffer), 4);
    const central = new Uint8Array(46);
    central.set([0x50, 0x4b, 1, 2, 20, 0]);
    central.set(new Uint8Array(common.buffer), 6);
    new DataView(central.buffer).setUint32(42, at, true);
    parts.push(local, n, d);
    dir.push(central, n);
    at += 30 + n.length + d.length;
  }
  const size = dir.reduce((a, p) => a + p.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, size, true);
  end.setUint32(16, at, true);
  return new Blob([...parts, ...dir, end.buffer], { type: TYPE });
}
const col = (c) => String.fromCharCode(65 + c);

// sheets: [{ name, widths, rows: [[cell]] }]. A cell is text, a number, null, or { v, f, s } with a formula f and a style s
export function workbook(sheets) {
  const cell = (c, r, i) => {
    if (c == null || c === '') return '';
    const o = typeof c === 'object' ? c : { v: c };
    const at = `r="${col(i)}${r + 1}" s="${o.s || 0}"`;
    const good = typeof o.v === 'number' && Number.isFinite(o.v);
    if (o.f) return `<c ${at}><f>${x(o.f)}</f>${good ? `<v>${o.v}</v>` : ''}</c>`;
    if (typeof o.v === 'number') return good ? `<c ${at}><v>${o.v}</v></c>` : '';
    return `<c ${at} t="inlineStr"><is><t xml:space="preserve">${x(o.v)}</t></is></c>`;
  };
  const main = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const fill = (c) => `<fill><patternFill patternType="solid"><fgColor rgb="FF${c}"/></patternFill></fill>`;
  const xf = (font, f, fmt) => `<xf numFmtId="${fmt}" fontId="${font}" fillId="${f}" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1"/>`;
  return zip([
    [
      '[Content_Types].xml',
      `${xml}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${TYPE}.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`,
    ],
    [
      '_rels/.rels',
      `${xml}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    ],
    [
      'xl/workbook.xml',
      `${xml}<workbook xmlns="${main}" xmlns:r="${rel}"><sheets>${sheets.map((s, i) => `<sheet name="${x(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets><calcPr calcId="0" fullCalcOnLoad="1"/></workbook>`,
    ],
    [
      'xl/_rels/workbook.xml.rels',
      `${xml}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${rel}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="${rel}/styles" Target="styles.xml"/></Relationships>`,
    ],
    [
      'xl/styles.xml',
      `${xml}<styleSheet xmlns="${main}"><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="12"/><name val="Calibri"/></font><font><i/><sz val="10"/><color rgb="FF666666"/><name val="Calibri"/></font></fonts><fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${fill('E9D9DE')}${fill('FFF6D6')}${fill('B4CAD8')}</fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="6">${xf(0, 0, 0)}${xf(1, 2, 0)}${xf(0, 3, 0)}${xf(0, 0, 4)}${xf(1, 4, 4)}${xf(2, 0, 0)}</cellXfs></styleSheet>`,
    ],
    ...sheets.map((s, n) => [
      `xl/worksheets/sheet${n + 1}.xml`,
      `${xml}<worksheet xmlns="${main}"><cols>${s.widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${s.rows.map((r, i) => `<row r="${i + 1}">${r.map((c, j) => cell(c, i, j)).join('')}</row>`).join('')}</sheetData></worksheet>`,
    ]),
  ]);
}
