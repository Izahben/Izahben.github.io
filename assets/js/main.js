(function () {
  var d = document;
  d.documentElement.classList.remove("no-js");

  // year
  var yr = d.getElementById("yr");
  if (yr) yr.textContent = new Date().getFullYear();

  // mobile menu
  var burger = d.querySelector(".burger"), nav = d.getElementById("nav");
  if (burger && nav) {
    burger.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      burger.setAttribute("aria-expanded", open);
    });
    nav.addEventListener("click", function (e) {
      if (e.target.tagName === "A") { nav.classList.remove("open"); burger.setAttribute("aria-expanded", "false"); }
    });
  }

  // theme toggle
  var tb = d.querySelector(".theme");
  if (tb) tb.addEventListener("click", function () {
    var root = d.documentElement;
    var dark = root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
    var next = dark ? "light" : "dark";
    root.dataset.theme = next;
    try { localStorage.setItem("theme", next); } catch (e) {}
  });

  // tap-to-explain terms
  var tip = null, owner = null, openY = 0;
  function hide() { if (tip) { tip.remove(); tip = null; owner = null; } }
  function show(el) {
    if (owner === el) return hide();
    hide();
    tip = d.createElement("div");
    tip.className = "tip"; tip.setAttribute("role", "tooltip");
    tip.textContent = el.dataset.def;
    d.body.appendChild(tip);
    var r = el.getBoundingClientRect();
    var left = Math.max(10, Math.min(r.left + scrollX, scrollX + innerWidth - tip.offsetWidth - 10));
    tip.style.left = left + "px";
    var below = r.bottom + scrollY + 8;
    tip.style.top = (r.bottom + tip.offsetHeight + 16 > innerHeight ? r.top + scrollY - tip.offsetHeight - 8 : below) + "px";
    owner = el; openY = scrollY;
  }
  d.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest(".term");
    if (t) { e.preventDefault(); e.stopPropagation(); show(t); } else hide();
  });
  d.addEventListener("keydown", function (e) {
    if (e.key === "Escape") hide();
    if ((e.key === "Enter" || e.key === " ") && e.target.classList && e.target.classList.contains("term")) { e.preventDefault(); show(e.target); }
  });
  addEventListener("scroll", function () { if (tip && Math.abs(scrollY - openY) > 60) hide(); }, { passive: true });

  // project search + filter (the choice is kept in the address, so it can be shared)
  var grid = d.getElementById("grid");
  if (grid) {
    var empty = d.querySelector(".empty"), find = d.getElementById("find"), count = d.getElementById("count");
    var cards = [].slice.call(grid.querySelectorAll(".card")), btns = [].slice.call(d.querySelectorAll(".chip-btn[data-f]"));
    var ps = new URLSearchParams(location.search), type = ps.get("type") || "All";
    if (!btns.some(function (b) { return b.dataset.f === type; })) type = "All";
    find.value = ps.get("q") || "";
    var apply = function (save) {
      var words = find.value.toLowerCase().split(/\s+/).filter(Boolean), n = 0;
      btns.forEach(function (b) { var on = b.dataset.f === type; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
      cards.forEach(function (c) {
        var ok = (type === "All" || c.dataset.cats.split(" ").indexOf(type) > -1) && words.every(function (w) { return c.dataset.find.indexOf(w) > -1; });
        c.hidden = !ok; if (ok) n++;
      });
      empty.hidden = n > 0;
      count.textContent = n === cards.length ? "Showing all " + n + " projects" : "Showing " + n + " of " + cards.length + " projects";
      if (save) {
        var q = new URLSearchParams(); if (type !== "All") q.set("type", type); if (find.value.trim()) q.set("q", find.value.trim());
        try { history.replaceState(null, "", location.pathname + (q.toString() ? "?" + q : "")); } catch (e) {}
      }
    };
    btns.forEach(function (b) { b.addEventListener("click", function () { type = b.dataset.f; apply(true); }); });
    find.addEventListener("input", function () { apply(true); });
    apply(false);
  }

  // certificate filter + lightbox
  d.querySelectorAll(".chip-btn[data-g]").forEach(function (b) {
    b.addEventListener("click", function () {
      d.querySelectorAll(".chip-btn[data-g]").forEach(function (x) { x.classList.toggle("on", x === b); });
      d.querySelectorAll(".cert").forEach(function (c) { c.hidden = !(b.dataset.g === "All" || c.dataset.g === b.dataset.g); });
    });
  });
  var lb = d.getElementById("lb");
  if (lb && lb.showModal) {
    var im = lb.querySelector("img");
    d.querySelectorAll(".cert-open").forEach(function (b) {
      b.addEventListener("click", function () { im.src = b.dataset.src; im.alt = b.dataset.alt; lb.showModal(); });
    });
    lb.addEventListener("click", function (e) { if (e.target === lb || e.target.classList.contains("close")) lb.close(); });
  }

  // gentle reveal on scroll
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { threshold: 0.08 });
    d.querySelectorAll(".card,.lcard,.mini,.timeline li,.cert,.proj section").forEach(function (el) { el.classList.add("rv"); io.observe(el); });
  }
})();
