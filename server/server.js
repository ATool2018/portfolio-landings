const express = require("express");
const compression = require("compression");
const path = require("node:path");
const { db, SITES, settingsOf } = require("./db");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(compression());
app.use(express.json({ limit: "200kb" }));
app.use(express.urlencoded({ extended: true }));

app.use(express.static(path.join(__dirname, "public")));
app.use("/shared", express.static(path.join(__dirname, "..", "shared")));
app.use("/banya", express.static(path.join(__dirname, "..", "banya")));
app.use("/yoga", express.static(path.join(__dirname, "..", "yoga")));
app.use("/katun", express.static(path.join(__dirname, "..", "katun")));

function validSite(site) {
  return SITES.indexOf(site) !== -1;
}

app.get("/api/site", (req, res) => {
  const site = req.query.site || "";
  if (!validSite(site)) {
    return res.status(400).json({ ok: false, error: "Неизвестный сайт (site)" });
  }
  const out = {
    reviews: db
      .prepare("SELECT name, route, message FROM reviews WHERE site = ? AND status = 'published' ORDER BY created_at DESC")
      .all(site)
  };
  if (site === "yoga") {
    out.timetable = settingsOf("timetable", {});
  }
  if (site === "katun") {
    out.stays = settingsOf("katun_stays", {});
    out.extras = settingsOf("katun_extras", {});
  }
  res.json(out);
});

app.get("/api/slots", (req, res) => {
  const site = req.query.site || "";
  if (!validSite(site)) {
    return res.status(400).json({ ok: false, error: "Неизвестный сайт (site)" });
  }
  const busy = db
    .prepare("SELECT date, time FROM bookings WHERE site = ? AND status IN ('new','confirmed')")
    .all(site)
    .map((b) => b.date + "|" + b.time);
  res.json({ busy });
});

app.post("/api/bookings", (req, res) => {
  const {
    site, name, phone,
    date, time, tour = "", guests = 1, comment = "",
    house, checkin, checkout, extras
  } = req.body || {};
  if (!validSite(site)) {
    return res.status(400).json({ ok: false, error: "Неизвестный сайт (site)" });
  }

  // Для katun: бронь проживания по датам (домик/заезд/выезд/услуги).
  if (site === "katun") {
    if (!name || !phone || !house || !checkin) {
      return res.status(400).json({ ok: false, error: "Заполните имя, телефон, домик и дату заезда" });
    }
    const commentParts = [];
    if (checkout) commentParts.push("Выезд: " + checkout);
    if (Array.isArray(extras) && extras.length) commentParts.push("Услуги: " + extras.join(", "));
    if (comment) commentParts.push(comment);
    const info = db
      .prepare("INSERT INTO bookings (site, name, phone, date, time, tour, guests, comment) VALUES (?,?,?,?,?,?,?,?)")
      .run(site, name.trim(), phone.trim(), checkin || "", house, "", guests || 1, commentParts.join("; "));
    console.log(`[${site}] Новая бронь проживания #${info.lastInsertRowid}: ${house}, заезд ${checkin}, ${guests} чел. — ${name}`);
    return res.json({ ok: true, id: Number(info.lastInsertRowid) });
  }

  if (!name || !phone || !date || !time) {
    return res.status(400).json({ ok: false, error: "Заполните имя, телефон, дату и время" });
  }
  const busy = db
    .prepare("SELECT id FROM bookings WHERE site = ? AND date = ? AND time = ? AND status IN ('new','confirmed')")
    .get(site, date, time);
  if (busy) {
    return res.status(409).json({ ok: false, error: "Этот слот уже занят" });
  }
  const info = db
    .prepare("INSERT INTO bookings (site, name, phone, date, time, tour, guests, comment) VALUES (?,?,?,?,?,?,?,?)")
    .run(site, name.trim(), phone.trim(), date, time, tour, guests, comment);
  console.log(`[${site}] Новая бронь #${info.lastInsertRowid}: ${date} ${time} — ${name}`);
  res.json({ ok: true, id: Number(info.lastInsertRowid) });
});

app.post("/api/reviews", (req, res) => {
  const { site, name, route = "", message } = req.body || {};
  if (!validSite(site)) {
    return res.status(400).json({ ok: false, error: "Неизвестный сайт (site)" });
  }
  if (!name || !message) {
    return res.status(400).json({ ok: false, error: "Заполните имя и отзыв" });
  }
  const info = db
    .prepare("INSERT INTO reviews (site, name, route, message) VALUES (?,?,?,?)")
    .run(site, name.trim(), route.trim(), message.trim());
  console.log(`[${site}] Новый отзыв #${info.lastInsertRowid} от ${name.trim()}`);
  res.json({ ok: true, id: Number(info.lastInsertRowid) });
});

app.listen(PORT, () => {
  console.log(`Портфолио-сервер запущен: http://localhost:${PORT}`);
  console.log(`Баня «Жар-Пар»: http://localhost:${PORT}/banya`);
  console.log(`Йога «Прана»: http://localhost:${PORT}/yoga`);
});