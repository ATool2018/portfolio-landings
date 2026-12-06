(function () {
  "use strict";

  var header = document.getElementById("header");
  var menuToggle = document.getElementById("menuToggle");
  var navLinks = document.getElementById("navLinks");

  function onScroll() {
    header.classList.toggle("scrolled", window.scrollY > 20);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  if (menuToggle) {
    menuToggle.addEventListener("click", function () {
      var open = navLinks.classList.toggle("open");
      menuToggle.setAttribute("aria-expanded", open ? "true" : "false");
      menuToggle.textContent = open ? "✕" : "☰";
    });
  }
  if (navLinks) {
    navLinks.addEventListener("click", function (event) {
      if (event.target.tagName === "A") {
        navLinks.classList.remove("open");
        menuToggle.setAttribute("aria-expanded", "false");
        menuToggle.textContent = "☰";
      }
    });
  }

  var revealEls = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add("visible"); });
  }

  (function () {
    var toTop = document.getElementById("toTop");
    if (!toTop) return;
    window.addEventListener("scroll", function () {
      toTop.classList.toggle("show", window.scrollY > 400);
    }, { passive: true });
    toTop.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  })();

  var SITE = "yoga";
  var SLOTS = ["07:00", "09:00", "12:00", "14:00", "17:00", "19:00", "21:00"];

  function api(url, opts) {
    return fetch(url, opts).then(function (res) {
      return res.json().catch(function () { return {}; });
    });
  }

  function loadReviews() {
    api("/api/site?site=" + SITE).then(function (data) {
      if (data && data.timetable) {
        applyTimetable(data.timetable);
        renderTimetable();
      }
      var reviews = (data && data.reviews) || [];
      var track = document.getElementById("reviewsTrack");
      if (!track || reviews.length === 0) return;
      track.innerHTML = "";
      reviews.forEach(function (r) {
        var card = document.createElement("article");
        card.className = "review-card";
        var head = document.createElement("div");
        head.className = "review-head";
        var name = document.createElement("span");
        name.className = "review-name";
        name.textContent = r.name || "";
        head.appendChild(name);
        if (r.route) {
          var route = document.createElement("span");
          route.className = "review-route";
          route.textContent = r.route;
          head.appendChild(route);
        }
        var text = document.createElement("p");
        text.className = "review-text";
        text.textContent = r.message || "";
        card.appendChild(head);
        card.appendChild(text);
        track.appendChild(card);
      });
      initCarousel();
    });
  }

  function initCarousel() {
    var track = document.getElementById("reviewsTrack");
    var prevBtn = document.getElementById("reviewsPrev");
    var nextBtn = document.getElementById("reviewsNext");
    var dotsWrap = document.getElementById("reviewsDots");
    if (!track || track.children.length === 0) return;

    var slides = Array.prototype.slice.call(track.children);
    var index = 0;
    var timer = null;
    var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var INTERVAL = 5000;
    var paused = false;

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
    var wrap = track.parentElement;
    if (wrap && !reduceMotion) {
      wrap.addEventListener("mouseenter", function () { paused = true; });
      wrap.addEventListener("mouseleave", function () { paused = false; });
      wrap.addEventListener("focusin", function () { paused = true; });
      wrap.addEventListener("focusout", function () { paused = false; });
    }
    buildDots();
    start();
  }

  var busySlots = [];
  function loadBusy() {
    api("/api/slots?site=" + SITE).then(function (data) {
      busySlots = (data && data.busy) || [];
      refreshSlots();
      refreshAvailability();
      renderTimetable();
    });
  }
  function isBusy(dateISO, timeKey) {
    return busySlots.indexOf(dateISO + "|" + timeKey) !== -1;
  }

  function refreshSlots() {
    var dateInput = document.getElementById("f-date");
    var timeSelect = document.getElementById("f-time");
    if (!dateInput || !timeSelect) return;
    var dateISO = dateInput.value;
    var options = Array.prototype.slice.call(timeSelect.options);
    options.forEach(function (o) {
      if (!o.value || o.value === "other") return;
      var busy = !!(dateISO && isBusy(dateISO, o.value));
      o.disabled = busy;
      o.textContent = busy ? o.textContent.replace(/\s*\(занято\)\s*$/, "") + " (занято)" : o.textContent.replace(/\s*\(занято\)\s*$/, "");
    });
  }

  function refreshAvailability() {
    var els = document.querySelectorAll(".tour-avail");
    if (!els.length) return;
    var today = new Date();
    var freeTotal = 0;
    for (var i = 0; i < 14; i++) {
      var d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
      var iso = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
      SLOTS.forEach(function (s) {
        if (!isBusy(iso, s)) freeTotal++;
      });
    }
    els.forEach(function (node) {
      if (freeTotal > 0) {
        node.className = "tour-avail";
        node.innerHTML = "Свободных слотов на 2 недели: <b>" + freeTotal + "</b>";
      } else {
        node.className = "tour-avail soldout";
        node.innerHTML = "На ближайшие 2 недели всё занято — <b>напишите нам</b>, подберём время.";
      }
    });
  }

  // Расписание: сетка на текущую неделю с кнопками записи.
  var DAY_NAMES = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
  var MONTH_NAMES = ["янв", "фев", "мар", "апр", "мая", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];
  var WEEK_CLASSES = {
    "07:00": { name: "Утренняя йога", type: "Хатха" },
    "09:00": { name: "Виньяса-флоу", type: "Виньяса" },
    "12:00": { name: "Пилатес", type: "Пилатес" },
    "14:00": { name: "Стретчинг", type: "Стретчинг" },
    "17:00": { name: "Силовая тренировка", type: "Силовой" },
    "19:00": { name: "Вечерняя йога", type: "Хатха" },
    "21:00": { name: "Медитация", type: "Медитация" }
  };
  var WORDS_TYPES = {
    Хатха: "Хатха",
    Виньяса: "Виньяса",
    Пилатес: "Пилатес",
    Стретчинг: "Стретчинг",
    Силовой: "Силовой",
    Медитация: "Медитация"
  };

  function applyTimetable(tt) {
    if (!tt || typeof tt !== "object") return;
    SLOTS.forEach(function (slot) {
      var item = tt[slot];
      if (item && (item.name || item.type)) {
        WEEK_CLASSES[slot] = {
          name: item.name || (item.type ? String(item.type) : ""),
          type: WORDS_TYPES[item.type] || item.type || ""
        };
      }
    });
  }

  function startOfWeek(d) {
    var x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    var dow = (x.getDay() + 6) % 7;
    x.setDate(x.getDate() - dow);
    return x;
  }
  function addDays(d, n) {
    var x = new Date(d);
    x.setDate(x.getDate() + n);
    return x;
  }
  function toISO(d) {
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  function renderTimetable() {
    var box = document.getElementById("timetableBox");
    if (!box) return;
    var monday = startOfWeek(new Date());
    var html = '<div class="timetable-grid">';
    for (var i = 0; i < 7; i++) {
      var d = addDays(monday, i);
      html += '<div class="tt-day"><h3>' + DAY_NAMES[i] + ", " + d.getDate() + " " + MONTH_NAMES[d.getMonth()] + "</h3>";
      SLOTS.forEach(function (slot) {
        var cls = WEEK_CLASSES[slot] || { name: slot, type: "Занятие" };
        var iso = toISO(d);
        var busy = isBusy(iso, slot);
        var past = d.getTime() < new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()).getTime();
        var disabled = busy || past;
        var typeLabel = cls.type ? ' <span class="tt-type">' + cls.type + "</span>" : "";
        html +=
          '<button class="tt-item' + (disabled ? " busy" : "") + '" data-date="' + iso + '" data-time="' + slot + '"' +
          (disabled ? " disabled" : "") + '>' +
          '<span class="tt-time">' + slot + '</span> · ' + cls.name + typeLabel +
          (busy ? " · занято" : "") +
          "</button>";
      });
      html += "</div>";
    }
    html += "</div>";
    box.innerHTML = html;
  }

  document.addEventListener("click", function (e) {
    var item = e.target.closest ? e.target.closest(".tt-item") : null;
    if (!item || item.disabled) return;
    var date = item.getAttribute("data-date");
    var time = item.getAttribute("data-time");
    var dateInput = document.getElementById("f-date");
    var timeSelect = document.getElementById("f-time");
    if (dateInput) {
      dateInput.value = date;
      dateInput.dispatchEvent(new Event("change"));
    }
    if (timeSelect) {
      timeSelect.value = time;
      refreshSlots();
    }
    document.getElementById("booking").scrollIntoView({ behavior: "smooth" });
  });

  (function () {
    var buttons = document.querySelectorAll(".price-card a[data-tour]");
    var tourSelect = document.getElementById("f-tour");
    if (!tourSelect) return;
    buttons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var val = (btn.getAttribute("data-tour") || "") + " — " + (btn.getAttribute("data-duration") || "");
        tourSelect.value = val;
      });
    });
  })();

  var form = document.getElementById("booking");
  var statusBox = document.getElementById("formStatus");

  function setFieldState(input, invalid) {
    var field = input.closest(".field");
    if (!field) return;
    field.classList.toggle("invalid", invalid);
  }

  function validateBooking() {
    var valid = true;
    var name = form.elements.name;
    if (!name.value.trim()) { setFieldState(name, true); valid = false; } else { setFieldState(name, false); }
    var phone = form.elements.phone;
    var phoneDigits = phone.value.replace(/[^\d+]/g, "");
    if (!/^\+?\d{10,15}$/.test(phoneDigits)) { setFieldState(phone, true); valid = false; } else { setFieldState(phone, false); }
    var date = form.elements.date;
    if (!date.value) { setFieldState(date, true); valid = false; } else { setFieldState(date, false); }
    var time = form.elements.time;
    if (!time.value) { setFieldState(time, true); valid = false; } else { setFieldState(time, false); }
    var guests = form.elements.guests;
    if (!guests.value) { setFieldState(guests, true); valid = false; } else { setFieldState(guests, false); }
    return valid;
  }

  if (form) {
    ["name", "phone", "date", "time", "guests"].forEach(function (n) {
      var el = form.elements[n];
      if (el) el.addEventListener("input", function () { setFieldState(el, false); });
    });

    var dateInput = form.elements.date;
    if (dateInput) dateInput.addEventListener("change", refreshSlots);

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      statusBox.className = "form-status";
      statusBox.innerHTML = "";

      if (!validateBooking()) return;
      if (form.elements.botcheck && form.elements.botcheck.checked) return;

      var payload = {
        site: SITE,
        name: form.elements.name.value.trim(),
        phone: form.elements.phone.value.trim(),
        date: form.elements.date.value,
        time: form.elements.time.value,
        tour: form.elements.tour.value,
        guests: Number(form.elements.guests.value) || 1,
        comment: form.elements.message.value.trim()
      };

      if (isBusy(payload.date, payload.time)) {
        statusBox.className = "form-status ok";
        statusBox.innerHTML = "Этот слот уже занят. Выберите другое время.";
        return;
      }

      var submitBtn = form.querySelector("button[type=submit]");
      submitBtn.disabled = true;
      var originalText = submitBtn.textContent;
      submitBtn.textContent = "Отправляем…";

      api("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      })
        .then(function (data) {
          statusBox.className = "form-status ok";
          if (data && data.ok) {
            statusBox.innerHTML = "Спасибо, " + escapeHtml(payload.name) + "! Заявка отправлена. Мы свяжемся с вами для подтверждения.";
            form.reset();
            refreshSlots();
            loadBusy();
          } else {
            statusBox.innerHTML = escapeHtml((data && data.error) || "Не удалось отправить заявку. Попробуйте ещё раз.");
          }
        })
        .catch(function () {
          statusBox.className = "form-status ok";
          statusBox.innerHTML = "Не удалось отправить заявку. Попробуйте ещё раз.";
        })
        .finally(function () {
          submitBtn.disabled = false;
          submitBtn.textContent = originalText;
        });
    });
  }

  var reviewForm = document.getElementById("reviewForm");
  var reviewStatus = document.getElementById("reviewStatus");

  function setReviewFieldState(input, invalid) {
    var field = input.closest(".field");
    if (!field) return;
    field.classList.toggle("invalid", invalid);
  }

  if (reviewForm && reviewStatus) {
    reviewForm.addEventListener("submit", function (event) {
      event.preventDefault();
      reviewStatus.className = "form-status";
      reviewStatus.innerHTML = "";

      var valid = true;
      var nameEl = reviewForm.elements.name;
      var msgEl = reviewForm.elements.message;
      if (!nameEl.value.trim()) { setReviewFieldState(nameEl, true); valid = false; } else { setReviewFieldState(nameEl, false); }
      if (!msgEl.value.trim()) { setReviewFieldState(msgEl, true); valid = false; } else { setReviewFieldState(msgEl, false); }
      if (!valid) return;
      if (reviewForm.elements.botcheck && reviewForm.elements.botcheck.checked) return;

      var payload = {
        site: SITE,
        name: nameEl.value.trim(),
        route: reviewForm.elements.route ? reviewForm.elements.route.value : "",
        message: msgEl.value.trim()
      };

      var submitBtn = reviewForm.querySelector("button[type=submit]");
      submitBtn.disabled = true;
      var originalText = submitBtn.textContent;
      submitBtn.textContent = "Отправляем…";

      api("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      })
        .then(function (data) {
          reviewStatus.className = "form-status ok";
          if (data && data.ok) {
            reviewStatus.innerHTML = "Спасибо за отзыв! Он появится на сайте после проверки.";
            reviewForm.reset();
          } else {
            reviewStatus.innerHTML = escapeHtml((data && data.error) || "Не удалось отправить отзыв. Попробуйте ещё раз.");
          }
        })
        .catch(function () {
          reviewStatus.className = "form-status ok";
          reviewStatus.innerHTML = "Не удалось отправить отзыв. Попробуйте ещё раз.";
        })
        .finally(function () {
          submitBtn.disabled = false;
          submitBtn.textContent = originalText;
        });
    });
  }

  function escapeHtml(str) {
    var div = document.createElement("div");
    div.textContent = String(str == null ? "" : str);
    return div.innerHTML;
  }

  loadReviews();
  loadBusy();
})();