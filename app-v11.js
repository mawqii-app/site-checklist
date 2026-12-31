/* تطبيق تشيك ليست الموقع — واجهة عربية (RTL) */
const API = "https://site-checklist.9ushl0.workers.dev";
const S = {
  token: localStorage.getItem("sc_token") || "",
  me: null, office: null, members: [], projects: [], invite: null,
  tab: "sites", pid: null, open: new Set(), filter: "all", loading: false
};
const AREAS = ["التجمع الأول","التجمع الثالث","التجمع الخامس","مدينتي","الرحاب","الشيخ زايد","حدائق أكتوبر","أكتوبر","حدائق الأهرام","المعادي","المقطم","مدينة نصر","مصر الجديدة","العبور","الشروق","بدر","الحي العاشر","وسط البلد","المعادي الجديدة","حدائق حلوان","فيصل","الهرم","الدقي","المهندسين","الزمالك","شبرا","الخصوص","المرج","السلام","القاهرة الجديدة","العاصمة الإدارية","أخرى"];
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const today = () => new Date().toISOString().slice(0, 10);
// التواريخ بتتعرض وتتكتب يوم/شهر/سنة (dd/mm/yyyy) وب تتخزن في السيرفر yyyy-mm-dd
const dmy = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || "")); return m ? m[3] + "/" + m[2] + "/" + m[1] : ""; };
function isoFromDmy(v) {
  const t = String(v || "").replace(/[^\d]/g, "");
  if (!t) return null;
  if (t.length !== 8) return null;
  const d = +t.slice(0, 2), mo = +t.slice(2, 4), y = +t.slice(4);
  const dt = new Date(y, mo - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
  return y + "-" + String(mo).padStart(2, "0") + "-" + String(d).padStart(2, "0");
}
const THEMES = [
  { id: "teal", name: "أخضر هادي", bg: "#f4f6f4", card: "#ffffff", ink: "#16211f", muted: "#6b7770", line: "#e3e8e3", brand: "#0d6b5f", soft: "#e6f2ef" },
  { id: "sand", name: "رملي", bg: "#f7f2e9", card: "#fffdf8", ink: "#2a2318", muted: "#7a6f60", line: "#e9e0d1", brand: "#8a6a33", soft: "#f3e9d7" },
  { id: "slate", name: "أزرق مكتبي", bg: "#eef1f4", card: "#ffffff", ink: "#1e2a33", muted: "#5f6c76", line: "#dde3e9", brand: "#33628c", soft: "#e5eef6" },
  { id: "olive", name: "زيتوني", bg: "#f2f4ec", card: "#ffffff", ink: "#232a1c", muted: "#6b7460", line: "#e0e5d5", brand: "#4f6b3a", soft: "#e9efe0" },
  { id: "rose", name: "طيني", bg: "#faf3f2", card: "#ffffff", ink: "#2c1f1e", muted: "#77655f", line: "#ecdfdd", brand: "#9c4a41", soft: "#f6e6e4" },
  { id: "ocean", name: "بحري", bg: "#edf4f7", card: "#ffffff", ink: "#16262e", muted: "#5a707c", line: "#d9e5eb", brand: "#1d6b85", soft: "#e0eff5" },
  { id: "plum", name: "بنفسجي هادي", bg: "#f6f1f7", card: "#ffffff", ink: "#251c2b", muted: "#6d6076", line: "#e6dcea", brand: "#6a4a7c", soft: "#f0e6f4" },
  { id: "graphite", name: "فحمي غامق", bg: "#16181a", card: "#1f2225", ink: "#e8ecee", muted: "#a3adb2", line: "#2c3134", brand: "#e0a458", soft: "#33291d" },
  { id: "midnight", name: "ليلي", bg: "#0f1620", card: "#16202b", ink: "#e7eef6", muted: "#93a4b4", line: "#24303c", brand: "#56c8b8", soft: "#10312e" },
  { id: "forest", name: "غابة", bg: "#101a15", card: "#16241c", ink: "#e6efe8", muted: "#8fa798", line: "#22322a", brand: "#6fbf8b", soft: "#16301f" }
];
function applyTheme(id) {
  const t = THEMES.find((x) => x.id === id) || THEMES[0];
  const root = document.documentElement;
  const vars = { "--bg": t.bg, "--card": t.card, "--ink": t.ink, "--muted": t.muted, "--line": t.line, "--brand": t.brand, "--brand-soft": t.soft };
  Object.keys(vars).forEach((k) => root.style.setProperty(k, vars[k]));
  const dark = ["graphite", "midnight", "forest"].indexOf(t.id) >= 0;
  root.style.setProperty("--ok", dark ? "#7fd39a" : "#15803d");
  root.style.setProperty("--ok-soft", dark ? "#1c3a27" : "#e8f5ec");
  root.style.setProperty("--danger", dark ? "#ff9b9b" : "#b91c1c");
  root.style.setProperty("--danger-soft", dark ? "#3a2020" : "#fdeaea");
  root.style.setProperty("--amber", dark ? "#f0c07a" : "#b45309");
  root.style.setProperty("--amber-soft", dark ? "#3a2d1a" : "#fdf3e3");
  const m = document.querySelector('meta[name="theme-color"]');
  if (m) m.setAttribute("content", t.brand);
  try { localStorage.setItem("sc_theme", t.id); } catch (e) {}
  S.theme = t.id;
  return t;
}

function toast(msg) {
  const t = $("#toast");
  if (!t) return;
  t.style.cssText = "position:fixed;left:0;right:0;top:calc(env(safe-area-inset-top) + 64px);bottom:auto;height:auto;z-index:60;display:flex;justify-content:center;align-items:flex-start;pointer-events:none";
  t.innerHTML = '<div style="background:#16211f;color:#fff;padding:10px 16px;border-radius:999px;font-size:.86rem;box-shadow:0 8px 24px rgba(0,0,0,.25);max-width:90%">' + esc(msg) + "</div>";
  clearTimeout(t._h);
  t._h = setTimeout(hideToast, 2000);
}

function hideToast() {
  const t = $("#toast");
  if (!t) return;
  clearTimeout(t._h);
  t.innerHTML = "";
  t.style.display = "none";
}

async function api(path, method, body) {
  const res = await fetch(API + path, {
    method: method || "GET",
    headers: Object.assign({ "content-type": "application/json" }, S.token ? { authorization: "Bearer " + S.token } : {}),
    body: body ? JSON.stringify(body) : undefined
  });
  let data = {};
  try { data = await res.json(); } catch (e) {}
  if (res.status === 401 && S.token) { logoutLocal(); throw new Error("انتهت الجلسة، سجّل دخول تاني"); }
  if (!res.ok) throw new Error(data.error || data.detail || "حصلت مشكلة (" + res.status + ")");
  return data;
}

function logoutLocal() {
  localStorage.removeItem("sc_token");
  S.token = ""; S.me = null; S.data = null; S.projects = []; S.pid = null;
}

async function loadData() {
  const d = await api("/api/data");
  S.me = d.profile; S.office = d.office; S.members = d.members || [];
  S.projects = d.projects || []; S.invite = d.invite || null;
}

/* ---------- الشجرة ---------- */
const ITEMS = TREE.items;
const PHASES = TREE.phases;
const byNo = {}; ITEMS.forEach((i) => (byNo[i.no] = i));
/* تفاصيل البنود (خطوات/أكواد/دفعات) بقت في ملف لوحده وبتتحمّل عند أول فتح لبند.
   الشاشة الأولى بتحتاج رقم البند واسمه ومرحلته بس، فمفيش داعي نستنى ١٤٠ كيلو قبل أول رسم. */
let detailLoaded = false, detailReq = null;
function applyDetail(mod) {
  const D = (mod && mod.default) || mod || {};
  ITEMS.forEach((it) => { const d = D[it.no]; if (d) Object.assign(it, d); });
  detailLoaded = true;
}
function loadDetail() {
  if (detailLoaded) return Promise.resolve();
  if (detailReq) return detailReq;
  detailReq = import("./data-detail.js")
    .then((m) => { applyDetail(m); })
    .catch((e) => { detailReq = null; throw e; });
  return detailReq;
}
function toggleItem(k) {
  if (S.open.has(k)) { S.open.delete(k); render(); return; }
  if (detailLoaded) { S.open.add(k); render(); return; }
  toast("بيحمّل تفاصيل البند…");
  loadDetail().then(() => { S.open.add(k); render(); })
    .catch(() => toast("مش عارف يحمّل تفاصيل البنود — جرّب تاني"));
}
function phaseItems(pn) { return ITEMS.filter((i) => i.phase.indexOf(String(pn) + " -") === 0); }
function stateOf(p, no) { return (p.states || []).find((s) => s.item_no === no) || null; }
function isDone(p, no) { const s = stateOf(p, no); return !!(s && s.done); }
function isInsp(p, no) { const s = stateOf(p, no); return !!(s && s.inspected); }
function projItemMap(p) { const m = {}; (p.items || []).forEach((r) => (m[r.item_no] = r)); return m; }
function depsOf(p, it) {
  const r = projItemMap(p)[it.no];
  if (r && r.deps !== null && r.deps !== undefined && r.deps !== "") return String(r.deps).split(",").filter(Boolean).map(Number);
  return it.deps || [];
}
function orderOf(p, it) { const r = projItemMap(p)[it.no]; return r && r.pos != null ? r.pos : it.no; }
function canSeeMoney() { return S.me.role === "owner" || !!S.me.show_money; }
function ready(p, it) { return depsOf(p, it).every((d) => isDone(p, d)); }
function progress(p) {
  let done = 0, insp = 0;
  ITEMS.forEach((i) => { if (isDone(p, i.no)) done++; if (isInsp(p, i.no)) insp++; });
  return { done, insp, total: ITEMS.length, pct: Math.round((done / ITEMS.length) * 100) };
}
function itemStatus(p, it) {
  if (isInsp(p, it.no)) return { k: "insp", label: "اتستلم", cls: "ok" };
  if (isDone(p, it.no)) return { k: "done", label: "اتنفذ — مستني استلام", cls: "warn" };
  if (ready(p, it)) return { k: "ready", label: "جاهز للتنفيذ", cls: "brand" };
  return { k: "wait", label: "مستني اللي قبله", cls: "" };
}
function overdue(p, it) {
  const s = stateOf(p, it.no);
  return !!(s && s.target_date && !s.done && s.target_date < today());
}

/* ---------- الرسم ---------- */
function render() {
  const app = $("#app");
  if (!S.token) { app.innerHTML = viewAuth(); bindAuth(); return; }
  if (!S.me) { app.innerHTML = '<div class="empty">لحظة…</div>'; return; }
  if (S.help) app.innerHTML = viewHelp();
  else if (S.tab === "brief") app.innerHTML = viewBrief();
  else if (S.tab === "me") app.innerHTML = viewAccount();
  else if (S.pid && S.editMode) app.innerHTML = viewItemSettings(S.pid);
  else if (S.pid) app.innerHTML = viewProject(S.pid);
  else app.innerHTML = viewSites();
  if (S.me.must_change) {
    app.insertAdjacentHTML(
      "afterbegin",
      '<div class="card" style="border-color:var(--amber); background:var(--amber-soft); margin-top:10px">' +
        '<div class="row"><div style="flex:1" class="small">كلمة السر اللي معاك مؤقتة — لازم تغيّرها دلوقتي.</div>' +
        '<button class="btn sm" data-act="changePassword">تغيير</button></div></div>'
    );
  }
  app.insertAdjacentHTML("beforeend", viewNav());
  hydratePhotos();
  bindApp();
}

function viewNav() {
  const t = S.pid ? "sites" : S.tab;
  const b = (k, ico, label) => `<button data-nav="${k}" class="${t === k ? "on" : ""}"><span class="ico">${ico}</span>${label}</button>`;
  return `<div class="nav"><div class="inner">${b("sites", "🏗️", "المواقع")}${b("brief", "☀️", "الموجز")}${b("me", "👤", "حسابي")}</div></div>`;
}

function viewAuth() {
  const mode = S.authMode || "login";
  return `<div class="app auth">
    <div class="brandmark">تشيك ليست الموقع</div>
    <div class="tag">شجرة البنود والاستلام — من استلام الأرض لتسليم المفتاح</div>
    <div class="card">
      <div class="tabs">
        <button data-auth="login" class="${mode === "login" ? "on" : ""}">تسجيل دخول</button>
        <button data-auth="signup" class="${mode === "signup" ? "on" : ""}">حساب جديد</button>
      </div>
      ${mode === "login" ? `
        <label class="field"><span>الإيميل</span><input class="input" id="email" type="email" inputmode="email" autocomplete="username"></label>
        <label class="field"><span>كلمة السر</span><input class="input" id="password" type="password" autocomplete="current-password"></label>
        <button class="btn primary block" id="goLogin">دخول</button>
        <button class="btn ghost block" id="goForgot" style="margin-top:8px">نسيت كلمة السر؟</button>
      ` : `
        <label class="field"><span>الاسم</span><input class="input" id="name" autocomplete="name"></label>
        <label class="field"><span>الإيميل</span><input class="input" id="email" type="email" inputmode="email" autocomplete="username"></label>
        <label class="field"><span>الموبايل (اختياري)</span><input class="input" id="phone" inputmode="tel"></label>
        <label class="field"><span>كلمة السر (١٠ حروف على الأقل)</span><input class="input" id="password" type="password" autocomplete="new-password"></label>
        <label class="field"><span>كود الدعوة (لو بتدخل مكتب موجود)</span><input class="input" id="invite" placeholder="مثال: A1B2C3-D4E5F6"></label>
        <label class="field"><span>اسم المكتب (لو أنت أول واحد)</span><input class="input" id="officeName" placeholder="اسم المكتب"></label>
        <div class="hint">لو معاك كود دعوة من صاحب المكتب، اكتبه وسيب اسم المكتب فاضي.</div>
        <button class="btn primary block" id="goSignup" style="margin-top:12px">إنشاء الحساب</button>
      `}
    </div>
  </div>`;
}

function viewSites() {
  const isOwner = S.me.role === "owner";
  const cards = S.projects.map((p) => {
    const pr = progress(p);
    const eng = S.members.find((m) => m.id === p.engineer_id);
    return `<div class="card tap" data-open="${p.id}">
      <div class="row"><div style="flex:1">
        <div style="font-weight:800">${esc(p.name)}</div>
        <div class="small muted">${esc(p.area || "بدون منطقة")}${eng ? " · م. " + esc(eng.name) : ""}</div>
        ${p.lat ? `<div class="tiny muted" style="margin-top:2px">📍 ${esc((p.place || (p.lat.toFixed(4) + ", " + p.lng.toFixed(4))).slice(0, 46))}</div>` : ""}
      </div><div style="text-align:end"><b>${pr.pct}%</b><div class="tiny muted">${pr.done}/${pr.total}</div></div></div>
      <div class="bar" style="margin-top:10px"><i style="width:${pr.pct}%"></i></div>
    </div>`;
  }).join("");
  return `<div class="top"><div class="row"><div style="flex:1">
      <h1>${esc(S.office ? S.office.name : "المواقع")}</h1>
      <div class="sub">${isOwner ? "صاحب المكتب — كل المواقع" : "مهندس موقع"} · ${S.projects.length} موقع</div>
    </div>${isOwner ? '<button class="btn sm primary" data-act="newProject">+ موقع</button>' : ""}</div></div>
    ${cards || '<div class="empty">مفيش مواقع لسه. ' + (isOwner ? "اضغط «+ موقع» تبدأ." : "استنى صاحب المكتب يضيفك على موقع.") + "</div>"}`;
}

function viewProject(pid) {
  const p = S.projects.find((x) => x.id === pid);
  if (!p) return '<div class="empty">الموقع مش موجود</div>';
  const pr = progress(p);
  const isOwner = S.me.role === "owner";
  const eng = S.members.find((m) => m.id === p.engineer_id);
  const seg = ["all", "ready", "done", "wait", "flag"].map((k) => {
    const lbl = { all: "الكل", ready: "جاهز للتنفيذ", done: "اتنفذ", wait: "مستني", flag: "يحتاج تأكيد" }[k];
    return `<button data-filter="${k}" class="${S.filter === k ? "on" : ""}">${lbl}</button>`;
  }).join("");

  const phases = PHASES.map((ph) => {
    const list = phaseItems(ph.n).slice().sort((a, b) => orderOf(p, a) - orderOf(p, b)).filter((it) => {
      if (S.filter === "ready") return !isDone(p, it.no) && ready(p, it);
      if (S.filter === "done") return isDone(p, it.no);
      if (S.filter === "wait") return !isDone(p, it.no) && !ready(p, it);
      if (S.filter === "flag") return it.needsConfirm;
      return true;
    });
    if (!list.length) return "";
    const doneCount = phaseItems(ph.n).filter((it) => isDone(p, it.no)).length;
    const openNow = S.open.has("ph:" + ph.n);
    return `<details class="phase" ${openNow ? "open" : ""} data-phase="${ph.n}">
      <summary><span class="pnum">${ph.n}</span>
        <span style="flex:1"><span class="ptitle">${esc(ph.name)}</span>
        <div class="pmeta">${doneCount}/${ph.count} بند · ${esc(ph.desc)}</div></span></summary>
      <div class="items">${list.map((it) => itemCard(p, it)).join("")}</div>
    </details>`;
  }).join("");

  return `<div class="top"><div class="row">
      <button class="btn sm ghost" data-act="back">→</button>
      <div style="flex:1"><h1>${esc(p.name)}</h1>
        <div class="sub">${esc(p.area || "")}${eng ? " · م. " + esc(eng.name) : ""} · ${pr.done}/${pr.total} بند (${pr.pct}%)</div></div>
      ${isOwner ? '<button class="btn sm" data-act="itemSettings">⚙ البنود</button><button class="btn sm" data-act="editProject">تعديل</button>' : ""}
    </div>
    ${p.lat ? `<a class="btn sm block" href="${mapsUrl(p)}" target="_blank" rel="noopener" style="margin-top:8px;text-decoration:none;display:block;text-align:center">📍 افتح في جوجل مابس${p.place ? " — " + esc(p.place.slice(0, 40)) : ""}</a>` : ""}
    </div>
    <div class="seg">${seg}</div>
    <div class="seg"><button data-ptab="items" class="on">البنود</button><button data-ptab="contractors">المقاولين</button></div>
    <div id="ptab-items">${phases || '<div class="empty">مفيش بنود في الفلتر ده</div>'}</div>
    <div id="ptab-contractors" hidden>${viewContractors(p)}</div>`;
}

function itemCard(p, it) {
  const st = stateOf(p, it.no) || {};
  const s = itemStatus(p, it);
  const open = S.open.has(p.id + ":" + it.no);
  const photos = (p.photos || []).filter((ph) => ph.item_no === it.no);
  const flags = [
    s.k === "ready" ? '<span class="chip brand">جاهز للتنفيذ</span>' : "",
    s.k === "done" ? '<span class="chip warn">اتنفذ — مستني استلام</span>' : "",
    s.k === "insp" ? '<span class="chip ok">اتستلم</span>' : "",
    overdue(p, it) ? '<span class="chip bad">متأخر</span>' : "",
    it.needsConfirm ? '<span class="chip warn">يحتاج تأكيد</span>' : ""
  ].join("");
  const kv = (t, v) => (v && v !== "—" ? `<div class="kv"><h4>${t}</h4><div class="v">${esc(v)}</div></div>` : "");
  const tableBlock = (title, rows, cols, note) => {
    if (!rows || !rows.length) return "";
    const head = `<tr>${cols.map((c) => `<th style="text-align:right;padding:6px 8px;font-size:.72rem;color:var(--muted);border-bottom:1px solid #e3e7ec;white-space:nowrap">${esc(c)}</th>`).join("")}</tr>`;
    const body = rows.map((r) => {
      const cells = [r.a, r.b, r.c];
      return `<tr>${cells.slice(0, cols.length).map((c, i) => `<td style="padding:7px 8px;border-bottom:1px solid #eef1f4;vertical-align:top;font-size:.82rem;line-height:1.5;${i === 0 ? "font-weight:700;" : ""}">${esc(String(c == null ? "" : c))}${i === 0 && r.tbc ? ' <b style="color:var(--amber)">†</b>' : ""}</td>`).join("")}</tr>`;
    }).join("");
    return `<div class="kv"><h4>${esc(title)}</h4>
      <div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse">${head}${body}</table></div>
      ${note ? `<div class="tiny muted" style="margin-top:6px">${esc(note)}</div>` : ""}</div>`;
  };
  return `<div class="item ${isDone(p, it.no) ? "done" : ""}" data-item="${it.no}">
    <div class="head" data-toggle="${it.no}">
      <span class="num">${it.no}</span>
      <span style="flex:1"><span class="name">${esc(it.ar)}</span>
        <div class="en">${esc(it.en)}</div>
        <div class="flags">${flags}</div></span>
      <span class="muted">${open ? "▲" : "▼"}</span>
    </div>
    ${open ? `<div class="body">
      ${(PHOTOS[it.no] || []).length ? `<div style="margin-bottom:14px">
        <div class="tiny muted" style="margin-bottom:6px">صور من الموقع</div>
        ${PHOTOS[it.no].map((ph) => `<figure style="margin:0 0 10px">
          <img src="${ph.src}" alt="${esc(ph.cap)}" style="width:100%;border-radius:14px;display:block">
          <figcaption class="tiny muted" style="margin-top:4px">${esc(ph.cap)} · ${esc(ph.credit)}</figcaption>
        </figure>`).join("")}
      </div>` : ""}
      ${VIDEO[it.no] ? `<div style="margin-bottom:12px">
        <video controls playsinline preload="metadata" src="${VIDEO[it.no]}" style="width:100%;border-radius:14px;background:#000;display:block"></video>
        <div class="tiny muted" style="margin-top:6px">شرح مصوّر للبند — دقيقة تقريبًا</div>
        ${(LINKS[it.no] || []).map((l) => `<a href="${l.u}" target="_blank" rel="noopener" class="tiny" style="display:block;margin-top:4px;color:var(--brand)">▶ ${esc(l.t)}</a>`).join("")}
      </div>` : ""}
      ${kv("اللي قبله", it.prev)}${kv("اللي بعده", it.nxt)}
      ${kv("خطوات التنفيذ", it.steps)}${kv("خطوات الاستلام", it.insp)}
      ${kv("أداة القياس", it.tools)}${kv("أخطاء شائعة", it.mistakes)}${kv("إشارات إن الشغل غلط", it.wrong)}
      ${kv("وحدة المحاسبة", it.unit)}${kv("الدفعة على إيه", it.pay)}${kv("اللي مش بيتحسب", it.notCounted)}
      ${kv("شرط الانتقال للبند اللي بعده", it.gate)}
      ${kv("الكود/المواصفة", it.code)}${kv("حالة الكود", it.codeStatus)}${kv("ملاحظة المصطلح", it.termNote)}
      ${tableBlock("أرقام الكود", it.refs, ["الكود", "المعلومة"], it.refsNote)}
      ${tableBlock(it.openNotesTitle, it.openNotes, ["البند", "الحالة"], it.openNotesSub)}
      ${tableBlock("قاموس المصطلحات", it.terms, ["المصطلح", "المعنى"])}
      <div style="margin:14px 0 6px;padding:10px 12px;border:1px solid var(--line);border-radius:12px;background:var(--card)">
        <div style="font-size:.82rem;font-weight:700">لو المشروع له مواصفة خاصة، فهي المقدَّمة على الكود.</div>
        <div class="tiny muted" style="margin-top:4px">الترتيب: المواصفة الخاصة ← كود ECP 203-2025 (حد أدنى) ← ممارسة الموقع من الفيديو.</div>
      </div>
      <div class="row" style="margin-bottom:6px"><button class="btn ghost" data-itemedit="${it.no}" style="padding:6px 12px;font-size:.78rem">✏️ تعديل البند</button></div>
      <div class="ctrl">
        <label class="toggle grow"><input type="checkbox" data-done="${it.no}" ${st.done ? "checked" : ""}><span>اتنفذ</span></label>
        <input class="input grow" type="text" inputmode="numeric" placeholder="يوم/شهر/سنة" data-date="done" data-no="${it.no}" value="${dmy(st.done_at)}" style="max-width:170px">
      </div>
      <div class="ctrl">
        <label class="toggle grow"><input type="checkbox" data-insp="${it.no}" ${st.inspected ? "checked" : ""}><span>اتستلم</span></label>
        <input class="input grow" type="text" inputmode="numeric" placeholder="يوم/شهر/سنة" data-date="insp" data-no="${it.no}" value="${dmy(st.inspected_at)}" style="max-width:170px">
      </div>
      <div class="ctrl">
        <label class="grow"><span class="tiny muted">التاريخ المستهدف</span>
          <input class="input" type="text" inputmode="numeric" placeholder="يوم/شهر/سنة" data-date="target" data-no="${it.no}" value="${dmy(st.target_date)}"></label>
      </div>
      <label class="field" style="margin-top:10px"><span>ملاحظات</span>
        <textarea class="input" data-notes="${it.no}" placeholder="أي ملاحظة على البند ده">${esc(st.notes || "")}</textarea></label>
      <div class="photos">
        ${photos.map((ph) => `<div class="ph"><img data-photoid="${ph.id}" alt=""><button data-delphoto="${ph.id}">×</button></div>`).join("")}
        <label class="addphoto">+ صورة<input type="file" accept="image/*" capture="environment" data-photoup="${it.no}" hidden></label>
      </div>
    </div>` : ""}
  </div>`;
}

function viewContractors(p) {
  const isOwner = S.me.role === "owner";
  const rows = (p.contractors || []).map((c) => {
    const rest = (c.agreed || 0) - (c.paid || 0);
    const it = byNo[c.item_no];
    return `<div class="card" style="margin-bottom:8px">
      <div class="row"><div style="flex:1"><b>${esc(c.name)}</b>
        <div class="small muted">${it ? "بند " + it.no + " · " + esc(it.ar) : esc(c.trade || "بدون بند")} · ${c.workers || 0} صنايعي</div></div>
        ${c.due ? '<span class="chip warn">مستحق</span>' : ""}</div>
      ${canSeeMoney() ? `<div class="row" style="margin-top:8px; gap:14px">
        <div class="small">المتفق: <b>${(c.agreed || 0).toLocaleString("ar-EG")}</b></div>
        <div class="small">المدفوع: <b>${(c.paid || 0).toLocaleString("ar-EG")}</b></div>
        <div class="small">المتبقي: <b>${rest.toLocaleString("ar-EG")}</b></div>
      </div>` : '<div class="tiny muted" style="margin-top:6px">الفلوس مش ظاهرة لك — صاحب المكتب يفعّلها.</div>'}
      ${isOwner ? `<div class="ctrl"><button class="btn sm" data-act="payContractor" data-id="${c.id}">تسجيل دفعة</button>
        <button class="btn sm ghost" data-act="toggleDue" data-id="${c.id}" data-due="${c.due ? 1 : 0}">${c.due ? "شيل علامة مستحق" : "علّم مستحق"}</button></div>` : ""}
    </div>`;
  }).join("");
  return `${isOwner ? '<button class="btn block primary" data-act="newContractor" style="margin-bottom:10px">+ مقاول</button>' : ""}
    ${rows || '<div class="empty">مفيش مقاولين مسجلين على الموقع ده.</div>'}`;
}

function viewBrief() {
  const todayStr = today();
  const blocks = S.projects.map((p) => {
    const pr = progress(p);
    let readyList = [], waitInsp = [], late = [], todayList = [];
    ITEMS.forEach((it) => {
      const s = stateOf(p, it.no) || {};
      if (!s.done && ready(p, it)) readyList.push(it);
      if (s.done && !s.inspected) waitInsp.push(it);
      if (s.target_date === todayStr && !s.done) todayList.push(it);
      if (s.target_date && s.target_date < todayStr && !s.done) late.push(it);
    });
    const li = (arr) => arr.length ? `<ul class="list">${arr.slice(0, 8).map((i) => `<li><span class="n">${i.no}</span><span>${esc(i.ar)}</span></li>`).join("")}</ul>` + (arr.length > 8 ? `<div class="tiny muted">+${arr.length - 8} كمان</div>` : "") : '<div class="small muted" style="margin-top:6px">مفيش</div>';
    return `<div class="card">
      <div class="row"><div style="flex:1"><b>${esc(p.name)}</b><div class="small muted">${esc(p.area || "")}</div></div>
        <b>${pr.pct}%</b></div>
      <div class="bar" style="margin-top:8px"><i style="width:${pr.pct}%"></i></div>
      <div class="stat">
        <div class="s"><b>${todayList.length}</b><span>بنود النهاردة</span></div>
        <div class="s"><b>${readyList.length}</b><span>جاهزة للتنفيذ</span></div>
        <div class="s"><b>${waitInsp.length}</b><span>مستنية استلام</span></div>
        <div class="s"><b>${late.length}</b><span>متأخرة</span></div>
      </div>
      <div class="kv"><h4>بنود النهاردة</h4>${li(todayList)}</div>
      <div class="kv"><h4>مستنية استلام</h4>${li(waitInsp)}</div>
      <div class="kv"><h4>متأخرة</h4>${li(late)}</div>
      <div class="kv"><h4>جاهزة للتنفيذ (اللي قبله خلص)</h4>${li(readyList)}</div>
    </div>`;
  }).join("");
  return `<div class="top"><h1>الموجز الصباحي</h1><div class="sub">${new Date().toLocaleDateString("ar-EG", { weekday: "long", day: "numeric", month: "long" })}</div></div>
    ${blocks || '<div class="empty">مفيش مواقع.</div>'}`;
}

function viewAccount() {
  const isOwner = S.me.role === "owner";
  const mem = S.members.map((m) => `<li><span class="n">${m.role === "owner" ? "★" : "•"}</span>
    <span style="flex:1">${esc(m.name)}<div class="tiny muted">${esc(m.email)} · ${m.role === "owner" ? "صاحب المكتب" : "مهندس"}</div></span>
    ${m.role !== "owner" ? `<span style="display:flex;flex-direction:column;gap:4px;align-items:flex-end">
      <label class="toggle" style="padding:4px 8px"><input type="checkbox" data-money="${m.id}" ${m.show_money ? "checked" : ""}><span class="tiny">فلوس المقاولين</span></label>
      <button class="btn sm" data-reset="${m.id}">كلمة سر جديدة</button></span>` : ""}</li>`).join("");
  return `<div class="top"><h1>حسابي</h1><div class="sub">${esc(S.office ? S.office.name : "")}</div></div>
    <div class="card">
      <div class="row"><div style="flex:1"><b>${esc(S.me.name)}</b>
        <div class="small muted">${esc(S.me.email)}</div></div>
        <span class="chip brand">${isOwner ? "صاحب المكتب" : "مهندس موقع"}</span></div>
    </div>
    ${isOwner ? `<div class="card">
      <b>الدعوات</b>
      <div class="small muted" style="margin-top:4px">ابعت الكود ده للمهندس يسجل بيه وينضم للمكتب.</div>
      <div class="row" style="margin-top:10px">
        <input class="input" id="inviteCode" readonly value="${esc(S.invite ? S.invite.code : "—")}">
        <button class="btn sm primary" data-act="newInvite">كود جديد</button>
      </div>
      <div class="hint">${S.invite ? "صالح لحد " + new Date(S.invite.expires_at).toLocaleDateString("ar-EG") : "اعمل كود جديد"}</div>
    </div>
    <div class="card"><b>أعضاء المكتب</b><ul class="list">${mem || '<li class="muted small">مفيش</li>'}</ul></div>` : ""}
    <div class="card"><b>مساعدة</b>
      <div class="small muted" style="margin-top:4px">إزاي التطبيق بيشتغل + أسئلة شائعة (على حسب دورك).</div>
      <button class="btn block" data-act="openHelp" style="margin-top:10px">افتح المساعدة</button>
    </div>
    <div class="card"><b>كلمة السر</b>
      <div class="small muted" style="margin-top:4px">تغييرها محتاج كلمة السر القديمة.</div>
      <button class="btn block" data-act="changePassword" style="margin-top:10px">تغيير كلمة السر</button>
    </div>
    <div class="card"><b>الثيم</b>
      <div class="small muted" style="margin-top:4px">بيتحفظ مع حسابك، مش على الجهاز.</div>
      <div class="swatches">
        ${THEMES.map((t) => `<button class="swatch ${S.theme === t.id ? "on" : ""}" data-themepick="${t.id}">
          <span class="dots"><i style="background:${t.bg}"></i><i style="background:${t.card}"></i><i style="background:${t.brand}"></i></span>
          <span>${esc(t.name)}</span></button>`).join("")}
      </div>
    </div>
    <div class="card"><b>الأجهزة الدخلة</b>
      <div class="small muted" style="margin-top:4px">الجلسة بتقفل لوحدها بعد ${S.sessionDays || 30} يوم. أقصى عدد أجهزة ١٠ — أقدم جلسة بتتقفل لوحدها.</div>
      <div id="devList" style="margin-top:8px">${sessionsList()}</div>
      <button class="btn block" data-act="loadSessions" style="margin-top:10px">${S.sessions ? "حدّث القايمة" : "اعرض الأجهزة"}</button>
      ${S.sessions && S.sessions.filter((x) => !x.current).length ? '<button class="btn block danger" data-act="killAllSessions" style="margin-top:6px">اقفل كل الأجهزة التانية</button>' : ""}
    </div>
    <button class="btn block danger" data-act="logout" style="margin-top:6px">خروج</button>
    <button class="btn block" data-act="logoutAll" style="margin-top:6px">خروج من كل الأجهزة</button>
    <div class="tiny muted center" style="margin:16px 0 24px">تشيك ليست الموقع — نسخة أولى</div>`;
}

function sessionsList() {
  if (!S.sessions) return '<div class="small muted">لسه ما اتحمّلتش.</div>';
  if (!S.sessions.length) return '<div class="small muted">مفيش جلسات.</div>';
  return S.sessions.map((x) => `<div class="row" style="align-items:center;gap:8px;padding:8px 0;border-top:1px solid rgba(0,0,0,.08)">
    <div style="flex:1"><div class="small">${esc(x.device)}${x.current ? ' <span class="chip brand">الجهاز ده</span>' : ""}</div>
    <div class="tiny muted">${esc(fmtWhen(x.when))} · ${esc(x.ip)}</div></div>
    ${x.current ? "" : `<button class="btn sm" onclick="__killSession('${esc(x.id)}')">اقفل</button>`}</div>`).join("");
}
function fmtWhen(v) {
  try {
    const d = new Date(v);
    return d.toLocaleString("ar-EG", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  } catch (e) { return String(v || ""); }
}
window.__killSession = async (id) => {
  try { await api("/api/sessions/" + encodeURIComponent(id), "DELETE", {}); toast("الجلسة اتقفلت"); await loadSessions(); }
  catch (e) { toast(e.message); }
};
async function loadSessions() {
  try { const d = await api("/api/sessions", "GET"); S.sessions = d.sessions || []; S.sessionDays = d.days || 30; render(); }
  catch (e) { toast(e.message); }
}


/* فيديوهات البنود — التجربة الأولى على بندين */
const VIDEO = {
  30: "wb-item30.mp4",
  32: "sl-item32.mp4"
};
const PHOTOS = {
  30: [
    { src: "photo-column-forms.jpg", cap: "شدة عمود معدنية", credit: "CC BY 2.0 — flickr" }
  ],
  32: [
    { src: "photo-ribbed-slab.jpg", cap: "بلاطة هوردي: بلوكات وحديد الفرش", credit: "CC BY-SA 4.0 — Wikimedia Commons / Arasasg" }
  ]
};
const LINKS = {
  30: [
    { t: "تصفية لوحة المحاور والأعمدة (عربي)", u: "https://www.youtube.com/watch?v=w31dGmGdGas" },
    { t: "فحص نجارة العمود ورأسيتِه (إنجليزي)", u: "https://www.youtube.com/watch?v=DO6qCbPPdI4" }
  ],
  32: [
    { t: "استلام الشدة الخشبية لنجارة السقف (عربي)", u: "https://www.youtube.com/watch?v=rWGxp9dMfMo" },
    { t: "قائمة استلام العناصر الخرسانية (عربي)", u: "https://www.youtube.com/playlist?list=PLnTnq0i2kOvl1sjwr41yAmIt2P1X3SpOp" }
  ]
};

/* ---------- إعدادات ترتيب البنود ---------- */
function editState(p) {
  if (!S.edit || S.edit.pid !== p.id) {
    const order = ITEMS.slice().sort((a, b) => orderOf(p, a) - orderOf(p, b)).map((i) => i.no);
    const deps = {};
    ITEMS.forEach((i) => (deps[i.no] = depsOf(p, i).slice()));
    S.edit = { pid: p.id, order: order, deps: deps };
  }
  return S.edit;
}

function viewItemSettings(pid) {
  const p = S.projects.find((x) => x.id === pid);
  if (!p) return '<div class="empty">الموقع مش موجود</div>';
  const e = editState(p);
  const rows = e.order.map((no, idx) => {
    const it = byNo[no];
    const d = e.deps[no] || [];
    return `<div class="item" style="margin-bottom:6px">
      <div class="head" style="cursor:default">
        <span class="num">${idx + 1}</span>
        <span style="flex:1"><span class="name">${esc(it.ar)}</span>
          <div class="en">اللي قبله: ${d.length ? d.join(", ") : "—"}</div></span>
        <span style="display:flex;gap:4px;align-items:center">
          <button class="btn sm" data-move="${no}" data-dir="-1">↑</button>
          <button class="btn sm" data-move="${no}" data-dir="1">↓</button>
          <button class="btn sm" data-depedit="${no}">اللي قبله</button>
        </span>
      </div>
    </div>`;
  }).join("");
  return `<div class="top"><div class="row">
      <button class="btn sm ghost" data-act="backToProject">→</button>
      <div style="flex:1"><h1>ترتيب البنود</h1>
        <div class="sub">${esc(p.name)} · الترتيب والوصلات بيتحفظوا للموقع ده لوحده</div></div>
    </div></div>
    <div class="row" style="margin-bottom:10px; gap:8px">
      <button class="btn primary" style="flex:1" data-act="saveItems">حفظ</button>
      <button class="btn" data-act="resetItems">رجّع الافتراضي</button>
    </div>
    <div class="hint" style="margin-bottom:10px">الترتيب والوصلات بيأثروا على «جاهز للتنفيذ» في الموجز.</div>
    ${rows}`;
}

function depSheet(p, no) {
  const e = editState(p);
  const cur = new Set(e.deps[no] || []);
  const rows = ITEMS.map((it) => `<label class="toggle" style="margin-bottom:4px">
      <input type="checkbox" data-dep="${it.no}" ${cur.has(it.no) ? "checked" : ""}>
      <span class="small">${it.no}. ${esc(it.ar)}</span>
    </label>`).join("");
  const m = sheet(`<h3>اللي قبله — ${esc(byNo[no].ar)}</h3>
    <div class="hint" style="margin:6px 0 10px">اختار البنود اللي لازم تخلص قبل البند ده.</div>
    <input class="input" id="depSearch" placeholder="دوّر على بند…" style="margin-bottom:8px">
    <div style="max-height:50vh; overflow:auto" id="depList">${rows}</div>
    <div class="row" style="margin-top:10px"><button class="btn ghost" id="depCancel">إلغاء</button><button class="btn primary" style="flex:1" id="depSave">تم</button></div>`);
  $("#depSearch", m).oninput = (ev) => {
    const q = ev.target.value.trim();
    $$("#depList label", m).forEach((l) => (l.style.display = !q || l.innerText.indexOf(q) >= 0 ? "" : "none"));
  };
  $("#depCancel", m).onclick = () => m.remove();
  $("#depSave", m).onclick = () => {
    e.deps[no] = $$("#depList input[data-dep]", m).filter((c) => c.checked).map((c) => +c.dataset.dep);
    m.remove();
    render();
  };
}

/* ---------- المساعدة ---------- */
function helpBlock(title, steps) {
  return `<details class="phase"><summary><span class="pnum">؟</span>
      <span style="flex:1"><span class="ptitle">${esc(title)}</span></span></summary>
      <div class="items"><ol class="list" style="padding-inline-start:18px">${steps.map((x) => `<li style="border:0;padding:3px 0">${esc(x)}</li>`).join("")}</ol></div>
    </details>`;
}

function viewHelp() {
  const isOwner = S.me.role === "owner";
  const ownerBlocks = [
    ["إزاي تضيف موقع جديد", ["روح تاب «المواقع» واضغط «+ موقع».", "اكتب اسم الموقع (مثال: فيلا التجمع — عميل فلان).", "اختار المنطقة من القايمة.", "اختار المهندس المسؤول (أو سيبها فاضية وحددها بعدين).", "اضغط «حفظ» — الموقع بيظهر فورًا في القايمة."]],
    ["إزاي تعيّن مهندس على موقع", ["افتح الموقع.", "اضغط «تعديل» فوق.", "اختار «المهندس المسؤول» من القايمة.", "حفظ."]],
    ["إزاي تضيف مهندس للمكتب", ["روح «حسابي» → «الدعوات» → «كود جديد».", "ابعت الكود للمهندس (واتساب أو رسالة).", "المهندس يعمل «حساب جديد» ويكتب الكود في خانة «كود الدعوة».", "بعد كده بيظهر في «أعضاء المكتب»."]],
    ["إزاي تفتح أو تقفل فلوس المقاولين للمهندس", ["روح «حسابي» → «أعضاء المكتب».", "جنب اسم المهندس فيه مفتاح «فلوس المقاولين».", "مقفول = المهندس يشوف المقاول والبند وعدد الصنايعية بس من غير أي أرقام فلوس."]],
    ["إزاي تعدّل ترتيب البنود و«اللي قبله»", ["افتح الموقع واضغط «⚙ البنود».", "غيّر الترتيب بالأسهم ↑ ↓.", "أو اضغط «اللي قبله» واختار البنود اللي لازم تخلص قبل البند ده.", "اضغط «حفظ» — التغيير بيتحفظ للموقع ده لوحده."]],
    ["إزاي تشوف الموجز الصباحي", ["تاب «الموجز».", "لكل موقع ٤ أرقام: بنود النهاردة، جاهزة للتنفيذ، مستنية استلام، متأخرة.", "الأرقام بتتحسب من اللي انت والمهندس مسجلينه."]],
    ["إزاي تحاسب مقاول", ["افتح الموقع → تاب «المقاولين» → «+ مقاول».", "اكتب الاسم والبند وعدد الصنايعية والمتفق عليه.", "لما تدفع اضغط «تسجيل دفعة» واكتب المبلغ — المتبقي بيتحسب لوحده.", "«علّم مستحق» للتنبيه إن عليه فلوس."]],
    ["إزاي تعمل كلمة سر جديدة لمهندس", ["«حسابي» → «أعضاء المكتب» → «كلمة سر جديدة».", "هيطلعلك كلمة سر مؤقتة ابعتھا للمهندس.", "المهندس هيتطلب منه يغيّرها أول ما يدخل."]]
  ];
  const engBlocks = [
    ["إزاي تدخل التطبيق", ["صاحب المكتب هيبعتلك كود دعوة.", "اضغط «حساب جديد» واكتب اسمك وإيميلك وكلمة السر والكود.", "بعد كده ادخل عادي بالإيميل وكلمة السر."]],
    ["إزاي تفتح مواقعك", ["تاب «المواقع» فيه المواقع اللي انت مسؤول عنها بس.", "اضغط على الموقع تشوف مراحله وبنوده."]],
    ["إزاي تسجل اتنفذ واتستلم", ["افتح المرحلة واضغط على البند.", "علّم «اتنفذ» — التاريخ بيتسجل لوحده وتقدر تغيّره.", "لما الاستشاري يستلم، علّم «اتستلم» وسجل تاريخه.", "«التاريخ المستهدف» اختياري — بيفيدك في الموجز."]],
    ["إزاي ترفع صور", ["جوه البند اضغط «+ صورة».", "اختار الكاميرا أو من الجهاز.", "الصورة بتتصغر لوحدها قبل الرفع."]],
    ["إزاي تعرف اللي ناقص", ["تاب «الموجز» بيوريك لكل موقع: جاهز للتنفيذ، مستني استلام، ومتأخر.", "البند بيبقى «جاهز للتنفيذ» لما اللي قبله يخلص."]],
    ["امتى تطلب استلام", ["لما تخلص البند وتصوره.", "سجّل «اتنفذ» + التاريخ + الصور، وسيبه «مستني استلام» لحد ما الاستشاري يوافق.", "لو الاستشاري رفض، اكتب الملاحظة في خانة الملاحظات."]]
  ];
  const appBlocks = [
    ["إدارة الحساب", ["«حسابي» → «كلمة السر» لتغييرها (محتاج القديمة).", "لو نسيتها: من شاشة الدخول «نسيت كلمة السر؟» + كود من أكواد الاسترجاع اللي خدتها وقت التسجيل."]],
    ["الثيمات", ["«حسابي» → «الثيم» — ١٠ ثيمات.", "الثيم بيتحفظ مع الحساب، يعني هتلاقيه على أي جهاز تدخل منه."]],
    ["حدود النسخة المجانية", ["الاستضافة والداتابيز على Cloudflare بطبقة مجانية: ١٠٠ ألف طلب في اليوم و٥٠٠ ميجا داتا.", "الصور بتتصغر تلقائيًا قبل الرفع (حوالي ٢٠٠-٦٠٠ كيلو للصورة) — يعني في حدود ١٠٠٠-٢٠٠٠ صورة.", "لو الاستخدام كبر، بننقل الصور لمساحة منفصلة."]],
    ["الاحتياطي", ["البيانات على Cloudflare D1 وفيها استرجاع لأي لحظة في آخر ٧ أيام.", "كود التطبيق محفوظ على GitHub، والنسخة القديمة من الموقع شغالة كنسخة احتياطية."]],
    ["إثبات التطبيق على الموبايل", ["آيفون (Safari): زرار المشاركة → «إضافة إلى الشاشة الرئيسية».", "أندرويد (Chrome): قائمة ⋮ → «تثبيت التطبيق»."]]
  ];
  const faq = [
    ["نسيت كلمة السر؟", ["معاك أكواد الاسترجاع؟ من شاشة الدخول «نسيت كلمة السر؟» واكتب كود.", "مهندس ومعندوش كود؟ صاحب المكتب يعمله «كلمة سر جديدة» من «حسابي»."]],
    ["ليه البند مش بيتفتح للتنفيذ؟", ["لأن البنود اللي قبله لسه ما خلصتش. صاحب المكتب يقدر يعدّل «اللي قبله» من ⚙ البنود."]],
    ["ليه مش شايف فلوس المقاولين؟", ["صاحب المكتب مقفّلها لك. المفتاح في «حسابي» → «أعضاء المكتب»."]],
    ["الصورة مش عايزة تترفع؟", ["اتأكد من النت، وجرب تصور تاني — التطبيق بيصغر الصورة لوحده.", "لو لسه، اقفل الصفحة وافتحها تاني."]],
    ["مين بيشوف إيه؟", ["صاحب المكتب: كل المواقع وكل المهندسين والفلوس.", "المهندس: مواقعه هو بس، ومن غير فلوس إلا لو صاحب المكتب فعّلها."]]
  ];
  const blocks = (isOwner ? ownerBlocks : engBlocks).map((b) => helpBlock(b[0], b[1])).join("");
  const appSec = isOwner ? `<div class="kv" style="margin:16px 0 6px"><h4 style="font-size:.95rem">صاحب التطبيق</h4></div>` + appBlocks.map((b) => helpBlock(b[0], b[1])).join("") : "";
  const faqSec = `<div class="kv" style="margin:16px 0 6px"><h4 style="font-size:.95rem">أسئلة شائعة</h4></div>` + faq.map((b) => helpBlock(b[0], b[1])).join("");
  return `<div class="top"><div class="row">
      <button class="btn sm ghost" data-act="closeHelp">→</button>
      <div style="flex:1"><h1>إزاي التطبيق بيشتغل</h1>
        <div class="sub">${isOwner ? "صاحب المكتب" : "مهندس موقع"} · دليل مختصر</div></div>
    </div></div>
    ${blocks}${appSec}${faqSec}
    <div class="tiny muted center" style="margin:16px 0 24px">لو حاجة مش واضحة، اسأل وهنضيفها هنا.</div>`;
}

/* ---------- كلمة السر ---------- */
function changePasswordSheet() {
  const m = sheet(`<h3>تغيير كلمة السر</h3>
    <label class="field" style="margin-top:10px"><span>كلمة السر القديمة</span><input class="input" id="cpOld" type="password" autocomplete="current-password"></label>
    <label class="field"><span>الجديدة (١٠ حروف على الأقل)</span><input class="input" id="cpNew" type="password" autocomplete="new-password"></label>
    <div class="row"><button class="btn ghost" id="cpCancel">إلغاء</button><button class="btn primary" style="flex:1" id="cpGo">حفظ</button></div>`);
  $("#cpCancel", m).onclick = () => m.remove();
  $("#cpGo", m).onclick = async () => {
    try {
      await api("/api/password", "POST", { oldPassword: $("#cpOld", m).value, newPassword: $("#cpNew", m).value });
      S.me.must_change = 0;
      m.remove(); render(); toast("كلمة السر اتغيرت");
    } catch (e) { toast(e.message); }
  };
}

function recoverySheet() {
  const m = sheet(`<h3>نسيت كلمة السر</h3>
    <div class="hint" style="margin:6px 0 12px">اكتب إيميلك وكود من أكواد الاسترجاع اللي خدتها وقت التسجيل، وكلمة سر جديدة.</div>
    <label class="field"><span>الإيميل</span><input class="input" id="rcEmail" type="email" autocomplete="username"></label>
    <label class="field"><span>كود الاسترجاع</span><input class="input" id="rcCode" placeholder="ABCD-EFGH"></label>
    <label class="field"><span>كلمة السر الجديدة</span><input class="input" id="rcPw" type="password" autocomplete="new-password"></label>
    <div class="row"><button class="btn ghost" id="rcCancel">إلغاء</button><button class="btn primary" style="flex:1" id="rcGo">تغيير</button></div>`);
  $("#rcCancel", m).onclick = () => m.remove();
  $("#rcGo", m).onclick = async () => {
    try {
      await api("/api/recover", "POST", {
        email: $("#rcEmail", m).value.trim(), code: $("#rcCode", m).value.trim(), newPassword: $("#rcPw", m).value
      });
      m.remove(); toast("اتغيرت — سجّل دخول");
    } catch (e) { toast(e.message); }
  };
}

function showRecoveryCodes(codes) {
  const m = sheet(`<h3>أكواد الاسترجاع</h3>
    <div class="hint" style="margin:6px 0 10px">دي المرة الوحيدة اللي هتشوفها. صوّرها أو اكتبها في مكان آمن — بيها تسترجع كلمة السر لو نسيتها (مفيش إيميل بنبعت عليه).</div>
    <div class="card" style="font-family:monospace; font-size:1rem; line-height:1.9; text-align:center">${codes.map((c) => esc(c)).join("<br>")}</div>
    <button class="btn primary block" id="rcOk">حفظتها</button>`);
  $("#rcOk", m).onclick = () => m.remove();
}

async function resetMember(id) {
  if (!confirm("هيتعمل كلمة سر مؤقتة للمهندس ده، وكل جلساته هتتقفل. نكمل؟")) return;
  try {
    const d = await api("/api/members/" + id + "/reset", "POST", {});
    const m = sheet(`<h3>كلمة سر مؤقتة</h3>
      <div class="hint" style="margin:8px 0">ابعت الرقم ده للمهندس. هيتطلب منه يغيّرها أول ما يدخل.</div>
      <div class="card center" style="font-size:1.5rem; font-weight:800; letter-spacing:3px">${esc(d.tempPassword)}</div>
      <button class="btn primary block" id="tpOk">تم</button>`);
    $("#tpOk", m).onclick = () => m.remove();
  } catch (e) { toast(e.message); }
}

/* ---------- الأحداث ---------- */
function bindAuth() {
  $$("[data-auth]").forEach((b) => b.onclick = () => { S.authMode = b.dataset.auth; render(); });
  const fg = $("#goForgot");
  if (fg) fg.onclick = () => recoverySheet();
  const g = $("#goLogin");
  if (g) g.onclick = async () => {
    try {
      g.disabled = true;
      const d = await api("/api/login", "POST", { email: $("#email").value.trim(), password: $("#password").value });
      S.token = d.token; localStorage.setItem("sc_token", d.token);
      S.me = d.profile; await loadData(); S.tab = "sites"; render();
    } catch (e) { toast(e.message); g.disabled = false; }
  };
  const s = $("#goSignup");
  if (s) s.onclick = async () => {
    try {
      s.disabled = true;
      const body = {
        name: $("#name").value.trim(), email: $("#email").value.trim(),
        phone: $("#phone").value.trim(), password: $("#password").value,
        invite: $("#invite").value.trim(), officeName: $("#officeName").value.trim()
      };
      const d = await api("/api/signup", "POST", body);
      S.token = d.token; localStorage.setItem("sc_token", d.token);
      S.me = d.profile; await loadData(); S.tab = "sites"; render();
      if (d.recovery && d.recovery.length) showRecoveryCodes(d.recovery);
    } catch (e) { toast(e.message); s.disabled = false; }
  };
}

/* ---------- اللوكيشن ---------- */
const CAIRO = [30.0444, 31.2357];
let _leafletP = null;
function loadLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  if (_leafletP) return _leafletP;
  _leafletP = new Promise((res, rej) => {
    const css = document.createElement("link");
    css.rel = "stylesheet"; css.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
    document.head.appendChild(css);
    const sc = document.createElement("script");
    sc.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
    sc.onload = () => res(window.L);
    sc.onerror = () => { _leafletP = null; rej(new Error("الخريطة مش راضية تفتح، جرب تاني")); };
    document.head.appendChild(sc);
  });
  return _leafletP;
}

async function reverseName(lat, lng) {
  try {
    const r = await fetch("https://nominatim.openstreetmap.org/reverse?format=jsonv2&accept-language=ar&lat=" + lat + "&lon=" + lng, { headers: { accept: "application/json" } });
    const d = await r.json();
    if (d && d.name) return String(d.name).slice(0, 60);
    const dn = (d && d.display_name) || "";
    return dn.split(",").slice(0, 2).join("، ").trim().slice(0, 60);
  } catch (e) { return ""; }
}

function grabGps(cb) {
  if (!navigator.geolocation) { toast("الموبايل مش بيدعم تحديد الموقع"); return; }
  toast("بجيب موقعك…");
  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      const lat = pos.coords.latitude, lng = pos.coords.longitude;
      cb({ lat, lng, place: await reverseName(lat, lng) });
    },
    () => toast("مش عارف أجيب موقعك، اسمح باللوكيشن للتطبيق"),
    { enableHighAccuracy: true, timeout: 12000 }
  );
}

