/* StreamX: keeps the "Netflix", "Netflix Single Slot", "Amazon Prime Video", "Crunchyroll", "Spotify", "HBO Max", "Hoichoi", "Disney+" and "ChatGPT" tabs of the "Track Accounts" Google Sheet in step with the admin panel.
   Paste this into Extensions > Apps Script of that spreadsheet, set SECRET, then Deploy > New deployment > Web app
   (Execute as: Me, Who has access: Anyone). Put the web app URL in Vercel as TRACK_SHEET_WEBHOOK_URL and the same secret as TRACK_SHEET_WEBHOOK_SECRET.

   Netflix tab: 20 blocks of 10 rows, one block per Netflix account. Slot 1 = Signature, slots 2-4 = Private, slots 5-10 = Shared.
   Amazon Prime Video tab: 20 blocks of 6 rows, one block per account (6 profiles). Column O ("1ST SLOT") says "First slot" for the customer who holds the OTP slot.
   Crunchyroll tab: 20 blocks of 5 rows, one block per account (5 profiles).
   Hoichoi tab: 30 blocks of 3 rows, one block per account (3 profiles).
   Spotify tab: 20 blocks of 6 rows, one block per account (family plan, 6 slots).
   ChatGPT tab: 10 blocks of 12 rows, one block per shared account (12 users). Only the shared plans are sent.
   Column A of slot 1 holds the account email, B/C and the days-left/status columns are formulas, the last column holds the panel's subscription id (that is how a row is found again).
   The panel sends: upsert {rows:[...]} when a user is added or changed, delete {ids:[...]} when a user is deleted.
   A delete clears the customer details of that slot and keeps the account email. */

var SECRET = "CHANGE_ME";
var SHEET_ID = "1lXyphwS1UaQkDFYOYdtIZBiIsAD2ZSf0V7QfCanRJ6I";
// Every tab lists its columns: "type" is the profile-type column, "fields" are the data columns that start at "first" (in this order; the panel's data),
// "id" is the subscription-id column, "cols" is how many columns are read. Columns in between (days left, status bar) are formulas and are never written.
var F9 = ["name", "pin", "phone", "wa", "email", "plan", "start", "end", "dev"];   // "wa" = the customer's WhatsApp name, right after MOBILE; "email" = CUSTOMER MAIL, right after WHATSAPP NAME
// "ch" is the SOURCE column (the panel's channel, "Website" when it sends none); it sits after the days-left and status columns.
var TABS = {
  "Netflix":             { blocks: 20,  size: 10, cols: 16, type: 2, first: 3, fields: F9,             ch: 14, id: 15 },
  "Netflix Single Slot": { blocks: 500, size: 1,  cols: 14, type: 1, first: 2, fields: F9.slice(0, 8), ch: 12, id: 13 },
  "Amazon Prime Video":  { blocks: 30,  size: 6,  cols: 16, type: 2, first: 3, fields: F9.slice(0, 8), ch: 13, id: 14, fs: 15, noSort: true },
  "Crunchyroll":         { blocks: 20,  size: 5,  cols: 15, type: 2, first: 3, fields: F9.slice(0, 8), ch: 13, id: 14, noSort: true },
  "HBO Max":             { blocks: 20,  size: 10, cols: 16, type: 2, first: 3, fields: F9,             ch: 14, id: 15, noSort: true },
  "Hoichoi":             { blocks: 30,  size: 3,  cols: 13, type: 2, first: 3, fields: ["phone", "wa", "email", "start", "end", "dev"], ch: 11, id: 12, noSort: true },
  "Spotify":             { blocks: 20,  size: 6,  cols: 15, type: 2, first: 3, fields: ["act", "name", "phone", "wa", "email", "plan", "start", "end"], ch: 13, id: 14 },
  "ChatGPT":             { blocks: 10,  size: 12, cols: 14, type: 2, first: 3, fields: ["phone", "wa", "email", "plan", "start", "end", "dev"], ch: 12, id: 13, noSort: true }   // 12 users per shared account; D..J = mobile, WhatsApp name, customer mail, plan, start, renew, logged-in device; L = source; M = sub id; N = pasted device line
};
// Every other service has its own tab with one customer per row (A account email, B "Standard", C..K name, PIN, mobile, WhatsApp, customer mail, plan, start, renew, logged-in device; L days left; M status bar; N source; O sub id).
["YouTube Premium", "Apple Music", "Paramount+", "Hulu", "JioHotstar", "ZEE5", "SonyLIV", "Apple TV+", "Chorki", "IPTV", "Audible", "Claude", "Gemini Plus", "Zoom Pro", "Adobe Express", "Adobe Lightroom", "Microsoft 365", "Google One", "CapCut", "Grammarly", "Gamma AI", "Quetext", "Truecaller", "Udemy", "Coursera", "LinkedIn Premium", "Scribd", "Skillshare", "Duolingo", "NordVPN", "Surfshark", "ExpressVPN", "Tinder Platinum", "Brazzers", "Ullu", "ALTT", "Atrangii", "FapHouse"].forEach(function (n) { TABS[n] = { blocks: 100, size: 1, cols: 15, type: 1, first: 2, fields: F9, ch: 13, id: 14, noSort: true }; });
TABS["Disney+"] = { blocks: 20, size: 10, cols: 16, type: 2, first: 3, fields: F9, ch: 14, id: 15, noSort: true };   // Disney+: like HBO Max, 10 profiles per account: slots 1-6 Private, 7-10 Shared (A account email, B slot, C profile type, D..L customer, M days left, N status bar, O source, P sub id)
TABS["JioHotstar"].cols = 16; TABS["JioHotstar"].sup = 15;   // JioHotstar has one extra column P = SUPPLIER (admin only)
TABS["Canva"] = { blocks: 100, size: 1, cols: 12, first: 1, fields: ["phone", "wa", "email", "plan", "act", "start", "end"], ch: 10, id: 11, noSort: true };   // Canva: no profile columns (A account email, B mobile, C WhatsApp, D customer mail, E plan, F activated on, G start, H renew; I days left; J status bar; K source; L sub id)
var SHEET_NAME = "Netflix", BLOCKS = 20, BLOCK_SIZE = 10, T = TABS["Netflix"];   // set by use_() for the tab being worked on
var FIRST_ROW = 2;
function use_(name) { var t = TABS[name]; if (!t) return false; SHEET_NAME = name; BLOCKS = t.blocks; BLOCK_SIZE = t.size; T = t; return true; }

