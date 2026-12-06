/* MultiTool UI — общая библиотека для лендингов
 * Подключается перед скриптом сайта:
 *   <script src="/shared/mt.js"></script>
 * Дальше используется глобальный объект window.MT.
 */
(function (global) {
  "use strict";

  // ── Служебные: DOM и утилиты ────────────────────────────────

  function ready(fn) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", fn);
    } else {
      fn();
    }
  }

  function $(selector, root) {
    return (root || document).querySelector(selector);
  }
  function $$(selector, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(selector));
  }

  function escapeHtml(str) {
    var div = document.createElement("div");
    div.textContent = String(str == null ? "" : str);
    return div.innerHTML;
  }

  function setFieldState(input, invalid) {
    var field = input.closest(".field");
    if (!field) return;
    field.classList.toggle("invalid", invalid);
  }

  // Простой HTTP-клиент: возвращает Promise с JSON (или {}).
  function api(url, opts) {
    return fetch(url, opts).then(function (res) {
      return res.json().catch(function () { return {}; });
    });
  }

  // ── Шапка: тень при скролле + мобильное меню ────────────────

  function header() {
    var header = $("#header");
    var menuToggle = $("#menuToggle");
    var navLinks = $("#navLinks");
    if (!header) return;

    function onScroll() {
      header.classList.toggle("scrolled", window.scrollY > 20);
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    if (menuToggle && navLinks) {
      menuToggle.addEventListener("click", function () {
        var open = navLinks.classList.toggle("open");
        menuToggle.setAttribute("aria-expanded", open ? "true" : "false");
        menuToggle.textContent = open ? "✕" : "☰";
      });
      navLinks.addEventListener("click", function (event) {
        if (event.target.tagName === "A") {
          navLinks.classList.remove("open");
          menuToggle.setAttribute("aria-expanded", "false");
          menuToggle.textContent = "☰";
        }
      });
    }
  }

  // ── Появление блоков при скролле (.reveal) ───────────────────

  function reveal() {
    var els = $$(".reveal");
    if (!els.length) return;

    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("visible");
            io.unobserve(entry.target);
          }
        });
      }, { threshold: 0.12 });
      els.forEach(function (el) { io.observe(el); });
    } else {
      els.forEach(function (el) { el.classList.add("visible"); });
    }
  }

  // ── Кнопка «наверх» (#toTop) ─────────────────────────────────

  function toTop() {
    var btn = $("#toTop");
    if (!btn) return;
    window.addEventListener("scroll", function () {
      btn.classList.toggle("show", window.scrollY > 400);
    }, { passive: true });
    btn.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  // ── Карусель отзывов ─────────────────────────────────────────
  // Разметка: .reviews-carousel > .reviews-track + кнопки + точки.
  // Вызывается после наполнения .reviews-track элементами.

  function carousel(trackEl) {
    var track = trackEl || $("#reviewsTrack");
    if (!track || track.children.length === 0) return;

    var wrap = track.parentElement;
    var prevBtn = $("#reviewsPrev", wrap);
    var nextBtn = $("#reviewsNext", wrap);
    var dotsWrap = $("#reviewsDots", wrap);
    var slides = Array.prototype.slice.call(track.children);
    var index = 0;
    var timer = null;
    var paused = false;
    var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var INTERVAL = 5000;

    function show(i) {
      index = (i + slides.length) % slides.length;
      slides.forEach(function (slide, n) {
        slide.style.display = n === index ? "block" : "none";
      });
      if (dotsWrap) {
        var dots = dotsWrap.querySelectorAll("button");
        dots.forEach(function (d, n) {
          d.classList.toggle("active", n === index);
          d.setAttribute("aria-selected", n === index ? "true" : "false");
        });
      }
    }

    function buildDots() {
      if (!dotsWrap) return;
      dotsWrap.innerHTML = "";
      slides.forEach(function (_, n) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.setAttribute("role", "tab");
        btn.setAttribute("aria-label", "Отзыв " + (n + 1));
        btn.setAttribute("aria-selected", n === 0 ? "true" : "false");
        btn.addEventListener("click", function () { show(n); start(); });
        dotsWrap.appendChild(btn);
      });
      show(0);
    }

    function next() { show(index + 1); }
    function prev() { show(index - 1); }

    function start() {
      if (reduceMotion || slides.length < 2) return;
      stop();
      timer = setInterval(function () { if (!paused) next(); }, INTERVAL);
    }
    function stop() {
      if (timer) { clearInterval(timer); timer = null; }
    }

    if (prevBtn) prevBtn.addEventListener("click", function () { prev(); start(); });
    if (nextBtn) nextBtn.addEventListener("click", function () { next(); start(); });

    if (wrap && !reduceMotion) {
      wrap.addEventListener("mouseenter", function () { paused = true; });
      wrap.addEventListener("mouseleave", function () { paused = false; });
      wrap.addEventListener("focusin", function () { paused = true; });
      wrap.addEventListener("focusout", function () { paused = false; });
    }

    buildDots();
    start();

    return { show: show, next: next, prev: prev, start: start, stop: stop };
  }

  global.MT = {
    ready: ready,
    $: $,
    $$: $$,
    escapeHtml: escapeHtml,
    setFieldState: setFieldState,
    api: api,
    header: header,
    reveal: reveal,
    toTop: toTop,
    carousel: carousel
  };
})(window);