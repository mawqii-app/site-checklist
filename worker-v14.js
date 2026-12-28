/**
 * تطبيق تشيك ليست الموقع — واجهة برمجة التطبيقات (Cloudflare Worker + D1)
 * كل الصلاحيات بتتحقق هنا على السيرفر لكل طلب.
 */

const ALLOWED_ORIGINS = [
  "https://site-checklist.pages.dev",
  "https://mawqii-app.github.io",
  "http://localhost:8080",
  "http://127.0.0.1:8080",
];

const ITER = 100000; // سقف Cloudflare للـ PBKDF2 هو 100000 تكرار
const TMP_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const COMMON_PASSWORDS = new Set(("123456,12345678,123456789,1234567890,12345,1234,123123,111111,000000,654321,666666,88888888,112233,121212,"
  + "password,password1,password123,passw0rd,p@ssw0rd,pass1234,admin,admin123,administrator,root,toor,guest,user,test,test1,test123,"
  + "test1234,test12345,demo,demo1234,sample,qwerty,qwerty123,qwertyuiop,1q2w3e4r,1qaz2wsx,qazwsx,zxcvbn,asdfgh,asdfghjkl,abc123,"
  + "iloveyou,iloveyou1,monkey,dragon,football,baseball,basketball,soccer,hockey,superman,batman,spiderman,starwars,master,shadow,"
  + "sunshine,princess,welcome,welcome1,letmein,trustno1,login,logout,secret,whatever,changeme,default,temp1234,abcd1234,abcd123456,"
  + "ahmed,ahmed123,ahmed1234,ahmed12345,mohamed,mohamed123,mahmoud,mahmoud123,mostafa,karim,omar123,egypt,egypt123,masr123,cairo123,"
  + "01000000000,0123456789,01111111111,qwerty12,zaq12wsx,poiuytrewq,mnbvcxz,1q2w3e,1q2w3e4r5t,q1w2e3r4,pass,passion,computer,"
  + "internet,samsung,iphone,google,facebook,whatsapp,linkedin,instagram").split(","));

function checkPassword(pw, email, name) {
  if (typeof pw !== "string" || pw.length < 10) return "كلمة السر قصيرة — لازم ١٠ حروف على الأقل";
  if (pw.length > 200) return "كلمة السر طويلة أوي";
  const low = pw.toLowerCase();
  const bare = low.replace(/[^a-z0-9\u0600-\u06FF]/g, "");
  if (COMMON_PASSWORDS.has(low) || COMMON_PASSWORDS.has(bare)) return "كلمة السر دي من أشهر الكلمات المسربة — اختار حاجة تانية";
  if (/^(.)\1+$/.test(pw)) return "ما تستخدمش حرف واحد مكرر";
  if (/^(0123456789|1234567890|abcdefghij|qwertyuiop)/.test(low)) return "كلمة السر دي سهلة التخمين";
  const local = String(email || "").split("@")[0].toLowerCase();
  if (local.length >= 3 && low.includes(local)) return "ما تحطش إيميلك جوه كلمة السر";
  const nm = String(name || "").trim().toLowerCase();
  if (nm.length >= 3) {
    for (const part of nm.split(/\s+/)) if (part.length >= 3 && low.includes(part)) return "ما تحطش اسمك جوه كلمة السر";
  }
  let classes = 0;
  if (/[a-z]/.test(pw)) classes++;
  if (/[A-Z]/.test(pw)) classes++;
  if (/[0-9]/.test(pw)) classes++;
  if (/[^A-Za-z0-9]/.test(pw)) classes++;
  if (classes < 2) return "خلي كلمة السر فيها حروف وأرقام أو رمز";
  return null;
}
const SESSION_DAYS = 30;
const MAX_PHOTO_CHARS = 700000; // ~500KB base64

function originOk(origin) {
  if (!origin) return false;
  if (ALLOWED_ORIGINS.includes(origin)) return true;
  if (/^https:\/\/[a-z0-9-]+\.pages\.dev$/.test(origin)) return true;
  if (/^http:\/\/localhost(:\d+)?$/.test(origin)) return true;
  return false;
}

function corsHeaders(origin) {
  const o = originOk(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    "access-control-allow-origin": o,
    "access-control-allow-headers": "content-type,authorization",
    "access-control-allow-methods": "GET,POST,PATCH,DELETE,OPTIONS",
    "access-control-max-age": "86400",
    vary: "Origin",
  };
}

function json(obj, status, origin) {
  return new Response(JSON.stringify(obj), {
    status: status || 200,
    headers: { "content-type": "application/json; charset=utf-8", ...corsHeaders(origin || "") },
  });
}

function nowISO() {
  return new Date().toISOString();
}

function hexToBytes(hex) {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16);
  return out;
}

function bytesToHex(bytes) {
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function randHex(n) {
  const b = new Uint8Array(n);
  crypto.getRandomValues(b);
  return bytesToHex(b);
}

async function sha256hex(str) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
  return bytesToHex(new Uint8Array(d));
}

async function hashPassword(password, saltHex, pepper, iter) {
  const enc = new TextEncoder();
  const pre = await crypto.subtle.digest("SHA-256", enc.encode((pepper || "") + "|" + password));
  const key = await crypto.subtle.importKey("raw", pre, "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: hexToBytes(saltHex), iterations: iter || ITER, hash: "SHA-256" },
    key,
    256
  );
  return bytesToHex(new Uint8Array(bits));
}

