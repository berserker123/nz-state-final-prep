// 简历检查前端：不保存任何东西到服务器。
// 跳转去 Stripe 付款前，把输入和诊断暂存在本标签页的 sessionStorage，付款回来后继续。
import { getLang, initLang, label, placeholder, say } from "./i18n.js";

const API = (window.RESUME_API_BASE || "").replace(/\/$/, "");
const STORE_KEY = "resumeTool.v1";
// Finished paid rewrites by Stripe session, kept apart so that a new free check cannot overwrite them.
const PAID_KEY = "resumeTool.paid.v1";
const INVITE_KEY = "resumeTool.invite.v1"; // the code of the friend whose link was opened
const MAX_FILE_MB = 3.5;
const $ = (id) => document.getElementById(id);

let resumeInput = null; // { kind: "pdf", base64, name } | { kind: "text", text, name }
let activeTab = "upload";
const freeBox = $("free-box"); // missing in a cached older index.html
let offerFree = false; // the server says a rewrite can be had for an email address
let pendingSession = null; // paid, but no rewrite delivered yet: the button must retry, never charge again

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
  if (file.size > MAX_FILE_MB * 1024 * 1024) return showError("err-input", "fileTooBig", MAX_FILE_MB);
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
    $("file-label").innerHTML = `✓ ${escapeHtml(file.name)}<br><small>${label("fileChosen")}</small>`;
    drop.classList.add("has-file");
  } catch {
    resumeInput = null;
    showError("err-input", "fileUnreadable");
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
  if (!resume) return showError("err-input", "needResume");
  if (jd.length < 50) return showError("err-input", "needJd");
  if (!$("consent").checked) return showError("err-input", "needConsent");

  const company = $("company").value.trim();
  setLoading(true, "loadingCheck", "waitCheck");
  try {
    const { diagnosis, free } = await post("/api/diagnose", { resume, jd, company, lang: getLang() });
    renderDiagnosis(diagnosis);
    offerFree = Boolean(free && freeBox);
    updatePayButton();
    // If this does not fit, also drop any earlier check, or the payment step would use the old resume.
    if (!trySave({ resume, jd, company, diagnosis, free: offerFree })) forget();
  } catch (e) {
    showError("err-input", "server", e.message);
  } finally {
    setLoading(false);
  }
});