async function openMapPicker(cur, cb) {
  const m = sheet(`<h3>لوكيشن الموقع</h3>
    <p class="small muted" style="margin:8px 0">دوس على الخريطة عند مكان الموقع بالظبط، أو استخدم موقعك الحالي وانت واقف في الموقع.</p>
    <div id="mapBox" style="height:300px;border-radius:14px;overflow:hidden;border:1px solid var(--line);background:#e9eeec"></div>
    <div class="row" style="margin-top:10px"><button class="btn ghost" id="mapGps">📍 موقعي الحالي</button><button class="btn primary" style="flex:1" id="mapOk">استخدم النقطة</button></div>
    <button class="btn ghost" id="mapCancel" style="margin-top:8px;width:100%">إلغاء</button>`);
  $("#mapCancel", m).onclick = () => m.remove();
  let picked = cur && cur.lat ? { lat: cur.lat, lng: cur.lng } : null;
  const info = () => { $("#mapOk", m).textContent = picked ? "احفظ النقطة" : "دوس على الخريطة الأول"; };
  info();
  try {
    const L = await loadLeaflet();
    const start = picked ? [picked.lat, picked.lng] : CAIRO;
    const map = L.map($("#mapBox", m), { zoomControl: true }).setView(start, picked ? 16 : 11);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" }).addTo(map);
    let mk = null;
    if (picked) mk = L.marker(start).addTo(map);
    map.on("click", (e) => {
      picked = { lat: e.latlng.lat, lng: e.latlng.lng };
      if (mk) mk.setLatLng(e.latlng); else mk = L.marker(e.latlng).addTo(map);
      info();
    });
    setTimeout(() => map.invalidateSize(), 200);
  } catch (e) { toast(e.message || "الخريطة مش متاحة"); }
  $("#mapGps", m).onclick = () => grabGps((g) => { picked = { lat: g.lat, lng: g.lng }; info(); toast("اتحدد موقعك — دوس احفظ النقطة"); });
  $("#mapOk", m).onclick = async () => {
    if (!picked) { toast("دوس على الخريطة الأول"); return; }
    const place = await reverseName(picked.lat, picked.lng);
    m.remove();
    cb({ lat: picked.lat, lng: picked.lng, place });
  };
}

