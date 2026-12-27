// The whole result as one PDF, made in the browser: nothing is sent to a server.
// pdfmake and the fonts are loaded on the first click only; the Chinese font (1.7 MB) only when the result has Chinese in it.
import { getLang, phrase } from "./i18n.js";

const TEAL = "#0f766e";
const MUTED = "#64748b";
const LINE = "#e2e8f0";
const WIDTH = 595 - 2 * 48; // A4 minus the margins

const HAN = "\\u2190-\\u22ff\\u2500-\\u27bf\\u2e80-\\u9fff\\uf900-\\ufaff\\uff00-\\uffef";
// Quotes and dashes next to Chinese belong to it; elsewhere they are English ones, which are narrower.
const HAN_RUN = new RegExp(`([“‘—…]*[${HAN}][${HAN}“”‘’—…·]*)`);
const EMOJI = /\p{Emoji_Presentation}|\ufe0f/gu; // neither font has them

/** A string as pieces that each use one font. */
const pieces = (text, style = {}) =>
  String(text ?? "")
    .replace(EMOJI, "")
    .split(HAN_RUN)
    .filter(Boolean)
    .map((part) => ({ text: part, ...style, ...(HAN_RUN.test(part) && { font: "chinese" }) }));

/** Bold, italics (shown as normal text) and the [TO FILL] marks of the resume. */
function inline(text, style = {}) {
  return String(text ?? "")
    .split(/(\*\*.+?\*\*|\[TO FILL:[^\]]*\])/)
    .filter(Boolean)
    .flatMap((part) => {
      if (part.startsWith("[TO FILL:")) return pieces(part, { ...style, background: "#fef08a" });
      if (/^\*\*.+\*\*$/.test(part)) return inline(part.slice(2, -2), { ...style, bold: true });
      return pieces(part.replace(/(^|\W)\*(?!\s)(.+?)\*(?=\W|$)/g, "$1$2"), style);
    });
}

const line = (text, style) => ({ text: inline(text, style), margin: [0, 0, 0, 3] });
const bold = (text) => line(text, { bold: true });
const grey = (key, text) => line(`${phrase(key)} ${text}`.replace("： ", "："), { color: MUTED, fontSize: 9 });
/** One entry, never split over two pages. */
const entry = (...stack) => ({ unbreakable: true, stack, margin: [0, 0, 0, 9] });

/** The heading stays on the page of its first entry. */
function section(title, entries) {
  if (!entries.length) return [];
  const rule = { canvas: [{ type: "line", x1: 0, y1: 0, x2: WIDTH, y2: 0, lineWidth: 0.7, lineColor: LINE }], margin: [0, 10, 0, 12] };
  // The Chinese font has one weight: a bold digit in the middle would stand out.
  const heading = { text: pieces(title, { bold: !HAN_RUN.test(title), fontSize: 13, color: TEAL }), margin: [0, 0, 0, 7] };
  return [{ unbreakable: true, stack: [rule, heading, entries[0]] }, ...entries.slice(1)];
}

