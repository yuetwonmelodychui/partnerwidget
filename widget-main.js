// Partner widget — MAIN CODE (loaded by loader.js on each phone).
//
// You edit THIS file, push it to GitHub, and both phones get the new version
// on their next refresh. Nothing to re-paste.
//
// • On the home screen it SHOWS your partner's mood, note, in-class status,
//   unicorn points, and a bubu/dudu photo that rotates hourly.
// • TAP it (or run it in the app) and a menu pops up to update YOUR status.
//
// SUPABASE_URL, SUPABASE_ANON_KEY and WHO are NOT in this file: each phone's
// loader passes them in. That way the key and "who am I" stay on the phone.

const NAMES = { a: "Melly", b: "Safally" };
const PARTNER = WHO === "a" ? "b" : "a";
const NO_MOOD = "🚫";
const PHOTO_BUCKET = "photos"; // Supabase Storage bucket (public)

// Mood emojis (happy → sleepy → sad/angry; 🚫 = clear).
const MOOD_EMOJIS = ["😃", "🥰", "😘", "🤣", "😉", "🤡", "😐", "🥱", "😴", "😵‍💫", "😖", "😢", "🤬", "👿", "🚫"];
// Point values you can give.
const POINT_VALUES = [1, 3, 5, 10, 1000];

// ┌── EDITABLE LISTS now live in Supabase (table: config), so BOTH phones ──┐
// │  share them and you change them once in the Supabase dashboard — no    │
// │  re-pasting. The values below are only a FALLBACK, used if the phone   │
// │  is offline or the config row can't be loaded. See config.sql.        │
// └───────────────────────────────────────────────────────────────────────┘

// Tapping "i miss you" sends a random one of these.
let MISS_MESSAGES = [
  "i meesu", "mashu", "babu", "tinking of u :3", "meep meeeeeep", "meep moop",
  "poom peem", "squeeble", "rawr", "boop", "booooop boop bop", "meow", "oink oink", "moochie",
];
// Photos that rotate hourly (must match files uploaded to the "photos" bucket).
let ROTATION = [
  "bubududu_foodie.jpg", "bubududu_picnic.jpg", "bubududu_hearthands.jpg", "bubududu_wedding.jpg",
  "bubududu_grass.jpg", "bubududu_painting.jpg", "bubududu_photography.jpg", "bubududu_squish.jpg",
  "bubududu_hair.jpg", "bubududu_goofy.jpg", "bubududu_fastfood.jpg", "dudu_banana.jpg",
];

// Class schedules come from Supabase (schedule_items / config tables).
// Kept empty here so class locations never sit in this public file.
let SCHEDULES = { a: [], b: [] };