function mapsUrl(p) {
  return "https://www.google.com/maps/dir/?api=1&destination=" + p.lat + "," + p.lng;
}

function openItemEdit(p, no) {
  const it = byNo[no]; const st = stateOf(p, no) || {};
  const m = sheet(`<h3>تعديل البند ${no} — ${esc(it.ar)}</h3>
    <div class="row" style="margin-top:12px;gap:12px">
      <label class="toggle grow"><input type="checkbox" id="ieDone" ${st.done ? "checked" : ""}><span>اتنفذ</span></label>
      <input class="input" type="text" inputmode="numeric" placeholder="يوم/شهر/سنة" id="ieDoneAt" value="${dmy(st.done_at)}" style="max-width:150px">
    </div>
    <div class="row" style="margin-top:8px;gap:12px">
      <label class="toggle grow"><input type="checkbox" id="ieInsp" ${st.inspected ? "checked" : ""}><span>اتستلم</span></label>
      <input class="input" type="text" inputmode="numeric" placeholder="يوم/شهر/سنة" id="ieInspAt" value="${dmy(st.inspected_at)}" style="max-width:150px">
    </div>
    <label class="field" style="margin-top:10px"><span>التاريخ المستهدف</span>
      <input class="input" type="text" inputmode="numeric" placeholder="يوم/شهر/سنة" id="ieTarget" value="${dmy(st.target_date)}"></label>
    <label class="field"><span>ملاحظات</span>
      <textarea class="input" id="ieNotes" rows="4">${esc(st.notes || "")}</textarea></label>
    <div class="row"><button class="btn ghost" id="ieCancel">إلغاء</button><button class="btn primary" style="flex:1" id="ieSave">حفظ</button></div>
    <button class="btn ghost" id="ieClear" style="margin-top:10px;width:100%;color:var(--danger);border-color:var(--danger)">مسح بيانات البند</button>`);
  $("#ieCancel", m).onclick = () => m.remove();
  const grab = () => ({
    done: $("#ieDone", m).checked, doneAt: isoFromDmy($("#ieDoneAt", m).value),
    inspected: $("#ieInsp", m).checked, inspectedAt: isoFromDmy($("#ieInspAt", m).value),
    targetDate: isoFromDmy($("#ieTarget", m).value), notes: $("#ieNotes", m).value
  });
  $("#ieSave", m).onclick = async () => {
    const bad = [["#ieDoneAt", $("#ieDoneAt", m).value], ["#ieInspAt", $("#ieInspAt", m).value], ["#ieTarget", $("#ieTarget", m).value]]
      .some(([sel, v]) => v.trim() && !isoFromDmy(v));
    if (bad) { toast("التاريخ بالشكل يوم/شهر/سنة"); return; }
    try { await api("/api/state", "POST", { projectId: p.id, itemNo: no, patch: grab() }); m.remove(); await loadData(); render(); toast("اتحفظ"); }
    catch (e) { toast(e.message); }
  };
  $("#ieClear", m).onclick = async () => {
    try {
      await api("/api/state", "POST", { projectId: p.id, itemNo: no, patch: { done: false, inspected: false, targetDate: null, notes: "" } });
      m.remove(); await loadData(); render(); toast("اتمسح");
    } catch (e) { toast(e.message); }
  };
}

