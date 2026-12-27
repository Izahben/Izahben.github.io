/* Admin dashboard. Nothing private is in this file: the numbers and bookings only arrive after the backend accepts the secret key. */
(function () {
  var d = document, $ = function (id) { return d.getElementById(id); }, meta = d.querySelector('meta[name="api"]'), api = meta && meta.content;
  var key = "", data = null, show = "All", names = JSON.parse($("svc-names").textContent), ST = ["New", "Confirmed", "Done", "Declined"];
  function el(tag, cls, text) { var e = d.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function store(k) { try { return sessionStorage.getItem(k) || localStorage.getItem(k) || ""; } catch (e) { return ""; } }
  function forget() { try { sessionStorage.removeItem("adminKey"); localStorage.removeItem("adminKey"); } catch (e) {} }
  function call(o) {
    o.key = key;
    return fetch(api, { method: "POST", body: JSON.stringify(o) }).then(function (r) { return r.json(); }).then(function (r) { if (!r.ok) throw new Error(r.error || "failed"); return r; });
  }
  function msg(t) { $("a-msg").textContent = t; }
  function why(e) { return e.message === "wrong key" ? "That key is not right." : "Could not reach the backend. Check your connection and try again."; }
  function nice(day, o) { return new Date(day + "T12:00:00").toLocaleDateString("en-GB", o || { weekday: "short", day: "numeric", month: "short" }); }

  if (!api) { $("login").hidden = true; $("setup").hidden = false; return; }
  function load() {
    msg("Loading..."); d.body.setAttribute("aria-busy", "true");
    return call({ action: "dashboard" }).then(function (r) {
      data = r; $("login").hidden = true; $("dash").hidden = false; msg("Updated " + new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })); draw();
      try { localStorage.setItem("noCount", "1"); } catch (e) {} // your own visits stop being counted in this browser
    }).catch(function (e) {
      msg($("dash").hidden ? "" : why(e)); $("l-msg").textContent = why(e);
      if (e.message === "wrong key") { forget(); key = ""; $("dash").hidden = true; $("login").hidden = false; }
    }).then(function () { d.body.removeAttribute("aria-busy"); });
  }
  $("login").addEventListener("submit", function (e) {
    e.preventDefault(); key = $("key").value.trim(); if (!key) return; $("l-msg").textContent = "Checking...";
    load().then(function () { if (data && key) { try { ($("keep").checked ? localStorage : sessionStorage).setItem("adminKey", key); } catch (x) {} $("key").value = ""; $("l-msg").textContent = ""; } });
  });
  $("refresh").addEventListener("click", load);
  $("out").addEventListener("click", function () { forget(); key = ""; data = null; $("dash").hidden = true; $("login").hidden = false; $("bk").textContent = ""; msg(""); });

  function tiles() {
    var fresh = data.bookings.filter(function (b) { return b.status === "New"; }).length, box = $("tiles"); box.textContent = "";
    [["Visitors today", data.visitors.today], ["Last 7 days", data.visitors.week], ["Last 30 days", data.visitors.month], ["All visitors", data.visitors.all, data.views.all.toLocaleString() + " page views"], ["New bookings", fresh, data.bookings.length + " in total"]].forEach(function (t) {
      var x = el("div", "tile-n"); x.append(el("span", "", t[0]), el("strong", "", t[1].toLocaleString())); if (t[2]) x.append(el("small", "", t[2])); box.append(x);
    });
  }
  function chart() {
    var c = $("bars"), max = Math.max.apply(null, data.days.map(function (x) { return x.visitors; }).concat(4)), tb = $("day-rows"); max = Math.ceil(max / 4) * 4;
    c.textContent = ""; tb.textContent = ""; $("y-top").textContent = max; $("y-mid").textContent = max / 2;
    data.days.forEach(function (x, i) {
      var b = el("button", "vbar"), f = el("i"); f.style.height = x.visitors / max * 100 + "%"; b.append(f); b.type = "button";
      var t = nice(x.day) + ": " + x.visitors + (x.visitors === 1 ? " visitor, " : " visitors, ") + x.views + (x.views === 1 ? " page view" : " page views");
      b.setAttribute("aria-label", t); b.tabIndex = i === 29 ? 0 : -1;
      function on() { $("bar-tip").textContent = t; } b.addEventListener("pointerenter", on); b.addEventListener("focus", on); b.addEventListener("click", on);
      b.addEventListener("keydown", function (e) { var k = { ArrowLeft: b.previousSibling, ArrowRight: b.nextSibling }[e.key]; if (k) { e.preventDefault(); b.tabIndex = -1; k.tabIndex = 0; k.focus(); } });
      c.append(b);
      var r = el("tr"); r.append(el("td", "", nice(x.day)), el("td", "", x.visitors), el("td", "", x.views)); tb.prepend(r);
    });
    $("x-a").textContent = nice(data.days[0].day, { day: "numeric", month: "short" }); $("x-b").textContent = nice(data.days[15].day, { day: "numeric", month: "short" });
    $("bar-tip").textContent = "Point at a bar or tap it to see that day.";
  }
  function top(id, list) {
    var u = $(id), sum = list.reduce(function (a, x) { return a + x.count; }, 0); u.textContent = "";
    if (!list.length) return u.append(el("li", "empty", "Nothing yet."));
    list.forEach(function (x) { var li = el("li"), m = el("i"); m.style.width = x.count / list[0].count * 100 + "%"; li.append(el("span", "", x.name), el("strong", "", x.count + " (" + Math.round(x.count / sum * 100) + "%)"), m); u.append(li); });
  }
  function books() {
    var box = $("bk"), f = $("bk-f"); box.textContent = ""; f.textContent = "";
    ["All"].concat(ST).forEach(function (s) {
      var n = s === "All" ? data.bookings.length : data.bookings.filter(function (b) { return b.status === s; }).length, b = el("button", "chip-btn" + (s === show ? " on" : ""), s + " (" + n + ")");
      b.setAttribute("aria-pressed", s === show); b.addEventListener("click", function () { show = s; books(); }); f.append(b);
    });
    var list = data.bookings.filter(function (b) { return show === "All" || b.status === show; });
    if (!list.length) return box.append(el("p", "empty", data.bookings.length ? "No bookings with this status." : "No bookings yet. They will appear here as soon as someone sends one."));
    list.forEach(function (b) {
      var a = el("article", "bk"), h = el("div", "lhead"), s = el("select"), svc = names[b.service] || b.service;
      ST.forEach(function (o) { var x = el("option", "", o); x.selected = o === b.status; s.append(x); }); s.setAttribute("aria-label", "Status of booking from " + b.name);
      h.append(el("h3", "", b.name), s); a.append(h, el("p", "bk-w", svc + ", " + nice(b.date) + ", " + String(b.time).toLowerCase()), el("p", "bk-d", b.details));
      var c = el("div", "bk-a"), m = el("a", "", b.email); m.href = "mailto:" + encodeURIComponent(b.email) + "?subject=" + encodeURIComponent("Your booking: " + svc); c.append(m);
      if (b.phone) { var p = el("a", "", b.phone); p.href = "tel:" + b.phone.replace(/[^0-9+]/g, ""); c.append(p); }
      c.append(el("span", "tech", "Sent " + new Date(b.received).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })));
      var x = el("button", "del", "Delete"); c.append(x); a.append(c); box.append(a);
      s.addEventListener("change", function () { var v = s.value; s.disabled = true; msg("Saving..."); call({ action: "status", id: b.id, status: v }).then(function () { b.status = v; msg("Saved."); tiles(); books(); }).catch(function (e) { s.disabled = false; s.value = b.status; msg(why(e)); }); });
      x.addEventListener("click", function () { if (!confirm("Delete the booking from " + b.name + "? This cannot be undone.")) return; x.disabled = true; call({ action: "delete", id: b.id }).then(function () { data.bookings.splice(data.bookings.indexOf(b), 1); msg("Deleted."); tiles(); books(); }).catch(function (e) { x.disabled = false; msg(why(e)); }); });
    });
  }
  function draw() { tiles(); books(); chart(); top("t-pages", data.pages); top("t-from", data.from); top("t-dev", data.devices); if (/^https:\/\/docs\.google\.com\//.test(data.sheet)) $("sheet").href = data.sheet; else $("sheet").hidden = true; }

  key = store("adminKey"); if (key) load();
})();