function doPost(e) {
  try {
    var p = JSON.parse(e.postData.contents);
    if (!SECRET || SECRET === "CHANGE_ME" || p.secret !== SECRET) return out_({ ok: false, error: "wrong secret" });
    var lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      var res;
      if (p.event === "delete") {   // a deleted customer can be on either tab
        var cleared = 0;
        Object.keys(TABS).forEach(function (name) {
          var sh = SpreadsheetApp.openById(SHEET_ID).getSheetByName(name);
          if (sh && use_(name)) cleared += remove_(sh, p.ids || []).cleared;
        });
        res = { ok: true, cleared: cleared };
      } else {
        var tab = p.sheet || "Netflix";
        if (tab === "Prime Video") tab = "Amazon Prime Video";   // the tab used to be called "Prime Video"
        if (!use_(tab)) return out_({ ok: false, error: "unknown tab '" + tab + "'" });
        var sh = SpreadsheetApp.openById(SHEET_ID).getSheetByName(tab);
        if (!sh) return out_({ ok: false, error: "tab '" + tab + "' not found" });
        if (p.event !== "sort") {   // a customer whose plan moved to another tab (e.g. Shared -> Single Slot) is cleared from the old tab first
          var ids = (p.rows || []).map(function (r) { return r.id; });
          Object.keys(TABS).forEach(function (name) {
            if (name === tab) return;
            var o = SpreadsheetApp.openById(SHEET_ID).getSheetByName(name);
            if (o && use_(name)) remove_(o, ids);
          });
          use_(tab);
        }
        res = p.event === "sort" ? { ok: true, sorted: sortBlocks_(sh) } : upsert_(sh, p.rows || []);
      }
      SpreadsheetApp.flush();
      return out_(res);
    } finally { lock.releaseLock(); }
  } catch (err) { return out_({ ok: false, error: String(err) }); }
}

function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function norm_(s) { return String(s || "").trim().toLowerCase(); }
function plain_(s) { return String(s == null ? "" : s).replace(/^'/, ""); }
function date_(s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || "")); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : ""; }
function read_(sh) { return sh.getRange(FIRST_ROW, 1, BLOCKS * BLOCK_SIZE, T.cols).getValues(); }
function findId_(data, id) { for (var i = 0; i < data.length; i++) if (String(data[i][T.id]) === String(id)) return i; return -1; }

/* Changes are made in memory ("data") and written back once at the end, which keeps a batch of 100 rows to a few seconds. */
function clearRow_(data, i) {
  for (var k = 0; k < T.fields.length; k++) data[i][T.first + k] = "";   // the customer's details. The account email in column A stays.
  data[i][T.id] = "";                                                     // subscription id
  if (T.ch !== undefined) data[i][T.ch] = "";                             // source
  if (T.fs !== undefined) data[i][T.fs] = "";                             // first-slot mark
  if (T.sup !== undefined) data[i][T.sup] = "";                           // supplier (JioHotstar)
}