function confirmDeleteProject(p, m) {
  const used = (p.states || []).filter((x) => x.done || x.inspected || x.done_at || x.inspected_at || x.target_date || (x.notes && x.notes.trim())).length;
  const ph = (PHOTOS[p.id] || []).length;
  const c = sheet(`<h3>حذف «${esc(p.name)}»؟</h3>
    <p class="small" style="margin:10px 0">هيتحذف الموقع ومعاه <b>${used}</b> بند اتسجل فيه بيانات و<b>${ph}</b> صورة. الحذف نهائي ومفيش رجوع.</p>
    <div class="row"><button class="btn ghost" id="no">إلغاء</button><button class="btn" id="yes" style="flex:1;background:var(--danger);color:#fff">احذف الموقع</button></div>`);
  $("#no", c).onclick = () => c.remove();
  $("#yes", c).onclick = async () => {
    try {
      await api("/api/projects/" + p.id, "DELETE");
      c.remove(); if (m) m.remove(); S.pid = null; await loadData(); render(); toast("الموقع اتحذف");
    } catch (e) { toast(e.message); }
  };
}

function bindApp() {
  $$("[data-nav]").forEach((b) => b.onclick = () => { hideToast(); S.tab = b.dataset.nav; S.pid = null; render(); });
  $$("[data-open]").forEach((c) => c.onclick = () => { hideToast(); S.pid = c.dataset.open; S.tab = "sites"; render(); });
  // أي تنقّل (تاب، فتح موقع، رجوع) بيشيل رسالة الحالة فورًا
  if (!document.body._toastNavBound) {
    document.body._toastNavBound = true;
    document.body.addEventListener("click", (ev) => {
      const el = ev.target && ev.target.closest ? ev.target.closest("[data-nav],[data-open],[data-act]") : null;
      if (el) hideToast();
    }, true);
  }
  $$("[data-filter]").forEach((b) => b.onclick = () => { S.filter = b.dataset.filter; render(); });
  $$("[data-phase]").forEach((d) => d.ontoggle = () => {
    const k = "ph:" + d.dataset.phase; d.open ? S.open.add(k) : S.open.delete(k);
  });
  $$("[data-toggle]").forEach((h) => h.onclick = () => {
    toggleItem(S.pid + ":" + h.dataset.toggle);
  });
  $$("[data-ptab]").forEach((b) => b.onclick = () => {
    $$("[data-ptab]").forEach((x) => x.classList.toggle("on", x === b));
    $("#ptab-items").hidden = b.dataset.ptab !== "items";
    $("#ptab-contractors").hidden = b.dataset.ptab !== "contractors";
  });

  const p = S.pid ? S.projects.find((x) => x.id === S.pid) : null;
  if (p) {
    $$("[data-done]").forEach((c) => c.onchange = () => saveState(p, +c.dataset.done, { done: c.checked }));
    $$("[data-insp]").forEach((c) => c.onchange = () => saveState(p, +c.dataset.insp, { inspected: c.checked }));
    $$("[data-date]").forEach((inp) => inp.onchange = () => {
      const no = +inp.dataset.no, k = inp.dataset.date;
      const raw = inp.value.trim();
      const iso = isoFromDmy(raw);
      if (raw && !iso) { toast("اكتب التاريخ يوم/شهر/سنة"); inp.value = ""; return; }
      inp.value = dmy(iso);
      if (k === "done") saveState(p, no, { doneAt: iso });
      if (k === "insp") saveState(p, no, { inspectedAt: iso });
      if (k === "target") saveState(p, no, { targetDate: iso });
    });
    $$("[data-notes]").forEach((t) => {
      let h;
      t.oninput = () => { clearTimeout(h); h = setTimeout(() => saveState(p, +t.dataset.notes, { notes: t.value }), 700); };
    });
    $$("[data-itemedit]").forEach((b) => b.onclick = () => openItemEdit(p, +b.dataset.itemedit));
    $$("[data-photoup]").forEach((f) => f.onchange = async () => {
      const file = f.files[0]; if (!file) return;
      toast("بترفع الصورة…");
      try {
        const dataUrl = await compress(file);
        await api("/api/photos", "POST", { projectId: p.id, itemNo: +f.dataset.photoup, data: dataUrl });
        await loadData(); render(); toast("اترفعت");
      } catch (e) { toast(e.message); }
    });
    $$("[data-delphoto]").forEach((b) => b.onclick = async (ev) => {
      ev.stopPropagation();
      if (!confirm("تحذف الصورة؟")) return;
      try { await api("/api/photos/" + b.dataset.delphoto, "DELETE"); await loadData(); render(); } catch (e) { toast(e.message); }
    });
    $$("[data-photoid]").forEach((img) => img.onclick = () => openPhoto(img.dataset.photoid));
  }

  $$("[data-reset]").forEach((b) => b.onclick = () => resetMember(b.dataset.reset));
  $$("[data-themepick]").forEach((b) => b.onclick = async () => {
    applyTheme(b.dataset.themepick);
    render();
    try { await api("/api/me", "PATCH", { theme: b.dataset.themepick }); if (S.me) S.me.theme = b.dataset.themepick; }
    catch (e) { toast("الثيم اتطبق هنا بس مش اتحفظ"); }
  });
  $$("[data-money]").forEach((c) => c.onchange = async () => {
    try {
      await api("/api/members/" + c.dataset.money, "PATCH", { showMoney: c.checked });
      await loadData(); render(); toast(c.checked ? "المهندس هيشوف الفلوس" : "الفلوس اتخفت");
    } catch (e) { toast(e.message); }
  });
  $$("[data-move]").forEach((b) => b.onclick = () => {
    const e = S.edit; if (!e) return;
    const no = +b.dataset.move, dir = +b.dataset.dir;
    const i = e.order.indexOf(no), j = i + dir;
    if (i < 0 || j < 0 || j >= e.order.length) return;
    const t = e.order[i]; e.order[i] = e.order[j]; e.order[j] = t;
    render();
  });
  $$("[data-depedit]").forEach((b) => b.onclick = () => depSheet(p, +b.dataset.depedit));
  $$("[data-act]").forEach((b) => b.onclick = () => act(b.dataset.act, b.dataset, p));
}

