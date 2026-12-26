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

  // project filter
  var grid = d.getElementById("grid");
  if (grid) {
    var empty = d.querySelector(".empty");
    d.querySelectorAll(".chip-btn[data-f]").forEach(function (b) {
      b.addEventListener("click", function () {
        d.querySelectorAll(".chip-btn[data-f]").forEach(function (x) { x.classList.toggle("on", x === b); });
        var f = b.dataset.f, n = 0;
        grid.querySelectorAll(".card").forEach(function (c) {
          var ok = f === "All" || c.dataset.cats.split(" ").indexOf(f) > -1;
          c.hidden = !ok; if (ok) n++;
        });
        if (empty) empty.hidden = n > 0;
      });
    });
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
