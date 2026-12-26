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
  // Calls fn when the canvas changes width, including when its tab is opened.
  function resized(cv, fn) { var w = cv.clientWidth; new ResizeObserver(function () { if (cv.clientWidth && cv.clientWidth !== w) { w = cv.clientWidth; fn(); } }).observe(cv); }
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
      var ac = css("--beam"), fg = css("--fg"), p = at(u * L, off), g = goal();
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
    resized(cv, function () { layout(); draw(); });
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

  /* ---------- SafeSpace: people in a Wi-Fi room ---------- */
  var cs = d.getElementById("demo-csi");
  if (cs) (function () {
    var cv = cs.querySelector("canvas"), say = cs.querySelector(".demo-say"), W = 0, H, RH, c, t = 0, amt = [], drag = null, walk = !calm, was = null;
    var N = 40, bars = [], ppl = [], TOP = ["#d9480f", "#7048e8", "#0b5fff", "#c2255c", "#0a7a4f"];
    for (var i = 0; i < N; i++) amt.push(0);
    function tx() { return { x: 30, y: RH / 2 }; } function rx() { return { x: W - 30, y: RH / 2 }; }
    function layout() { W = cv.clientWidth; if (!W) return; RH = W < 560 ? 250 : 300; H = RH + 118; c = fit(cv, W, H); }
    function add(fx, fy) {
      if (ppl.length >= 5) return say.textContent = "Five people is the limit in this small room.";
      var used = ppl.map(function (p) { return p.col; }), col = TOP.filter(function (k) { return used.indexOf(k) < 0; })[0];
      ppl.push({ x: fx, y: fy, a: Math.random() * 6.3, gx: fx, gy: fy, wait: 1, step: 0, col: col }); note(); draw(0);
    }
    function note() {
      var on = ppl.length > 0, o = cs.querySelector(".c-out"); o.textContent = on ? "Someone is here" : "Room is empty"; o.classList.toggle("hit", on);
      cs.querySelector(".c-n").textContent = ppl.length;
      cs.querySelector(".c-sub").disabled = !on;
      if (on !== was) say.textContent = on ? "The signal no longer matches the empty room, so the ESP32 knows someone is there." : "The bars match the dashed line, so the room is empty. Tap the floor to add a person.";
      was = on;
    }
    // How strongly a person disturbs the signal: most when they stand near the straight line between router and ESP32.
    function pull(p) { return 0.35 + 0.65 * Math.exp(-Math.pow((p.y - .5) * 3.2, 2)); }
    function person(p) {
      var x = p.x * W, y = p.y * RH, s = Math.sin(p.step) * 5; c.save(); c.translate(x, y); c.rotate(p.a);
      c.fillStyle = css("--fg"); c.beginPath(); c.ellipse(s, -6, 7, 4, 0, 0, 7); c.ellipse(-s, 6, 7, 4, 0, 0, 7); c.fill();
      c.fillStyle = p.col; c.beginPath(); c.roundRect(-8, -16, 16, 32, 8); c.fill();
      c.fillStyle = "#8a5a3c"; c.beginPath(); c.arc(1, 0, 8.5, 0, 7); c.fill(); c.fillStyle = "#1d1512"; c.beginPath(); c.arc(-1, 0, 8, 1, 5.3); c.fill(); c.restore();
      if (drag === p) { c.strokeStyle = css("--fg"); c.lineWidth = 2; c.beginPath(); c.arc(x, y, 23, 0, 7); c.stroke(); }
    }
    function draw(dt) {
      if (!W) return;
      var be = css("--beam"), fg = css("--fg"), mu = css("--muted"), li = css("--line"), A = tx(), B = rx(), j, k;
      c.clearRect(0, 0, W, H); c.save(); c.beginPath(); c.roundRect(2, 2, W - 4, RH - 4, 10); c.fillStyle = css("--card"); c.fill(); c.clip();
      c.strokeStyle = li; c.lineWidth = 1; for (j = 34; j < W; j += 34) { c.beginPath(); c.moveTo(j, 0); c.lineTo(j, RH); c.stroke(); } for (j = 34; j < RH; j += 34) { c.beginPath(); c.moveTo(0, j); c.lineTo(W, j); c.stroke(); }
      c.fillStyle = li; c.beginPath(); c.roundRect(W * .3, 12, W * .24, 36, 8); c.roundRect(W * .62, RH - 58, W * .16, 42, 6); c.fill();
      c.fillStyle = mu; c.font = "600 12px system-ui,sans-serif"; c.textAlign = "center"; c.fillText("Sofa", W * .42, 34); c.fillText("Table", W * .7, RH - 33);
      var far = W * 1.05, gap = 62;
      c.lineWidth = 2; c.strokeStyle = be;
      for (k = (t * 95) % gap; k < far; k += gap) { c.globalAlpha = .42 * (1 - k / far); c.beginPath(); c.arc(A.x, A.y, k, -1.5, 1.5); c.stroke(); }
      ppl.forEach(function (p) {
        var x = p.x * W, y = p.y * RH, r = Math.hypot(x - A.x, y - A.y), q = ((t * 95 - r) % gap + gap) % gap;
        c.strokeStyle = p.col; c.globalAlpha = .9 * pull(p); c.setLineDash([5, 6]); c.lineDashOffset = -t * 60; c.beginPath(); c.moveTo(A.x, A.y); c.lineTo(x, y); c.lineTo(B.x, B.y); c.stroke(); c.setLineDash([]);
        c.globalAlpha = .6 * (1 - q / gap); c.beginPath(); c.arc(x, y, 14 + q * .8, 0, 7); c.stroke();
      });
      c.globalAlpha = 1; ppl.forEach(person);
      c.fillStyle = fg; c.beginPath(); c.roundRect(A.x - 16, A.y - 24, 22, 48, 5); c.fill(); c.fillStyle = "#3ddc84"; c.beginPath(); c.arc(A.x - 5, A.y - 13, 3, 0, 7); c.fill();
      c.fillStyle = "#0b3b2e"; c.beginPath(); c.roundRect(B.x - 8, B.y - 24, 26, 48, 4); c.fill(); c.fillStyle = "#c9cfcc"; c.fillRect(B.x - 3, B.y - 18, 16, 20); c.fillStyle = "#f2b84b"; for (j = 0; j < 5; j++) c.fillRect(B.x - 8, B.y - 20 + j * 9, 3, 4);
      c.fillStyle = fg; c.textAlign = "left"; c.fillText("Router", 10, A.y + 42); c.textAlign = "right"; c.fillText("ESP32", W - 10, B.y + 42); c.restore();
      c.beginPath(); c.roundRect(2, 2, W - 4, RH - 4, 10); c.strokeStyle = fg; c.lineWidth = 4; c.stroke();
      c.font = "600 13px system-ui,sans-serif"; c.fillStyle = mu; c.textAlign = "left"; c.fillText("Signal the ESP32 receives", 4, RH + 20);
      var bw = (W - 4) / N, diff = 0; c.fillStyle = be;
      for (j = 0; j < N; j++) {
        var e = 0; ppl.forEach(function (p) { e += pull(p) * Math.sin(j * (.35 + p.x * .9) + p.x * 21 + p.y * 15); });
        e = clamp(e, -1.6, 1.6) * 21; amt[j] += (e - amt[j]) * (dt ? Math.min(1, dt * 7) : 1); diff += Math.abs(amt[j]);
        var h = clamp(base(j) + amt[j] + (calm ? 0 : Math.sin(t * 6 + j * 2.1)), 4, 82); c.fillRect(2 + j * bw + 1, H - 2 - h, bw - 2, h);
      }
      c.beginPath(); for (j = 0; j < N; j++) c.lineTo(2 + (j + .5) * bw, H - 2 - base(j)); c.strokeStyle = fg; c.lineWidth = 2; c.setLineDash([5, 4]); c.stroke(); c.setLineDash([]);
      diff /= N; cs.querySelector(".c-d").textContent = diff < 2 ? "None" : diff < 11 ? "Small" : diff < 18 ? "Medium" : "Large";
    }
    function base(j) { return 42 + 12 * Math.sin(j * .36); }
    function spot(e) { var r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    function hit(m) { return ppl.filter(function (p) { return Math.hypot(p.x * W - m.x, p.y * RH - m.y) < 24; }).pop(); }
    function lim(v, a) { return clamp(v, a, 1 - a); }
    cv.addEventListener("touchstart", function (e) { if (hit(spot(e.touches[0]))) e.preventDefault(); }, { passive: false }); // drag a person without scrolling the page
    cv.addEventListener("pointerdown", function (e) { drag = hit(spot(e)) || null; if (drag) { cv.setPointerCapture(e.pointerId); draw(0); } });
    cv.addEventListener("pointermove", function (e) { var m = spot(e); if (drag) { drag.x = drag.gx = lim(m.x / W, .1); drag.y = drag.gy = lim(m.y / RH, .09); drag.wait = 2; if (calm) draw(0); } else cv.style.cursor = hit(m) ? "grab" : m.y < RH ? "copy" : "default"; });
    var moved = false;
    cv.addEventListener("pointerup", function () { moved = !!drag; drag = null; draw(0); }); cv.addEventListener("pointercancel", function () { drag = null; });
    cv.addEventListener("click", function (e) { var m = spot(e); if (!moved && m.y < RH && !hit(m)) add(lim(m.x / W, .1), lim(m.y / RH, .09)); moved = false; });
    cs.querySelector(".c-add").addEventListener("click", function () { add(.2 + Math.random() * .6, .25 + Math.random() * .5); });
    cs.querySelector(".c-sub").addEventListener("click", function () { ppl.pop(); note(); draw(0); });
    var wb = cs.querySelector(".c-walk"); function wl() { wb.textContent = walk ? "Stand still" : "Walk around"; } wl();
    wb.hidden = calm; wb.addEventListener("click", function () { walk = !walk; wl(); });
    layout(); note(); draw(0); resized(cv, function () { layout(); draw(0); });
    if (!calm) loop(cv, function (dt) {
      t += dt;
      ppl.forEach(function (p) {
        if (!walk || p === drag) return;
        var dx = (p.gx - p.x) * W, dy = (p.gy - p.y) * RH, k = Math.hypot(dx, dy);
        if (k < 4) { p.wait -= dt; if (p.wait < 0) { p.gx = .14 + Math.random() * .72; p.gy = .22 + Math.random() * .54; p.wait = .6 + Math.random() * 2; } return; }
        var g = Math.atan2(dy, dx) - p.a; p.a += Math.atan2(Math.sin(g), Math.cos(g)) * Math.min(1, dt * 7);
        p.x += dx / k * 42 * dt / W; p.y += dy / k * 42 * dt / RH; p.step += dt * 9;
      });
      draw(dt);
    });
  })();

  /* ---------- SafeSight: sleepy driver ---------- */
  var ss = d.getElementById("demo-sight");
  if (ss) (function () {
    var cv = ss.querySelector("canvas"), say = ss.querySelector(".demo-say"), W = 0, H, c, t = 0, mode = "awake", open = 1, yawn = 0, score = 0, alarm = false, clock = 0, snd = false, ac = null, beep = 0, dots = true;
    var INFO = { awake: "Eyes open, with quick blinks. Blinking alone never sets off the warning.", tired: "Slow blinks and yawns. Watch the sleepiness level climb.", asleep: "Eyes closed. The warning starts within about two seconds." };
    function layout() { W = cv.clientWidth; if (!W) return; H = W < 560 ? 300 : 360; c = fit(cv, W, H); }
    function tone() {
      if (!snd || !ac) return; var o = ac.createOscillator(), g = ac.createGain(); o.type = "square"; o.frequency.value = 880; g.gain.value = .05; o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + .18);
    }
    function sim(dt) {
      t += dt; clock += dt; var eye = 1, mo = 0;
      if (mode === "awake") eye = clock % 3.1 < .16 ? 0 : 1;
      if (mode === "tired") { var k = clock % 9; mo = k > 5.2 && k < 7.4 ? 1 : 0; eye = mo ? .3 : clock % 2.6 < .95 ? 0 : .55; }
      if (mode === "asleep") eye = 0;
      open += (eye - open) * Math.min(1, dt * (mode === "awake" ? 26 : 9)); yawn += (mo - yawn) * Math.min(1, dt * 4);
      score = clamp(score + dt * (open < .22 ? 38 : yawn > .5 ? 12 : mode === "awake" ? -30 : -6), 0, 100);
      if (alarm) { beep -= dt; if (beep <= 0) { beep = .6; tone(); } }
    }
    function judge() {
      var a = alarm ? score > 25 : score >= 70;
      if (a !== alarm) { alarm = a; beep = 0; say.textContent = a ? "Warning on. The ESP32 is telling the driver to wake up." : INFO[mode]; }
    }
    function blob(x, y, w, h, r, f) { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = f; c.fill(); }
    function draw() {
      if (!W) return;
      var S = H / 360, cx = W / 2, i, pulse = alarm ? .5 + .5 * Math.sin(t * 6) : 0, nod = clamp((score - 30) / 70, 0, 1) * (mode === "awake" ? .3 : 1);
      c.clearRect(0, 0, W, H); c.save(); c.beginPath(); c.roundRect(0, 0, W, H, 10); c.clip();
      blob(0, 0, W, H, 0, "#20262b");
      // rear window with the road moving away
      c.save(); c.beginPath(); c.roundRect(W * .06, 26 * S, W * .88, 150 * S, 26 * S); c.clip();
      blob(0, 0, W, 110 * S, 0, "#f6b26b"); blob(0, 60 * S, W, 50 * S, 0, "#fbd19b"); blob(0, 108 * S, W, 90 * S, 0, "#4d6b45");
      c.fillStyle = "#5a6067"; c.beginPath(); c.moveTo(cx - 14 * S, 108 * S); c.lineTo(cx + 14 * S, 108 * S); c.lineTo(cx + W * .5, 200 * S); c.lineTo(cx - W * .5, 200 * S); c.fill();
      for (i = 0; i < 7; i++) { var z = 1 - ((i / 7 + t * .22) % 1), y = (108 + 85 * z * z) * S, sx = 30 * S + W * .56 * z * z, hh = (8 + 70 * z * z) * S; [-1, 1].forEach(function (m) { c.fillStyle = "#2f4a2c"; c.beginPath(); c.ellipse(cx + m * sx, y - hh * .5, hh * .32, hh * .5, 0, 0, 7); c.fill(); }); }
      c.restore();
      blob(cx - 92 * S, 40 * S, 184 * S, 150 * S, 34 * S, "#3a434b"); blob(cx - 122 * S, 170 * S, 244 * S, 260 * S, 44 * S, "#323a41");
      // body and belt
      blob(cx - 112 * S, 262 * S, 224 * S, 150 * S, 52 * S, "#0a7a4f"); c.strokeStyle = "#14181b"; c.lineWidth = 15 * S; c.beginPath(); c.moveTo(cx + 74 * S, 262 * S); c.lineTo(cx - 60 * S, 372 * S); c.stroke();
      // head
      c.save(); c.translate(cx, 262 * S); c.rotate(nod * .16); c.translate(0, nod * 16 * S); c.scale(S, S);
      blob(-24, -36, 48, 50, 16, "#6f452c"); c.fillStyle = "#7d4f34"; c.beginPath(); c.ellipse(-66, -92, 11, 17, 0, 0, 7); c.ellipse(66, -92, 11, 17, 0, 0, 7); c.fill();
      c.fillStyle = "#8a5a3c"; c.beginPath(); c.ellipse(0, -92, 64, 80 + yawn * 5, 0, 0, 7); c.fill();
      c.fillStyle = "#1d1512"; c.beginPath(); c.ellipse(0, -110, 66, 70, 0, Math.PI, 0); c.quadraticCurveTo(48, -146, 0, -148); c.quadraticCurveTo(-48, -146, -66, -110); c.fill();
      [-27, 27].forEach(function (x) {
        c.save(); c.beginPath(); c.ellipse(x, -96, 16, Math.max(.8, 10 * open), 0, 0, 7); c.fillStyle = "#fff"; c.fill(); c.clip(); c.fillStyle = "#1d1512"; c.beginPath(); c.arc(x, -95, 7, 0, 7); c.fill(); c.restore();
        c.strokeStyle = "#1d1512"; c.lineWidth = 3; c.lineCap = "round"; c.beginPath(); c.ellipse(x, -96, 16, Math.max(.8, 10 * open), 0, Math.PI, 0, open < .15); c.stroke();
        c.lineWidth = 5; c.beginPath(); c.moveTo(x - 15, -117 + (1 - open) * 4); c.quadraticCurveTo(x, -124 + (1 - open) * 4, x + 15, -117 + (1 - open) * 4); c.stroke();
      });
      c.strokeStyle = "#6f452c"; c.lineWidth = 4; c.beginPath(); c.moveTo(0, -90); c.lineTo(-7, -66); c.lineTo(6, -64); c.stroke();
      c.fillStyle = "#4a1f1c"; c.beginPath(); c.ellipse(0, -42, 20 - yawn * 4, 3 + yawn * 17, 0, 0, 7); c.fill();
      if (dots) {
        var P = [], col = alarm ? "#ff6b5e" : "#3df0c0"; for (i = 0; i < 18; i++) { var a = i / 18 * 6.283; P.push([Math.sin(a) * 60, -92 + Math.cos(a) * (76 + yawn * 5)]); }
        [-27, 27].forEach(function (x) { for (i = 0; i < 8; i++) { var a = i / 8 * 6.283; P.push([x + Math.cos(a) * 18, -96 + Math.sin(a) * Math.max(1, 12 * open)]); } });
        for (i = 0; i < 8; i++) { var b = i / 8 * 6.283; P.push([Math.cos(b) * (23 - yawn * 4), -42 + Math.sin(b) * (6 + yawn * 17)]); } P.push([0, -90], [0, -66]);
        function ring(a, b) { c.beginPath(); for (var q = a; q < b; q++) c.lineTo(P[q][0], P[q][1]); c.closePath(); c.stroke(); }
        c.strokeStyle = col; c.globalAlpha = .7; c.lineWidth = 1.2; ring(0, 18); ring(18, 26); ring(26, 34); ring(34, 42); c.globalAlpha = 1; c.fillStyle = col; P.forEach(function (p) { c.beginPath(); c.arc(p[0], p[1], 2.2, 0, 7); c.fill(); });
      }
      c.restore();
      // steering wheel and dashboard
      c.strokeStyle = "#0e1113"; c.lineWidth = 17 * S; c.beginPath(); c.ellipse(cx, 420 * S, 132 * S, 112 * S, 0, Math.PI, 0); c.stroke();
      blob(-10, 334 * S, W + 20, 60 * S, 0, "#14181b");
      blob(W - 128, 334 * S - 18, 112, 36, 6, "#0b3b2e"); c.fillStyle = "#fff"; c.font = "700 13px system-ui,sans-serif"; c.textAlign = "left"; c.fillText("ESP32", W - 118, 334 * S + 5);
      c.beginPath(); c.arc(W - 38, 334 * S, 9, 0, 7); c.fillStyle = alarm ? "rgb(255," + Math.round(60 + 60 * pulse) + ",60)" : "#3ddc84"; c.fill();
      if (alarm) {
        c.strokeStyle = "rgba(255,70,60," + (.45 + .5 * pulse) + ")"; c.lineWidth = 12; c.beginPath(); c.roundRect(4, 4, W - 8, H - 8, 9); c.stroke();
        blob(cx - 82, 14, 164, 40, 8, "#c92a1e"); c.fillStyle = "#fff"; c.font = "800 20px system-ui,sans-serif"; c.textAlign = "center"; c.fillText("WAKE UP!", cx, 41);
      }
      c.restore();
      ss.querySelector(".s-eye").textContent = open < .22 ? "Closed" : open < .7 ? "Half open" : "Open";
      ss.querySelector(".s-yawn").textContent = yawn > .5 ? "Yes" : "No"; ss.querySelector(".s-esp").textContent = alarm ? "Warning on" : "Quiet";
      ss.querySelector(".s-num").textContent = Math.round(score) + "%"; var m = ss.querySelector(".meter i"); m.style.width = score + "%"; m.classList.toggle("hot", score >= 70 || alarm);
    }
    function set(m) {
      mode = m; clock = m === "tired" ? .9 : .5; ss.querySelectorAll("[data-m]").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.m === m); });
      if (calm) { open = { awake: 1, tired: .4, asleep: 0 }[m]; score = { awake: 0, tired: 55, asleep: 100 }[m]; }
      say.textContent = INFO[m]; judge(); draw();
    }
    ss.querySelectorAll("[data-m]").forEach(function (b) { b.addEventListener("click", function () { set(b.dataset.m); }); });
    ss.querySelector(".s-dots").addEventListener("change", function () { dots = this.checked; draw(); });
    var sb = ss.querySelector(".s-snd"); sb.addEventListener("change", function () { snd = this.checked; if (snd && !ac) { var A = window.AudioContext || window.webkitAudioContext; if (A) ac = new A(); } });
    layout(); set("awake"); resized(cv, function () { layout(); draw(); });
    if (!calm) loop(cv, function (dt) { sim(dt); judge(); draw(); });
  })();

  /* ---------- Home: switch between demos ---------- */
  var tl = d.querySelector(".tabs");
  if (tl) (function () {
    var tb = [].slice.call(tl.children);
    function pick(b, f) { tb.forEach(function (x) { var on = x === b; x.setAttribute("aria-selected", on); x.tabIndex = on ? 0 : -1; d.getElementById(x.getAttribute("aria-controls")).hidden = !on; }); if (f) b.focus(); }
    tb.forEach(function (b, i) {
      b.addEventListener("click", function () { pick(b); });
      b.addEventListener("keydown", function (e) { var k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (k) { e.preventDefault(); pick(tb[(i + k + tb.length) % tb.length], true); } });
    });
    tl.hidden = false; pick(tb[0]);
  })();
})();