async function saveState(p, no, patch) {
  try {
    await api("/api/state", "POST", { projectId: p.id, itemNo: no, patch });
    await loadData(); render();
  } catch (e) { toast(e.message); }
}

async function photoBlobUrl(id) {
  const r = await fetch(API + "/api/photos/" + id, { headers: { authorization: "Bearer " + S.token } });
  if (!r.ok) throw new Error("الصورة مش متاحة");
  return URL.createObjectURL(await r.blob());
}

async function hydratePhotos() {
  const imgs = $$("img[data-photoid]");
  for (const img of imgs) {
    if (img.dataset.loaded) continue;
    img.dataset.loaded = "1";
    try { img.src = await photoBlobUrl(img.dataset.photoid); } catch (e) {}
  }
}

async function openPhoto(id) {
  const m = document.createElement("div");
  m.className = "modal";
  m.innerHTML = `<div class="sheet"><div class="center small muted" style="padding:20px">بتحميل الصورة…</div>
    <button class="btn block" style="margin-top:10px">إغلاق</button></div>`;
  m.onclick = (e) => { if (e.target === m || e.target.tagName === "BUTTON") m.remove(); };
  document.body.appendChild(m);
  try {
    const url = await photoBlobUrl(id);
    $(".sheet", m).innerHTML = `<img src="${url}" style="width:100%;border-radius:12px">
      <button class="btn block" style="margin-top:10px">إغلاق</button>`;
  } catch (e) { toast(e.message); }
}

