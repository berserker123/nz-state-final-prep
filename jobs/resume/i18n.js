// 界面语言。英文是默认语言：静态文字以 index.html 里的英文为准，这里只放中文和动态文字。
// 改写出来的简历不翻译（要投给新西兰雇主），只有界面和 AI 的说明文字会变成中文。
const LANG_KEY = "resumeTool.lang";
const EMAIL = '<a href="mailto:adminstatefinalhub@gmail.com">adminstatefinalhub@gmail.com</a>';

// While the AI works, one line at a time. The first is what is really happening; the rest are jokes about editing.
// They must never suggest that anything is made up, or joke about patients.
const turns = (...lines) => (i) => lines[i % lines.length];

// Text written by app.js. Values are plain text; functions take the arguments given to say().
export const EN = {
  fileChosen: "Click to choose a different file",
  fileTooBig: (mb) => `File is larger than ${mb} MB. Please export a smaller PDF, or paste the text instead.`,
  fileUnreadable: "Could not read that file. Try PDF, or paste the text instead.",
  needResume: "Please add your resume.",
  needJd: "Please paste the full job description.",
  needConsent: "Please tick the box to confirm you're happy to proceed.",
  needEmail: "Please enter a valid email address.",
  loadingCode: "Sending your code…",
  codeResent: "Sent ✓",
  stamps: (used, left, max) => `${used} used, ${left} left to use, ${max} free rewrites at most`,
  stampUsed: "Used",
  stampLeft: "Ready",
  loadingCheck: turns(
    "Reading your resume like a recruiter…",
    "Taking your resume’s temperature…",
    "Reading the job ad three times, once with feeling…",
    "Looking for keywords. They hide well…",
    "Skimming for 10 seconds, then feeling bad about it…",
    "Scoring with a steady hand…",
    "Finding a kind way to be blunt…",
  ),
  needChoice: "Please answer both questions.",
  needReport: "Please write a little more.",
  loadingReport: "Reading your report…",
  reportThanks: "Thank you! Use the same email next time for one more free rewrite, while places last.",
  loadingPay: "Opening secure payment…",
  loadingRewrite: turns(
    "Rewriting your resume and preparing your interview questions…",
    "Sending “hard-working team player” home early…",
    "Asking “various duties” which duties, exactly…",
    "Putting the longest paragraph on a diet…",
    "Letting adjectives in one at a time…",
    "Moving your best work out of the back row…",
    "Checking the commas’ blood pressure. Stable…",
    "Discharging the typos…",
    "Pretending to be a recruiter on resume 200, before coffee…",
    "Swapping “great communicator” for something you actually did…",
    "Making small talk with the ATS. It only wants keywords…",
    "Telling the verbs to stand up straight. They go first…",
    "Stopping a sentence that was about to brag…",
    "Doing handover for the bullet points. All present…",
    "Guessing the interview questions and getting nervous for you…",
    "Ironing the resume, collar included…",
    "Trimming one more “very”. Very satisfying…",
    "Final ward round. All paragraphs resting comfortably…",
    "Pinning on its name badge…",
  ),
  waitCheck: (s) => `${s} s so far. This usually takes 15 to 30 seconds.`,
  waitRewrite: (s) => `${s} s so far. This usually takes 1 to 2 minutes. Please keep this page open.`,
  atsBad: "⚠ Likely auto-rejected by ATS",
  atsGood: "✓ Likely to pass ATS screening",
  jdSays: "JD:",
  couldMatch: "Could match:",
  fix: "Fix:",
  yourAnswer: "Your answer (optional)",
  noResumeKept: "Your browser could not keep your resume for the payment step. Please paste the text and run the free check again.",
  inputsChanged: "You changed your resume or the job ad after the free check. Please run the free check again, so the rewrite uses the new version.",
  tooLargeToKeep: "Your file is too large to keep during payment. Please paste the resume text instead.",
  pay: "Unlock rewrite · NZ$9.99",
  payRetry: "Try the rewrite again (already paid)",
  lostResume: "Payment received, but this tab lost your resume. Email adminstatefinalhub@gmail.com with your Stripe receipt within 7 days and we will give you one free redo.",
  server: (message) => message,
  retrySafe: (message) => `${message} Your payment is safe: press the button above to try again. You will not be charged again.`,
  scoreDelta: (delta, old) => `(${delta} from ${old})`,
  toFill: (n) => (n ? `${n} [TO FILL] placeholder(s) to complete with your real details before sending.` : ""),
  keywordsAdded: "Keywords:",
  fixes: "Fixes:",
  fixed: "Fixed:",
  none: "None",
  pdf: "Save it all as PDF",
  pdfBusy: "Making the PDF…",
  pdfFailed: "The PDF could not be made. Please check your connection and try again.",
  resumeOut: "Rewritten resume",
  noneFound: "None found",
  short: "Short",
  standard: "Standard",
  keyword: "Keyword-rich",
  copy: "Copy",
  copied: "Copied ✓",
  prepare: "Prepare:",
  whyAsk: "Why they ask:",
};

