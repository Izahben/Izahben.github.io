/* Interactive demos. Each one starts only if its box is on the page. */
(function () {
  var d = document, calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function css(n) { return getComputedStyle(d.documentElement).getPropertyValue(n).trim(); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  // Runs step(dt) every frame, only while the box is on screen.
  function loop(box, step) {
    var seen = false, last = 0;
    function f(t) { if (!seen) return; step(Math.min(0.05, (t - last) / 1000 || 0)); last = t; requestAnimationFrame(f); }
    new IntersectionObserver(function (es) {
      var now = es[es.length - 1].isIntersecting;
      if (now && !seen) { seen = true; last = performance.now(); requestAnimationFrame(f); } else seen = now;
    }).observe(box);
  }
  function fit(cv, w, h) {
    var r = Math.min(2, devicePixelRatio || 1);
    cv.width = w * r; cv.height = h * r; cv.style.height = h + "px";
    var c = cv.getContext("2d"); c.setTransform(r, 0, 0, r, 0, 0); return c;
  }

  /* ---------- DEVLA: self-driving track ---------- */
  var box = d.getElementById("demo-devla");
  if (box) (function () {
    var cv = box.querySelector("canvas"), q = function (s) { return box.querySelector(s); };
    var TW = 96, R = 62, GAP = 130, W, H, c, L, hw, hh, sx, sy;
    var V = 105, u = 0, off = 0, laps = 0, ang = 0, running = !calm, done = false, colour = "red";
    var pil = [{ f: 0.3, lat: 0, col: "red" }, { f: 0.72, lat: 0, col: "green" }];
    function layout() {
      W = cv.clientWidth; H = W < 560 ? Math.round(W * 1.05) : 380; c = fit(cv, W, H);
      hw = W / 2 - TW / 2 - 10; hh = H / 2 - TW / 2 - 10; sx = 2 * (hw - R); sy = 2 * (hh - R);
      L = 2 * sx + 2 * sy + 2 * Math.PI * R; V = Math.max(95, L / 15);
    }
    // Point on the middle line of the track, s pixels from the start, going clockwise.
    function P(s) {
      s = ((s % L) + L) % L; var q4 = Math.PI * R / 2, a;
      var seg = [[sx, -sx / 2, -hh, 1, 0], [sy, hw, -sy / 2, 0, 1], [sx, sx / 2, hh, -1, 0], [sy, -hw, sy / 2, 0, -1]];
      var cor = [[sx / 2, -sy / 2], [sx / 2, sy / 2], [-sx / 2, sy / 2], [-sx / 2, -sy / 2]];
      for (var i = 0; i < 4; i++) {
        var g = seg[i];
        if (s <= g[0]) return { x: W / 2 + g[1] + g[3] * s, y: H / 2 + g[2] + g[4] * s, a: i * Math.PI / 2, turn: false };
        s -= g[0];
        if (s <= q4) { a = i * Math.PI / 2 + s / R; return { x: W / 2 + cor[i][0] + R * Math.sin(a), y: H / 2 + cor[i][1] - R * Math.cos(a), a: a, turn: true }; }
        s -= q4;
      }
      return P(0);
    }
    function at(s, o) { var p = P(s); return { x: p.x - Math.sin(p.a) * o, y: p.y + Math.cos(p.a) * o, a: p.a, turn: p.turn }; }
    function sd(x, y) {
      var a = Math.abs(x - W / 2) - (hw - R), b = Math.abs(y - H / 2) - (hh - R);
      return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - R;
    }
    function ray(x, y, a) { var n = 0; while (n < 260 && Math.abs(sd(x + Math.cos(a) * n, y + Math.sin(a) * n)) < TW / 2) n += 2; return n; }
    function ahead(f) { var x = (f - u) * L; x = ((x % L) + L) % L; return x > L - 70 ? x - L : x; }
    function goal() {
      var best = 0, who = null;
      pil.forEach(function (p) {
        var a = ahead(p.f), k = a > 0 ? 1 - clamp((a - 30) / 90, 0, 1) : 1 - clamp((-a - 20) / 50, 0, 1);
        k = k * k * (3 - 2 * k);
        var o = clamp(p.lat + (p.col === "red" ? 32 : -32), -36, 36) * k;
        if (Math.abs(o) > Math.abs(best)) { best = o; who = p; }
      });
      return { o: best, who: who };
    }
    function say(t) { q(".demo-say").textContent = t; }
    function put(s, lat) {
      var f = s / L;
      if (pil.length >= 6) return say("Six pillars is the limit. Tap one to remove it.");
      if (Math.abs(ahead(f)) < 70 && !done) return say("Too close to the robot. Try further ahead.");
      if (pil.some(function (p) { var x = Math.abs(p.f - f); return Math.min(x, 1 - x) * L < GAP; })) return say("Too close to another pillar. Leave a bigger gap.");
      pil.push({ f: f, lat: clamp(lat, -6, 6), col: colour });
      say(colour === "red" ? "Red pillar added. The robot passes it on the right." : "Green pillar added. The robot passes it on the left.");
      draw();
    }
    cv.addEventListener("click", function (e) {
      var r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      for (var i = 0; i < pil.length; i++) { var p = at(pil[i].f * L, pil[i].lat); if (Math.hypot(p.x - x, p.y - y) < 20) { pil.splice(i, 1); say("Pillar removed."); return draw(); } }
      if (Math.abs(sd(x, y)) > TW / 2) return say("Tap on the track, between the walls.");
      var b = 0, bd = 1e9; for (var s = 0; s < L; s += 3) { var m = P(s), k = Math.hypot(m.x - x, m.y - y); if (k < bd) { bd = k; b = s; } }
      var n = P(b); put(b, -(x - n.x) * Math.sin(n.a) + (y - n.y) * Math.cos(n.a));
    });
    box.querySelectorAll("[data-col]").forEach(function (b) {
      b.addEventListener("click", function () {
        colour = b.dataset.col;
        box.querySelectorAll("[data-col]").forEach(function (x) { x.setAttribute("aria-pressed", x === b); });
      });
    });
    q(".demo-rand").addEventListener("click", function () {
      if (pil.length < 6) for (var i = 0; i < 80; i++) {
        var f = Math.random();
        if (Math.abs(ahead(f)) >= 80 && !pil.some(function (p) { var x = Math.abs(p.f - f); return Math.min(x, 1 - x) * L < GAP; })) return put(f * L, 0);
      }
      say("No room for another pillar. Clear the track first.");
    });
    q(".demo-clear").addEventListener("click", function () { pil = []; say("Track cleared."); draw(); });
    var go = q(".demo-go");
    function label() { go.textContent = done ? "Run again" : running ? "Pause" : "Start"; }
    go.addEventListener("click", function () {
      if (done) { done = false; laps = 0; u = 0; running = true; } else running = !running;
      label(); draw();
    });
    function dot(x, y, r, f) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = f; c.fill(); }
    function rr(g, r) { c.beginPath(); c.roundRect(W / 2 - hw - g, H / 2 - hh - g, 2 * (hw + g), 2 * (hh + g), r); }
    function draw() {
      var ac = css("--accent"), fg = css("--fg"), p = at(u * L, off), g = goal();
      c.clearRect(0, 0, W, H);
      rr(TW / 2, R + TW / 2); c.fillStyle = css("--card"); c.fill(); c.strokeStyle = fg; c.lineWidth = 4; c.stroke();
      rr(-TW / 2, Math.max(4, R - TW / 2)); c.fillStyle = css("--soft"); c.fill(); c.stroke();
      rr(0, R); c.setLineDash([6, 10]); c.lineWidth = 1.5; c.strokeStyle = css("--muted"); c.globalAlpha = .5; c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
      var a = at(0, -TW / 2 + 3), b = at(0, TW / 2 - 3); c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.lineWidth = 5; c.strokeStyle = "#f08c00"; c.stroke();
      var rays = [0, -Math.PI / 2, Math.PI / 2, Math.PI].map(function (k) { return ray(p.x, p.y, p.a + k); });
      c.lineWidth = 2;
      [0, -Math.PI / 2, Math.PI / 2, Math.PI].forEach(function (k, i) {
        var ex = p.x + Math.cos(p.a + k) * rays[i], ey = p.y + Math.sin(p.a + k) * rays[i];
        c.globalAlpha = .55; c.strokeStyle = ac; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(ex, ey); c.stroke(); c.globalAlpha = 1; dot(ex, ey, 3.5, ac);
      });
      pil.forEach(function (o) { var m = at(o.f * L, o.lat); dot(m.x, m.y, 10, o === g.who ? fg : "transparent"); dot(m.x, m.y, 8, o.col === "red" ? "#d92d20" : "#16923f"); });
      c.save(); c.translate(p.x, p.y); c.rotate(p.a + ang);
      c.fillStyle = fg; [[-9, -10], [5, -10], [-9, 7], [5, 7]].forEach(function (w) { c.fillRect(w[0], w[1], 7, 3); });
      c.fillStyle = ac; c.beginPath(); c.roundRect(-13, -8, 27, 16, 4); c.fill();
      c.fillStyle = css("--bg"); c.fillRect(5, -5, 4, 10); c.restore();
      q(".v-mode").textContent = done ? "Finished" : !running ? "Paused" : g.who && Math.abs(g.o) > 4 ? "Avoiding " + g.who.col + " pillar" : p.turn ? "Turning corner" : "Following wall";
      q(".v-lap").textContent = Math.min(3, laps + 1) + " of 3";
      q(".v-l").textContent = rays[1]; q(".v-r").textContent = rays[2]; q(".v-f").textContent = rays[0] >= 260 ? "clear" : rays[0];
    }
    layout(); label(); draw();
    addEventListener("resize", function () { if (cv.clientWidth !== W) { layout(); draw(); } });
    var tick = 0;
    loop(box, function (dt) {
      if (running && !done) {
        var o0 = off, g = goal().o; off += clamp(g - off, -V * dt, V * dt);
        u += V * dt / L; ang += (Math.atan2(off - o0, V * dt || 1) - ang) * Math.min(1, dt * 14);
        if (u >= 1) { u -= 1; laps++; if (laps >= 3) { done = true; u = 0; off = 0; ang = 0; label(); say("Three laps done. Press Run again, or change the pillars first."); } }
        draw();
      } else if (++tick % 30 === 0) draw();
    });
  })();

  /* ---------- Kobai: phone joysticks ---------- */
  var kb = d.getElementById("demo-kobai");
  if (kb) (function () {
    var v = { thr: 0, ail: 0, ele: 0 }, prop = 0, plane = kb.querySelector(".kb-plane"), sky = kb.querySelector(".kb-sky"), pr = kb.querySelector(".kb-prop");
    function show() {
      sky.setAttribute("transform", "translate(0 " + v.ele * 38 + ")");
      plane.setAttribute("transform", "translate(160 " + (95 - v.ele * 12) + ") rotate(" + v.ail * 35 + ")");
      kb.querySelector(".al").setAttribute("transform", "translate(0 " + v.ail * 7 + ")");
      kb.querySelector(".ar").setAttribute("transform", "translate(0 " + -v.ail * 7 + ")");
      kb.querySelector(".k-thr").textContent = Math.round(v.thr * 100) + "%";
      kb.querySelector(".k-ail").textContent = Math.round(90 + v.ail * 30) + "°";
      kb.querySelector(".k-ele").textContent = Math.round(90 + v.ele * 30) + "°";
    }
    kb.querySelectorAll(".stick").forEach(function (st) {
      var left = st.dataset.s === "l", knob = st.firstElementChild, x = 0, y = left ? 1 : 0;
      function set(nx, ny) {
        x = left ? 0 : clamp(nx, -1, 1); y = clamp(ny, -1, 1);
        knob.style.transform = "translate(" + x * 38 + "px," + y * 38 + "px)";
        if (left) v.thr = (1 - y) / 2; else { v.ail = x; v.ele = y; }  // pull back (down) = nose up
        show();
      }
      function mv(e) { var r = st.getBoundingClientRect(); set((e.clientX - r.left - r.width / 2) / 38, (e.clientY - r.top - r.height / 2) / 38); }
      st.addEventListener("pointerdown", function (e) { st.setPointerCapture(e.pointerId); mv(e); });
      st.addEventListener("pointermove", function (e) { if (st.hasPointerCapture(e.pointerId)) mv(e); });
      function up() { if (!left) set(0, 0); }
      st.addEventListener("pointerup", up); st.addEventListener("pointercancel", up); st.addEventListener("blur", up);
      st.addEventListener("keydown", function (e) {
        var k = { ArrowUp: [0, -.2], ArrowDown: [0, .2], ArrowLeft: [-.2, 0], ArrowRight: [.2, 0] }[e.key];
        if (k) { e.preventDefault(); set(x + k[0], y + k[1]); }
      });
      set(x, y);
    });
    if (!calm) loop(kb, function (dt) { prop += v.thr * 1400 * dt; pr.setAttribute("transform", "rotate(" + prop % 360 + ")"); });
  })();

  /* ---------- SafeSpace: Wi-Fi fingerprint ---------- */
  var cs = d.getElementById("demo-csi");
  if (cs) (function () {
    var cv = cs.querySelector("canvas"), on = cs.querySelector("[type=checkbox]"), pos = cs.querySelector("[type=range]"), out = cs.querySelector(".c-out"), W, c, t = 0, k = 0, H = 250;
    function layout() { W = cv.clientWidth; c = fit(cv, W, H); }
    function draw() {
      var ac = css("--accent"), fg = css("--fg"), mu = css("--muted"), x0 = 34, x1 = W - 34, y = 62, px = x0 + 34 + (x1 - x0 - 68) * pos.value / 100, i;
      c.clearRect(0, 0, W, H);
      for (i = 0; i < 5; i++) { c.beginPath(); c.arc(x0, y, 26 + ((t * 40 + i * 46) % 230), -.5, .5); c.globalAlpha = .45 * (1 - ((t * 40 + i * 46) % 230) / 230); c.strokeStyle = ac; c.lineWidth = 2; c.stroke(); }
      c.globalAlpha = 1; c.fillStyle = fg; c.beginPath(); c.roundRect(x0 - 16, y - 10, 32, 20, 4); c.fill(); c.fillStyle = ac; c.beginPath(); c.roundRect(x1 - 14, y - 14, 28, 28, 4); c.fill();
      c.fillStyle = mu; c.font = "600 13px system-ui,sans-serif"; c.textAlign = "center"; c.fillText("Router", x0, y + 32); c.fillText("ESP32", x1, y + 34);
      if (on.checked) { c.fillStyle = fg; c.beginPath(); c.arc(px, y - 22, 9, 0, 7); c.fill(); c.beginPath(); c.roundRect(px - 11, y - 10, 22, 36, 9); c.fill(); }
      c.textAlign = "left"; c.fillStyle = mu; c.fillText("Signal fingerprint", 6, 126);
      var n = 32, bw = (W - 12) / n, ph = pos.value / 100 * 9;
      for (i = 0; i < n; i++) {
        var base = 52 + 16 * Math.sin(i * .42) + 1.5 * Math.sin(t * 5 + i * 2.1), e = k * (24 * Math.sin(i * .9 + ph + t * 1.6) + 9 * Math.sin(i * 2.3 - t * 2.4)), h = clamp(base + e, 5, 108);
        c.fillStyle = ac; c.fillRect(6 + i * bw + 1, H - 4 - h, bw - 2, h);
      }
      c.beginPath(); for (i = 0; i < n; i++) c.lineTo(6 + (i + .5) * bw, H - 4 - (52 + 16 * Math.sin(i * .42))); c.strokeStyle = fg; c.lineWidth = 2; c.setLineDash([5, 4]); c.stroke(); c.setLineDash([]);
    }
    function upd() {
      pos.disabled = !on.checked; if (calm) k = on.checked ? 1 : 0;
      out.textContent = on.checked ? "Person detected" : "Room is empty"; out.classList.toggle("hit", on.checked); draw();
    }
    layout(); on.addEventListener("change", upd); pos.addEventListener("input", upd); upd();
    addEventListener("resize", function () { if (cv.clientWidth !== W) { layout(); draw(); } });
    if (!calm) loop(cs, function (dt) { t += dt; k += ((on.checked ? 1 : 0) - k) * Math.min(1, dt * 4); draw(); });
  })();
})();