// ---- Supabase REST helpers --------------------------------------------------
const HEADERS = { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` };

async function getRow(key, select = "*") {
  const req = new Request(`${SUPABASE_URL}/rest/v1/profiles?key=eq.${key}&select=${select}`);
  req.headers = HEADERS;
  const rows = await req.loadJSON();
  return (rows && rows[0]) || {};
}
async function patchRow(key, body) {
  const req = new Request(`${SUPABASE_URL}/rest/v1/profiles?key=eq.${key}`);
  req.method = "PATCH";
  req.headers = Object.assign({}, HEADERS, { "Content-Type": "application/json", Prefer: "return=minimal" });
  req.body = JSON.stringify(body);
  await req.load();
}
// Append one row to the shared point history log.
async function logPoint(from, to, amount, reason) {
  const req = new Request(`${SUPABASE_URL}/rest/v1/point_log`);
  req.method = "POST";
  req.headers = Object.assign({}, HEADERS, { "Content-Type": "application/json", Prefer: "return=minimal" });
  req.body = JSON.stringify({ from_key: from, to_key: to, amount: amount, reason: reason || "" });
  await req.load();
}

// Pull the shared, editable lists from the config table. If anything is missing
// or the fetch fails, we keep the hardcoded fallbacks above so the widget still works.
async function loadConfig() {
  try {
    const req = new Request(`${SUPABASE_URL}/rest/v1/config?id=eq.1&select=miss_messages,rotation,schedules`);
    req.headers = HEADERS;
    const rows = await req.loadJSON();
    const c = rows && rows[0];
    if (!c) return;
    if (Array.isArray(c.miss_messages) && c.miss_messages.length) MISS_MESSAGES = c.miss_messages;
    if (Array.isArray(c.rotation) && c.rotation.length) ROTATION = c.rotation;
    if (c.schedules && (Array.isArray(c.schedules.a) || Array.isArray(c.schedules.b))) SCHEDULES = c.schedules;
  } catch (e) { /* offline / no config row — keep fallbacks */ }
}

// Read editable class rows from Supabase. This replaces the old single JSON
// schedule list when the schedule_items table has been set up.
async function loadSchedules() {
  try {
    const req = new Request(`${SUPABASE_URL}/rest/v1/schedule_items?select=person_key,title,room,days,start_time,end_time&order=start_time.asc`);
    req.headers = HEADERS;
    const rows = await req.loadJSON();
    if (!Array.isArray(rows) || !rows.length) return;
    const schedules = { a: [], b: [] };
    for (const row of rows) {
      if (!schedules[row.person_key]) continue;
      schedules[row.person_key].push({
        title: row.title,
        room: row.room || "",
        days: Array.isArray(row.days) ? row.days : [],
        start: row.start_time,
        end: row.end_time,
      });
    }
    SCHEDULES = schedules;
  } catch (e) { /* table has not been set up / offline — keep existing schedule */ }
}

// ---- time / schedule --------------------------------------------------------
function fmtTime(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  const ampm = h >= 12 ? "pm" : "am";
  const h12 = ((h + 11) % 12) + 1;
  return `${h12}:${String(m).padStart(2, "0")}${ampm}`;
}
// "just now", "5m ago", "2h ago", "3d ago" from an ISO timestamp.
function timeAgo(iso) {
  if (!iso) return "";
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return m + "m ago";
  const h = Math.floor(m / 60);
  if (h < 24) return h + "h ago";
  return Math.floor(h / 24) + "d ago";
}
function nyInfo() {
  const d = new Date();
  const wd = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short" }).format(d);
  const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(wd);
  const [hh, mm] = new Intl.DateTimeFormat("en-GB", { timeZone: "America/New_York", hour: "2-digit", minute: "2-digit", hour12: false })
    .format(d).split(":").map(Number);
  return { day, mins: hh * 60 + mm };
}
function evaluateBusy(list) {
  const { day, mins } = nyInfo();
  const toMin = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
  const todays = (list || []).filter((b) => b.days.includes(day)).sort((a, b) => toMin(a.start) - toMin(b.start));
  for (const b of todays) {
    if (mins >= toMin(b.start) && mins < toMin(b.end)) {
      return { busy: true, label: `In ${b.title}`, sub: `${b.room ? b.room + " · " : ""}until ${fmtTime(b.end)}` };
    }
  }
  return { busy: false, label: "Not in class", sub: "" };
}
async function loadPhoto() {
  const idx = Math.floor(Date.now() / 3600000) % ROTATION.length;
  try {
    const req = new Request(`${SUPABASE_URL}/storage/v1/object/public/${PHOTO_BUCKET}/${ROTATION[idx]}`);
    return await req.loadImage();
  } catch (e) { return null; }
}

// ============================================================================
//  INTERACTIVE MENU (runs when you tap the widget / run in app)
// ============================================================================
async function runMenu() {
  const menu = new Alert();
  menu.title = `You are ${NAMES[WHO]}`;
  menu.message = "What do you want to do?";

  // [label, handler] — order = display order. Add/remove freely; no index bugs.
  const actions = [
    ["👁  Preview widget", async () => { const w = await buildWidget(); return w.presentSmall(); }],
    ["😀  Set my mood", setMood],
    ["💌  Send i miss you", sendMiss],
    [`🦄  Give ${NAMES[PARTNER]} unicorn points`, givePoints],
    ["🎯  Goals", showGoals],
    ["🏆  Point history", showPointHistory],
    ["😤  Set mad about…", setMad],
    ["🧹  Clear mad", clearMad],
  ];
  if (WHO === "a") { // extra tools only on Melly's phone
    actions.push(["👁  Test how text fits", testFit]);
    actions.push([`👀  See what ${NAMES[PARTNER]} sees`, seePartnerView]);
    actions.push(["♻️  Reset unicorn points", resetPoints]);
    actions.push(["🧪  Test notifications", testNotifications]);
  }

  actions.forEach(([label]) => menu.addAction(label));
  menu.addCancelAction("Close");
  const choice = await menu.presentSheet();
  if (choice >= 0 && actions[choice]) return actions[choice][1]();
}

// Type any text and preview how it looks in the widget's note / mad / point
// lines — nothing is saved or sent, just a local preview. (Melly's phone only.)
async function testFit() {
  const a = new Alert();
  a.title = "Test how text fits";
  a.message = "Type a message, mad reason, or point reason to see how it wraps on the widget. (Not saved or sent.)";
  a.addTextField("your text", "");
  a.addAction("Preview");
  a.addCancelAction("Cancel");
  const ok = await a.present();
  if (ok !== 0) return;
  const w = await buildWidget(WHO, a.textFieldValue(0) || "");
  await w.presentSmall(); // small = the size your home-screen widget uses
}

// Preview your partner's widget — i.e. what they see about you. (Melly's phone only.)
async function seePartnerView() {
  const w = await buildWidget(PARTNER);
  await w.presentSmall();
}

async function setMood() {
  const a = new Alert();
  a.title = "My mood";
  MOOD_EMOJIS.forEach((e) => a.addAction(e === NO_MOOD ? "🚫  (no mood)" : e));
  a.addCancelAction("Cancel");
  const i = await a.presentSheet();
  if (i >= 0) {
    await patchRow(WHO, { mood_emoji: MOOD_EMOJIS[i], updated_at: new Date().toISOString() });
    await done(MOOD_EMOJIS[i] === NO_MOOD ? "Mood cleared" : `Mood set to ${MOOD_EMOJIS[i]}`);
  }
}

async function sendMiss() {
  const msg = MISS_MESSAGES[Math.floor(Math.random() * MISS_MESSAGES.length)];
  await patchRow(WHO, { ping_kind: msg, thinking_at: new Date().toISOString(), updated_at: new Date().toISOString() });
  await done(`Sent to ${NAMES[PARTNER]}: “${msg}”`);
}

async function givePoints() {
  const pick = new Alert();
  pick.title = `Give ${NAMES[PARTNER]} points`;
  POINT_VALUES.forEach((v) => pick.addAction(`+${v}`));
  pick.addAction("✏️  Custom amount…");
  pick.addCancelAction("Cancel");
  const i = await pick.presentSheet();
  if (i < 0) return;
  const amount = i < POINT_VALUES.length ? POINT_VALUES[i] : await askNumber("How many points?", `For ${NAMES[PARTNER]}`);
  if (!amount) return;

  const why = new Alert();
  why.title = `+${amount} to ${NAMES[PARTNER]}`;
  why.addTextField("why? (optional)", "");
  why.addAction("Send");
  why.addCancelAction("Cancel");
  const ok = await why.present();
  if (ok !== 0) return;
  const reason = why.textFieldValue(0) || "";

  await addPoints(PARTNER, amount, reason);
  await done(`+${amount} sent 🦄`);
}

// Add points to someone + record it in the shared history.
async function addPoints(to, amount, reason) {
  const cur = await getRow(to, "points");
  const now = new Date().toISOString();
  await patchRow(to, { points: (cur.points || 0) + amount, point_reason: reason, point_at: now, updated_at: now });
  await logPoint(WHO, to, amount, reason);
}

// Show the full shared point history (both phones read the same log).
async function showPointHistory() {
  let rows = [];
  try {
    const req = new Request(`${SUPABASE_URL}/rest/v1/point_log?select=*&order=created_at.desc&limit=100`);
    req.headers = HEADERS;
    rows = await req.loadJSON();
  } catch (e) {}

  const table = new UITable();
  const header = new UITableRow();
  header.isHeader = true;
  header.addText("🦄 Unicorn point history");
  table.addRow(header);

  if (!rows || !rows.length) {
    const r = new UITableRow();
    r.addText("No points given yet.");
    table.addRow(r);
  } else {
    for (const p of rows) {
      const d = new Date(p.created_at);
      const date = `${d.getMonth() + 1}/${d.getDate()}`;
      const title = `${NAMES[p.from_key] || p.from_key} → ${NAMES[p.to_key] || p.to_key}   +${p.amount}`;
      const sub = p.reason ? `${p.reason} · ${date}` : date;
      const r = new UITableRow();
      const cell = r.addText(title, sub);
      cell.titleFont = Font.mediumSystemFont(15);
      cell.subtitleColor = Color.gray();
      r.height = 52;
      table.addRow(r);
    }
  }
  await table.present();
}

// Reset the scoreboard to 0 – 0 for both people. History log is kept. (Melly's phone only.)
async function resetPoints() {
  const c = new Alert();
  c.title = "Reset unicorn points?";
  c.message = "Sets the scoreboard back to 0 – 0 for both of you. The history log is kept.";
  c.addAction("Reset");
  c.addCancelAction("Cancel");
  const ok = await c.presentAlert();
  if (ok !== 0) return;
  const now = new Date().toISOString();
  await patchRow("a", { points: 0, point_reason: "", point_at: null, updated_at: now });
  await patchRow("b", { points: 0, point_reason: "", point_at: null, updated_at: now });
  await done("Points reset to 0 – 0");
}

// ---- Goals ------------------------------------------------------------------
// You set a goal for your partner → they mark it done → you approve → they get
// the points. Table: goals (see goals.sql).
async function goalsReq(query, method, body) {
  const req = new Request(`${SUPABASE_URL}/rest/v1/goals${query}`);
  req.headers = Object.assign({}, HEADERS, { "Content-Type": "application/json", Prefer: "return=minimal" });
  if (method) req.method = method;
  if (body) req.body = JSON.stringify(body);
  return req;
}
async function loadGoals() {
  try {
    const req = await goalsReq("?status=neq.approved&select=*&order=created_at.asc");
    const rows = await req.loadJSON();
    return Array.isArray(rows) ? rows : null;
  } catch (e) { return null; }
}
async function updateGoal(id, body) { await (await goalsReq(`?id=eq.${id}`, "PATCH", body)).load(); }

async function choose(title, message, labels) {
  const a = new Alert();
  a.title = title;
  if (message) a.message = message;
  labels.forEach((l) => a.addAction(l));
  a.addCancelAction("Back");
  return a.presentSheet();
}

async function showGoals() {
  const goals = await loadGoals();
  if (!goals) return done("Couldn't load goals. (Has goals.sql been run in Supabase?)");
  const mine = goals.filter((g) => g.for_key === WHO);          // I have to do these
  const theirs = goals.filter((g) => g.from_key === WHO);       // I set these
  const toApprove = theirs.filter((g) => g.status === "done");

  const items = [[`➕  New goal for ${NAMES[PARTNER]}`, newGoal]];
  for (const g of toApprove) items.push([`👀  Approve: ${g.title} (+${g.points})`, () => reviewGoal(g)]);
  for (const g of mine) {
    const tag = g.status === "done" ? "⏳ waiting for approval" : `+${g.points}`;
    items.push([`🎯  ${g.title} · ${tag}`, () => myGoal(g)]);
  }
  for (const g of theirs.filter((g) => g.status === "open")) {
    items.push([`📝  ${NAMES[PARTNER]}: ${g.title} (+${g.points})`, () => theirOpenGoal(g)]);
  }
  const msg = `🎯 = your goals · 📝 = goals you set for ${NAMES[PARTNER]}` +
    (mine.length || theirs.length ? "" : "\nNo goals yet.");
  const i = await choose("🎯 Goals", msg, items.map((x) => x[0]));
  if (i >= 0) return items[i][1]();
}

async function newGoal() {
  const a = new Alert();
  a.title = `New goal for ${NAMES[PARTNER]}`;
  a.addTextField("e.g. drink 8 glasses of water", "");
  a.addAction("Next");
  a.addCancelAction("Cancel");
  if ((await a.present()) !== 0) return;
  const title = (a.textFieldValue(0) || "").trim();
  if (!title) return;
  const i = await choose("Worth how many points?", title, POINT_VALUES.map((v) => `+${v}`).concat(["✏️  Custom amount…"]));
  if (i < 0) return;
  const points = i < POINT_VALUES.length ? POINT_VALUES[i] : await askNumber("How many points?", title);
  if (!points) return;
  await (await goalsReq("", "POST", { from_key: WHO, for_key: PARTNER, title, points })).load();
  await done(`Goal set for ${NAMES[PARTNER]} 🎯`);
}

// Ask for a whole number above 0 (number keypad). Returns null if cancelled.
async function askNumber(title, message) {
  const a = new Alert();
  a.title = title;
  if (message) a.message = message;
  const f = a.addTextField("e.g. 7", "");
  if (f && f.setNumberPadKeyboard) f.setNumberPadKeyboard();
  a.addAction("OK");
  a.addCancelAction("Cancel");
  if ((await a.present()) !== 0) return null;
  const n = parseInt(a.textFieldValue(0), 10);
  if (!(n > 0)) { await done("Please type a number above 0"); return null; }
  return n;
}

async function myGoal(g) {
  if (g.status === "done") return done(`Waiting for ${NAMES[PARTNER]} to approve “${g.title}”`);
  const i = await choose(g.title, `+${g.points} when ${NAMES[PARTNER]} approves`, ["✅  I did it!"]);
  if (i !== 0) return;
  await updateGoal(g.id, { status: "done", done_at: new Date().toISOString() });
  await done(`Sent to ${NAMES[PARTNER]} for approval ✅`);
}

async function reviewGoal(g) {
  const i = await choose(`${NAMES[PARTNER]} says they did it`, g.title, [`🦄  Approve (+${g.points})`, "🙅  Not yet"]);
  if (i === 0) {
    await updateGoal(g.id, { status: "approved", approved_at: new Date().toISOString() });
    await addPoints(PARTNER, g.points, `🎯 ${g.title}`);
    await done(`+${g.points} sent 🦄`);
  } else if (i === 1) {
    await updateGoal(g.id, { status: "open", done_at: null });
    await done("Sent back as not done yet");
  }
}

async function theirOpenGoal(g) {
  const i = await choose(g.title, `Goal for ${NAMES[PARTNER]} · +${g.points}`, ["🗑  Delete this goal"]);
  if (i !== 0) return;
  await (await goalsReq(`?id=eq.${g.id}`, "DELETE")).load();
  await done("Goal deleted");
}

async function setMad() {
  const a = new Alert();
  a.title = `${NAMES[WHO]} is mad about…`;
  a.addTextField("what happened", "");
  a.addAction("Send");
  a.addCancelAction("Cancel");
  const ok = await a.present();
  if (ok !== 0) return;
  const now = new Date().toISOString();
  await patchRow(WHO, { mad_reason: a.textFieldValue(0) || "", mad_at: now, updated_at: now });
  await done("Sent to your partner");
}

async function clearMad() {
  await patchRow(WHO, { mad_reason: "", mad_at: null, updated_at: new Date().toISOString() });
  await done("Cleared");
}

async function done(text) {
  const a = new Alert();
  a.title = text;
  a.addAction("OK");
  await a.presentAlert();
}

// ============================================================================
//  WIDGET DISPLAY (runs on the home screen) — photo fills it, tiny info strip.
// ============================================================================
function recent(iso, hours) {
  return iso && (Date.now() - new Date(iso).getTime()) < hours * 3600e3;
}

// Darken a photo so white text stays readable on top of it.
function darken(img, alpha) {
  const ctx = new DrawContext();
  ctx.size = img.size;
  ctx.respectScreenScale = true;
  ctx.drawImageInRect(img, new Rect(0, 0, img.size.width, img.size.height));
  ctx.setFillColor(new Color("#000000", alpha));
  ctx.fillRect(new Rect(0, 0, img.size.width, img.size.height));
  return ctx.getImage();
}

function line(w, text, size, opacity, shadow) {
  const t = w.addText(text);
  t.font = size >= 13 ? Font.boldSystemFont(size) : Font.systemFont(size);
  t.textColor = new Color("#ffffff", opacity);
  t.lineLimit = 2;
  if (shadow) { t.shadowColor = new Color("#000000", 0.85); t.shadowRadius = 3; }
  return t;
}

// who = whose eyes we render through (defaults to you). sample = optional text to
// force into the note/mad/point lines for a fit test.
async function buildWidget(who = WHO, sample) {
  const partnerKey = who === "a" ? "b" : "a";
  const w = new ListWidget();
  w.backgroundColor = new Color("#000000");
  w.setPadding(12, 13, 12, 13);

  let partner = {}, me = {}, photo = null, goals = null;
  try { [partner, me, photo, goals] = await Promise.all([getRow(partnerKey), getRow(who), loadPhoto(), loadGoals()]); } catch (e) {}
  if (who === WHO && sample == null) fetched = { partner: Object.assign({}, partner), me: Object.assign({}, me), goals };

  // Fit-test mode: drop the same sample text into all three free-text lines
  // (💌 note, 😤 mad, 🦄 point) with fresh timestamps so they all show at once.
  if (sample != null) {
    const now = new Date().toISOString();
    partner.ping_kind = sample;   partner.thinking_at = now;
    partner.mad_reason = sample;  partner.mad_at = now;
    me.point_reason = sample;     me.point_at = now;
  }

  const status = evaluateBusy(SCHEDULES[partnerKey]);

  // Photo fills the square, dimmed.
  if (photo) w.backgroundImage = darken(photo, 0.55);

  // Name + small mood emoji on one line.
  const top = w.addStack();
  top.centerAlignContent();
  const nm = top.addText(NAMES[partnerKey]);
  nm.font = Font.mediumSystemFont(12);
  nm.textColor = new Color("#ffffff", 0.8);
  nm.shadowColor = new Color("#000000", 0.85); nm.shadowRadius = 3;
  if (partner.mood_emoji && partner.mood_emoji !== NO_MOOD) {
    top.addSpacer(5);
    const e = top.addText(partner.mood_emoji);
    e.font = Font.systemFont(16);
    e.shadowColor = new Color("#000000", 0.7); e.shadowRadius = 3;
  }
  w.addSpacer(4);

  // In-class status (+ room/until).
  line(w, `${status.busy ? "🔴" : "🟢"} ${status.label}`, 13, 1, true);
  if (status.sub) line(w, status.sub, 9, 0.7, true);

  // Latest note.
  if (partner.ping_kind && recent(partner.thinking_at, 12)) {
    w.addSpacer(2);
    line(w, `💌 ${partner.ping_kind} · ${timeAgo(partner.thinking_at)}`, 11, 0.95, true);
  }

  // Mad note.
  if (partner.mad_reason && recent(partner.mad_at, 5)) {
    line(w, `😤 ${partner.mad_reason}`, 10, 0.9, true);
  }

  // Points YOU received + why (set by your partner).
  if (me.point_reason && recent(me.point_at, 24)) {
    line(w, `🦄 you got a point: ${me.point_reason}`, 10, 0.9, true);
  }

  w.addSpacer();

  // Points tally.
  const mePts = (me.points != null ? me.points : 0);
  const partnerPts = (partner.points != null ? partner.points : 0);
  let tally = who === "a"
    ? `🦄 ${NAMES.a} ${mePts} · ${NAMES.b} ${partnerPts}`
    : `🦄 ${NAMES.a} ${partnerPts} · ${NAMES.b} ${mePts}`;
  // 🎯 count = goals you still have to do + goals waiting for your approval.
  const goalCount = (goals || []).filter((g) =>
    (g.for_key === who && g.status === "open") || (g.from_key === who && g.status === "done")).length;
  if (goalCount) tally += ` · 🎯${goalCount}`;
  line(w, tally, 10, 0.85, true);

  return w;
}

// ============================================================================
//  NOTIFICATIONS — on each widget refresh, compare with what we saw last time
//  and send an iPhone notification for anything new from your partner.
//  (Only as often as iOS refreshes the widget: ~15–60 min, sometimes longer.)
// ============================================================================
let fetched = null; // rows from the last buildWidget() for this phone
const SEEN_FILE = FileManager.local().joinPath(FileManager.local().documentsDirectory(), "us-seen.json");

function loadSeen() {
  const fm = FileManager.local();
  try { return fm.fileExists(SEEN_FILE) ? JSON.parse(fm.readString(SEEN_FILE)) : null; } catch (e) { return null; }
}
function newer(a, b) { return a && (!b || new Date(a) > new Date(b)); }

let notifyDelay = 0; // seconds; the test button uses a delay so you can leave the app
async function notify(title, body) {
  const n = new Notification();
  n.title = title;
  n.body = body;
  n.openURL = URLScheme.forRunningScript(); // tap → opens the Us menu
  if (notifyDelay) n.setTriggerDate(new Date(Date.now() + notifyDelay * 1000));
  await n.schedule();
}

// Pretend this phone has never seen your partner's latest stuff, then run the
// real check. Sends notifications for what's there now. Nothing in the database changes.
async function testNotifications() {
  await buildWidget();
  if (!fetched || !fetched.partner.key) return done("Couldn't load data — check internet");
  FileManager.local().writeString(SEEN_FILE, JSON.stringify({
    mood: "", thinking_at: "2000-01-01T00:00:00Z", mad_at: "2000-01-01T00:00:00Z",
    my_points: (fetched.me.points || 0) - 1, point_at: "2000-01-01T00:00:00Z",
    goals_for_me: [], goals_done: [],
  }));
  notifyDelay = 5;
  await checkForNews();
  notifyDelay = 0;
  await done("Tap OK, then go to your home screen. Notifications arrive in about 5 seconds.");
}

async function checkForNews() {
  if (!fetched || !fetched.partner.key) return; // fetch failed — try next time
  const p = fetched.partner, me = fetched.me;
  const seen = loadSeen();
  const now = {
    mood: p.mood_emoji || "", thinking_at: p.thinking_at || null, mad_at: p.mad_at || null,
    my_points: me.points || 0, point_at: me.point_at || null,
    goals_for_me: seen && seen.goals_for_me, goals_done: seen && seen.goals_done,
  };
  const goals = fetched.goals;
  if (goals) { // null = goals didn't load; keep what we remembered
    now.goals_for_me = goals.filter((g) => g.for_key === WHO).map((g) => g.id);
    now.goals_done = goals.filter((g) => g.from_key === WHO && g.status === "done").map((g) => g.id);
  }
  FileManager.local().writeString(SEEN_FILE, JSON.stringify(now));
  if (!seen) return; // first run: just remember, don't notify about old stuff

  const who = NAMES[PARTNER];
  if (now.mood !== seen.mood && now.mood && now.mood !== NO_MOOD) await notify(who, `mood: ${now.mood}`);
  if (newer(now.thinking_at, seen.thinking_at) && p.ping_kind) await notify(`${who} 💌`, p.ping_kind);
  if (newer(now.mad_at, seen.mad_at) && p.mad_reason) await notify(`${who} is mad 😤`, p.mad_reason);
  if (now.my_points > seen.my_points && newer(now.point_at, seen.point_at)) {
    await notify(`${who} gave you +${now.my_points - seen.my_points} 🦄`, me.point_reason || "unicorn points!");
  }
  // Goals (skipped the first time, when there's nothing remembered to compare to).
  if (goals && Array.isArray(seen.goals_for_me)) {
    for (const g of goals.filter((g) => g.for_key === WHO && !seen.goals_for_me.includes(g.id))) {
      await notify(`${who} set you a goal 🎯`, `${g.title} (+${g.points})`);
    }
  }
  if (goals && Array.isArray(seen.goals_done)) {
    for (const g of goals.filter((g) => g.from_key === WHO && g.status === "done" && !seen.goals_done.includes(g.id))) {
      await notify(`${who} did a goal ✅`, `${g.title} · open Goals to approve`);
    }
  }
}

// ============================================================================
//  ENTRY POINT
// ============================================================================
await loadConfig(); // fetch shared lists from Supabase (falls back to the values above)
await loadSchedules(); // use easy-to-edit schedule rows when the table exists

if (config.runsInWidget) {
  const w = await buildWidget();
  try { await checkForNews(); } catch (e) { /* never break the widget over a notification */ }
  Script.setWidget(w);
} else {
  // Tapped / run in app → show the update menu.
  await runMenu();
}
Script.complete();