async function compress(file) {
  const img = await new Promise((res, rej) => {
    const i = new Image(); i.onload = () => res(i); i.onerror = rej;
    i.src = URL.createObjectURL(file);
  });
  const max = 1200;
  let w = img.width, h = img.height;
  if (Math.max(w, h) > max) { const k = max / Math.max(w, h); w = Math.round(w * k); h = Math.round(h * k); }
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  c.getContext("2d").drawImage(img, 0, 0, w, h);
  let q = 0.72, out = c.toDataURL("image/jpeg", q);
  while (out.length > 600000 && q > 0.35) { q -= 0.12; out = c.toDataURL("image/jpeg", q); }
  return out;
}

function sheet(html) {
  const m = document.createElement("div");
  m.className = "modal";
  m.innerHTML = `<div class="sheet">${html}</div>`;
  m.onclick = (e) => { if (e.target === m) m.remove(); };
  document.body.appendChild(m);
  return m;
}

async function act(name, ds, p) {
  if (name === "openHelp") { S.help = true; render(); return; }
  if (name === "closeHelp") { S.help = false; render(); return; }
  if (name === "changePassword") { changePasswordSheet(); return; }
  if (name === "back") { S.pid = null; S.editMode = false; render(); return; }
  if (name === "backToProject") { S.editMode = false; render(); return; }
  if (name === "itemSettings") { S.editMode = true; S.edit = null; render(); return; }
  if (name === "saveItems" && p) {
    const e = editState(p);
    const items = e.order.map((no, idx) => ({ no: no, deps: e.deps[no] || [], pos: idx + 1 }));
    try {
      await api("/api/project-items", "POST", { projectId: p.id, items: items });
      await loadData(); S.editMode = false; S.edit = null; render(); toast("الترتيب اتحفظ");
    } catch (err) { toast(err.message); }
    return;
  }
  if (name === "resetItems" && p) {
    const order = ITEMS.slice().sort((a, b) => a.no - b.no).map((i) => i.no);
    const deps = {};
    ITEMS.forEach((i) => (deps[i.no] = (i.deps || []).slice()));
    S.edit = { pid: p.id, order: order, deps: deps };
    render(); toast("الترتيب الافتراضي — اضغط حفظ");
    return;
  }
  if (name === "loadSessions") { await loadSessions(); return; }
  if (name === "killAllSessions") {
    try { const d = await api("/api/sessions/revoke-all", "POST", {}); toast("اتقفل " + (d.revoked || 0) + " جلسة"); await loadSessions(); }
    catch (e) { toast(e.message); }
    return;
  }
  if (name === "logoutAll") {
    try { await api("/api/logout-all", "POST", {}); } catch (e) {}
    logoutLocal(); S.authMode = "login"; render(); return;
  }
  if (name === "logout") {
    try { await api("/api/logout", "POST", {}); } catch (e) {}
    logoutLocal(); S.authMode = "login"; render(); return;
  }
  if (name === "newInvite") {
    try { const d = await api("/api/invite", "POST", {}); S.invite = d.invite; render(); toast("كود جديد جاهز"); }
    catch (e) { toast(e.message); }
    return;
  }
  if (name === "newProject") {
    const m = sheet(`<h3>موقع جديد</h3>
      <label class="field" style="margin-top:12px"><span>اسم الموقع</span><input class="input" id="npName" placeholder="فيلا التجمع — عميل فلان"></label>
      <label class="field"><span>المنطقة</span><select class="input" id="npArea">${AREAS.map((a) => `<option>${a}</option>`).join("")}</select></label>
      <label class="field"><span>المهندس المسؤول</span><select class="input" id="npEng"><option value="">— بدون —</option>${S.members.filter((x) => x.role === "engineer").map((x) => `<option value="${x.id}">${esc(x.name)}</option>`).join("")}</select></label>
      <label class="field"><span>لوكيشن الموقع (اختياري)</span>
        <div class="row" style="gap:8px;margin-top:4px">
          <button class="btn ghost" id="npMap" style="flex:1">🗺 حدد على الخريطة</button>
          <button class="btn ghost" id="npGps" style="flex:1">📍 موقعي الحالي</button>
        </div>
        <div class="tiny muted" id="npLoc" style="margin-top:6px">مفيش لوكيشن — تقدر تضيفه بعدين من «تعديل»</div>
      </label>
      <div class="row"><button class="btn ghost" id="cancel">إلغاء</button><button class="btn primary" style="flex:1" id="save">حفظ</button></div>`);
    $("#cancel", m).onclick = () => m.remove();
    let geo = { lat: null, lng: null, place: "" };
    const showGeo = () => {
      const el = $("#npLoc", m);
      if (el) el.textContent = geo.lat ? "📌 " + (geo.place || (geo.lat.toFixed(5) + ", " + geo.lng.toFixed(5))) : "مفيش لوكيشن — تقدر تضيفه بعدين من «تعديل»";
    };
    $("#npMap", m).onclick = () => openMapPicker(geo, (g) => { geo = g; showGeo(); });
    $("#npGps", m).onclick = () => grabGps((g) => { geo = g; showGeo(); toast("اتحدد موقعك — دوس حفظ"); });
    $("#save", m).onclick = async () => {
      const btn = $("#save", m);
      if (btn.disabled) return; // منع الضغط المتكرر اللي بيعمل مواقع مكررة
      const nm = $("#npName", m).value.trim();
      if (!nm) { toast("اكتب اسم الموقع"); return; }
      btn.disabled = true; btn.style.opacity = ".6";
      try {
        const payload = { name: nm, area: $("#npArea", m).value, engineerId: $("#npEng", m).value || null };
        if (geo.lat) { payload.lat = geo.lat; payload.lng = geo.lng; payload.place = geo.place || ""; }
        await api("/api/projects", "POST", payload);
        await loadData(); m.remove(); render(); toast("اتضاف");
      } catch (e) { toast(e.message); btn.disabled = false; btn.style.opacity = "1"; }
    };
    return;
  }
  if (name === "editProject" && p) {
    const m = sheet(`<h3>تعديل الموقع</h3>
      <label class="field" style="margin-top:12px"><span>اسم الموقع</span><input class="input" id="epName" value="${esc(p.name)}"></label>
      <label class="field"><span>المنطقة</span><input class="input" id="epArea" value="${esc(p.area || "")}"></label>
      <label class="field"><span>العنوان / علامة مميزة</span><input class="input" id="epAddr" value="${esc(p.address || "")}"></label>
      <label class="field"><span>المهندس المسؤول</span><select class="input" id="epEng"><option value="">— بدون —</option>${S.members.filter((x) => x.role === "engineer").map((x) => `<option value="${x.id}" ${x.id === p.engineer_id ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></label>
      <label class="field"><span>لوكيشن الموقع</span>
        <div class="row" style="gap:8px;margin-top:4px">
          <button class="btn ghost" id="epMap" style="flex:1">🗺 حدد على الخريطة</button>
          <button class="btn ghost" id="epGps" style="flex:1">📍 موقعي الحالي</button>
        </div>
        <div class="tiny muted" id="epLoc" style="margin-top:6px">${p.lat ? "📌 " + esc(p.place || (p.lat.toFixed(5) + ", " + p.lng.toFixed(5))) : "مفيش لوكيشن محفوظ"}</div>
      </label>
      <label class="field"><span>ملاحظات الموقع</span><textarea class="input" id="epNotes" rows="3">${esc(p.notes || "")}</textarea></label>
      <div class="row"><button class="btn ghost" id="cancel">إلغاء</button><button class="btn primary" style="flex:1" id="save">حفظ</button></div>
      <button class="btn ghost" id="del" style="margin-top:10px;width:100%;color:var(--danger);border-color:var(--danger)">حذف الموقع</button>`);
    $("#cancel", m).onclick = () => m.remove();
    let geo = { lat: p.lat || null, lng: p.lng || null, place: p.place || "" };
    const showGeo = () => {
      const el = $("#epLoc", m);
      if (el) el.textContent = geo.lat ? "📌 " + (geo.place || (geo.lat.toFixed(5) + ", " + geo.lng.toFixed(5))) : "مفيش لوكيشن محفوظ";
    };
    $("#epMap", m).onclick = () => openMapPicker(geo, (g) => { geo = g; showGeo(); });
    $("#epGps", m).onclick = () => grabGps((g) => { geo = g; showGeo(); toast("اتحدد موقعك — دوس حفظ"); });
    $("#save", m).onclick = async () => {
      const btn = $("#save", m);
      if (btn.disabled) return;
      const nm = $("#epName", m).value.trim();
      if (!nm) { toast("اكتب اسم الموقع"); return; }
      btn.disabled = true; btn.style.opacity = ".6";
      try {
        await api("/api/projects/" + p.id, "PATCH", {
          name: nm, area: $("#epArea", m).value, address: $("#epAddr", m).value,
          notes: $("#epNotes", m).value, engineerId: $("#epEng", m).value || null,
          lat: geo.lat, lng: geo.lng, place: geo.place || ""
        });
        await loadData(); m.remove(); render(); toast("اتحفظ");
      } catch (e) { toast(e.message); btn.disabled = false; btn.style.opacity = "1"; }
    };
    $("#del", m).onclick = () => confirmDeleteProject(p, m);
    return;
  }
  if (name === "newContractor" && p) {
    const opts = ITEMS.map((i) => `<option value="${i.no}">${i.no} — ${esc(i.ar)}</option>`).join("");
    const m = sheet(`<h3>مقاول جديد</h3>
      <label class="field" style="margin-top:12px"><span>الاسم</span><input class="input" id="cName"></label>
      <label class="field"><span>البند</span><select class="input" id="cItem">${opts}</select></label>
      <label class="field"><span>عدد الصنايعية</span><input class="input" id="cWorkers" type="number" min="0" value="0"></label>
      <label class="field"><span>المتفق عليه</span><input class="input" id="cAgreed" type="number" min="0" value="0"></label>
      <label class="field"><span>المدفوع</span><input class="input" id="cPaid" type="number" min="0" value="0"></label>
      <div class="row"><button class="btn ghost" id="cancel">إلغاء</button><button class="btn primary" style="flex:1" id="save">حفظ</button></div>`);
    $("#cancel", m).onclick = () => m.remove();
    $("#save", m).onclick = async () => {
      try {
        await api("/api/contractors", "POST", {
          projectId: p.id, name: $("#cName", m).value.trim(), itemNo: +$("#cItem", m).value,
          workers: +$("#cWorkers", m).value, agreed: +$("#cAgreed", m).value, paid: +$("#cPaid", m).value
        });
        await loadData(); m.remove(); render(); toast("اتضاف");
      } catch (e) { toast(e.message); }
    };
    return;
  }
  if (name === "payContractor" && p) {
    const m = sheet(`<h3>تسجيل دفعة</h3>
      <label class="field" style="margin-top:12px"><span>المبلغ</span><input class="input" id="payAmt" type="number" min="0" inputmode="decimal"></label>
      <div class="row"><button class="btn ghost" id="cancel">إلغاء</button><button class="btn primary" style="flex:1" id="save">سجّل</button></div>`);
    $("#cancel", m).onclick = () => m.remove();
    $("#save", m).onclick = async () => {
      const c = (p.contractors || []).find((x) => x.id === ds.id);
      try {
        await api("/api/contractors/" + ds.id, "PATCH", { paid: (c.paid || 0) + (+$("#payAmt", m).value || 0) });
        await loadData(); m.remove(); render(); toast("اتسجلت");
      } catch (e) { toast(e.message); }
    };
    return;
  }
  if (name === "toggleDue" && p) {
    try { await api("/api/contractors/" + ds.id, "PATCH", { due: ds.due !== "1" }); await loadData(); render(); }
    catch (e) { toast(e.message); }
  }
}

/* ---------- بدء ---------- */
(async function boot() {
  try { applyTheme(localStorage.getItem("sc_theme") || "teal"); } catch (e) {}
  if (!S.token) { render(); return; }
  try { await loadData(); S.tab = "sites"; if (S.me && S.me.theme) applyTheme(S.me.theme); } catch (e) { logoutLocal(); }
  render();
  /* بعد ما الشاشة بانتب، نحمّل تفاصيل البنود في وقت فراغ عشان أول ضغطة تبقى فورية */
  const warm = () => loadDetail().catch(() => {});
  if ("requestIdleCallback" in window) requestIdleCallback(warm, { timeout: 4000 });
  else setTimeout(warm, 2500);
})();
