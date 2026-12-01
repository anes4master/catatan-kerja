/*
 * xlsx-mini.js — penulis file Excel (.xlsx) kecil tanpa library luar.
 * Mendukung: banyak sheet, teks/angka/rumus, gaya (bold, warna, isian, border,
 * perataan, wrap, rotasi teks), lebar kolom, tinggi baris, merge, freeze pane.
 * Berjalan 100% offline di browser.
 */
(function (global) {
  'use strict';
  const enc = new TextEncoder();

  // ---------- ZIP (tanpa kompresi / "store") ----------
  const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();
  function crc32(b) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < b.length; i++) c = CRC_TABLE[(c ^ b[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function zip(files) {
    const parts = [], central = [];
    let offset = 0;
    for (const f of files) {
      const name = enc.encode(f.name);
      const data = typeof f.data === 'string' ? enc.encode(f.data) : f.data;
      const crc = crc32(data);
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true);
      lh.setUint16(4, 20, true);
      lh.setUint16(6, 0x0800, true); // nama file UTF-8
      lh.setUint16(8, 0, true);      // store
      lh.setUint16(10, 0, true);
      lh.setUint16(12, 0x21, true);
      lh.setUint32(14, crc, true);
      lh.setUint32(18, data.length, true);
      lh.setUint32(22, data.length, true);
      lh.setUint16(26, name.length, true);
      lh.setUint16(28, 0, true);
      parts.push(new Uint8Array(lh.buffer), name, data);

      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true);
      ch.setUint16(4, 20, true);
      ch.setUint16(6, 20, true);
      ch.setUint16(8, 0x0800, true);
      ch.setUint16(10, 0, true);
      ch.setUint16(12, 0, true);
      ch.setUint16(14, 0x21, true);
      ch.setUint32(16, crc, true);
      ch.setUint32(20, data.length, true);
      ch.setUint32(24, data.length, true);
      ch.setUint16(28, name.length, true);
      ch.setUint32(42, offset, true);
      central.push(new Uint8Array(ch.buffer), name);
      offset += 30 + name.length + data.length;
    }
    const cdSize = central.reduce((a, b) => a + b.length, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, files.length, true);
    end.setUint16(10, files.length, true);
    end.setUint32(12, cdSize, true);
    end.setUint32(16, offset, true);
    return new Blob([...parts, ...central, new Uint8Array(end.buffer)], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
  }

  // ---------- Util ----------
  const x = s => String(s)
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  function colName(c) {
    let s = '';
    while (c > 0) { const m = (c - 1) % 26; s = String.fromCharCode(65 + m) + s; c = Math.floor((c - 1) / 26); }
    return s;
  }
  const ref = (r, c) => colName(c) + r;

  // ---------- Gaya ----------
  class Styles {
    constructor() {
      this.fonts = ['<font><sz val="11"/><name val="Calibri"/></font>'];
      this.fills = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'];
      this.borders = ['<border><left/><right/><top/><bottom/><diagonal/></border>'];
      this.numFmts = [];
      this.xfs = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'];
      this.cache = new Map();
    }
    _idx(arr, item) { let i = arr.indexOf(item); if (i < 0) { arr.push(item); i = arr.length - 1; } return i; }
    id(st) {
      if (!st) return 0;
      const key = JSON.stringify(st);
      if (this.cache.has(key)) return this.cache.get(key);
      const font = `<font>${st.bold ? '<b/>' : ''}${st.italic ? '<i/>' : ''}<sz val="${st.size || 11}"/>${st.color ? `<color rgb="FF${st.color}"/>` : ''}<name val="Calibri"/></font>`;
      const fontId = this._idx(this.fonts, font);
      const fillId = st.fill
        ? this._idx(this.fills, `<fill><patternFill patternType="solid"><fgColor rgb="FF${st.fill}"/><bgColor indexed="64"/></patternFill></fill>`)
        : 0;
      const side = t => `<${t} style="thin"><color rgb="FF808080"/></${t}>`;
      const borderId = st.border
        ? this._idx(this.borders, `<border>${side('left')}${side('right')}${side('top')}${side('bottom')}<diagonal/></border>`)
        : 0;
      let numFmtId = 0;
      if (st.numFmt) {
        let i = this.numFmts.indexOf(st.numFmt);
        if (i < 0) { this.numFmts.push(st.numFmt); i = this.numFmts.length - 1; }
        numFmtId = 164 + i;
      }
      const al = (st.h || st.v || st.wrap || st.rotate)
        ? `<alignment${st.h ? ` horizontal="${st.h}"` : ''}${st.v ? ` vertical="${st.v}"` : ''}${st.wrap ? ' wrapText="1"' : ''}${st.rotate ? ` textRotation="${st.rotate}"` : ''}/>`
        : '';
      const attrs = `numFmtId="${numFmtId}" fontId="${fontId}" fillId="${fillId}" borderId="${borderId}" xfId="0" applyFont="1" applyFill="1" applyBorder="1"${al ? ' applyAlignment="1"' : ''}${numFmtId ? ' applyNumberFormat="1"' : ''}`;
      this.xfs.push(al ? `<xf ${attrs}>${al}</xf>` : `<xf ${attrs}/>`);
      const id = this.xfs.length - 1;
      this.cache.set(key, id);
      return id;
    }
    xml() {
      const nf = this.numFmts.length
        ? `<numFmts count="${this.numFmts.length}">${this.numFmts.map((f, i) => `<numFmt numFmtId="${164 + i}" formatCode="${x(f)}"/>`).join('')}</numFmts>`
        : '';
      return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${nf}<fonts count="${this.fonts.length}">${this.fonts.join('')}</fonts><fills count="${this.fills.length}">${this.fills.join('')}</fills><borders count="${this.borders.length}">${this.borders.join('')}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${this.xfs.length}">${this.xfs.join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
    }
  }

  // ---------- Sheet ----------
  class Sheet {
    constructor(wb, name) {
      this.wb = wb;
      this.name = String(name).replace(/[\[\]:*?\/\\]/g, ' ').slice(0, 31) || 'Sheet';
      this.rows = new Map();
      this.merges = [];
      this.widths = {};
      this.heights = {};
      this.freezeAt = null;
      this.landscape = false;
    }
    /** r, c mulai dari 1. v: string | number | null. opts.f = rumus (tanpa '=') */
    set(r, c, v, style, f) {
      if (!this.rows.has(r)) this.rows.set(r, new Map());
      this.rows.get(r).set(c, { v, s: this.wb.styles.id(style), f });
      return this;
    }
    merge(r1, c1, r2, c2) { if (r1 !== r2 || c1 !== c2) this.merges.push(`${ref(r1, c1)}:${ref(r2, c2)}`); return this; }
    width(c, w) { this.widths[c] = w; return this; }
    height(r, h) { this.heights[r] = h; return this; }
    freeze(r, c) { this.freezeAt = [r, c]; return this; }
    xml() {
      let pane = '';
      if (this.freezeAt) {
        const [r, c] = this.freezeAt;
        const xs = c - 1, ys = r - 1;
        const active = xs && ys ? 'bottomRight' : ys ? 'bottomLeft' : 'topRight';
        pane = `<pane${xs ? ` xSplit="${xs}"` : ''}${ys ? ` ySplit="${ys}"` : ''} topLeftCell="${ref(r, c)}" activePane="${active}" state="frozen"/>`;
      }
      const colKeys = Object.keys(this.widths).map(Number).sort((a, b) => a - b);
      const cols = colKeys.length
        ? `<cols>${colKeys.map(c => `<col min="${c}" max="${c}" width="${this.widths[c]}" customWidth="1"/>`).join('')}</cols>`
        : '';
      const rowKeys = [...new Set([...this.rows.keys(), ...Object.keys(this.heights).map(Number)])].sort((a, b) => a - b);
      const rowsXml = rowKeys.map(r => {
        const cells = this.rows.get(r) || new Map();
        const cks = [...cells.keys()].sort((a, b) => a - b);
        const cx = cks.map(c => {
          const { v, s, f } = cells.get(c);
          const sa = s ? ` s="${s}"` : '';
          const rr = ref(r, c);
          if (f) return `<c r="${rr}"${sa}><f>${x(f)}</f>${typeof v === 'number' && isFinite(v) ? `<v>${v}</v>` : ''}</c>`;
          if (typeof v === 'number' && isFinite(v)) return `<c r="${rr}"${sa}><v>${v}</v></c>`;
          if (v === null || v === undefined || v === '') return s ? `<c r="${rr}"${sa}/>` : '';
          return `<c r="${rr}"${sa} t="inlineStr"><is><t xml:space="preserve">${x(v)}</t></is></c>`;
        }).join('');
        const h = this.heights[r] ? ` ht="${this.heights[r]}" customHeight="1"` : '';
        return `<row r="${r}"${h}>${cx}</row>`;
      }).join('');
      const merges = this.merges.length
        ? `<mergeCells count="${this.merges.length}">${this.merges.map(m => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>`
        : '';
      return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0">${pane}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/>${cols}<sheetData>${rowsXml}</sheetData>${merges}<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="${this.landscape ? 'landscape' : 'portrait'}" fitToWidth="1" fitToHeight="0"/></worksheet>`;
    }
  }

  // ---------- Workbook ----------
  class Workbook {
    constructor() { this.styles = new Styles(); this.sheets = []; }
    addSheet(name) { const s = new Sheet(this, name); this.sheets.push(s); return s; }
    toBlob() {
      const n = this.sheets.length;
      const files = [];
      files.push({ name: '[Content_Types].xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${this.sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>` });
      files.push({ name: '_rels/.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>` });
      files.push({ name: 'xl/workbook.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${this.sheets.map((s, i) => `<sheet name="${x(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>` });
      files.push({ name: 'xl/_rels/workbook.xml.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${this.sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${n + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` });
      // sheet XML dibuat dulu agar semua gaya terdaftar sebelum styles.xml ditulis
      const sheetXml = this.sheets.map(s => s.xml());
      files.push({ name: 'xl/styles.xml', data: this.styles.xml() });
      sheetXml.forEach((d, i) => files.push({ name: `xl/worksheets/sheet${i + 1}.xml`, data: d }));
      return zip(files);
    }
  }

  function download(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  global.XLSXMini = { Workbook, colName, ref, download };
})(typeof window !== 'undefined' ? window : globalThis);
