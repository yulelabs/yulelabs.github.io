/* YuleLabs X1 — small, quiet enhancements. The page works without this file. */
(function () {
  "use strict";
  var doc = document.documentElement;
  var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---- reveal on scroll */
  var targets = document.querySelectorAll("[data-reveal], .verse li");
  if ("IntersectionObserver" in window && !still) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
      });
    }, { rootMargin: "0px 0px -12% 0px" });
    targets.forEach(function (t) { io.observe(t); });
  } else {
    targets.forEach(function (t) { t.classList.add("in"); });
  }

  /* ---- live clock, Portugal time */
  var clock = document.querySelector(".clock");
  if (clock) {
    var fmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Lisbon", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
    var tick = function () { clock.textContent = "PT " + fmt.format(new Date()); };
    tick();
    setInterval(tick, 1000);
  }

  /* ---- section index: 00 / 05 + progress line */
  var idx = document.querySelector(".index");
  var sections = Array.prototype.slice.call(document.querySelectorAll("[data-index]"));
  if (idx && sections.length) {
    var num = idx.querySelector(".n");
    var line = idx.querySelector(".bar-line i");
    var onScroll = function () {
      var mid = window.innerHeight * 0.5, current = sections[0];
      sections.forEach(function (s) { if (s.getBoundingClientRect().top < mid) current = s; });
      num.textContent = current.getAttribute("data-index");
      var max = doc.scrollHeight - window.innerHeight;
      line.style.setProperty("--p", max > 0 ? (window.scrollY / max).toFixed(3) : 0);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  /* ---- decode: the headline resolves out of noise, once */
  var dec = document.querySelector("[data-decode]");
  if (dec && !still) {
    var glyphs = "▫▪·:;/\\|+*<>[]{}01";
    var nodes = [];
    var walk = function (n) {
      if (n.nodeType === 3 && n.nodeValue.trim()) nodes.push({ n: n, t: n.nodeValue });
      else n.childNodes && n.childNodes.forEach(walk);
    };
    walk(dec);
    var total = nodes.reduce(function (a, o) { return a + o.t.length; }, 0);
    var start = performance.now(), dur = 1600;
    var frame = function (now) {
      var k = Math.min(1, (now - start) / dur), seen = 0;
      nodes.forEach(function (o) {
        var out = "";
        for (var i = 0; i < o.t.length; i++) {
          var c = o.t[i];
          var at = (seen + i) / total;
          out += (c === " " || at < k * 1.15 - 0.1) ? c : glyphs[(Math.random() * glyphs.length) | 0];
        }
        o.n.nodeValue = out;
        seen += o.t.length;
      });
      if (k < 1) requestAnimationFrame(frame);
      else nodes.forEach(function (o) { o.n.nodeValue = o.t; });
    };
    requestAnimationFrame(frame);
  }

  /* ---- intelligence field: points that drift and notice you */
  var cv = document.querySelector(".intel canvas");
  if (cv && cv.getContext) {
    var ctx = cv.getContext("2d");
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var W, H, pts = [], mouse = { x: -1e4, y: -1e4 }, running = false;
    var size = function () {
      W = cv.clientWidth; H = cv.clientHeight;
      cv.width = W * dpr; cv.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var n = Math.round(Math.min(150, W * H / 9000));
      pts = [];
      for (var i = 0; i < n; i++) {
        pts.push({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * .18, vy: (Math.random() - .5) * .18, r: Math.random() * 1.1 + .35, ice: Math.random() < .06 });
      }
    };
    var draw = function () {
      ctx.clearRect(0, 0, W, H);
      for (var i = 0; i < pts.length; i++) {
        var p = pts[i];
        if (!still) {
          p.x += p.vx; p.y += p.vy;
          if (p.x < 0) p.x += W; if (p.x > W) p.x -= W;
          if (p.y < 0) p.y += H; if (p.y > H) p.y -= H;
        }
        var dx = p.x - mouse.x, dy = p.y - mouse.y, d = Math.sqrt(dx * dx + dy * dy);
        var near = d < 170;
        for (var j = i + 1; j < pts.length; j++) {
          var q = pts[j], ex = p.x - q.x, ey = p.y - q.y, e = ex * ex + ey * ey;
          if (e < 9000) {
            var a = (1 - e / 9000) * (near ? .32 : .08);
            ctx.strokeStyle = "rgba(124,247,255," + a.toFixed(3) + ")";
            ctx.lineWidth = .6;
            ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
          }
        }
        ctx.fillStyle = p.ice ? "rgba(124,247,255,.95)" : "rgba(237,237,237," + (near ? .9 : .45) + ")";
        ctx.beginPath(); ctx.arc(p.x, p.y, p.ice ? p.r + .8 : p.r, 0, 6.283); ctx.fill();
      }
      if (running && !still) requestAnimationFrame(draw);
    };
    size();
    draw();
    window.addEventListener("resize", function () { size(); draw(); });
    cv.parentElement.addEventListener("pointermove", function (e) {
      var r = cv.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top;
      if (still) draw();
    });
    cv.parentElement.addEventListener("pointerleave", function () { mouse.x = mouse.y = -1e4; if (still) draw(); });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (en) {
        var was = running; running = en[0].isIntersecting;
        if (running && !was) draw();
      }).observe(cv);
    }
  }
})();