export const ZH = {
  // ----- 静态文字（index.html 里的 data-t）；空字符串表示中文界面不显示这一句 -----
  title: "护士简历检查 | StateFinalHub",
  tag: "求职",
  heroTitle: "你的简历能拿到面试吗？",
  heroLead: "贴上招聘广告和简历，<strong>免费</strong>看匹配分、缺失的关键词，以及招聘经理一眼就会挑出的问题。",
  resumeHead: "你的简历",
  tabUpload: "上传 PDF / Word",
  tabPaste: "粘贴文字",
  drop: "点这里选择文件，或把文件拖进来<br><small>PDF、DOCX 或 TXT，最大 3.5 MB</small>",
  jobHead: "应聘的职位",
  company: "医院 / 雇主 <small>（选填）</small>",
  jd: "招聘广告内容",
  consent: '我知道简历会交给相关服务商处理以生成检查结果，StateFinalHub 不保存简历。<a href="/zh/privacy/" target="_blank">隐私说明</a>',
  check: "检查我的简历（免费）",
  breakdown: "分项得分",
  keywordsHead: "最重要的缺失关键词",
  flagsHead: "10 秒内会被看到的问题",
  unlockHead: "获取针对这个职位的改写",
  tick1: "按这个职位改写的简历，可下载 Word",
  tick2: "找出会被快速跳过的地方并改好",
  tick3: "3 个版本的个人简介",
  tick4: "新的匹配分和修改前后对比",
  tick5: "8 道可能的面试题和回答提示",
  tick6: "中文改动说明",
  answerHint: '没写到的信息会留成 <code>[TO FILL]</code>，不会编造。',
  notes: "实习或工作经历的随手笔记 <small>（选填，中英文都可以）</small>",
  notesHint: "请不要写病人姓名或任何能认出病人的信息。",
  email: "你的邮箱",
  freeHead: "限时免费",
  phEmail: "你的邮箱",
  free: "免费改写",
  codeSent: "6 位验证码已发到",
  resend: "重新发送",
  changeEmail: "换个邮箱",
  usedUp: "这个邮箱的免费次数用完了。",
  inviteHead: "朋友用完一次免费改写，你也多得一次（最多 3 位）",
  inviteMore: '还想要更多？<a href="mailto:adminstatefinalhub@gmail.com">发邮件给我们</a>',
  inviteLink: "你的邀请链接",
  inviteCopy: "复制链接",
  payInstead: "付费，或使用优惠码",
  updates: "可以发邮件问我使用感受、告诉我新功能，我随时可以退订。",
  freeNote: '每人免费改写一次，邀请朋友可以再送，名额有限。邮箱最多保存 12 个月。<a href="/zh/privacy/" target="_blank">隐私说明</a>',
  payNote: "由 Stripe 安全收款。一次性支付 NZ$9.99，针对一份招聘广告改写一次，不是订阅。",
  refund: `不满意？付款后 7 天内带上 Stripe 收据发邮件到 ${EMAIL}，我们给你退款，每人一次。改写失败或结果丢失，也可以选择免费重新生成一次。这不影响你依据《1993 年消费者保障法》享有的权利。`,
  newScore: "新的匹配分",
  estimate: "AI 估计",
  copyAll: "复制",
  docx: "下载 Word（.docx）",
  md: "下载 .md",
  print: "打印简历",
  profilesHead: "选择个人简介（3 个版本）",
  profilesHint: "",
  changesHead: "改了什么",
  skimHead: "已改好的细节",
  gapsHead: "没有写进简历的差距",
  risksHead: "面试风险检查",
  risksHint: "",
  iqHead: "可能的面试问题",
  iqHint: "",
  reportHead: "说说感受，再送一次免费改写（名额有限）",
  reportBest: "哪部分最有用？",
  bestResume: "改写后的简历",
  bestProfiles: "个人简介",
  bestChanges: "修改对比",
  bestInterview: "面试题",
  bestNone: "都一般",
  reportImprove: "哪里还要改进？",
  improveWrong: "内容不准确",
  improveBlanks: "[TO FILL] 太多",
  improveWording: "措辞",
  improveSlow: "太慢",
  improveNothing: "没有",
  reportWhere: "简历里哪一处改得好，或者改得不好？",
  send: "提交",
  wechat: "加我微信，拉你进用户群，一起聊聊求职心得",
  wechatCopy: "复制",
  disclaimer: "与 Health New Zealand | Te Whatu Ora 及任何雇主均无关联。AI 偶尔会犯迷糊，投递前请逐行核对。简历我们能帮你改，面试没法替你去，所以不保证获得面试或工作。",
  legal1: "本网站为独立学习工具，与新西兰护理委员会（NCNZ）无隶属、认可或赞助关系。",
  legal2: "仅供学术备考，严禁用于真实临床给药或病房决策。",
  legal3: `简历检查的帮助与退款：${EMAIL}`,
  legal4: '<a href="/">StateFinalHub 首页</a> · <a href="/zh/about/">关于</a> · <a href="/zh/privacy/">隐私</a>',
  // ----- 输入框提示（data-t-ph） -----
  phResume: "粘贴英文简历",
  phCompany: "例如 Te Whatu Ora – Waikato",
  phJd: "粘贴完整的英文招聘广告",
  phReport: "请不要写姓名和病人信息。",
  phNotes: "例如：外科病房实习 8 周，每班照顾 4 个病人，做伤口护理，用 ISBAR 交班",
  // ----- app.js 写入的文字 -----
  fileChosen: "点击更换文件",
  fileTooBig: (mb) => `文件超过 ${mb} MB。请导出小一点的 PDF，或直接粘贴文字。`,
  fileUnreadable: "读不了这个文件。请换成 PDF，或直接粘贴文字。",
  needResume: "请先添加你的简历。",
  needJd: "请粘贴完整的招聘广告。",
  needConsent: "请先勾选同意框。",
  needEmail: "请填写有效的邮箱。",
  loadingCode: "正在发送验证码……",
  codeResent: "已发送 ✓",
  stamps: (used, left, max) => `免费改写已用 ${used} 次，还剩 ${left} 次，最多 ${max} 次`,
  stampUsed: "已用",
  stampLeft: "可用",
  loadingCheck: turns(
    "正在用招聘官的眼光看简历……",
    "先给简历量个体温……",
    "招聘广告念了三遍，最后一遍带感情……",
    "关键词呢？一个比一个会躲……",
    "10 秒扫完一份，有点过意不去，再看一遍……",
    "打分中，手没抖……",
    "想想怎么说，才老实又不伤人……",
  ),
  needChoice: "上面两个问题都请选一个。",
  needReport: "请再多写几个字。",
  loadingReport: "正在看你写的感受……",
  reportThanks: "谢谢！下次填同一个邮箱，还可以免费改写一次，名额有限。",
  loadingPay: "正在打开安全付款页面……",
  loadingRewrite: turns(
    "正在改写简历，顺便准备面试题……",
    "“吃苦耐劳”今天先下班……",
    "“负责各项工作”？来，说说是哪几项……",
    "最长的那段话，该减减肥了……",
    "形容词别挤，一个一个进……",
    "亮点怎么坐最后一排？往前坐……",
    "给逗号量了血压，还算稳定……",
    "错别字可以出院了……",
    "假装自己是招聘官，看到第\u00a0200\u00a0份，咖啡还没喝……",
    "“沟通能力强”先别急着说，看看你做过什么……",
    "跟 ATS 聊了两句，它只认关键词……",
    "动词都站直了，你们排句首……",
    "有句话想吹牛，被我按住了……",
    "要点们交班点名，一个不少……",
    "猜了猜面试官会问什么，有点替你紧张……",
    "熨一下简历，领口也熨……",
    "又删掉一个“非常”，非常舒服……",
    "最后查一次房，各段落都睡得挺好……",
    "别上胸牌，准备见人……",
  ),
  waitCheck: (s) => `已等待 ${s} 秒，通常需要 15 到 30 秒。`,
  waitRewrite: (s) => `已等待 ${s} 秒，通常需要 1 到 2 分钟。请不要关闭这个页面。`,
  atsBad: "⚠ 很可能被 ATS（简历筛选系统）自动淘汰",
  atsGood: "✓ 很可能通过 ATS（简历筛选系统）",
  jdSays: "招聘广告原文：",
  couldMatch: "你可能对应的经历：",
  fix: "怎么改：",
  yourAnswer: "选填，中英文都可以",
  noResumeKept: "你的浏览器没能在付款期间保留简历。请粘贴简历文字，再做一次免费检查。",
  inputsChanged: "简历或招聘广告改过了，请先重新做一次免费检查，这样改写才会用新的版本。",
  tooLargeToKeep: "文件太大，付款期间无法保留。请改为粘贴简历文字。",
  pay: "解锁改写 · NZ$9.99",
  payRetry: "重新生成改写（已付款）",
  lostResume: "付款已收到，但这个标签页里的简历丢失了。请在 7 天内带上 Stripe 收据发邮件到 adminstatefinalhub@gmail.com，我们会免费为你重新生成一次。",
  server: (message) => serverZh(message),
  retrySafe: (message) => `${serverZh(message)}付款有效，点上面的按钮重试即可，不会再次收费。`,
  scoreDelta: (delta, old) => `（原来 ${old} 分，${delta}）`,
  toFill: (n) => (n ? `有 ${n} 处 [TO FILL] 占位符，投递前请换成你的真实信息。` : ""),
  keywordsAdded: "加入的关键词：",
  fixes: "解决的问题：",
  fixed: "已改：",
  none: "没有",
  pdf: "导出完整 PDF",
  pdfBusy: "正在生成 PDF……",
  pdfFailed: "PDF 没有生成，请检查网络后再试一次。",
  resumeOut: "改写后的简历",
  noneFound: "没有发现",
  short: "简短版",
  standard: "标准版",
  keyword: "关键词版",
  copy: "复制",
  copied: "已复制 ✓",
  prepare: "准备：",
  whyAsk: "为什么会问：",
};

