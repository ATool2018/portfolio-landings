(function () {
  "use strict";

  var SITE = "katun";

  // ── Общее: шапка-скролл, reveal, кнопка «наверх» ─────────────
  MT.ready(function () {
    MT.header();
    MT.reveal();
    MT.toTop();
  });

  // Кнопки «Выбрать/Хочу скидку» на карточках подставляют пакет в форму.
  (function () {
    var buttons = MT.$$(".price-card a[data-tour]");
    var tourSelect = document.getElementById("f-tour");
    if (!tourSelect || !buttons.length) return;
    buttons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        tourSelect.value = btn.getAttribute("data-tour") || "";
      });
    });
  })();

  // ── Форма заявки на скидку → /api/bookings ───────────────────
  var form = document.getElementById("leadForm");
  var statusBox = document.getElementById("formStatus");

  function setFieldState(input, invalid) {
    MT.setFieldState(input, invalid);
  }

  function validate() {
    var valid = true;
    var name = form.elements.name;
    if (!name.value.trim()) { setFieldState(name, true); valid = false; } else { setFieldState(name, false); }
    var phone = form.elements.phone;
    var digits = phone.value.replace(/[^\d+]/g, "");
    if (!/^\+?\d{10,15}$/.test(digits)) { setFieldState(phone, true); valid = false; } else { setFieldState(phone, false); }
    return valid;
  }

  if (form) {
    ["name", "phone"].forEach(function (n) {
      var el = form.elements[n];
      if (el) el.addEventListener("input", function () { setFieldState(el, false); });
    });

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      statusBox.className = "form-status";
      statusBox.innerHTML = "";

      if (!validate()) return;
      if (form.elements.botcheck && form.elements.botcheck.checked) return;

      var date = form.elements.date.value;
      var tour = form.elements.tour.value || "Пакет: проживание + аэролодка";
      var guests = form.elements.guests.value || "2";
      var comment = "Рекламная страница; дата: " + (date || "не указана") + "; пакет: " + tour;

      var payload = {
        site: SITE,
        name: form.elements.name.value.trim(),
        phone: form.elements.phone.value.trim(),
        house: tour,
        checkin: date || "не указана",
        guests: guests === "5+" ? 5 : Number(guests) || 1,
        comment: comment
      };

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
            statusBox.innerHTML = "Спасибо, " + MT.escapeHtml(payload.name) + "! Заявка отправлена — перезвоним в течение часа и подтвердим скидку.";
            form.reset();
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
})();