function fill_(data, i, r) {
  var v = {
    name: plain_(r.acct_profile), pin: r.pin === undefined ? data[i][T.first + T.fields.indexOf("pin")] : plain_(r.pin), phone: plain_(r.phone), wa: plain_(r.wa_name), channel: plain_(r.channel) || "Website",
    plan: r.plan, start: date_(r.start_date), end: date_(r.end_date), email: plain_(r.email), act: plain_(r.activated_on),
    dev: r.devices === undefined ? data[i][T.first + T.fields.indexOf("dev")] : plain_(r.devices)   // the panel's devices; kept as typed if the panel sends none
  };
  for (var k = 0; k < T.fields.length; k++) data[i][T.first + k] = v[T.fields[k]];
  data[i][T.id] = String(r.id);
  if (T.ch !== undefined) data[i][T.ch] = v.channel;
  if (T.fs !== undefined && r.first_slot !== undefined) data[i][T.fs] = r.first_slot ? "First slot" : "";
  if (T.sup !== undefined && r.supplier !== undefined) data[i][T.sup] = plain_(r.supplier);   // only the admin sees this column
}

/* A first-slot customer always sits in slot 1 of the account block: whoever is there swaps places with them. */
function toFirst_(data, i) {
  var bs = i - (i % BLOCK_SIZE);
  if (i === bs) return;
  var cols = [], k;
  for (k = 0; k < T.fields.length; k++) cols.push(T.first + k);
  cols.push(T.id); if (T.fs !== undefined) cols.push(T.fs);   // Spotify has no 1ST SLOT column: the customer is just moved to the first row of the account
  cols.forEach(function (c) { var t = data[bs][c]; data[bs][c] = data[i][c]; data[i][c] = t; });
}

function save_(sh, data) {
  var w = T.fields.length, d = [], n = [];
  for (var i = 0; i < data.length; i++) { d.push(data[i].slice(T.first, T.first + w)); n.push([data[i][T.id]]); }
  sh.getRange(FIRST_ROW, T.first + 1, data.length, w).setValues(d);
  sh.getRange(FIRST_ROW, T.id + 1, data.length, 1).setValues(n);
  if (T.ch !== undefined) sh.getRange(FIRST_ROW, T.ch + 1, data.length, 1).setValues(data.map(function (row) { return [row[T.ch]]; }));
  if (T.fs !== undefined) sh.getRange(FIRST_ROW, T.fs + 1, data.length, 1).setValues(data.map(function (row) { return [row[T.fs]]; }));
  if (T.sup !== undefined) sh.getRange(FIRST_ROW, T.sup + 1, data.length, 1).setValues(data.map(function (row) { return [row[T.sup]]; }));
}

function upsert_(sh, rows) {
  var data = read_(sh), done = 0, skipped = 0, errors = [], created = false;
  rows.forEach(function (r) {
    var acct = String(r.acct_email || "").trim();
    var at = findId_(data, r.id);
    if (at >= 0) {
      var bs = at - (at % BLOCK_SIZE);
      if ((!acct || norm_(data[bs][0]) === norm_(acct)) && (T.type === undefined || data[at][T.type] === r.type)) { fill_(data, at, r); if (r.first_slot) toFirst_(data, at); done++; return; }
      if (!acct) { fill_(data, at, r); if (r.first_slot) toFirst_(data, at); done++; return; }
      clearRow_(data, at);   // the account or the plan type changed: free the old slot and place it again
    }
    if (!acct) { skipped++; return; }   // no Netflix account assigned yet; it is placed when the account email is saved
    var block = -1, b;
    if (BLOCK_SIZE > 1) { for (b = 0; b < BLOCKS; b++) if (norm_(data[b * BLOCK_SIZE][0]) === norm_(acct)) { block = b; break; } }
    else {   // one customer per row: several customers can share one account email (e.g. Chorki), so each takes the next free row
      for (b = 0; b < BLOCKS; b++) if (!String(data[b][T.id]).trim() && !String(data[b][0]).trim()) { block = b; break; }
      if (block < 0) for (b = 0; b < BLOCKS; b++) if (!String(data[b][T.id]).trim()) { block = b; break; }
      if (block < 0) { errors.push("no free row for " + acct + " (id " + r.id + ")"); return; }
      sh.getRange(FIRST_ROW + block, 1).setValue(acct); data[block][0] = acct; created = true;
    }
    if (block < 0) {
      for (b = 0; b < BLOCKS; b++) if (!String(data[b * BLOCK_SIZE][0]).trim()) { block = b; break; }
      if (block < 0) { errors.push("no free account block for " + acct); return; }
      sh.getRange(FIRST_ROW + block * BLOCK_SIZE, 1).setValue(acct);
      data[block * BLOCK_SIZE][0] = acct;
      created = true;
    }
    prepBlock_(sh, data, block);   // a block that has no slot numbers / profile types yet gets them from the first block
    var slot = -1;
    for (var k = 0; k < BLOCK_SIZE; k++) {
      var j = block * BLOCK_SIZE + k;
      if ((T.type === undefined || data[j][T.type] === r.type) && !String(data[j][T.id])) { slot = j; break; }
    }
    if (slot < 0) { errors.push(acct + " has no free " + r.type + " slot (id " + r.id + ")"); return; }
    fill_(data, slot, r); if (r.first_slot) toFirst_(data, slot); done++;
  });
  save_(sh, data);
  if (created && !T.noSort) sortBlocks_(sh);   // a new account goes into its A-Z place (Amazon Prime Video keeps new accounts at the end)
  return errors.length ? { ok: false, error: errors.join("; "), done: done } : { ok: true, done: done, skipped: skipped };
}