// The API answers in English. Every message a customer can meet needs a line here (checked by a test).
export const SERVER_ZH = {
  "Too many requests. Please wait a minute and try again.": "操作太频繁，请等一分钟再试。",
  "The free check has reached its limit for today. Please try again tomorrow.": "今天的免费检查次数已用完，请明天再试。",
  "Payments are not configured.": "付款功能暂时不可用，请稍后再试。",
  "Please enter a valid email address.": "请填写有效的邮箱。",
  "Please use your own email address, not a temporary one.": "请用你自己的邮箱，不要用临时邮箱。",
  "Please refresh the page and try again.": "请刷新页面后再试。",
  "That code is wrong or has expired.": "验证码不对，或者已经过期。",
  "Please check your inbox and spam folder first, then try again later.": "请先看看收件箱和垃圾邮件，稍后再试。",
  "We could not send the code. Please check the address or try again later.": "验证码没有发出去，请检查邮箱，或稍后再试。",
  "Please write a little more.": "请再多写几个字。",
  "Please name one part of your resume or result, and say what was good or bad about it.": "请具体说一处：简历或结果的哪一部分，好在哪里，或者哪里不好。",
  "Too many tries today. Please try again tomorrow.": "今天试的次数太多了，请明天再来。",
  "We could not find your free rewrite.": "没有找到你的免费改写记录。",
  "You have already sent a report. Thank you!": "你已经提交过了，谢谢！",
  "Too many free rewrites today. Please try again tomorrow.": "今天领取的人太多了，请明天再试。",
  "The free offer has ended.": "免费名额已经用完。",
  "Missing payment session.": "没有找到付款信息。",
  "Payment not found for this session.": "没有查到这笔付款。",
  "This payment has already been used. If you did not get your result, email adminstatefinalhub@gmail.com with your Stripe receipt.":
    "这笔付款已经用过了。如果你没有拿到结果，请带上 Stripe 收据发邮件到 adminstatefinalhub@gmail.com。",
  "Missing or invalid diagnosis. Please run the free check again.": "检查结果缺失，请重新做一次免费检查。",
  "This payment was used for a different job ad. Each payment covers one job ad.": "这笔付款已用于另一份招聘广告。每笔付款只对应一份招聘广告。",
  "The AI service is not configured.": "AI 服务暂时不可用，请稍后再试。",
  "The AI declined to process this request. Please check the uploaded content.": "AI 没有处理这次请求，请检查上传的内容。",
  "The AI response was incomplete. Please try again.": "AI 的结果不完整，请再试一次。",
  "PDF is too large (max 5 MB).": "PDF 太大（最大 5 MB）。",
  "Invalid PDF data.": "PDF 文件无法读取。",
  "Please provide your resume.": "请先添加你的简历。",
  "Please provide the resume.": "简历内容太少，请粘贴完整的简历。",
  "Please provide the job description.": "请粘贴完整的招聘广告。",
  "The resume is too long.": "简历太长了。",
  "The job description is too long.": "招聘广告太长了。",
  "The AI service is busy. Please try again in a minute.": "AI 服务繁忙，请一分钟后再试。",
  "The AI service had a problem. Please try again.": "AI 服务出了问题，请再试一次。",
  "Something went wrong. Please try again.": "出错了，请再试一次。",
};
const serverZh = (message) => SERVER_ZH[message] || "请求没有成功，请检查网络后再试一次。";

