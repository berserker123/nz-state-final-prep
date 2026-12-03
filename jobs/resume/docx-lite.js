// Minimal Word (.docx) writer for the tailored resume. No dependencies.
// Single column, Calibri 11pt, plain headings and bullets: ATS-friendly.
// Supports the Markdown the rewrite returns: #/##/### headings, "- " bullets, **bold**, *italic*,
// and [TO FILL: ...] placeholders (yellow highlight so they are easy to find and replace).

const XML_ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
const esc = (s) => s.replace(/[&<>"]/g, (c) => XML_ESC[c]);

function runs(text, base = "") {
  // Split into bold / italic / placeholder / plain pieces.
  const out = [];
  const re = /(\*\*(.+?)\*\*|\[TO FILL:[^\]]*\]|(^|[^*])\*(?!\s)([^*]+?)\*(?!\*))/g;
  let last = 0;
  let m;
  const push = (t, rpr) => {
    if (!t) return;
    out.push(`<w:r><w:rPr>${base}${rpr}</w:rPr><w:t xml:space="preserve">${esc(t)}</w:t></w:r>`);
  };
  while ((m = re.exec(text))) {
    if (m[2] !== undefined) {
      push(text.slice(last, m.index), "");
      push(m[2], "<w:b/>");
    } else if (m[0].startsWith("[TO FILL")) {
      push(text.slice(last, m.index), "");
      push(m[0], '<w:highlight w:val="yellow"/>');
    } else {
      push(text.slice(last, m.index) + (m[3] || ""), "");
      push(m[4], "<w:i/>");
    }
    last = m.index + m[0].length;
  }
  push(text.slice(last), "");
  return out.join("");
}

function para(text, { size, bold, bullet, spaceBefore = 0, spaceAfter = 60, center } = {}) {
  const ppr = [
    `<w:spacing w:before="${spaceBefore}" w:after="${spaceAfter}"/>`,
    bullet ? '<w:ind w:left="360" w:hanging="220"/>' : "",
    center ? '<w:jc w:val="center"/>' : "",
  ].join("");
  const base = (bold ? "<w:b/>" : "") + (size ? `<w:sz w:val="${size}"/><w:szCs w:val="${size}"/>` : "");
  const body = bullet ? runs("• " + text, base) : runs(text, base);
  return `<w:p><w:pPr>${ppr}</w:pPr>${body}</w:p>`;
}

export function markdownToDocxXml(md) {
  const ps = [];
  for (const raw of md.split("\n")) {
    const line = raw.trimEnd();
    if (!line.trim()) continue;
    const h = line.match(/^(#{1,4})\s+(.*)/);
    const li = line.match(/^\s*[-*•]\s+(.*)/);
    if (h && h[1].length === 1) ps.push(para(h[2], { size: 32, bold: true, spaceAfter: 40 }));
    else if (h && h[1].length === 2) ps.push(para(h[2].toUpperCase(), { size: 24, bold: true, spaceBefore: 200, spaceAfter: 60 }));
    else if (h) ps.push(para(h[2], { size: 22, bold: true, spaceBefore: 120, spaceAfter: 40 }));
    else if (li) ps.push(para(li[1], { bullet: true, spaceAfter: 40 }));
    else ps.push(para(line));
  }
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${ps.join("")}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1000" w:right="1000" w:bottom="1000" w:left="1000" w:header="500" w:footer="500" w:gutter="0"/></w:sectPr></w:body></w:document>`;
}

const FILES_STATIC = {
  "[Content_Types].xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>`,
  "_rels/.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
  "word/_rels/document.xml.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
  "word/styles.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Microsoft YaHei" w:cs="Calibri"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="en-NZ"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="60" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>`,
};

// ---------- tiny ZIP writer (stored, no compression) ----------
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export function zipStore(files) {
  const enc = new TextEncoder();
  const chunks = [];
  const central = [];
  let offset = 0;
  for (const [name, content] of Object.entries(files)) {
    const nameBytes = enc.encode(name);
    const data = typeof content === "string" ? enc.encode(content) : content;
    const crc = crc32(data);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true); // UTF-8 names
    local.setUint16(8, 0, true); // stored
    local.setUint32(14, crc, true);
    local.setUint32(18, data.length, true);
    local.setUint32(22, data.length, true);
    local.setUint16(26, nameBytes.length, true);
    chunks.push(new Uint8Array(local.buffer), nameBytes, data);
    const cd = new DataView(new ArrayBuffer(46));
    cd.setUint32(0, 0x02014b50, true);
    cd.setUint16(4, 20, true);
    cd.setUint16(6, 20, true);
    cd.setUint16(8, 0x0800, true);
    cd.setUint16(10, 0, true);
    cd.setUint32(16, crc, true);
    cd.setUint32(20, data.length, true);
    cd.setUint32(24, data.length, true);
    cd.setUint16(28, nameBytes.length, true);
    cd.setUint32(42, offset, true);
    central.push(new Uint8Array(cd.buffer), nameBytes);
    offset += 30 + nameBytes.length + data.length;
  }
  const cdSize = central.reduce((n, c) => n + c.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, Object.keys(files).length, true);
  end.setUint16(10, Object.keys(files).length, true);
  end.setUint32(12, cdSize, true);
  end.setUint32(16, offset, true);
  const parts = [...chunks, ...central, new Uint8Array(end.buffer)];
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let pos = 0;
  for (const p of parts) { out.set(p, pos); pos += p.length; }
  return out;
}

export function markdownToDocxBytes(md) {
  return zipStore({ ...FILES_STATIC, "word/document.xml": markdownToDocxXml(md) });
}