function resume(markdown) {
  const out = [];
  let headings = [];
  const add = (block) => {
    out.push(headings.length ? { unbreakable: true, stack: [...headings, block] } : block);
    headings = [];
  };
  for (const raw of markdown.split("\n")) {
    const text = raw.trim();
    const heading = text.match(/^(#{1,4})\s+(.*)/);
    const item = text.match(/^[-*•]\s+(.*)/);
    if (heading) {
      const level = heading[1].length;
      headings.push({
        text: inline(heading[2], { bold: true, fontSize: [19, 12.5, 10.5, 10][level - 1], ...(level === 2 && { color: TEAL }) }),
        margin: [0, level === 1 ? 0 : level === 2 ? 9 : 4, 0, 3],
      });
    } else if (item) add({ ul: [{ text: inline(item[1]) }], markerColor: TEAL, margin: [0, 0, 0, 3] });
    else if (text) add(line(text));
  }
  return [...out, ...headings];
}

function content(r, oldScore) {
  const delta = Math.round(r.new_score - oldScore);
  const profiles = ["short", "standard", "keyword"].filter((key) => r.profile_options?.[key]);
  return [
    {
      columns: [
        { width: "auto", text: [{ text: `${Math.round(r.new_score)}`, fontSize: 34, bold: true, color: TEAL }, { text: " /100", color: MUTED }] },
        {
          margin: [16, 11, 0, 0],
          stack: [
            { text: [...pieces(phrase("newScore"), { bold: true }), " ", ...pieces(phrase("scoreDelta", [`${delta >= 0 ? "+" : ""}${delta}`, Math.round(oldScore)]))] },
            { text: pieces(phrase("estimate"), { color: MUTED, fontSize: 9 }) },
          ],
        },
      ],
      margin: [0, 0, 0, 8],
    },
    ...(r.placeholders.length ? [line(phrase("toFill", [r.placeholders.length]), { color: MUTED, fontSize: 9 })] : []),
    { text: pieces(phrase("disclaimer").replace(/\s+/g, " "), { color: MUTED, fontSize: 8 }) },
    // The page shows this box in Chinese only, too.
    ...(getLang() === "zh" && r.summary_zh ? section("改动说明", [line(r.summary_zh)]) : []),
    ...section(phrase("resumeOut"), resume(r.resume_markdown)),
    ...section(phrase("profilesHead"), profiles.map((key) => entry(bold(phrase(key)), line(r.profile_options[key])))),
    ...section(phrase("changesHead"), r.changes.map((c) => entry(
      line(c.before, { color: MUTED, decoration: "lineThrough" }),
      line(c.after),
      ...(c.keywords_added.length ? [grey("keywordsAdded", c.keywords_added.join(", "))] : []),
      ...(c.red_flag_fixed ? [grey("fixes", c.red_flag_fixed)] : []),
    ))),
    ...section(phrase("skimHead"), r.skim_test.map((s) => entry(bold(s.section), line(s.problem), grey("fixed", s.fix)))),
    ...section(phrase("gapsHead"), r.gaps_not_added.map((g) => entry(line(g)))),
    // Older saved results may not have the last two.
    ...section(phrase("risksHead"), (r.interview_risks || []).map((x) => entry(bold(x.claim), line(x.why_risky), grey("prepare", x.prepare)))),
    ...section(phrase("iqHead"), (r.interview_questions || []).map((q, i) => entry(bold(`${i + 1}. ${q.question}`), grey("whyAsk", q.why_they_ask), line(q.answer_tips)))),
  ];
}

let library;
function loadLibrary() {
  library ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = new URL("./pdf/pdfmake.min.js", import.meta.url).href;
    script.onload = () => resolve(window.pdfMake);
    script.onerror = () => {
      library = undefined; // the next click tries again
      reject(new Error("pdfmake did not load"));
    };
    document.head.appendChild(script);
  });
  return library;
}

export async function reportPdf(rewrite, oldScore) {
  const pdfMake = await loadLibrary();
  const font = (name) => new URL(`./pdf/${name}.woff`, import.meta.url).href;
  const body = content(rewrite, oldScore);
  // pdfmake loads every font it is told about.
  const chinese = JSON.stringify(body).includes('"font":"chinese"');
  pdfMake.setFonts({
    latin: { normal: font("latin"), bold: font("latin-bold") },
    ...(chinese && { chinese: { normal: font("chinese"), bold: font("chinese") } }),
  });
  return pdfMake.createPdf({
    pageSize: "A4",
    pageMargins: [48, 48, 48, 54],
    info: { title: "Resume Check | StateFinalHub" },
    defaultStyle: { font: "latin", fontSize: 10, lineHeight: 1.3, color: "#0f172a" },
    content: body,
    footer: (page, pages) => ({
      margin: [48, 16, 48, 0],
      columns: [{ text: "statefinalhub.com", link: "https://statefinalhub.com/jobs/resume/" }, { text: `${page} / ${pages}`, alignment: "right" }],
      color: MUTED,
      fontSize: 8,
    }),
  }).getBlob();
}
