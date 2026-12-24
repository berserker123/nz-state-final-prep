// 简历检查前端：不保存任何东西到服务器。
// 跳转去 Stripe 付款前，把输入和诊断暂存在本标签页的 sessionStorage，付款回来后继续。
const API = (window.RESUME_API_BASE || "").replace(/\/$/, "");
const STORE_KEY = "resumeTool.v1";
// Finished paid rewrites by Stripe session, kept apart so that a new free check cannot overwrite them.
const PAID_KEY = "resumeTool.paid.v1";
const MAX_FILE_MB = 3.5;
const $ = (id) => document.getElementById(id);

let resumeInput = null; // { kind: "pdf", base64, name } | { kind: "text", text, name }
let activeTab = "upload";
let pendingSession = null; // paid, but no rewrite delivered yet: the button must retry, never charge again
const PAY_LABEL = $("btn-pay").innerHTML;

// ---------- tabs & file input ----------
document.querySelectorAll(".tab").forEach((btn) =>
  btn.addEventListener("click", () => {
    activeTab = btn.dataset.tab;
    document.querySelectorAll(".tab").forEach((b) => b.classList.toggle("active", b === btn));
    document.querySelectorAll(".tab-panel").forEach((p) => (p.hidden = p.dataset.panel !== activeTab));
  }),
);

const drop = $("drop");
$("file").addEventListener("change", (e) => handleFile(e.target.files[0]));
drop.addEventListener("dragover", (e) => { e.preventDefault(); drop.classList.add("over"); });
drop.addEventListener("dragleave", () => drop.classList.remove("over"));
drop.addEventListener("drop", (e) => {
  e.preventDefault();
  drop.classList.remove("over");
  handleFile(e.dataTransfer.files[0]);
});

async function handleFile(file) {
  hideError("err-input");
  if (!file) return;
  // The file is kept in sessionStorage during payment. Browsers allow about 5 million characters there,
  // and base64 adds a third, so 3.5 MB is the largest PDF that still leaves room for the results.
  if (file.size > MAX_FILE_MB * 1024 * 1024) return showError("err-input", `File is larger than ${MAX_FILE_MB} MB. Please export a smaller PDF, or paste the text instead.`);
  const name = file.name.toLowerCase();
  try {
    if (name.endsWith(".pdf")) {
      resumeInput = { kind: "pdf", base64: await toBase64(file), name: file.name };
    } else if (name.endsWith(".docx")) {
      const mammoth = await loadMammoth();
      const { value } = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
      resumeInput = { kind: "text", text: value, name: file.name };
    } else {
      resumeInput = { kind: "text", text: await file.text(), name: file.name };
    }
    $("file-label").innerHTML = `✓ ${escapeHtml(file.name)}<br><small>Click to choose a different file</small>`;
    drop.classList.add("has-file");
  } catch {
    resumeInput = null;
    showError("err-input", "Could not read that file. Try PDF, or paste the text instead.");
  }
}

function toBase64(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1]);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

function loadMammoth() {
  if (window.mammoth) return Promise.resolve(window.mammoth);
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "./mammoth.browser.min.js";
    s.onload = () => resolve(window.mammoth);
    s.onerror = reject;
    document.head.appendChild(s);
  });
}

function currentResume() {
  if (activeTab === "paste") {
    const text = $("resume-text").value.trim();
    return text ? { kind: "text", text, name: "pasted" } : null;
  }
  return resumeInput;
}

// ---------- step 1 → 2: free diagnosis ----------
$("btn-diagnose").addEventListener("click", async () => {
  hideError("err-input");
  const resume = currentResume();
  const jd = $("jd").value.trim();
  if (!resume) return showError("err-input", "Please add your resume.");
  if (jd.length < 50) return showError("err-input", "Please paste the full job description.");
  if (!$("consent").checked) return showError("err-input", "Please tick the box to confirm you're happy to proceed.");

  const company = $("company").value.trim();
  setLoading(true, "Reading your resume like a recruiter…");
  try {
    const { diagnosis } = await post("/api/diagnose", { resume, jd, company });
    renderDiagnosis(diagnosis);
    updatePayButton();
    // If this does not fit, also drop any earlier check, or the payment step would use the old resume.
    if (!trySave({ resume, jd, company, diagnosis })) forget();
  } catch (e) {
    showError("err-input", e.message);
  } finally {
    setLoading(false);
  }
});