function tmpPassword() {
  const pick = () => TMP_ALPHABET[Math.floor((crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296) * TMP_ALPHABET.length)];
  return pick() + pick() + pick() + pick() + "-" + pick() + pick() + pick() + pick();
}

async function newRecoveryCodes(userId, env) {
  const codes = [];
  const stmts = [];
  for (let i = 0; i < 8; i++) {
    const c = tmpPassword();
    codes.push(c);
    stmts.push(
      env.DB.prepare("INSERT INTO recovery_codes (user_id, code_hash, used_at) VALUES (?,?,NULL)")
        .bind(userId, await sha256hex(c.toLowerCase()))
    );
  }
  await env.DB.batch(stmts);
  return codes;
}

function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let out = 0;
  for (let i = 0; i < a.length; i++) out |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return out === 0;
}

function cleanEmail(e) {
  return String(e || "").trim().toLowerCase();
}

function badRequest(msg) {
  return { error: msg };
}

async function getUser(req, env) {
  const h = req.headers.get("authorization") || "";
  let tok = h.startsWith("Bearer ") ? h.slice(7).trim() : "";
  if (!tok) tok = new URL(req.url).searchParams.get("t") || "";
  if (!tok) return null;
  const th = await sha256hex(tok);
  const row = await env.DB.prepare(
    `SELECT u.id, u.email, u.name, u.phone, u.office_id, u.role, u.show_money, u.theme, u.must_change, u.created_at
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ? AND s.expires_at > ?`
  )
    .bind(th, nowISO())
    .first();
  if (row) {
    try {
      await env.DB.prepare("UPDATE sessions SET last_seen = ? WHERE token_hash = ? AND (last_seen IS NULL OR last_seen < ?)")
        .bind(nowISO(), th, new Date(Date.now() - 3600000).toISOString())
        .run();
    } catch (e) {}
  }
  return row || null;
}