// ---------- 切换 ----------
const spoken = new Map(); // element -> [key, args], so a switch can say the same thing again
let lang = "en";
export const getLang = () => lang;

export function phrase(key, args = []) {
  const value = (lang === "zh" ? ZH : EN)[key];
  return typeof value === "function" ? value(...args) : value;
}

/** Text that app.js writes into an element and that follows later language switches. */
export function say(el, key, ...args) {
  spoken.set(el, [key, args]);
  el.textContent = phrase(key, args);
}

/** The same for labels inside generated HTML. */
export const label = (key) => `<span data-t="${key}">${phrase(key)}</span>`;
export const placeholder = (key) => `data-t-ph="${key}" placeholder="${phrase(key)}"`;

function apply() {
  document.documentElement.lang = lang === "zh" ? "zh-Hans" : "en";
  const swap = (el, attr, read, write) => {
    const key = el.getAttribute(attr);
    // The English in index.html is the original: keep it the first time we replace it.
    if (!(key in EN)) EN[key] = read(el);
    write(el, phrase(key));
  };
  document.querySelectorAll("[data-t]").forEach((el) => swap(el, "data-t", (e) => e.innerHTML, (e, v) => {
    e.innerHTML = v;
    e.hidden = v === "";
  }));
  document.querySelectorAll("[data-t-ph]").forEach((el) => swap(el, "data-t-ph", (e) => e.placeholder, (e, v) => (e.placeholder = v)));
  document.querySelectorAll("[data-t-label]").forEach((el) => swap(el, "data-t-label", (e) => e.ariaLabel, (e, v) => (e.ariaLabel = v)));
  for (const [el, [key, args]] of spoken) {
    if (el.isConnected) el.textContent = phrase(key, args);
    else spoken.delete(el);
  }
  const button = document.getElementById("btn-lang");
  if (!button) return; // a cached older index.html, for a few minutes after a deploy
  button.textContent = lang === "zh" ? "English" : "中文";
  button.lang = lang === "zh" ? "en" : "zh-Hans";
}

/** Default is English for everyone; only ?lang=zh or the visitor's own earlier choice changes it. */
export function initLang() {
  const url = new URL(location.href);
  const asked = url.searchParams.get("lang");
  let saved = null;
  try { saved = localStorage.getItem(LANG_KEY); } catch { /* storage is blocked */ }
  lang = (asked || saved) === "zh" ? "zh" : "en";
  if (asked) remember();
  apply();
  document.getElementById("btn-lang")?.addEventListener("click", () => {
    lang = lang === "zh" ? "en" : "zh";
    remember();
    const now = new URL(location.href);
    if (now.searchParams.has("lang")) {
      now.searchParams.delete("lang");
      history.replaceState(null, "", now);
    }
    apply();
  });
}
function remember() {
  try { localStorage.setItem(LANG_KEY, lang); } catch { /* the choice lasts until the page is left */ }
}