function renderDiagnosis(d) {
  $("step-diagnosis").hidden = false;
  animateNumber($("score-num"), d.score);
  $("score").classList.toggle("bad", d.score < 50);
  $("score").classList.toggle("mid", d.score >= 50 && d.score < 75);
  $("ats").textContent = d.likely_ats_reject ? "⚠ Likely auto-rejected by ATS" : "✓ Likely to pass ATS screening";
  $("ats").className = "ats " + (d.likely_ats_reject ? "warn" : "ok");
  $("verdict").textContent = d.verdict;

  $("breakdown").innerHTML = d.breakdown
    .map(
      (b) => `<div class="bar"><span class="label">${escapeHtml(b.dimension)}</span>
        <span class="track"><span class="fill" style="width:${clamp(b.score)}%"></span></span>
        <span class="val">${Math.round(b.score)}</span>
        <span class="reason">${escapeHtml(b.reason)}</span></div>`,
    )
    .join("");

  $("keywords").innerHTML = d.missing_keywords
    .map(
      (k) => `<li><strong>${escapeHtml(k.keyword)}</strong>
        <span class="muted">JD: ${escapeHtml(k.jd_evidence)}</span>
        <span class="muted">Could match: ${escapeHtml(k.possible_match)}</span></li>`,
    )
    .join("");

  $("flags").innerHTML = d.red_flags
    .map(
      (f) => `<li><strong>${escapeHtml(f.flag)}</strong>
        <span>${escapeHtml(f.why_it_hurts)}</span>
        <span class="muted">Fix: ${escapeHtml(f.fix_hint)}</span></li>`,
    )
    .join("");

  $("questions").innerHTML = d.questions_for_candidate
    .map(
      (q, i) => `<label class="field">${escapeHtml(q)}
        <textarea rows="2" data-q="${i}" placeholder="Your answer (optional)"></textarea></label>`,
    )
    .join("");
  $("step-diagnosis").scrollIntoView({ behavior: "smooth" });
}

// ---------- step 2 → Stripe ----------
$("btn-pay").addEventListener("click", async () => {
  hideError("err-pay");
  const state = load();
  // Also stops a second payment when only the finished result was kept (no resume left to rewrite).
  if (!state?.resume) return showError("err-pay", "Your browser could not keep your resume for the payment step. Please paste the text and run the free check again.");
  // The rewrite uses the checked version, and a payment is locked to its job ad: never sell the old one by mistake.
  if (inputsChanged(state)) {
    return showError("err-pay", "You changed your resume or the job ad after the free check. Please run the free check again, so the rewrite uses the new version. 简历或招聘广告改过了，请先重新做一次免费检查。");
  }
  state.company = $("company").value.trim();
  // After a reload the answer boxes are empty again; keep the answers given before payment.
  state.answers = collectAnswers(state.diagnosis) || state.answers || "";
  state.notes = $("notes").value.trim();
  try {
    save(state); // 付款回来后还要用
  } catch {
    return showError("err-pay", "Your file is too large to keep during payment. Please paste the resume text instead.");
  }
  if (pendingSession) return runRewrite(pendingSession, state);
  setLoading(true, "Opening secure payment…");
  try {
    const { url } = await post("/api/checkout", {});
    window.location.href = url;
  } catch (e) {
    setLoading(false);
    showError("err-pay", e.message);
  }
});

function inputsChanged(state) {
  const now = currentResume();
  const resumeChanged = now && (now.kind !== state.resume.kind || now.text !== state.resume.text || now.base64 !== state.resume.base64);
  return Boolean(resumeChanged) || $("jd").value.trim() !== state.jd;
}

/** "done" = this check already has its paid rewrite, so there is nothing left to buy. */
function updatePayButton(done = false) {
  $("btn-pay").hidden = done;
  $("btn-pay").innerHTML = pendingSession ? "Try the rewrite again (already paid)" : PAY_LABEL;
}

function collectAnswers(diagnosis) {
  return [...document.querySelectorAll("#questions textarea")]
    .map((t) => ({ q: diagnosis.questions_for_candidate[Number(t.dataset.q)], a: t.value.trim() }))
    .filter((x) => x.a)
    .map((x) => `Q: ${x.q}\nA: ${x.a}`)
    .join("\n\n");
}

// ---------- back from Stripe → rewrite ----------
async function resumeAfterPayment() {
  const params = new URLSearchParams(location.search);
  const state = load();
  if (params.get("cancelled") && state?.diagnosis) {
    restoreInputs(state);
    renderDiagnosis(state.diagnosis);
    return;
  }
  const sessionId = params.get("paid");
  if (!sessionId) return;
  const paid = loadPaid()[sessionId];
  if (paid) {
    if (state?.diagnosis) {
      restoreInputs(state);
      renderDiagnosis(state.diagnosis);
      updatePayButton(state.sessionId === sessionId);
    }
    return renderRewrite(paid.rewrite, paid.score);
  }
  if (!state?.diagnosis) {
    showError("err-input", "Payment received, but this tab lost your resume. Email adminstatefinalhub@gmail.com with your Stripe receipt within 7 days and we will give you one free redo.");
    return;
  }
  restoreInputs(state);
  renderDiagnosis(state.diagnosis);
  if (state.rewrite && state.sessionId === sessionId) {
    updatePayButton(true);
    return renderRewrite(state.rewrite, state.diagnosis.score);
  }
  await runRewrite(sessionId, state);
}

