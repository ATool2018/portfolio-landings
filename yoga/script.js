(function () {
  "use strict";

  var SITE = "yoga";
  var SLOTS = ["07:00", "09:00", "12:00", "14:00", "17:00", "19:00", "21:00"];

  // ── Общее: шапка, reveal, кнопка «наверх» ────────────────────
  MT.ready(function () {
    MT.header();
    MT.reveal();
    MT.toTop();
  });

  // ── Отзывы ───────────────────────────────────────────────────
  function loadReviews() {
    MT.api("/api/site?site=" + SITE).then(function (data) {
      if (data && data.timetable) applyTimetable(data.timetable);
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

      MT.carousel(track);
      renderTimetable();
    });
  }

  // ── Расписание (сетка недели) ────────────────────────────────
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
    var today = new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate());
    var html = '<div class="timetable-grid">';
    for (var i = 0; i < 7; i++) {
      var d = addDays(monday, i);
      html += '<div class="tt-day"><h3>' + DAY_NAMES[i] + ", " + d.getDate() + " " + MONTH_NAMES[d.getMonth()] + "</h3>";
      SLOTS.forEach(function (slot) {
        var cls = WEEK_CLASSES[slot] || { name: slot, type: "Занятие" };
        var iso = toISO(d);
        var busy = isBusy(iso, slot);
        var past = d.getTime() < today.getTime();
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
    var booking = document.getElementById("booking");
    if (booking) booking.scrollIntoView({ behavior: "smooth" });
  });

  // ── Слоты брони ──────────────────────────────────────────────
  var busySlots = [];
  function loadBusy() {
    MT.api("/api/slots?site=" + SITE).then(function (data) {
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
    Array.prototype.slice.call(timeSelect.options).forEach(function (o) {
      if (!o.value || o.value === "other") return;
      var busy = !!(dateISO && isBusy(dateISO, o.value));
      o.disabled = busy;
      o.textContent = busy
        ? o.textContent.replace(/\s*\(занято\)\s*$/, "") + " (занято)"
        : o.textContent.replace(/\s*\(занято\)\s*$/, "");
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

  // Кнопки «Записаться» на карточках тарифов подставляют направление.
  (function () {
    var buttons = MT.$$(".price-card a[data-tour]");
    var tourSelect = document.getElementById("f-tour");
    if (!tourSelect || !buttons.length) return;
    buttons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        tourSelect.value = (btn.getAttribute("data-tour") || "") + " — " + (btn.getAttribute("data-duration") || "");
      });
    });
  })();

  // ── Форма записи ─────────────────────────────────────────────
  var form = document.getElementById("booking");
  var statusBox = document.getElementById("formStatus");

  function validateBooking() {
    var valid = true;
    var name = form.elements.name;
    if (!name.value.trim()) { MT.setFieldState(name, true); valid = false; } else { MT.setFieldState(name, false); }
    var phone = form.elements.phone;
    var phoneDigits = phone.value.replace(/[^\d+]/g, "");
    if (!/^\+?\d{10,15}$/.test(phoneDigits)) { MT.setFieldState(phone, true); valid = false; } else { MT.setFieldState(phone, false); }
    var date = form.elements.date;
    if (!date.value) { MT.setFieldState(date, true); valid = false; } else { MT.setFieldState(date, false); }
    var time = form.elements.time;
    if (!time.value) { MT.setFieldState(time, true); valid = false; } else { MT.setFieldState(time, false); }
    var guests = form.elements.guests;
    if (!guests.value) { MT.setFieldState(guests, true); valid = false; } else { MT.setFieldState(guests, false); }
    return valid;
  }

  if (form) {
    ["name", "phone", "date", "time", "guests"].forEach(function (n) {
      var el = form.elements[n];
      if (el) el.addEventListener("input", function () { MT.setFieldState(el, false); });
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

      MT.api("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      })
        .then(function (data) {
          statusBox.className = "form-status ok";
          if (data && data.ok) {
            statusBox.innerHTML = "Спасибо, " + MT.escapeHtml(payload.name) + "! Заявка отправлена. Мы свяжемся с вами для подтверждения.";
            form.reset();
            refreshSlots();
            loadBusy();
          } else {
            statusBox.innerHTML = MT.escapeHtml((data && data.error) || "Не удалось отправить заявку. Попробуйте ещё раз.");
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

  // ── Форма отзыва ─────────────────────────────────────────────
  var reviewForm = document.getElementById("reviewForm");
  var reviewStatus = document.getElementById("reviewStatus");

  if (reviewForm && reviewStatus) {
    reviewForm.addEventListener("submit", function (event) {
      event.preventDefault();
      reviewStatus.className = "form-status";
      reviewStatus.innerHTML = "";

      var valid = true;
      var nameEl = reviewForm.elements.name;
      var msgEl = reviewForm.elements.message;
      if (!nameEl.value.trim()) { MT.setFieldState(nameEl, true); valid = false; } else { MT.setFieldState(nameEl, false); }
      if (!msgEl.value.trim()) { MT.setFieldState(msgEl, true); valid = false; } else { MT.setFieldState(msgEl, false); }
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

      MT.api("/api/reviews", {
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
            reviewStatus.innerHTML = MT.escapeHtml((data && data.error) || "Не удалось отправить отзыв. Попробуйте ещё раз.");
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

  loadReviews();
  loadBusy();
})();