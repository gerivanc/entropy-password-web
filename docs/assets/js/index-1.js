/* ==========================================================================
   EntroPy Password Generator · index.html (Overview page) — page behavior.
   Shares the generic site-wide bits with entropyweb-1.js: ambient particle
   canvas (#fx), scroll-reveal and side-rail active-section highlighting.
   This page has no generator state, so none of that logic lives here.
   ========================================================================== */
(function () {
  'use strict';

  function prefersReducedMotion() {
    var osPref = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var brandPref = document.documentElement.getAttribute('data-gx-motion') === 'off';
    return !!osPref || brandPref;
  }

  /* ----------------------------------------------------------------------
   * Ambient particle canvas (#fx) — same constellation effect as the
   * generator page, kept local so this page needs no extra asset.
   * -------------------------------------------------------------------- */
  (function ambientParticles() {
    var fx = document.getElementById('fx');
    if (!fx) return;
    if (prefersReducedMotion()) return;
    var ctx = fx.getContext('2d');
    var pts = [];
    var N = Math.min(70, Math.floor((window.innerWidth * window.innerHeight) / 22000));

    function resize() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      fx.width = window.innerWidth * dpr;
      fx.height = window.innerHeight * dpr;
      // CSS (#fx { width:100%; height:100% }) covers the display size.
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function seed() {
      pts = [];
      for (var i = 0; i < N; i++) {
        pts.push({
          x: Math.random() * window.innerWidth,
          y: Math.random() * window.innerHeight,
          vx: (Math.random() - 0.5) * 0.25,
          vy: (Math.random() - 0.5) * 0.25
        });
      }
    }
    function frame() {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      for (var i = 0; i < pts.length; i++) {
        var p = pts[i];
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0 || p.x > window.innerWidth) p.vx *= -1;
        if (p.y < 0 || p.y > window.innerHeight) p.vy *= -1;
        for (var j = i + 1; j < pts.length; j++) {
          var q = pts[j];
          var dx = p.x - q.x, dy = p.y - q.y;
          var d = Math.sqrt(dx * dx + dy * dy);
          if (d < 130) {
            ctx.strokeStyle = 'rgba(62,230,255,' + (0.12 * (1 - d / 130)) + ')';
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
          }
        }
        ctx.fillStyle = 'rgba(43,255,154,0.55)';
        ctx.beginPath(); ctx.arc(p.x, p.y, 1.4, 0, Math.PI * 2); ctx.fill();
      }
      window.requestAnimationFrame(frame);
    }
    window.addEventListener('resize', function () { resize(); seed(); }, { passive: true });
    resize(); seed();
    window.requestAnimationFrame(frame);
  })();

  /* ----------------------------------------------------------------------
   * Scroll-reveal for content sections
   * -------------------------------------------------------------------- */
  (function reveal() {
    var els = document.querySelectorAll('.ep-reveal');
    if (!els.length) return;
    if (!('IntersectionObserver' in window)) {
      els.forEach(function (el) { el.classList.add('in'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) { entry.target.classList.add('in'); io.unobserve(entry.target); }
      });
    }, { threshold: 0.12 });
    els.forEach(function (el) { io.observe(el); });
  })();

  /* ----------------------------------------------------------------------
   * Side rail — active section highlighting
   * -------------------------------------------------------------------- */
  (function rail() {
    var rail = document.querySelector('.ep-rail');
    if (!rail) return;
    var links = Array.prototype.slice.call(rail.querySelectorAll('a[href^="#"]'));
    var sections = links.map(function (a) { return document.getElementById(a.getAttribute('href').slice(1)); }).filter(Boolean);
    if (!sections.length || !('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var link = links.find(function (a) { return a.getAttribute('href') === '#' + entry.target.id; });
        if (!link) return;
        if (entry.isIntersecting) {
          links.forEach(function (a) { a.removeAttribute('aria-current'); });
          link.setAttribute('aria-current', 'true');
        }
      });
    }, { rootMargin: '-40% 0px -50% 0px', threshold: 0 });
    sections.forEach(function (s) { io.observe(s); });
  })();

})();