async function runRewrite(sessionId, state) {
  hideError("err-pay");
  pendingSession = sessionId;
  updatePayButton();
  setLoading(true, "Rewriting your resume… this can take a minute or two.");
  try {
    const { rewrite } = await post("/api/rewrite", {
      session_id: sessionId,
      resume: state.resume,
      jd: state.jd,
      company: state.company,
      diagnosis: state.diagnosis,
      answers: state.answers || "",
      notes: state.notes || "",
    });
    // Show the paid result first: a full or blocked browser store must never hide it.
    renderRewrite(rewrite, state.diagnosis.score);
    pendingSession = null;
    updatePayButton(true);
    const result = { rewrite, score: state.diagnosis.score };
    trySave({ ...state, sessionId });
    if (!trySavePaid(sessionId, result)) {
      trySave({ jd: state.jd, company: state.company, diagnosis: state.diagnosis, sessionId });
      trySavePaid(sessionId, result);
    }
  } catch (e) {
    // 409 = this payment is used up: retrying cannot help, so do not suggest it.
    if (e.status === 409) pendingSession = null;
    updatePayButton();
    showError("err-pay", e.status === 409 ? e.message : `${e.message} Your payment is safe: press the button above to try again. You will not be charged again. 付款有效，点上面的按钮重试即可，不会再次收费。`);
  } finally {
    setLoading(false);
  }
}

function restoreInputs(state) {
  $("jd").value = state.jd || "";
  $("company").value = state.company || "";
  $("consent").checked = true;
  $("notes").value = state.notes || "";
  if (state.resume?.kind === "text" && state.resume.name === "pasted") {
    document.querySelector('.tab[data-tab="paste"]').click();
    $("resume-text").value = state.resume.text;
  } else if (state.resume) {
    resumeInput = state.resume;
    $("file-label").innerHTML = `✓ ${escapeHtml(state.resume.name || "resume")}`;
  }
}

function renderRewrite(r, oldScore) {
  $("step-rewrite").hidden = false;
  animateNumber($("new-score"), r.new_score);
  const delta = Math.round(r.new_score - oldScore);
  $("score-delta").textContent = `(${delta >= 0 ? "+" : ""}${delta} from ${Math.round(oldScore)})`;
  $("placeholder-note").textContent = r.placeholders.length
    ? `${r.placeholders.length} [TO FILL] placeholder(s) to complete with your real details before sending.`
    : "";
  $("resume-out").innerHTML = markdownToHtml(r.resume_markdown);
  $("changes").innerHTML = r.changes
    .map(
      (c) => `<div class="change"><p class="before">${escapeHtml(c.before)}</p>
        <p class="after">${escapeHtml(c.after)}</p>
        <p class="muted">${c.keywords_added.length ? "Keywords: " + c.keywords_added.map(escapeHtml).join(", ") : ""}
        ${c.red_flag_fixed ? " · Fixes: " + escapeHtml(c.red_flag_fixed) : ""}</p></div>`,
    )
    .join("");
  $("skim").innerHTML = r.skim_test
    .map((s) => `<li><strong>${escapeHtml(s.section)}</strong><span>${escapeHtml(s.problem)}</span><span class="muted">Fixed: ${escapeHtml(s.fix)}</span></li>`)
    .join("");
  $("gaps").innerHTML = r.gaps_not_added.map((g) => `<li>${escapeHtml(g)}</li>`).join("") || "<li>None</li>";
  // Added 2026-12-24; older saved results may not have it.
  const versions = [["Short", "short"], ["Standard", "standard"], ["Keyword-rich", "keyword"]]
    .map(([label, key]) => [label, r.profile_options?.[key]])
    .filter(([, text]) => text);
  $("profiles").innerHTML = versions
    .map(([label, text]) => `<div class="profile"><p><strong>${label}</strong> <button type="button">Copy</button></p>${markdownToHtml(text)}</div>`)
    .join("");
  $("profiles").querySelectorAll("button").forEach((b, i) => {
    b.onclick = async () => {
      await navigator.clipboard.writeText(versions[i][1]);
      b.textContent = "Copied ✓";
    };
  });
  $("profiles-box").hidden = !versions.length;
  // Fields added 2026-12-04; older saved results may not have them.
  $("summary-zh").textContent = r.summary_zh || "";
  $("summary-zh-box").hidden = !r.summary_zh;
  const risks = r.interview_risks || [];
  const iq = r.interview_questions || [];
  $("risks").innerHTML = risks
    .map((x) => `<li><strong>${escapeHtml(x.claim)}</strong><span>${escapeHtml(x.why_risky)}</span><span class="muted">Prepare: ${escapeHtml(x.prepare)}</span></li>`)
    .join("") || "<li>None found</li>";
  $("iq").innerHTML = iq
    .map((q) => `<li><p><strong>${escapeHtml(q.question)}</strong></p><p class="muted">Why they ask: ${escapeHtml(q.why_they_ask)}</p><p>${escapeHtml(q.answer_tips)}</p></li>`)
    .join("");
  $("interview").hidden = !risks.length && !iq.length;

  $("btn-copy").onclick = async () => {
    await navigator.clipboard.writeText(r.resume_markdown);
    $("btn-copy").textContent = "Copied ✓";
  };
  $("btn-docx").onclick = async () => {
    const { markdownToDocxBytes } = await import("./docx-lite.js");
    const blob = new Blob([markdownToDocxBytes(r.resume_markdown)], {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    });
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: "tailored-resume.docx" });
    a.click();
  };
  $("btn-md").onclick = () => {
    const blob = new Blob([r.resume_markdown], { type: "text/markdown" });
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: "tailored-resume.md" });
    a.click();
  };
  $("btn-print").onclick = () => window.print();
  $("step-rewrite").scrollIntoView({ behavior: "smooth" });
}

