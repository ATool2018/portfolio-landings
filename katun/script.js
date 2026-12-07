(function () {
  "use strict";

  var SITE = "katun";

  // ── Общее: шапка, reveal, кнопка «наверх» ────────────────────
  MT.ready(function () {
    MT.header();
    MT.reveal();
    MT.toTop();
  });

  // ── Отзывы ───────────────────────────────────────────────────
  function loadReviews() {
    MT.api("/api/site?site=" + SITE).then(function (data) {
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
    });
  }

  // ── Чат-бот регистрации ──────────────────────────────────────
  var DOMS = {
    body: document.getElementById("chatBody"),
    form: document.getElementById("chatInputForm"),
    input: document.getElementById("chatUserInput"),
    restart: document.getElementById("chatRestart")
  };

  // Гость выбирает домик. Кнопки карточек и пункты меню подставляют выбор.
  var HOUSES = {
    "Домик «Берёза»": { price: "4 500 ₽", seats: "2 гостя" },
    "Домик «Кедр»": { price: "7 500 ₽", seats: "до 4 гостей" },
    "Дом «Катунь»": { price: "10 500 ₽", seats: "до 6 гостей" }
  };
  var EXTRAS = {
    "Прогулка на аэролодке": "от 4 500 ₽ за лодку",
    "Сплав по Катуни": "от 2 500 ₽ с человека",
    "Рыбалка в верховьях": "от 3 000 ₽",
    "Слияние Чуи и Катуни": "от 2 000 ₽ с человека"
  };

  var step = null;
  var data = {
    house: "",
    checkin: "",
    checkout: "",
    guests: 1,
    phone: "",
    name: "",
    extras: []
  };

  var CHAT = {
    "house": {
      question: "Отлично, начнём! Какой домик вам нужен?",
      hint: "Цена — за дом в сутки, баня и купель включены.",
      options: Object.keys(HOUSES).map(function (h) {
        return { value: h, label: h + " · " + HOUSES[h].seats };
      })
    },
    "checkin": {
      question: "",
      hint: "Заезд с 14:00, выезд до 12:00."
    },
    "checkout": {
      question: "До какого числа планируете?",
      hint: "Если дата пока не точная — напишите приблизительно."
    },
    "guests": {
      question: "Сколько вас будет?",
      hint: "Напишите число гостей.",
      options: ["1", "2", "3", "4", "5+"]
    },
    "extras": {
      question: "Хотите добавить что-то к отдыху?",
      hint: "Можно выбрать несколько. Если ничего не нужно — напишите «нет».",
      multiple: true,
      options: Object.keys(EXTRAS).map(function (e) {
        return { value: e, label: e + " · " + EXTRAS[e] };
      })
    },
    "phone": {
      question: "Последний шаг: оставьте телефон для подтверждения.",
      hint: "Позвоним в течение часа и подтвердим бронь."
    },
    "name": {
      question: "Как к вам обращаться?"
    }
  };

  function sanitize(s) {
    var div = document.createElement("div");
    div.textContent = String(s == null ? "" : s);
    return div.textContent;
  }

  function addMessage(text, who, opts) {
    var el = document.createElement("div");
    el.className = "chat-msg " + (who === "user" ? "user" : "bot");
    var safe = sanitize(text);
    if (opts && opts.bold) {
      el.innerHTML = '<span class="chat-badge">' + safe + "</span>";
    } else {
      el.textContent = safe;
    }
    if (opts && opts.sub) {
      var sub = document.createElement("small");
      sub.textContent = opts.sub;
      el.appendChild(sub);
    }
    DOMS.body.appendChild(el);
    scrollChat();
    return el;
  }

  function addOptions(opts) {
    if (!opts || !opts.length) return;
    var wrap = document.createElement("div");
    wrap.className = "chat-options";
    opts.forEach(function (opt) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chat-option";
      btn.textContent = opt.label != null ? opt.label : opt;
      btn.addEventListener("click", function () {
        handleAnswer(opt.value != null ? opt.value : opt);
      });
      wrap.appendChild(btn);
    });
    var holder = document.createElement("div");
    holder.className = "chat-msg bot";
    holder.appendChild(wrap);
    DOMS.body.appendChild(holder);
    scrollChat();
  }

  function scrollChat() {
    if (DOMS.body) DOMS.body.scrollTop = DOMS.body.scrollHeight;
  }

  function setInputEnabled(enabled) {
    if (DOMS.form) DOMS.form.classList.toggle("disabled", !enabled);
    if (DOMS.input) {
      DOMS.input.disabled = !enabled;
      if (enabled) DOMS.input.focus();
    }
  }

  function ask(next) {
    if (!CHAT[next]) return;
    step = next;
    var c = CHAT[next];
    var question = c.question || (next === "checkin" ? "Когда планируете заезд? (например, 20 июля)" : "");
    if (question) addMessage(question, "bot");
    if (c.hint) addMessage(c.hint, "bot", { sub: " " });
    if (c.options) {
      addOptions(c.options);
      setInputEnabled(false);
    } else {
      setInputEnabled(true);
    }
  }

  function finish() {
    step = "done";
    addMessage("Спасибо, " + sanitize(data.name) + "! Заявка отправлена. Ожидайте звонка с подтверждением на номер " + sanitize(data.phone) + ".", "bot");
    addMessage("Если захотите добавить или поменять даты — просто нажмите кнопку ↻ и начните заново.", "bot", { sub: "" });
    setInputEnabled(false);
  }

  function handleAnswer(answer) {
    var val = String(answer == null ? "" : answer).trim();
    if (!val) return;

    addMessage(val, "user");

    if (step === "house") {
      if (!HOUSES[val]) {
        addMessage("Такого домика в списке нет. Выберите один из предложенных.", "bot");
        addOptions(CHAT.house.options);
        return;
      }
      data.house = val;
      addMessage("Отличный выбор — " + sanitize(val) + " (" + HOUSES[val].seats + ", " + HOUSES[val].price + ").", "bot");
      ask("checkin");
    } else if (step === "checkin") {
      data.checkin = val;
      ask("checkout");
    } else if (step === "checkout") {
      data.checkout = val;
      ask("guests");
    } else if (step === "guests") {
      var n = parseInt(val, 10);
      if (isNaN(n) || n < 1) {
        addMessage("Напишите, пожалуйста, число гостей (например, 2).", "bot");
        addOptions(CHAT.guests.options);
        return;
      }
      data.guests = n;
      addMessage("Записал: " + n + " " + plural(n, "гость", "гостя", "гостей") + ".", "bot");
      ask("extras");
    } else if (step === "extras") {
      var norm = val.toLowerCase();
      if (norm === "нет" || norm === "не надо" || norm === "ничего" || norm === "none" || norm === "0") {
        addMessage("Хорошо, оставим только проживание.", "bot");
        ask("phone");
        return;
      }
      data.extras.push(val);
      addMessage("Добавил: " + sanitize(val) + " (можно выбрать ещё или написать «нет»).", "bot");
      addOptions(CHAT.extras.options);
      // множественный выбор — остаёмся на шаге extras, пока не скажут «нет»
    } else if (step === "phone") {
      var digits = val.replace(/[^\d+]/g, "");
      if (!/^\+?\d{10,15}$/.test(digits)) {
        addMessage("Похоже, неверный номер. Проверьте и напишите ещё раз, например: +7 999 123-45-67.", "bot");
        return;
      }
      data.phone = val;
      ask("name");
    } else if (step === "name") {
      if (val.length < 2) {
        addMessage("Напишите имя чуть подробнее.", "bot");
        return;
      }
      data.name = val;
      sendBooking();
    }
  }

  function plural(n, one, few, many) {
    var m10 = n % 10, m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return one;
    if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return few;
    return many;
  }

  function sendBooking() {
    var payload = {
      site: SITE,
      name: data.name,
      phone: data.phone,
      house: data.house,
      checkin: data.checkin,
      checkout: data.checkout,
      guests: data.guests,
      extras: data.extras,
      comment: (data.extras && data.extras.length ? "Доп. услуги: " + data.extras.join(", ") : "") +
        "; заезд: " + data.checkin + "; выезд: " + data.checkout
    };

    MT.api("/api/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    })
      .then(function (resp) {
        if (resp && resp.ok) {
          finish();
        } else {
          addMessage("Не получилось отправить заявку. Попробуйте позже или нажмите ↻.", "bot");
          setInputEnabled(true);
          step = "phone"; // даём ещё раз ввести телефон
        }
      })
      .catch(function () {
        addMessage("Не получилось отправить заявку. Попробуйте позже или нажмите ↻.", "bot");
        setInputEnabled(true);
        step = "phone";
      });
  }

  function startChat() {
    DOMS.body.innerHTML = "";
    step = null;
    data = { house: "", checkin: "", checkout: "", guests: 1, phone: "", name: "", extras: [] };
    addMessage("Здравствуйте! Это бот базы «Верховье Катуни» на Чёрной речке. Помогу забронировать отдых.", "bot");
    setTimeout(function () { ask("house"); }, 400);
  }

  if (DOMS.form) {
    DOMS.form.addEventListener("submit", function (event) {
      event.preventDefault();
      var input = DOMS.input;
      if (!input || !input.value.trim()) return;
      handleAnswer(input.value);
      input.value = "";
    });
  }
  if (DOMS.restart) DOMS.restart.addEventListener("click", startChat);

  // Кнопки «Забронировать» на карточках подставляют домик в чат.
  (function () {
    var buttons = MT.$$(".price-card a[data-tour]");
    if (!buttons.length) return;
    buttons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var val = (btn.getAttribute("data-tour") || "").trim();
        if (HOUSES[val]) {
          startChat();
          setTimeout(function () {
            addMessage(val, "user");
            data.house = val;
            addMessage("Отличный выбор — " + sanitize(val) + " (" + HOUSES[val].seats + ", " + HOUSES[val].price + ").", "bot");
            ask("checkin");
          }, 500);
        }
      });
    });
  })();

  startChat();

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
})();