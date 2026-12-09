/* YuleLabs X1 — motion layer. The page reads fine without this file. */
(function () {
  "use strict";
  var doc = document.documentElement;
  var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia("(pointer: fine)").matches;
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var vw = window.innerWidth, vh = window.innerHeight;
  var mouse = { x: -1e4, y: -1e4, moved: false };
  var now = performance.now();

  window.addEventListener("pointermove", function (e) { mouse.x = e.clientX; mouse.y = e.clientY; mouse.moved = true; }, { passive: true });
  document.addEventListener("pointerleave", function () { mouse.moved = false; });

  /* ================================================== decode */
  var GLYPHS = "▫▪·:;/\\|+*<>[]{}01";
  function decode(el, dur) {
    if (still || el.__decoding) return;
    el.__decoding = true;
    var nodes = [];
    (function walk(n) {
      if (n.nodeType === 3 && n.nodeValue.trim()) nodes.push({ n: n, t: n.nodeValue });
      else if (n.childNodes) n.childNodes.forEach(walk);
    })(el);
    var total = nodes.reduce(function (a, o) { return a + o.t.length; }, 0);
    var t0 = performance.now();
    (function frame(t) {
      var k = Math.min(1, (t - t0) / dur), seen = 0;
      nodes.forEach(function (o) {
        var out = "";
        for (var i = 0; i < o.t.length; i++) {
          var c = o.t[i];
          out += (c === " " || (seen + i) / total < k * 1.15 - 0.1) ? c : GLYPHS[(Math.random() * GLYPHS.length) | 0];
        }
        o.n.nodeValue = out;
        seen += o.t.length;
      });
      if (k < 1) requestAnimationFrame(frame);
      else nodes.forEach(function (o) { o.n.nodeValue = o.t; });
    })(t0);
  }

  /* ================================================== reveal */
  var targets = document.querySelectorAll("[data-reveal], .verse li, .label");
  if ("IntersectionObserver" in window && !still) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add("in");
        if (e.target.hasAttribute("data-decode")) decode(e.target, 1300);
        io.unobserve(e.target);
      });
    }, { rootMargin: "0px 0px -12% 0px" });
    targets.forEach(function (t) { io.observe(t); });
  } else {
    targets.forEach(function (t) { t.classList.add("in"); });
  }
  var heroTitle = document.querySelector(".hero [data-decode]");
  if (heroTitle) decode(heroTitle, 1600);

  /* ================================================== clock */
  var clock = document.querySelector(".clock");
  if (clock) {
    var fmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Lisbon", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
    var tick = function () { clock.textContent = "PT " + fmt.format(new Date()); };
    tick();
    setInterval(tick, 1000);
  }

  /* ================================================== smooth wheel scrolling */
  var smooth = { on: false, target: window.scrollY, cur: window.scrollY };
  if (finePointer && !still) {
    var maxScroll = function () { return doc.scrollHeight - window.innerHeight; };
    window.addEventListener("wheel", function (e) {
      if (e.ctrlKey || e.defaultPrevented || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      e.preventDefault();
      var d = e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? window.innerHeight : 1);
      if (!smooth.on) smooth.cur = smooth.target = window.scrollY;
      smooth.target = clamp(smooth.target + d, 0, maxScroll());
      smooth.on = true;
    }, { passive: false });
    window.addEventListener("scroll", function () {
      // keyboard, scrollbar or anchor jumps take over from the glide
      if (!smooth.on) smooth.cur = smooth.target = window.scrollY;
    }, { passive: true });
    document.addEventListener("click", function (e) {
      var a = e.target.closest && e.target.closest('a[href^="#"]');
      if (!a) return;
      var el = document.querySelector(a.getAttribute("href"));
      if (!el) return;
      e.preventDefault();
      smooth.cur = window.scrollY;
      smooth.target = clamp(el.getBoundingClientRect().top + window.scrollY, 0, maxScroll());
      smooth.on = true;
      history.replaceState(null, "", a.getAttribute("href"));
    });
  }
  function stepSmooth() {
    if (!smooth.on) return;
    smooth.cur += (smooth.target - smooth.cur) * 0.085;
    if (Math.abs(smooth.target - smooth.cur) < 0.4) { smooth.cur = smooth.target; smooth.on = false; }
    window.scrollTo({ top: smooth.cur, behavior: "instant" });
  }

  /* ================================================== hero: the live seed */
  var hero = document.querySelector(".hero");
  var heroImg = hero && hero.querySelector("img");
  var heroText = hero && hero.querySelector(".hero-text");
  var orb = hero && hero.querySelector(".orb");
  var REST = { x: 0.5584, y: 0.3649 };            // where the seed sits in the render (from Blender)
  var layers = orb ? [
    { el: orb.querySelector(".o-seed"), k: 0.11, amt: 1.0 },
    { el: orb.querySelector(".o-r1"), k: 0.065, amt: 0.82 },
    { el: orb.querySelector(".o-el"), k: 0.05, amt: 0.7 },
    { el: orb.querySelector(".o-r2"), k: 0.036, amt: 0.58 }
  ] : [];
  layers.forEach(function (l) { l.x = 0; l.y = 0; });
  var heroOff = { x: 0, y: 0 }, para = { x: 0, y: 0 };

  function heroFrame(t) {
    if (!hero || !heroImg) return;
    var W = hero.clientWidth, H = hero.clientHeight;
    var iw = heroImg.naturalWidth || 2400, ih = heroImg.naturalHeight || 1350;
    var s0 = Math.max(W / iw, H / ih), dw = iw * s0, dh = ih * s0;
    var p = clamp(window.scrollY / H, 0, 1);
    var S = 1.06 + 0.12 * p;

    // where the seed rests, in hero coordinates, before parallax
    var rx = (W - dw) / 2 + REST.x * dw, ry = (H - dh) / 2 + REST.y * dh;

    // the cursor pulls the seed; without a cursor it wanders
    var tx, ty, R = 0.1 * W;
    var hr = hero.getBoundingClientRect();
    if (mouse.moved && finePointer && mouse.y < hr.bottom) {
      tx = (mouse.x - hr.left - rx) * 0.32; ty = (mouse.y - hr.top - ry) * 0.32;
      var len = Math.sqrt(tx * tx + ty * ty);
      if (len > R) { tx *= R / len; ty *= R / len; }
    } else {
      tx = Math.sin(t * 0.00031) * 0.025 * W; ty = Math.cos(t * 0.00023) * 0.018 * W;
    }
    if (still) { tx = ty = 0; }
    heroOff.x += (tx - heroOff.x) * 0.06; heroOff.y += (ty - heroOff.y) * 0.06;
    para.x = -heroOff.x * 0.14; para.y = -heroOff.y * 0.1 + p * H * 0.08;

    heroImg.style.transform = "translate3d(" + para.x.toFixed(2) + "px," + para.y.toFixed(2) + "px,0) scale(" + S.toFixed(4) + ")";
    if (heroText && !still) {
      heroText.style.transform = "translate3d(0," + (-p * 160).toFixed(1) + "px,0)";
      heroText.style.opacity = clamp(1 - p * 1.35, 0, 1).toFixed(3);
    }

    if (orb) {
      // the image scales about the hero centre, then shifts; follow it
      var cx = W / 2, cy = H / 2;
      var ox = cx + S * (rx - cx) + para.x, oy = cy + S * (ry - cy) + para.y;
      var size = dw * S * 0.2, unit = size / 200;
      orb.style.width = orb.style.height = size.toFixed(1) + "px";
      orb.style.transform = "translate3d(" + (ox - size / 2).toFixed(1) + "px," + (oy - size / 2).toFixed(1) + "px,0)";
      orb.style.opacity = clamp(1 - p * 1.6, 0, 1).toFixed(3);
      layers.forEach(function (l) {
        l.x += (tx * l.amt - l.x) * (still ? 1 : l.k);
        l.y += (ty * l.amt - l.y) * (still ? 1 : l.k);
        l.el.setAttribute("transform", "translate(" + (l.x / unit).toFixed(2) + " " + (l.y / unit).toFixed(2) + ")");
      });
    }
  }

  /* ================================================== sections glide past */
  var sections = Array.prototype.slice.call(document.querySelectorAll("main > section:not(.hero)"));
  function sectionsFrame() {
    if (still) return;
    for (var i = 0; i < sections.length; i++) {
      var s = sections[i], r = s.getBoundingClientRect();
      if (r.bottom < -50 || r.top > vh + 50) continue;
      // leaving: sink back and dim as the bottom edge rises out of view
      var exit = clamp(1 - r.bottom / (vh * 0.55), 0, 1);
      // arriving: rise from slightly below
      var enter = clamp((r.top - vh * 0.35) / (vh * 0.65), 0, 1);
      var e2 = exit * exit, n2 = enter * enter;
      s.style.transform = "translate3d(0," + (n2 * 70 - e2 * 40).toFixed(1) + "px,0) scale(" + (1 - e2 * 0.06).toFixed(4) + ")";
      s.style.opacity = (1 - e2 * 0.8).toFixed(3);
    }
  }

  /* ================================================== index + river speed */
  var idx = document.querySelector(".index");
  var marks = Array.prototype.slice.call(document.querySelectorAll("[data-index]"));
  var num = idx && idx.querySelector(".n"), line = idx && idx.querySelector(".bar-line i");
  var river = document.querySelector(".river");
  var riverAnim = river && river.getAnimations ? river.getAnimations()[0] : null;
  var lastY = window.scrollY, vel = 0;
  function chromeFrame() {
    var y = window.scrollY;
    vel += ((y - lastY) - vel) * 0.15;
    lastY = y;
    if (num) {
      var cur = marks[0];
      marks.forEach(function (m) { if (m.getBoundingClientRect().top < vh * 0.5) cur = m; });
      num.textContent = cur.getAttribute("data-index");
      var max = doc.scrollHeight - vh;
      line.style.setProperty("--p", max > 0 ? (y / max).toFixed(3) : 0);
    }
    if (riverAnim && !still) {
      riverAnim.playbackRate = 1 + Math.min(Math.abs(vel) * 0.35, 9);
      river.style.transform = "skewX(" + clamp(-vel * 0.12, -8, 8).toFixed(2) + "deg)";
    }
  }

  /* ================================================== sparks: stars + cursor trail */
  var sky = document.querySelector(".sparks");
  var sctx = sky && sky.getContext && sky.getContext("2d");
  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  var stars = [], trail = [], lastSpawn = 0, lastMouse = { x: 0, y: 0 };
  function sizeSky() {
    if (!sctx) return;
    sky.width = vw * dpr; sky.height = vh * dpr;
    sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    stars = [];
    var n = Math.round(clamp(vw * vh / 16000, 30, 110));
    for (var i = 0; i < n; i++) {
      stars.push({ x: Math.random() * vw, y: Math.random() * vh, z: Math.random() * 0.22 + 0.03,
        r: Math.random() * 0.8 + 0.3, ph: Math.random() * 6.28, sp: Math.random() * 0.0012 + 0.0004, ice: Math.random() < 0.12 });
    }
  }
  function skyFrame(t) {
    if (!sctx) return;
    sctx.clearRect(0, 0, vw, vh);
    var sy = window.scrollY;
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      var y = ((s.y - sy * s.z) % vh + vh) % vh;
      // mostly dim; now and then a star catches the light
      var tw = Math.pow(Math.max(0, Math.sin(t * s.sp + s.ph)), 14);
      var a = 0.07 + 0.55 * tw;
      sctx.fillStyle = s.ice ? "rgba(124,247,255," + a.toFixed(3) + ")" : "rgba(237,237,237," + a.toFixed(3) + ")";
      sctx.beginPath(); sctx.arc(s.x, y, s.r + tw * 0.7, 0, 6.283); sctx.fill();
      if (tw > 0.6) { // a faint cross glint at the peak
        sctx.strokeStyle = "rgba(237,237,237," + ((tw - 0.6) * 0.5).toFixed(3) + ")";
        sctx.lineWidth = 0.5;
        sctx.beginPath(); sctx.moveTo(s.x - 5, y); sctx.lineTo(s.x + 5, y); sctx.moveTo(s.x, y - 5); sctx.lineTo(s.x, y + 5); sctx.stroke();
      }
    }
    // cursor trail
    if (finePointer && mouse.moved) {
      var dx = mouse.x - lastMouse.x, dy = mouse.y - lastMouse.y;
      if (t - lastSpawn > 22 && dx * dx + dy * dy > 9) {
        trail.push({ x: mouse.x + (Math.random() - .5) * 6, y: mouse.y + (Math.random() - .5) * 6,
          vx: (Math.random() - .5) * 0.25, vy: -Math.random() * 0.3 - 0.05, life: 0, max: 700 + Math.random() * 600,
          r: Math.random() * 0.9 + 0.4, ice: Math.random() < 0.35 });
        lastSpawn = t;
      }
      lastMouse.x = mouse.x; lastMouse.y = mouse.y;
    }
    for (var j = trail.length - 1; j >= 0; j--) {
      var q = trail[j];
      q.life += 16; q.x += q.vx; q.y += q.vy;
      if (q.life > q.max) { trail.splice(j, 1); continue; }
      var f = 1 - q.life / q.max, al = (f * f * 0.55).toFixed(3);
      sctx.fillStyle = q.ice ? "rgba(124,247,255," + al + ")" : "rgba(237,237,237," + al + ")";
      sctx.beginPath(); sctx.arc(q.x, q.y, q.r * f + 0.2, 0, 6.283); sctx.fill();
    }
  }

  /* ================================================== layer images lean toward you */
  if (finePointer && !still) {
    document.querySelectorAll(".layer figure").forEach(function (fig) {
      fig.addEventListener("pointermove", function (e) {
        var r = fig.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        fig.style.setProperty("--rx", ((0.5 - y) * 9).toFixed(2) + "deg");
        fig.style.setProperty("--ry", ((x - 0.5) * 11).toFixed(2) + "deg");
        fig.style.setProperty("--mx", (x * 100).toFixed(1) + "%");
        fig.style.setProperty("--my", (y * 100).toFixed(1) + "%");
      });
      fig.addEventListener("pointerleave", function () {
        fig.style.setProperty("--rx", "0deg"); fig.style.setProperty("--ry", "0deg");
      });
    });
  }

  /* ================================================== intelligence field */
  var cv = document.querySelector(".intel canvas");
  var ictx = cv && cv.getContext && cv.getContext("2d");
  var IW, IH, pts = [], fieldOn = false;
  function sizeField() {
    if (!ictx) return;
    IW = cv.clientWidth; IH = cv.clientHeight;
    cv.width = IW * dpr; cv.height = IH * dpr;
    ictx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var n = Math.round(Math.min(150, IW * IH / 9000));
    pts = [];
    for (var i = 0; i < n; i++) {
      pts.push({ x: Math.random() * IW, y: Math.random() * IH, vx: (Math.random() - .5) * .18, vy: (Math.random() - .5) * .18, r: Math.random() * 1.1 + .35, ice: Math.random() < .06 });
    }
  }
  function fieldFrame() {
    if (!ictx) return;
    var r = cv.getBoundingClientRect(), mx = mouse.x - r.left, my = mouse.y - r.top;
    ictx.clearRect(0, 0, IW, IH);
    for (var i = 0; i < pts.length; i++) {
      var p = pts[i];
      if (!still) {
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0) p.x += IW; if (p.x > IW) p.x -= IW;
        if (p.y < 0) p.y += IH; if (p.y > IH) p.y -= IH;
      }
      var dx = p.x - mx, dy = p.y - my, d = Math.sqrt(dx * dx + dy * dy), near = d < 170;
      for (var j = i + 1; j < pts.length; j++) {
        var q = pts[j], ex = p.x - q.x, ey = p.y - q.y, e = ex * ex + ey * ey;
        if (e < 9000) {
          ictx.strokeStyle = "rgba(124,247,255," + ((1 - e / 9000) * (near ? .32 : .08)).toFixed(3) + ")";
          ictx.lineWidth = .6;
          ictx.beginPath(); ictx.moveTo(p.x, p.y); ictx.lineTo(q.x, q.y); ictx.stroke();
        }
      }
      ictx.fillStyle = p.ice ? "rgba(124,247,255,.95)" : "rgba(237,237,237," + (near ? .9 : .45) + ")";
      ictx.beginPath(); ictx.arc(p.x, p.y, p.ice ? p.r + .8 : p.r, 0, 6.283); ictx.fill();
    }
  }
  if (cv && "IntersectionObserver" in window) {
    new IntersectionObserver(function (en) { fieldOn = en[0].isIntersecting; }).observe(cv);
  }

  /* ================================================== one loop for everything */
  function resize() {
    vw = window.innerWidth; vh = window.innerHeight;
    sizeSky(); sizeField(); fieldFrame();
    heroFrame(now);
  }
  window.addEventListener("resize", resize);
  if (heroImg && !heroImg.complete) heroImg.addEventListener("load", function () { heroFrame(now); });
  resize();
  doc.classList.add("motion-ready");

  if (still) {
    window.addEventListener("scroll", chromeFrame, { passive: true });
    chromeFrame();
    if (orb) orb.querySelector("svg").pauseAnimations();
    if (cv) cv.parentElement.addEventListener("pointermove", fieldFrame);
    return;
  }

  (function loop(t) {
    now = t;
    if (!document.hidden) {
      stepSmooth();
      if (window.scrollY < vh * 1.2) heroFrame(t);
      sectionsFrame();
      chromeFrame();
      skyFrame(t);
      if (fieldOn) fieldFrame();
    }
    requestAnimationFrame(loop);
  })(now);
})();