function deviceLabel(ua) {
  const s = String(ua || "");
  let os = "جهاز";
  if (/iPhone/i.test(s)) os = "آيفون";
  else if (/iPad/i.test(s)) os = "آيباد";
  else if (/Android/i.test(s)) os = "أندرويد";
  else if (/Windows/i.test(s)) os = "ويندوز";
  else if (/Macintosh|Mac OS/i.test(s)) os = "ماك";
  else if (/Linux/i.test(s)) os = "لينكس";
  let br = "";
  if (/Edg\//i.test(s)) br = "Edge";
  else if (/OPR\//i.test(s)) br = "Opera";
  else if (/Chrome\//i.test(s)) br = "Chrome";
  else if (/Firefox\//i.test(s)) br = "Firefox";
  else if (/Safari\//i.test(s)) br = "Safari";
  return br ? os + " · " + br : os;
}

async function curTokenHash(req) {
  const h = req.headers.get("authorization") || "";
  const tok = h.startsWith("Bearer ") ? h.slice(7).trim() : "";
  return tok ? await sha256hex(tok) : "";
}

function canSeeProject(user, p) {
  if (!p) return false;
  if (p.office_id !== user.office_id) return false;
  if (user.role === "owner") return true;
  return p.engineer_id === user.id;
}

async function getProject(env, id) {
  return await env.DB.prepare("SELECT * FROM projects WHERE id = ?").bind(id).first();
}

async function loadData(env, user) {
  const office = await env.DB.prepare("SELECT id, name, owner_id, created_at FROM offices WHERE id = ?")
    .bind(user.office_id)
    .first();
  let members = [];
  if (user.role === "owner") {
    const r = await env.DB.prepare(
      "SELECT id, name, email, phone, role, show_money, theme, must_change, created_at FROM users WHERE office_id = ? ORDER BY role, name"
    )
      .bind(user.office_id)
      .all();
    members = r.results || [];
  }
  let projectsQ;
  if (user.role === "owner") {
    projectsQ = env.DB.prepare(
      "SELECT * FROM projects WHERE office_id = ? AND archived = 0 ORDER BY created_at DESC"
    ).bind(user.office_id);
  } else {
    projectsQ = env.DB.prepare(
      "SELECT * FROM projects WHERE office_id = ? AND engineer_id = ? AND archived = 0 ORDER BY created_at DESC"
    ).bind(user.office_id, user.id);
  }
  const projects = (await projectsQ.all()).results || [];
  let geoMap = {};
  try {
    const g = await env.DB.prepare("SELECT project_id, lat, lng, place FROM project_geo").all();
    for (const r of (g.results || [])) geoMap[r.project_id] = r;
  } catch (e) { geoMap = {}; }
  const out = [];
  for (const p of projects) {
    const states = (await env.DB.prepare("SELECT * FROM item_states WHERE project_id = ?").bind(p.id).all()).results || [];
    const contractors = (await env.DB.prepare("SELECT * FROM contractors WHERE project_id = ? ORDER BY created_at DESC").bind(p.id).all()).results || [];
    if (user.role !== "owner" && !user.show_money) {
      contractors.forEach((c) => { c.agreed = null; c.paid = null; c.money_hidden = 1; });
    }
    const photoRows = (await env.DB.prepare(
      "SELECT id, item_no, caption, created_at, length(data) AS size FROM photos WHERE project_id = ? ORDER BY created_at"
    ).bind(p.id).all()).results || [];
    const itemsRows = (await env.DB.prepare("SELECT item_no, deps, pos FROM project_items WHERE project_id = ?").bind(p.id).all()).results || [];
    const geo = geoMap[p.id] || null;
    out.push({ ...p, lat: geo ? geo.lat : null, lng: geo ? geo.lng : null, place: geo ? geo.place : null, states, contractors, photos: photoRows, items: itemsRows });
  }
  let invite = null;
  if (user.role === "owner") {
    invite = await env.DB.prepare(
      "SELECT code, created_at, expires_at FROM invites WHERE office_id = ? AND used_by IS NULL ORDER BY created_at DESC LIMIT 1"
    ).bind(user.office_id).first();
  }
  return { profile: user, office, members, projects: out, invite };
}

async function route(req, env, url) {
  const origin = req.headers.get("Origin") || "";
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const method = req.method;
  const parts = path.split("/").filter(Boolean); // ["api", ...]

  if (parts[0] !== "api") {
    if (env.ASSETS) return env.ASSETS.fetch(req);
    return new Response("site-checklist api", { headers: { "content-type": "text/plain; charset=utf-8" } });
  }
  const seg = parts.slice(1);

  let body = null;
  if (method === "POST" || method === "PATCH") {
    try {
      body = await req.json();
    } catch (e) {
      body = {};
    }
  }

  // ---------- auth ----------
  if (seg[0] === "signup" && method === "POST") {
    const email = cleanEmail(body.email);
    const password = String(body.password || "");
    const name = String(body.name || "").trim();
    if (!email || !email.includes("@")) return json(badRequest("الإيميل مش صحيح"), 400, origin);
    if (!name) return json(badRequest("اكتب اسمك"), 400, origin);
    const pwErr = checkPassword(password, email, name);
    if (pwErr) return json(badRequest(pwErr), 400, origin);
    const exists = await env.DB.prepare("SELECT id FROM users WHERE email = ?").bind(email).first();
    if (exists) return json(badRequest("الإيميل ده مسجل قبل كده"), 409, origin);

    const salt = randHex(16);
    const hash = await hashPassword(password, salt, env.PEPPER, ITER);
    const uid = crypto.randomUUID();
    let officeId = null;
    let role = "owner";
    let inviteCode = String(body.invite || "").trim();

    if (inviteCode) {
      const inv = await env.DB.prepare("SELECT * FROM invites WHERE code = ?").bind(inviteCode).first();
      if (!inv) return json(badRequest("كود الدعوة مش صحيح"), 400, origin);
      if (inv.used_by) return json(badRequest("كود الدعوة مستخدم قبل كده"), 400, origin);
      if (inv.expires_at && inv.expires_at < nowISO()) return json(badRequest("كود الدعوة انتهت صلاحيته"), 400, origin);
      officeId = inv.office_id;
      role = inv.role || "engineer";
      await env.DB.prepare("UPDATE invites SET used_by = ?, used_at = ? WHERE code = ?").bind(uid, nowISO(), inviteCode).run();
    } else {
      const officeName = String(body.officeName || "").trim();
      if (!officeName) return json(badRequest("اكتب اسم المكتب"), 400, origin);
      officeId = crypto.randomUUID();
      await env.DB.prepare("INSERT INTO offices (id, name, owner_id, created_at) VALUES (?,?,?,?)")
        .bind(officeId, officeName, uid, nowISO())
        .run();
    }

    await env.DB.prepare(
      "INSERT INTO users (id, email, pass_hash, salt, name, phone, office_id, role, iter, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)"
    )
      .bind(uid, email, hash, salt, name, String(body.phone || ""), officeId, role, ITER, nowISO())
      .run();
    const recovery = await newRecoveryCodes(uid, env);

    const token = randHex(32);
    const th = await sha256hex(token);
    const exp = new Date(Date.now() + SESSION_DAYS * 864e5).toISOString();
    await env.DB.prepare("INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?,?,?,?)")
      .bind(th, uid, exp, nowISO())
      .run();
    const user = await env.DB.prepare("SELECT id, email, name, phone, office_id, role, show_money, theme, must_change, created_at FROM users WHERE id = ?")
      .bind(uid)
      .first();
    return json({ token, profile: user, recovery }, 200, origin);
  }

  if (seg[0] === "login" && method === "POST") {
    const email = cleanEmail(body.email);
    const password = String(body.password || "");
    const ip = req.headers.get("cf-connecting-ip") || "unknown";
    const ua = (req.headers.get("user-agent") || "").slice(0, 200);
    const since = new Date(Date.now() - 15 * 60000).toISOString();
    // عدّاد لكل (إيميل + IP): ٨ محاولات فاشلة في ربع ساعة
    let pairFails = 0;
    try {
      const r = await env.DB.prepare("SELECT COUNT(*) AS c FROM login_attempts WHERE email = ? AND ip = ? AND ok = 0 AND ts > ?").bind(email, ip, since).first();
      pairFails = (r && r.c) || 0;
    } catch (e) {}
    if (pairFails >= 8)
      return json(badRequest("محاولات دخول كتير على الحساب ده من الجهاز ده. استنى ربع ساعة وحاول تاني"), 429, origin);
    // سقف أعلى للشبكة كلها (مكتب كامل ورا نفس الـIP): ١٠٠ فشل في ربع ساعة
    let netFails = 0;
    try {
      const r = await env.DB.prepare("SELECT COUNT(*) AS c FROM login_attempts WHERE ip = ? AND ok = 0 AND ts > ?").bind(ip, since).first();
      netFails = (r && r.c) || 0;
    } catch (e) {}
    if (netFails >= 100)
      return json(badRequest("محاولات دخول كتير من الشبكة دي. استنى ربع ساعة وحاول تاني"), 429, origin);
    const logAttempt = async (okFlag) => {
      try {
        await env.DB.prepare("INSERT INTO login_attempts (email, ip, ok, ts) VALUES (?,?,?,?)")
          .bind(email, ip, okFlag ? 1 : 0, nowISO()).run();
      } catch (e) {}
    };
    const u = await env.DB.prepare("SELECT * FROM users WHERE email = ?").bind(email).first();
    if (!u) { await logAttempt(false); return json(badRequest("الإيميل أو كلمة السر غلط"), 401, origin); }
    if (u.locked_until && u.locked_until > nowISO())
      return json(badRequest("الحساب مقفول مؤقتًا بعد محاولات دخول كتير. حاول بعد ربع ساعة"), 429, origin);
    const hash = await hashPassword(password, u.salt, env.PEPPER, u.iter || 60000);
    let ok = safeEqual(hash, u.pass_hash);
    let needUpgrade = ok && ((u.iter || 60000) !== ITER);
    if (!ok && env.PEPPER) {
      // هاشات قديمة اتعملت قبل ما الـPEPPER يتحط — بنقبلها مرة واحدة وبعدين بنرقّيها
      const legacy = await hashPassword(password, u.salt, "", u.iter || 60000);
      if (safeEqual(legacy, u.pass_hash)) { ok = true; needUpgrade = true; }
    }
    if (!ok) {
      await logAttempt(false);
      const fails = (u.fails || 0) + 1;
      const lock = fails >= 10 ? new Date(Date.now() + 15 * 60000).toISOString() : null;
      await env.DB.prepare("UPDATE users SET fails = ?, locked_until = ? WHERE id = ?").bind(fails, lock, u.id).run();
      return json(badRequest("الإيميل أو كلمة السر غلط"), 401, origin);
    }
    await logAttempt(true);
    await env.DB.prepare("UPDATE users SET fails = 0, locked_until = NULL WHERE id = ?").bind(u.id).run();
    if (needUpgrade) {
      try {
        const nh = await hashPassword(password, u.salt, env.PEPPER, ITER);
        await env.DB.prepare("UPDATE users SET pass_hash = ?, iter = ? WHERE id = ?").bind(nh, ITER, u.id).run();
      } catch (e) {}
    }
    const token = randHex(32);
    const th = await sha256hex(token);
    const exp = new Date(Date.now() + SESSION_DAYS * 864e5).toISOString();
    await env.DB.prepare("INSERT INTO sessions (token_hash, user_id, expires_at, created_at, ip, ua, last_seen) VALUES (?,?,?,?,?,?,?)")
      .bind(th, u.id, exp, nowISO(), ip, ua, nowISO())
      .run();
    try {
      await env.DB.prepare("DELETE FROM sessions WHERE user_id = ? AND expires_at <= ?").bind(u.id, nowISO()).run();
      await env.DB.prepare("DELETE FROM sessions WHERE user_id = ? AND token_hash NOT IN (SELECT token_hash FROM sessions WHERE user_id = ? ORDER BY created_at DESC LIMIT 10)").bind(u.id, u.id).run();
    } catch (e) {}
    const user = await env.DB.prepare("SELECT id, email, name, phone, office_id, role, show_money, theme, must_change, created_at FROM users WHERE id = ?")
      .bind(u.id)
      .first();
    return json({ token, profile: user }, 200, origin);
  }

  if (seg[0] === "recover" && method === "POST") {
    const email = cleanEmail(body.email);
    const code = String(body.code || "").trim().toLowerCase();
    const newPw = String(body.newPassword || "");
    const pwErr3 = checkPassword(newPw, email, "");
    if (pwErr3) return json(badRequest(pwErr3), 400, origin);
    const u = await env.DB.prepare("SELECT * FROM users WHERE email = ?").bind(email).first();
    if (!u) return json(badRequest("الإيميل أو الكود مش صح"), 400, origin);
    const ch = await sha256hex(code);
    const rc = await env.DB.prepare("SELECT * FROM recovery_codes WHERE user_id = ? AND code_hash = ? AND used_at IS NULL")
      .bind(u.id, ch).first();
    if (!rc) return json(badRequest("الإيميل أو الكود مش صح"), 400, origin);
    const salt = randHex(16);
    const hash = await hashPassword(newPw, salt, env.PEPPER, ITER);
    await env.DB.prepare("UPDATE users SET pass_hash = ?, salt = ?, iter = ?, must_change = 0, fails = 0, locked_until = NULL WHERE id = ?")
      .bind(hash, salt, ITER, u.id).run();
    await env.DB.prepare("UPDATE recovery_codes SET used_at = ? WHERE user_id = ? AND code_hash = ?").bind(nowISO(), u.id, ch).run();
    await env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(u.id).run();
    return json({ ok: true }, 200, origin);
  }

  // ---------- everything below needs a session ----------
  const user = await getUser(req, env);
  if (!user) return json({ error: "unauthorized" }, 401, origin);

  if (seg[0] === "logout" && method === "POST") {
    const h = req.headers.get("authorization") || "";
    const tok = h.slice(7).trim();
    const th = await sha256hex(tok);
    await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(th).run();
    return json({ ok: true }, 200, origin);
  }

  if (seg[0] === "sessions" && method === "GET") {
    const th = await curTokenHash(req);
    const rows = await env.DB.prepare(
      "SELECT token_hash, created_at, last_seen, expires_at, ip, ua FROM sessions WHERE user_id = ? AND expires_at > ? ORDER BY created_at DESC"
    ).bind(user.id, nowISO()).all();
    const list = (rows.results || []).map((r) => ({
      id: String(r.token_hash).slice(0, 12),
      device: deviceLabel(r.ua),
      ip: r.ip || "—",
      when: r.last_seen || r.created_at,
      created_at: r.created_at,
      expires_at: r.expires_at,
      current: r.token_hash === th
    }));
    return json({ sessions: list, days: SESSION_DAYS }, 200, origin);
  }
  if (seg[0] === "sessions" && seg[1] === "revoke-all" && method === "POST") {
    const th = await curTokenHash(req);
    const r = await env.DB.prepare("DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?").bind(user.id, th).run();
    return json({ ok: true, revoked: (r.meta && r.meta.changes) || 0 }, 200, origin);
  }
  if (seg[0] === "sessions" && seg[1] && method === "DELETE") {
    const id = String(seg[1]).replace(/[^a-f0-9]/gi, "");
    if (id.length < 6) return json(badRequest("جلسة غير معروفة"), 400, origin);
    await env.DB.prepare("DELETE FROM sessions WHERE user_id = ? AND token_hash LIKE ?").bind(user.id, id + "%").run();
    return json({ ok: true }, 200, origin);
  }
  if (seg[0] === "logout-all" && method === "POST") {
    await env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(user.id).run();
    return json({ ok: true }, 200, origin);
  }
  if (seg[0] === "me" && method === "GET") return json({ profile: user }, 200, origin);

  if (seg[0] === "me" && method === "PATCH") {
    if (body.theme !== undefined) {
      const theme = String(body.theme).slice(0, 20);
      await env.DB.prepare("UPDATE users SET theme = ? WHERE id = ?").bind(theme, user.id).run();
    }
    if (body.name !== undefined) {
      await env.DB.prepare("UPDATE users SET name = ? WHERE id = ?").bind(String(body.name).slice(0, 80), user.id).run();
    }
    const me = await env.DB.prepare(
      "SELECT id, email, name, phone, office_id, role, show_money, theme, must_change, created_at FROM users WHERE id = ?"
    ).bind(user.id).first();
    return json({ profile: me }, 200, origin);
  }

  if (seg[0] === "data" && method === "GET") {
    const data = await loadData(env, user);
    return json(data, 200, origin);
  }

  if (seg[0] === "projects" && method === "POST") {
    if (user.role !== "owner") return json(badRequest("صاحب المكتب بس اللي يضيف مواقع"), 403, origin);
    const name = String(body.name || "").trim();
    if (!name) return json(badRequest("اكتب اسم الموقع"), 400, origin);
    const id = crypto.randomUUID();
    let engineerId = body.engineerId || null;
    if (engineerId) {
      const e = await env.DB.prepare("SELECT id FROM users WHERE id = ? AND office_id = ?").bind(engineerId, user.office_id).first();
      if (!e) engineerId = null;
    }
    let geo = null;
    if (body.lat !== undefined && body.lng !== undefined && body.lat !== null && body.lng !== null && body.lat !== "" && body.lng !== "") {
      const lat = Number(body.lat), lng = Number(body.lng);
      if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180)
        return json(badRequest("اللوكيشن مش صحيح"), 400, origin);
      geo = { lat, lng, place: String(body.place || "").slice(0, 200) };
    }
    await env.DB.prepare(
      "INSERT INTO projects (id, office_id, name, area, engineer_id, address, notes, archived, created_at) VALUES (?,?,?,?,?,?,?,0,?)"
    )
      .bind(id, user.office_id, name, String(body.area || ""), engineerId, String(body.address || ""), String(body.notes || ""), nowISO())
      .run();
    if (geo) {
      // نفس الطلب بيعمل الموقع واللوكيشن مع بعض — مفيش موقع بيتحفظ من غير لوكيشن لو المستخدم اختاره
      await env.DB.batch([
        env.DB.prepare("CREATE TABLE IF NOT EXISTS project_geo (project_id TEXT PRIMARY KEY, lat REAL, lng REAL, place TEXT, created_at TEXT)"),
        env.DB.prepare("INSERT INTO project_geo (project_id, lat, lng, place, created_at) VALUES (?,?,?,?,?) ON CONFLICT(project_id) DO UPDATE SET lat=excluded.lat, lng=excluded.lng, place=excluded.place")
          .bind(id, geo.lat, geo.lng, geo.place, nowISO()),
      ]);
    }
    const p = await getProject(env, id);
    return json({ project: p }, 200, origin);
  }

  if (seg[0] === "projects" && seg[1] && (method === "PATCH" || method === "DELETE")) {
    const p = await getProject(env, seg[1]);
    if (!canSeeProject(user, p)) return json({ error: "forbidden" }, 403, origin);
    if (user.role !== "owner") return json(badRequest("التعديل ده لصاحب المكتب بس"), 403, origin);
    if (method === "DELETE") {
      // حذف نهائي: الموقع وكل اللي جواه (بنود، صور، مقاولين)
      await env.DB.batch([
        env.DB.prepare("DELETE FROM photos WHERE project_id = ?").bind(p.id),
        env.DB.prepare("DELETE FROM item_states WHERE project_id = ?").bind(p.id),
        env.DB.prepare("DELETE FROM contractors WHERE project_id = ?").bind(p.id),
        env.DB.prepare("DELETE FROM project_items WHERE project_id = ?").bind(p.id),
        env.DB.prepare("DELETE FROM projects WHERE id = ?").bind(p.id),
      ]);
      try { await env.DB.prepare("DELETE FROM project_geo WHERE project_id = ?").bind(p.id).run(); } catch (e) {}
      return json({ ok: true, deleted: true }, 200, origin);
    }
    const fields = [];
    const vals = [];
    for (const k of ["name", "area", "address", "notes"]) {
      if (body[k] !== undefined) {
        fields.push(`${k} = ?`);
        vals.push(String(body[k]));
      }
    }
    if (body.engineerId !== undefined) {
      let eid = body.engineerId || null;
      if (eid) {
        const e = await env.DB.prepare("SELECT id FROM users WHERE id = ? AND office_id = ?").bind(eid, user.office_id).first();
        if (!e) eid = null;
      }
      fields.push("engineer_id = ?");
      vals.push(eid);
    }
    if (fields.length) {
      vals.push(p.id);
      await env.DB.prepare(`UPDATE projects SET ${fields.join(", ")} WHERE id = ?`).bind(...vals).run();
    }
    if (body.lat !== undefined && body.lng !== undefined) {
      if (body.lat === null || body.lng === null || body.lat === "" || body.lng === "") {
        try { await env.DB.prepare("DELETE FROM project_geo WHERE project_id = ?").bind(p.id).run(); } catch (e) {}
      } else {
        const lat = Number(body.lat), lng = Number(body.lng);
        if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180)
          return json(badRequest("اللوكيشن مش صحيح"), 400, origin);
        await env.DB.batch([
          env.DB.prepare("CREATE TABLE IF NOT EXISTS project_geo (project_id TEXT PRIMARY KEY, lat REAL, lng REAL, place TEXT, created_at TEXT)"),
          env.DB.prepare("INSERT INTO project_geo (project_id, lat, lng, place, created_at) VALUES (?,?,?,?,?) ON CONFLICT(project_id) DO UPDATE SET lat=excluded.lat, lng=excluded.lng, place=excluded.place")
            .bind(p.id, lat, lng, String(body.place || "").slice(0, 200), nowISO()),
        ]);
      }
    }
    return json({ project: await getProject(env, p.id) }, 200, origin);
  }

  if (seg[0] === "state" && method === "POST") {
    const p = await getProject(env, body.projectId);
    if (!canSeeProject(user, p)) return json({ error: "forbidden" }, 403, origin);
    const itemNo = parseInt(body.itemNo, 10);
    if (!(itemNo >= 1 && itemNo <= 200)) return json(badRequest("رقم البند غلط"), 400, origin);
    const existing = await env.DB.prepare("SELECT * FROM item_states WHERE project_id = ? AND item_no = ?")
      .bind(p.id, itemNo)
      .first();
    const st = existing || { done: 0, done_at: null, inspected: 0, inspected_at: null, target_date: null, notes: "" };
    const patch = body.patch || {};
    const next = {
      done: patch.done === undefined ? st.done : patch.done ? 1 : 0,
      done_at: patch.doneAt === undefined ? st.done_at : patch.doneAt || null,
      inspected: patch.inspected === undefined ? st.inspected : patch.inspected ? 1 : 0,
      inspected_at: patch.inspectedAt === undefined ? st.inspected_at : patch.inspectedAt || null,
      target_date: patch.targetDate === undefined ? st.target_date : patch.targetDate || null,
      notes: patch.notes === undefined ? st.notes : String(patch.notes),
    };
    if (next.done && !next.done_at) next.done_at = nowISO().slice(0, 10);
    if (!next.done) next.done_at = null;
    if (next.inspected && !next.inspected_at) next.inspected_at = nowISO().slice(0, 10);
    if (!next.inspected) next.inspected_at = null;
    await env.DB.prepare(
      `INSERT INTO item_states (project_id, item_no, done, done_at, inspected, inspected_at, target_date, notes, updated_by, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?)
       ON CONFLICT(project_id, item_no) DO UPDATE SET
         done = excluded.done, done_at = excluded.done_at, inspected = excluded.inspected,
         inspected_at = excluded.inspected_at, target_date = excluded.target_date,
         notes = excluded.notes, updated_by = excluded.updated_by, updated_at = excluded.updated_at`
    )
      .bind(p.id, itemNo, next.done, next.done_at, next.inspected, next.inspected_at, next.target_date, next.notes, user.id, nowISO())
      .run();
    return json({ state: { project_id: p.id, item_no: itemNo, ...next } }, 200, origin);
  }

  if (seg[0] === "photos" && method === "POST") {
    const p = await getProject(env, body.projectId);
    if (!canSeeProject(user, p)) return json({ error: "forbidden" }, 403, origin);
    const data = String(body.data || "");
    if (!/^data:image\/(jpeg|png|webp);base64,/.test(data)) return json(badRequest("الصورة لازم تكون jpeg أو png أو webp"), 400, origin);
    if (data.length > MAX_PHOTO_CHARS) return json(badRequest("الصورة كبيرة جدًا، جرّب تصغرها"), 413, origin);
    const mime = data.slice(5, data.indexOf(";"));
    const id = crypto.randomUUID();
    const itemNo = parseInt(body.itemNo, 10) || 0;
    await env.DB.prepare("INSERT INTO photos (id, project_id, item_no, mime, data, caption, created_by, created_at) VALUES (?,?,?,?,?,?,?,?)")
      .bind(id, p.id, itemNo, mime, data, String(body.caption || ""), user.id, nowISO())
      .run();
    return json({ photo: { id, project_id: p.id, item_no: itemNo, caption: String(body.caption || ""), created_at: nowISO() } }, 200, origin);
  }

  if (seg[0] === "photos" && seg[1] && method === "GET") {
    const ph = await env.DB.prepare("SELECT * FROM photos WHERE id = ?").bind(seg[1]).first();
    if (!ph) return json({ error: "not_found" }, 404, origin);
    const p = await getProject(env, ph.project_id);
    if (!canSeeProject(user, p)) return json({ error: "forbidden" }, 403, origin);
    const b64 = String(ph.data).split(",")[1] || "";
    const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    return new Response(bin, {
      headers: { "content-type": ph.mime || "image/jpeg", "cache-control": "private, max-age=86400", ...corsHeaders(origin) },
    });
  }

  if (seg[0] === "photos" && seg[1] && method === "DELETE") {
    const ph = await env.DB.prepare("SELECT * FROM photos WHERE id = ?").bind(seg[1]).first();
    if (!ph) return json({ error: "not_found" }, 404, origin);
    const p = await getProject(env, ph.project_id);
    if (!canSeeProject(user, p)) return json({ error: "forbidden" }, 403, origin);
    if (user.role !== "owner" && ph.created_by !== user.id) return json({ error: "forbidden" }, 403, origin);
    await env.DB.prepare("DELETE FROM photos WHERE id = ?").bind(ph.id).run();
    return json({ ok: true }, 200, origin);
  }

  if (seg[0] === "contractors" && method === "POST") {
    const p = await getProject(env, body.projectId);
    if (!canSeeProject(user, p)) return json({ error: "forbidden" }, 403, origin);
    if (user.role !== "owner") return json(badRequest("سجل المقاولين لصاحب المكتب"), 403, origin);
    const name = String(body.name || "").trim();
    if (!name) return json(badRequest("اكتب اسم المقاول"), 400, origin);
    const id = crypto.randomUUID();
    await env.DB.prepare(
      "INSERT INTO contractors (id, office_id, project_id, name, item_no, trade, workers, agreed, paid, due, note, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)"
    )
      .bind(
        id,
        user.office_id,
        p.id,
        name,
        parseInt(body.itemNo, 10) || null,
        String(body.trade || ""),
        parseInt(body.workers, 10) || 0,
        Number(body.agreed) || 0,
        Number(body.paid) || 0,
        body.due ? 1 : 0,
        String(body.note || ""),
        nowISO()
      )
      .run();
    return json({ id }, 200, origin);
  }

  if (seg[0] === "contractors" && seg[1] && method === "PATCH") {
    const c = await env.DB.prepare("SELECT * FROM contractors WHERE id = ?").bind(seg[1]).first();
    if (!c || c.office_id !== user.office_id) return json({ error: "forbidden" }, 403, origin);
    const p = await getProject(env, c.project_id);
    if (!canSeeProject(user, p)) return json({ error: "forbidden" }, 403, origin);
    if (user.role !== "owner") return json(badRequest("سجل المقاولين لصاحب المكتب"), 403, origin);
    const fields = [];
    const vals = [];
    const map = { name: "name", trade: "trade", note: "note" };
    for (const k of Object.keys(map)) {
      if (body[k] !== undefined) {
        fields.push(`${map[k]} = ?`);
        vals.push(String(body[k]));
      }
    }
    for (const [k, col] of [["itemNo", "item_no"], ["workers", "workers"]]) {
      if (body[k] !== undefined) {
        fields.push(`${col} = ?`);
        vals.push(parseInt(body[k], 10) || 0);
      }
    }
    for (const [k, col] of [["agreed", "agreed"], ["paid", "paid"]]) {
      if (body[k] !== undefined) {
        fields.push(`${col} = ?`);
        vals.push(Number(body[k]) || 0);
      }
    }
    if (body.due !== undefined) {
      fields.push("due = ?");
      vals.push(body.due ? 1 : 0);
    }
    if (fields.length) {
      vals.push(c.id);
      await env.DB.prepare(`UPDATE contractors SET ${fields.join(", ")} WHERE id = ?`).bind(...vals).run();
    }
    return json({ ok: true }, 200, origin);
  }

  if (seg[0] === "contractors" && seg[1] && method === "DELETE") {
    const c = await env.DB.prepare("SELECT * FROM contractors WHERE id = ?").bind(seg[1]).first();
    if (!c || c.office_id !== user.office_id) return json({ error: "forbidden" }, 403, origin);
    if (user.role !== "owner") return json(badRequest("سجل المقاولين لصاحب المكتب"), 403, origin);
    await env.DB.prepare("DELETE FROM contractors WHERE id = ?").bind(c.id).run();
    return json({ ok: true }, 200, origin);
  }

  if (seg[0] === "invite" && method === "POST") {
    if (user.role !== "owner") return json(badRequest("الدعوات لصاحب المكتب بس"), 403, origin);
    const code = randHex(3).toUpperCase() + "-" + randHex(3).toUpperCase();
    const exp = new Date(Date.now() + 30 * 864e5).toISOString();
    await env.DB.prepare("INSERT INTO invites (code, office_id, role, created_by, created_at, expires_at) VALUES (?,?,?,?,?,?)")
      .bind(code, user.office_id, "engineer", user.id, nowISO(), exp)
      .run();
    return json({ invite: { code, expires_at: exp } }, 200, origin);
  }

  if (seg[0] === "password" && method === "POST") {
    const oldPw = String(body.oldPassword || "");
    const newPw = String(body.newPassword || "");
    const pwErr2 = checkPassword(newPw, user.email, user.name);
    if (pwErr2) return json(badRequest(pwErr2), 400, origin);
    const u = await env.DB.prepare("SELECT * FROM users WHERE id = ?").bind(user.id).first();
    const oldHash = await hashPassword(oldPw, u.salt, env.PEPPER, u.iter || 60000);
    if (!safeEqual(oldHash, u.pass_hash)) return json(badRequest("كلمة السر القديمة غلط"), 401, origin);
    const salt = randHex(16);
    const hash = await hashPassword(newPw, salt, env.PEPPER, ITER);
    await env.DB.prepare("UPDATE users SET pass_hash = ?, salt = ?, iter = ?, must_change = 0 WHERE id = ?")
      .bind(hash, salt, ITER, user.id).run();
    const h = req.headers.get("authorization") || "";
    const keep = await sha256hex(h.slice(7).trim());
    await env.DB.prepare("DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?").bind(user.id, keep).run();
    return json({ ok: true }, 200, origin);
  }

  if (seg[0] === "members" && seg[1] && seg[2] === "reset" && method === "POST") {
    if (user.role !== "owner") return json(badRequest("ده لصاحب المكتب بس"), 403, origin);
    const m = await env.DB.prepare("SELECT id, role, office_id FROM users WHERE id = ?").bind(seg[1]).first();
    if (!m || m.office_id !== user.office_id) return json({ error: "forbidden" }, 403, origin);
    if (m.role === "owner") return json(badRequest("صاحب المكتب بيغير كلمة سره بنفسه"), 400, origin);
    const temp = tmpPassword();
    const salt = randHex(16);
    const hash = await hashPassword(temp, salt, env.PEPPER, ITER);
    await env.DB.prepare("UPDATE users SET pass_hash = ?, salt = ?, iter = ?, must_change = 1, fails = 0, locked_until = NULL WHERE id = ?")
      .bind(hash, salt, ITER, m.id).run();
    await env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(m.id).run();
    return json({ tempPassword: temp }, 200, origin);
  }

  if (seg[0] === "project-items" && method === "POST") {
    if (user.role !== "owner") return json(badRequest("ترتيب البنود لصاحب المكتب بس"), 403, origin);
    const p = await getProject(env, body.projectId);
    if (!canSeeProject(user, p)) return json({ error: "forbidden" }, 403, origin);
    const list = Array.isArray(body.items) ? body.items.slice(0, 200) : [];
    const stmts = list.map((r) => {
      const no = parseInt(r.no, 10);
      const deps = Array.isArray(r.deps)
        ? r.deps.map((x) => parseInt(x, 10)).filter((x) => x >= 1 && x <= 200 && x !== no).join(",")
        : "";
      const pos = parseInt(r.pos, 10) || no;
      return env.DB.prepare(
        "INSERT INTO project_items (project_id, item_no, deps, pos) VALUES (?,?,?,?) ON CONFLICT(project_id, item_no) DO UPDATE SET deps = excluded.deps, pos = excluded.pos"
      ).bind(p.id, no, deps, pos);
    });
    if (stmts.length) await env.DB.batch(stmts);
    return json({ ok: true, count: stmts.length }, 200, origin);
  }

  if (seg[0] === "members" && seg[1] && method === "PATCH") {
    if (user.role !== "owner") return json(badRequest("ده لصاحب المكتب بس"), 403, origin);
    const m = await env.DB.prepare("SELECT id, role, office_id FROM users WHERE id = ?").bind(seg[1]).first();
    if (!m || m.office_id !== user.office_id) return json({ error: "forbidden" }, 403, origin);
    if (m.role === "owner") return json(badRequest("صاحب المكتب بيشوف الفلوس دايمًا"), 400, origin);
    if (body.showMoney !== undefined) {
      await env.DB.prepare("UPDATE users SET show_money = ? WHERE id = ?").bind(body.showMoney ? 1 : 0, m.id).run();
    }
    return json({ ok: true }, 200, origin);
  }

  return json({ error: "not_found", path }, 404, origin);
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }
    try {
      return await route(request, env, new URL(request.url));
    } catch (e) {
      return json({ error: "server", detail: String((e && e.message) || e) }, 500, origin);
    }
  },
};
