/*
 * Backend for izahben.github.io. Runs on Google Apps Script and saves to a private Google Sheet.
 *
 * SAFE TO PUBLISH: your secret key is NOT in this file. setup() makes one and keeps it in Script Properties.
 *   setup()  - run once. Creates the tables and prints your secret key in the Execution log.
 *   newKey() - run any time you want to replace the key. The old one stops working at once.
 */
var TZ = "Africa/Lagos";
var SERVICES = ["pcb", "consulting", "wiring", "projects", "other"];
var TIMES = ["Morning", "Afternoon", "Evening"];
var STATUSES = ["New", "Confirmed", "Done", "Declined"];
var MAX_BOOKINGS_A_DAY = 40; // stops spam from filling your inbox

function setup() {
  tab_("Visits", ["Time", "Day", "Visitor", "Page", "From", "Device"]);
  tab_("Bookings", ["Id", "Received", "Status", "Name", "Email", "Phone", "Service", "Date", "Time", "Details"]);
  if (props_().getProperty("ADMIN_KEY")) Logger.log("Already set up. Run newKey if you lost your secret key.");
  else newKey();
}

function newKey() {
  var key = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, "").slice(0, 40);
  props_().setProperty("ADMIN_KEY", key);
  Logger.log("YOUR SECRET KEY (save it, share it with nobody): " + key);
}

function doGet() { return json_({ ok: true, service: "portfolio" }); }

function doPost(e) {
  var d;
  try { d = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: "bad request" }); }
  if (!d || typeof d !== "object") return json_({ ok: false, error: "bad request" });
  if (d.action === "visit") return json_(visit_(d));
  if (d.action === "book") return json_(book_(d));
  // Everything below is private.
  var key = props_().getProperty("ADMIN_KEY");
  if (!key || typeof d.key !== "string" || d.key !== key) return json_({ ok: false, error: "wrong key" });
  if (d.action === "dashboard") return json_(dashboard_());
  if (d.action === "status") return json_(status_(d));
  if (d.action === "delete") return json_(remove_(d));
  return json_({ ok: false, error: "unknown action" });
}

/* ---------- Public ---------- */
function visit_(d) {
  if (!/^[a-z0-9]{8,40}$/.test(String(d.visitor))) return { ok: false, error: "bad visitor" };
  var now = new Date();
  tab_("Visits").appendRow([now, text_(day_(now), 10), text_(d.visitor, 40), text_(d.page, 80), text_(d.from, 80), d.device === "Phone" ? "Phone" : "Computer"]);
  return { ok: true };
}

function book_(d) {
  if (d.website) return { ok: true }; // hidden box that only robots fill in
  var b = { name: clean_(d.name, 80), email: clean_(d.email, 120), phone: clean_(d.phone, 30), service: clean_(d.service, 20), date: clean_(d.date, 10), time: clean_(d.time, 20), details: clean_(d.details, 2000) };
  if (!b.name || !b.details || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.email) || SERVICES.indexOf(b.service) < 0 || TIMES.indexOf(b.time) < 0 || !/^\d{4}-\d{2}-\d{2}$/.test(b.date) || b.date < day_(new Date()))
    return { ok: false, error: "Please check the form and try again." };
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var k = "BOOKED_" + day_(new Date()), last = props_().getProperty("BOOK_DAY") === k, n = last ? Number(props_().getProperty("BOOK_COUNT")) : 0;
    if (n >= MAX_BOOKINGS_A_DAY) return { ok: false, error: "Too many requests today. Please email me instead." };
    props_().setProperties({ BOOK_DAY: k, BOOK_COUNT: String(n + 1) });
    tab_("Bookings").appendRow([Utilities.getUuid(), new Date(), "New"].concat([b.name, b.email, b.phone, b.service, b.date, b.time, b.details].map(function (v) { return text_(v, 2000); })));
  } finally { lock.releaseLock(); }
  try { // the booking is already saved, so a mail problem must not lose it
    MailApp.sendEmail({ to: Session.getEffectiveUser().getEmail(), replyTo: b.email, subject: "New booking: " + b.name + " (" + b.service + ")",
      body: "Name: " + b.name + "\nEmail: " + b.email + "\nPhone: " + (b.phone || "-") + "\nService: " + b.service + "\nWhen: " + b.date + ", " + b.time + "\n\n" + b.details });
  } catch (err) { console.error(err); }
  return { ok: true };
}

/* ---------- Private ---------- */
function dashboard_() {
  var v = rows_("Visits"), days = {}, list = [], i, all = {}, week = {}, month = {}, pages = {}, from = {}, dev = {}, views30 = 0;
  for (i = 29; i >= 0; i--) { var k = day_(new Date(Date.now() - i * 864e5)); days[k] = { day: k, views: 0, seen: {} }; list.push(days[k]); }
  var week0 = list[23].day;
  v.forEach(function (r) {
    var id = String(r[2]), x = days[String(r[1])]; all[id] = 1;
    if (!x) return;
    x.views++; views30++; x.seen[id] = 1; month[id] = 1; if (x.day >= week0) week[id] = 1;
    add_(pages, r[3]); add_(from, r[4] || "Direct"); add_(dev, r[5]);
  });
  return {
    ok: true, sheet: SpreadsheetApp.getActiveSpreadsheet().getUrl(),
    visitors: { today: size_(list[29].seen), week: size_(week), month: size_(month), all: size_(all) }, views: { month: views30, all: v.length },
    days: list.map(function (x) { return { day: x.day, views: x.views, visitors: size_(x.seen) }; }),
    pages: top_(pages), from: top_(from), devices: top_(dev),
    bookings: rows_("Bookings").map(function (r) { return { id: r[0], received: new Date(r[1]).toISOString(), status: r[2], name: String(r[3]), email: String(r[4]), phone: String(r[5]), service: r[6], date: String(r[7]), time: r[8], details: String(r[9]) }; }).reverse()
  };
}
function status_(d) {
  if (STATUSES.indexOf(d.status) < 0) return { ok: false, error: "unknown status" };
  return change_(d.id, function (s, row) { s.getRange(row, 3).setValue(d.status); });
}
function remove_(d) { return change_(d.id, function (s, row) { s.deleteRow(row); }); }
function change_(id, fn) {
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var r = rows_("Bookings");
    for (var i = 0; i < r.length; i++) if (r[i][0] === id) { fn(tab_("Bookings"), i + 2); return { ok: true }; }
    return { ok: false, error: "booking not found" };
  } finally { lock.releaseLock(); }
}

/* ---------- Helpers ---------- */
function props_() { return PropertiesService.getScriptProperties(); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function day_(d) { return Utilities.formatDate(d, TZ, "yyyy-MM-dd"); }
function clean_(v, n) { return (typeof v === "string" ? v : "").trim().slice(0, n); }
function text_(v, n) { return "'" + clean_(v, n); } // the ' makes Sheets treat it as text, never as a formula
function add_(o, k) { k = " " + k; o[k] = (o[k] || 0) + 1; }
function size_(o) { return Object.keys(o).length; }
function top_(o) { return Object.keys(o).map(function (k) { return { name: k.slice(1), count: o[k] }; }).sort(function (a, b) { return b.count - a.count; }).slice(0, 8); }
function rows_(name) { var s = tab_(name), n = s.getLastRow() - 1; return n > 0 ? s.getRange(2, 1, n, s.getLastColumn()).getValues() : []; }
function tab_(name, head) {
  var b = SpreadsheetApp.getActiveSpreadsheet(), s = b.getSheetByName(name);
  if (!s && head) { s = b.insertSheet(name); s.appendRow(head); s.setFrozenRows(1); }
  return s;
}