/* A block whose profile-type cells are empty (a template row that was never filled in) is prepared from block 1: slot numbers, profile types and the days-left / status formulas are copied over, so the customer can be placed. */
function prepBlock_(sh, data, block) {
  if (T.type === undefined || block === 0) return;
  var top = block * BLOCK_SIZE, i, empty = true;
  for (i = 0; i < BLOCK_SIZE; i++) if (String(data[top + i][T.type]).trim()) { empty = false; break; }
  if (!empty) return;
  var src = sh.getRange(FIRST_ROW, 2, BLOCK_SIZE, T.type - 0), dst = sh.getRange(FIRST_ROW + top, 2, BLOCK_SIZE, T.type - 0);
  src.copyTo(dst);   // B..type column: slot number and profile type
  var fEnd = T.first + T.fields.length, fCols = (T.ch !== undefined ? T.ch : T.cols) - fEnd;
  if (fCols > 0) sh.getRange(FIRST_ROW, fEnd + 1, BLOCK_SIZE, fCols).copyTo(sh.getRange(FIRST_ROW + top, fEnd + 1, BLOCK_SIZE, fCols));   // days left, status bar
  SpreadsheetApp.flush();
  var fresh = sh.getRange(FIRST_ROW + top, 1, BLOCK_SIZE, T.type + 1).getValues();
  for (i = 0; i < BLOCK_SIZE; i++) for (var c = 1; c <= T.type; c++) data[top + i][c] = fresh[i][c];
}

function remove_(sh, ids) {
  var data = read_(sh), n = 0;
  ids.forEach(function (id) {
    var i;
    while ((i = findId_(data, id)) >= 0) { clearRow_(data, i); n++; }
  });
  if (n) save_(sh, data);
  return { ok: true, cleared: n };
}

/* Puts the account blocks in A-Z order of the account email (case does not matter). Blocks without an email stay at the bottom.
   A block moves as a whole: its slot-1 email, profile names, customers, dates, devices and subscription ids. */
function sortBlocks_(sh) {
  if (T.noSort) return false;   // Amazon Prime Video is kept in the order the accounts were added
  var data = read_(sh), items = [], b, k;
  for (b = 0; b < BLOCKS; b++) items.push({ b: b, key: norm_(data[b * BLOCK_SIZE][0]) });
  items.sort(function (x, y) {
    if (!x.key && !y.key) return x.b - y.b;
    if (!x.key) return 1;
    if (!y.key) return -1;
    return nat_(x.key, y.key) || x.b - y.b;
  });
  var moved = false;
  items.forEach(function (it, i) { if (it.b !== i) moved = true; });
  if (!moved) return false;
  var out = [];
  items.forEach(function (it) { for (k = 0; k < BLOCK_SIZE; k++) out.push(data[it.b * BLOCK_SIZE + k]); });
  save_(sh, out);
  items.forEach(function (it, i) {
    if (it.b !== i) sh.getRange(FIRST_ROW + i * BLOCK_SIZE, 1).setValue(data[it.b * BLOCK_SIZE][0]);
  });
  return true;
}

/* A-Z compare where numbers inside the text count by value, so ...bd.6 comes before ...bd.12. */
function nat_(a, b) {
  var x = a.match(/\d+|\D+/g) || [], y = b.match(/\d+|\D+/g) || [], n = Math.min(x.length, y.length);
  for (var i = 0; i < n; i++) {
    if (x[i] === y[i]) continue;
    var dx = /^\d/.test(x[i]), dy = /^\d/.test(y[i]);
    if (dx && dy) { var d = +x[i] - +y[i]; if (d) return d < 0 ? -1 : 1; continue; }
    return x[i] < y[i] ? -1 : 1;
  }
  return x.length - y.length;
}