function renderDiagnosis(d) {
  $("step-diagnosis").hidden = false;
  animateNumber($("score-num"), d.score);
  $("score").classList.toggle("bad", d.score < 50);
  $("score").classList.toggle("mid", d.score >= 50 && d.score < 75);
  say($("ats"), d.likely_ats_reject ? "atsBad" : "atsGood");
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
        <span class="muted">${label("jdSays")} ${escapeHtml(k.jd_evidence)}</span>
        <span class="muted">${label("couldMatch")} ${escapeHtml(k.possible_match)}</span></li>`,
    )
    .join("");

  $("flags").innerHTML = d.red_flags
    .map(
      (f) => `<li><strong>${escapeHtml(f.flag)}</strong>
        <span>${escapeHtml(f.why_it_hurts)}</span>
        <span class="muted">${label("fix")} ${escapeHtml(f.fix_hint)}</span></li>`,
    )
    .join("");

  $("questions").innerHTML = d.questions_for_candidate
    .map(
      (q, i) => `<label class="field">${escapeHtml(q)}
        <textarea rows="2" data-q="${i}" ${placeholder("yourAnswer")}></textarea></label>`,
    )
    .join("");
  $("step-diagnosis").scrollIntoView({ behavior: "smooth" });
}

// ---------- step 2 → Stripe ----------
$("btn-pay").addEventListener("click", async () => {
  const state = keepInputs("err-pay", { report: false });
  if (!state) return;
  if (pendingSession) return runRewrite(pendingSession, state);
  try {
    window.location.href = (await openCheckout("/api/checkout", {})).url;
  } catch (e) {
    showError("err-pay", "server", e.message);
  }
});

freeBox?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if ($("btn-free").disabled) return;
  const email = $("email").value.trim();
  if (!email || !$("email").checkValidity()) {
    showError("err-free", "needEmail");
    return $("email").focus();
  }
  const state = keepInputs("err-free", { email, updates: $("updates").checked });
  if (!state) return;
  try {
    if (!codeFor) {
      await openCheckout("/api/free", { step: "code", email, lang: getLang() }, "loadingCode");
      // Kept, because reading the email often means leaving this page.
      trySave({ ...state, codeSent: Date.now() });
      setLoading(false);
      return askCode(email);
    }
    const { url, report, ...tickets } = await openCheckout("/api/free", {
      email, code: $("code").value, updates: state.updates, invite: loadInvite(), lang: getLang(),
    });
    if (url) {
      trySave({ ...state, codeSent: undefined, report, tickets });
      window.location.href = url;
      return;
    }
    // Nothing left to use: the ticket makes room for the way to earn more.
    trySave({ ...state, codeSent: undefined });
    setLoading(false);
    offerFree = false;
    updatePayButton();
    showInvite(tickets);
    $("used-up").hidden = false;
    freeBox.after($("invite-box"));
  } catch (e) {
    if (e.status !== 410) {
      $("code").value = "";
      if (codeFor) $("code").focus();
      return showError("err-free", "server", e.message);
    }
    // The offer is over: go back to the normal payment button.
    offerFree = false;
    trySave({ ...state, free: false, codeSent: undefined });
    updatePayButton();
    showError("err-pay", "server", e.message);
  }
});

let codeFor = null; // the address that was sent a code
/** The ticket asks for the code instead of the email. Without an address it goes back. */
function askCode(email) {
  codeFor = email;
  $("email-row").hidden = Boolean(email);
  $("code-row").hidden = !email;
  $("code-to").textContent = email || "";
  $("code").value = "";
  freeBox.classList.toggle("coded", Boolean(email));
  $(email ? "code" : "email").focus({ preventScroll: true });
}
$("btn-change")?.addEventListener("click", () => {
  hideError("err-free");
  trySave({ ...load(), codeSent: undefined });
  askCode(null);
});
$("btn-resend")?.addEventListener("click", async () => {
  hideError("err-free");
  $("btn-resend").disabled = true;
  try {
    await post("/api/free", { step: "code", email: codeFor, lang: getLang() });
    trySave({ ...load(), codeSent: Date.now() });
    say($("btn-resend"), "codeResent");
  } catch (e) {
    showError("err-free", "server", e.message);
  }
  setTimeout(() => {
    say($("btn-resend"), "resend");
    $("btn-resend").disabled = false;
  }, 5000);
});
$("code")?.addEventListener("input", (event) => {
  const digits = event.target.value.replace(/\D/g, "").slice(0, 6);
  event.target.value = digits;
  if (digits.length === 6) freeBox.requestSubmit(); // no button needed
});

// ---------- inviting friends ----------
function showInvite({ invite: code, earned, used = earned, max = 5, canInvite = true }) {
  const box = $("invite-box");
  if (!box || !code) return;
  const link = () => `${location.origin}/jobs/resume/?from=${code}${getLang() === "zh" ? "&lang=zh" : ""}`;
  // Used, ready to use, still to earn: a used ticket must not look like one that is left.
  $("stamps").innerHTML = Array.from({ length: max }, (_, i) =>
    i < used ? `<li class="used">${label("stampUsed")}</li>` : i < earned ? `<li class="left">${label("stampLeft")}</li>` : "<li></li>").join("");
  say($("stamps-text"), "stamps", used, earned - used, max);
  $("invite-link").value = link();
  $("invite-link").onfocus = (event) => event.target.select();
  $("btn-invite").onclick = async () => {
    $("invite-link").value = link();
    await navigator.clipboard.writeText(link());
    $("btn-invite").innerHTML = label("copied");
  };
  for (const id of ["invite-head", "invite-row"]) $(id).hidden = !canInvite;
  $("invite-more").hidden = canInvite;
  box.hidden = false;
}
/** Remembered on this device, because a friend may come back later to finish. */
function keepInvite() {
  const url = new URL(location.href);
  const code = url.searchParams.get("from");
  if (!code) return;
  try { localStorage.setItem(INVITE_KEY, code.slice(0, 20)); } catch { /* storage is blocked: the friend still gets the rewrite */ }
  url.searchParams.delete("from");
  history.replaceState(null, "", url);
}
function loadInvite() {
  try { return localStorage.getItem(INVITE_KEY) || undefined; } catch { return undefined; }
}

async function openCheckout(path, body, key = "loadingPay") {
  setLoading(true, key);
  try {
    return await post(path, body);
  } catch (e) {
    setLoading(false);
    throw e;
  }
}

/** Keeps everything the rewrite needs for the way back from Stripe. Returns null after showing why it cannot. */
function keepInputs(errorId, extra) {
  hideError("err-pay");
  if (freeBox) hideError("err-free");
  const state = load();
  // Also stops a second payment when only the finished result was kept (no resume left to rewrite).
  if (!state?.resume) return showError(errorId, "noResumeKept");
  // The rewrite uses the checked version, and a payment is locked to its job ad: never sell the old one by mistake.
  if (inputsChanged(state)) {
    return showError(errorId, "inputsChanged");
  }
  state.company = $("company").value.trim();
  // After a reload the answer boxes are empty again; keep the answers given before payment.
  state.answers = collectAnswers(state.diagnosis) || state.answers || "";
  state.notes = $("notes").value.trim();
  Object.assign(state, extra);
  try {
    save(state); // 付款回来后还要用
  } catch {
    return showError(errorId, "tooLargeToKeep");
  }
  return state;
}

function inputsChanged(state) {
  const now = currentResume();
  const resumeChanged = now && (now.kind !== state.resume.kind || now.text !== state.resume.text || now.base64 !== state.resume.base64);
  return Boolean(resumeChanged) || $("jd").value.trim() !== state.jd;
}

/** "done" = this check already has its paid rewrite, so there is nothing left to buy. */
function updatePayButton(done = false) {
  const free = offerFree && !pendingSession && !done;
  if (freeBox) freeBox.hidden = !free;
  $("btn-pay").hidden = done;
  // While the free offer is on, paying is folded away behind one line.
  const payBox = $("pay-box");
  if (payBox) {
    payBox.open = !free;
    payBox.firstElementChild.hidden = !free;
  }
  say($("btn-pay"), pendingSession ? "payRetry" : "pay");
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
    updatePayButton();
    return;
  }
  const sessionId = params.get("paid");
  if (!sessionId) {
    // The phone dropped this page while its owner was reading the email with the code.
    if (state?.diagnosis && state.email && Date.now() - state.codeSent < 10 * 60 * 1000 && $("code-row")) {
      restoreInputs(state);
      renderDiagnosis(state.diagnosis);
      updatePayButton();
      askCode(state.email);
    }
    return;
  }
  const paid = loadPaid()[sessionId];
  if (paid) {
    if (state?.diagnosis) {
      restoreInputs(state);
      renderDiagnosis(state.diagnosis);
      updatePayButton(state.sessionId === sessionId);
    }
    renderRewrite(paid.rewrite, paid.score);
    return offerReport(sessionId, paid);
  }
  if (!state?.diagnosis) {
    showError("err-input", "lostResume");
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
  setLoading(true, "loadingRewrite", "waitRewrite");
  try {
    const { rewrite } = await post("/api/rewrite", {
      session_id: sessionId,
      resume: state.resume,
      jd: state.jd,
      company: state.company,
      diagnosis: state.diagnosis,
      answers: state.answers || "",
      notes: state.notes || "",
      lang: getLang(),
    });
    // Show the paid result first: a full or blocked browser store must never hide it.
    renderRewrite(rewrite, state.diagnosis.score);
    pendingSession = null;
    updatePayButton(true);
    const result = { rewrite, score: state.diagnosis.score, ...(state.report && { reportEmail: state.email }), ...state.tickets };
    offerReport(sessionId, result);
    trySave({ ...state, sessionId });
    if (!trySavePaid(sessionId, result)) {
      trySave({ jd: state.jd, company: state.company, diagnosis: state.diagnosis, sessionId });
      trySavePaid(sessionId, result);
    }
  } catch (e) {
    // 409 = this payment is used up: retrying cannot help, so do not suggest it.
    if (e.status === 409) pendingSession = null;
    updatePayButton();
    showError("err-pay", e.status === 409 ? "server" : "retrySafe", e.message);
  } finally {
    setLoading(false);
  }
}

// ---------- usage report → one more free rewrite ----------
function offerReport(sessionId, result) {
  showInvite(result);
  const box = $("report-box"); // missing in a cached older index.html
  if (!box) return;
  $("report-thanks").hidden = true;
  box.hidden = !result.reportEmail;
  box.onsubmit = async (event) => {
    event.preventDefault();
    hideError("err-report");
    const text = $("report").value.trim();
    const { best, improve } = Object.fromEntries(new FormData(box));
    if (!best || !improve) return showError("err-report", "needChoice");
    if (text.length < 10) {
      showError("err-report", "needReport");
      return $("report").focus();
    }
    $("btn-report").disabled = true;
    say($("btn-report"), "loadingReport");
    try {
      await post("/api/report", { email: result.reportEmail, session_id: sessionId, best, improve, text });
      box.hidden = true;
      say($("report-thanks"), "reportThanks");
      $("report-thanks").hidden = false;
      // The report's rewrite is ready to use now.
      const next = { ...result, reportEmail: undefined, used: result.used ?? result.earned, earned: result.earned && result.earned + 1 };
      showInvite(next);
      trySavePaid(sessionId, next);
    } catch (e) {
      showError("err-report", "server", e.message);
    } finally {
      $("btn-report").disabled = false;
      say($("btn-report"), "send");
    }
  };
}

function restoreInputs(state) {
  $("jd").value = state.jd || "";
  $("company").value = state.company || "";
  $("consent").checked = true;
  $("notes").value = state.notes || "";
  if (freeBox) {
    $("email").value = state.email || "";
    $("updates").checked = Boolean(state.updates);
    offerFree = Boolean(state.free);
  }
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
  say($("score-delta"), "scoreDelta", `${delta >= 0 ? "+" : ""}${delta}`, Math.round(oldScore));
  say($("placeholder-note"), "toFill", r.placeholders.length);
  $("resume-out").innerHTML = markdownToHtml(r.resume_markdown);
  $("changes").innerHTML = r.changes
    .map(
      (c) => `<div class="change"><p class="before">${escapeHtml(c.before)}</p>
        <p class="after">${escapeHtml(c.after)}</p>
        <p class="muted">${c.keywords_added.length ? `${label("keywordsAdded")} ` + c.keywords_added.map(escapeHtml).join(", ") : ""}
        ${c.red_flag_fixed ? ` · ${label("fixes")} ` + escapeHtml(c.red_flag_fixed) : ""}</p></div>`,
    )
    .join("");
  $("skim").innerHTML = r.skim_test
    .map((s) => `<li><strong>${escapeHtml(s.section)}</strong><span>${escapeHtml(s.problem)}</span><span class="muted">${label("fixed")} ${escapeHtml(s.fix)}</span></li>`)
    .join("");
  $("gaps").innerHTML = r.gaps_not_added.map((g) => `<li>${escapeHtml(g)}</li>`).join("") || `<li>${label("none")}</li>`;
  // Added 2026-12-24; older saved results may not have it.
  const versions = ["short", "standard", "keyword"]
    .map((key) => [key, r.profile_options?.[key]])
    .filter(([, text]) => text);
  $("profiles").innerHTML = versions
    .map(([key, text]) => `<div class="profile"><p><strong>${label(key)}</strong> <button type="button">${label("copy")}</button></p>${markdownToHtml(text)}</div>`)
    .join("");
  $("profiles").querySelectorAll("button").forEach((b, i) => {
    b.onclick = async () => {
      await navigator.clipboard.writeText(versions[i][1]);
      b.innerHTML = label("copied");
    };
  });
  $("profiles-box").hidden = !versions.length;
  // Fields added 2026-12-04; older saved results may not have them.
  $("summary-zh").textContent = r.summary_zh || "";
  $("summary-zh-box").hidden = !r.summary_zh;
  const risks = r.interview_risks || [];
  const iq = r.interview_questions || [];
  $("risks").innerHTML = risks
    .map((x) => `<li><strong>${escapeHtml(x.claim)}</strong><span>${escapeHtml(x.why_risky)}</span><span class="muted">${label("prepare")} ${escapeHtml(x.prepare)}</span></li>`)
    .join("") || `<li>${label("noneFound")}</li>`;
  $("iq").innerHTML = iq
    .map((q) => `<li><p><strong>${escapeHtml(q.question)}</strong></p><p class="muted">${label("whyAsk")} ${escapeHtml(q.why_they_ask)}</p><p>${escapeHtml(q.answer_tips)}</p></li>`)
    .join("");
  $("interview").hidden = !risks.length && !iq.length;

  if ($("btn-wechat")) $("btn-wechat").onclick = async () => { // missing in a cached older index.html
    await navigator.clipboard.writeText(document.querySelector("#wechat b").textContent);
    $("btn-wechat").innerHTML = label("copied");
  };
  $("btn-copy").onclick = async () => {
    await navigator.clipboard.writeText(r.resume_markdown);
    $("btn-copy").innerHTML = label("copied");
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
  const pdf = $("btn-pdf"); // missing in a cached older index.html
  if (pdf) {
    say(pdf, "pdf");
    pdf.onclick = async () => {
      hideError("err-pdf");
      pdf.disabled = true;
      say(pdf, "pdfBusy");
      try {
        const { reportPdf } = await import("./report-pdf.js");
        const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(await reportPdf(r, oldScore)), download: "resume-report.pdf" });
        a.click();
      } catch {
        showError("err-pdf", "pdfFailed");
      } finally {
        pdf.disabled = false;
        say(pdf, "pdf");
      }
    };
  }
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

let waitTimer;
const LINE_SECONDS = 5; // as long as the highlighter in style.css
/** waitKey: a line with the seconds so far, for the steps where the AI needs a while. Those also change their text. */
function setLoading(on, key, waitKey) {
  $("loading").hidden = !on;
  clearInterval(waitTimer);
  let shown = 0;
  const line = (i) => {
    say($("loading-text"), key, i);
    $("loading-text").getAnimations().forEach((a) => { a.cancel(); a.play(); });
  };
  if (key) line(0);
  const wait = $("loading-wait"); // missing in a cached older index.html
  if (wait) wait.hidden = !waitKey;
  if (waitKey) {
    const start = Date.now();
    const tick = () => {
      const seconds = Math.round((Date.now() - start) / 1000);
      if (wait) say(wait, waitKey, seconds);
      const i = Math.floor(seconds / LINE_SECONDS);
      if (i !== shown) line((shown = i));
    };
    tick();
    waitTimer = setInterval(tick, 1000);
  }
  document.querySelectorAll("button.primary").forEach((b) => (b.disabled = on));
  if (on) $("loading").scrollIntoView({ behavior: "smooth", block: "center" });
}
function showError(id, key, ...args) { say($(id), key, ...args); $(id).hidden = false; }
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

initLang();
keepInvite();
resumeAfterPayment();