// ---------- helpers ----------
async function post(path, body) {
  const res = await fetch(API + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || `Request failed (${res.status}).`), { status: res.status });
  return data;
}

function save(state) { sessionStorage.setItem(STORE_KEY, JSON.stringify(state)); }
function trySave(state) { try { save(state); return true; } catch { return false; } }
function loadPaid() {
  try { return JSON.parse(sessionStorage.getItem(PAID_KEY)) || {}; } catch { return {}; }
}
function trySavePaid(sessionId, result) {
  try {
    sessionStorage.setItem(PAID_KEY, JSON.stringify({ ...loadPaid(), [sessionId]: result }));
    return true;
  } catch { return false; }
}
function forget() { try { sessionStorage.removeItem(STORE_KEY); } catch { /* storage is blocked: nothing was kept */ } }
function load() {
  try { return JSON.parse(sessionStorage.getItem(STORE_KEY)); } catch { return null; }
}

function setLoading(on, text) {
  $("loading").hidden = !on;
  if (text) $("loading-text").textContent = text;
  document.querySelectorAll("button.primary").forEach((b) => (b.disabled = on));
  if (on) $("loading").scrollIntoView({ behavior: "smooth", block: "center" });
}
function showError(id, msg) { const el = $(id); el.textContent = msg; el.hidden = false; }
function hideError(id) { $(id).hidden = true; }
function clamp(n) { return Math.max(0, Math.min(100, Math.round(n))); }

function animateNumber(el, target) {
  const end = clamp(target);
  // Background tabs pause requestAnimationFrame, which left the score stuck at 0 after a reload.
  if (document.hidden || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    el.textContent = end;
    return;
  }
  const start = performance.now();
  const step = (t) => {
    const p = Math.min(1, (t - start) / 700);
    el.textContent = Math.round(end * p);
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function escapeHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

// 极简 Markdown：标题、列表、粗体/斜体、段落；先转义再加标签，避免注入
function markdownToHtml(md) {
  const inline = (t) =>
    escapeHtml(t)
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/(^|\W)\*(?!\s)(.+?)\*(?=\W|$)/g, "$1<em>$2</em>")
      .replace(/\[TO FILL:([^\]]*)\]/g, '<mark>[TO FILL:$1]</mark>');
  const out = [];
  let inList = false;
  for (const raw of md.split("\n")) {
    const line = raw.trimEnd();
    const li = line.match(/^\s*[-*•]\s+(.*)/);
    if (li) {
      if (!inList) { out.push("<ul>"); inList = true; }
      out.push(`<li>${inline(li[1])}</li>`);
      continue;
    }
    if (inList) { out.push("</ul>"); inList = false; }
    const h = line.match(/^(#{1,4})\s+(.*)/);
    if (h) out.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`);
    else if (line.trim()) out.push(`<p>${inline(line)}</p>`);
  }
  if (inList) out.push("</ul>");
  return out.join("\n");
}

resumeAfterPayment();
