const { DatabaseSync } = require("node:sqlite");
const path = require("node:path");
const fs = require("node:fs");

const DATA_DIR = process.env.DATA_DIR || (fs.existsSync("/data") ? "/data" : path.join(__dirname, "data"));
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new DatabaseSync(path.join(DATA_DIR, "portfolio.db"));

db.exec(`
  CREATE TABLE IF NOT EXISTS bookings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    site TEXT NOT NULL,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    date TEXT NOT NULL,
    time TEXT NOT NULL,
    tour TEXT DEFAULT '',
    guests INTEGER DEFAULT 1,
    comment TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'new',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    site TEXT NOT NULL,
    name TEXT NOT NULL,
    route TEXT DEFAULT '',
    message TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_bookings_site ON bookings(site);
  CREATE INDEX IF NOT EXISTS idx_reviews_site ON reviews(site);

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`);

const SITES = ["banya", "yoga", "katun"];

const DEFAULT_TIMETABLE = {
  "07:00": { name: "Утренняя йога", type: "Хатха" },
  "09:00": { name: "Виньяса-флоу", type: "Виньяса" },
  "12:00": { name: "Пилатес", type: "Пилатес" },
  "14:00": { name: "Стретчинг", type: "Стретчинг" },
  "17:00": { name: "Силовая тренировка", type: "Силовой" },
  "19:00": { name: "Вечерняя йога", type: "Хатха" },
  "21:00": { name: "Медитация", type: "Медитация" }
};

function settingsOf(key, fallback) {
  const row = db.prepare("SELECT value FROM settings WHERE key = ?").get(key);
  if (!row) return fallback;
  try {
    return JSON.parse(row.value);
  } catch {
    return row.value;
  }
}

function setSetting(key, value) {
  db.prepare(
    "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
  ).run(key, JSON.stringify(value));
}

function seedDefaults() {
  if (!settingsOf("timetable", null)) setSetting("timetable", DEFAULT_TIMETABLE);
  if (!settingsOf("katun_stays", null)) {
    setSetting("katun_stays", {
      "Домик «Берёза»": { price: "4 500 ₽", seats: "2 гостя" },
      "Домик «Кедр»": { price: "7 500 ₽", seats: "до 4 гостей" },
      "Дом «Катунь»": { price: "10 500 ₽", seats: "до 6 гостей" }
    });
  }
  if (!settingsOf("katun_extras", null)) {
    setSetting("katun_extras", {
      "Прогулка на аэролодке": "от 4 500 ₽ за лодку",
      "Сплав по Катуни": "от 2 500 ₽ с человека",
      "Рыбалка в верховьях": "от 3 000 ₽",
      "Слияние Чуи и Катуни": "от 2 000 ₽ с человека"
    });
  }
}
seedDefaults();

function seedReviews() {
  const ins = db.prepare("INSERT INTO reviews (site, name, route, message, status) VALUES (?,?,?,?,?)");
  const has = db.prepare("SELECT COUNT(*) AS n FROM reviews WHERE site = ? AND name = ?");
  const seeds = [
    ["banya", "Ирина", "Русская баня на дровах", "Парились всей семьёй — пар лёгкий, веники свежие, после бани чай на травах. Отлично отдохнули!", "published"],
    ["banya", "Дмитрий", "Финская сауна", "Сауна сухая, горячая, как надо. Отдельное спасибо за удобное время записи — выбрал вечерний слот без проблем.", "published"],
    ["banya", "Семья Пахомовых", "Баня на дровах + купель", "Дети в восторге от купели, мы — от жара. Всё чисто, полотенца, простыни — предусмотрено. Приедем ещё!", "published"],
    ["yoga", "Елена", "Хатха — йога для начинающих", "Пришла с нуля, боялась, что не получится. Анна всё показывает так спокойно — теперь хожу 3 раза в неделю!", "published"],
    ["yoga", "Сергей", "Силовой — функционалка", "Наконец-то нагрузка, которая не убивает, а даёт энергию. За полгода — минус 8 кг и спина больше не болит.", "published"],
    ["yoga", "Марина", "Стретчинг", "После работы прихожу на растяжку — как будто заново родилась. Тёплая атмосфера, внимательные девочки-тренеры.", "published"],
    ["katun", "Наталья", "Домик «Кедр» — выходные", "Место невероятное: тишина, река, утром туман над водой. Баня с купелью — отдельный восторг. Вернёмся осенью!", "published"],
    ["katun", "Игорь", "Прогулка на аэролодке", "Ездили в верховья на аэролодке — это топ-ощущение! Брызги, горы, скорость. Записался через чат-бот за минуту.", "published"],
    ["katun", "Семья Соколовых", "Дом «Катунь» — неделя", "Отдыхали всей семьёй с детьми: купались, жарили шашлыки, ходили на Чуйский тракт. Дом тёплый, чисто, хозяева душевные.", "published"]
  ];
  seeds.forEach(function (s) {
    if (has.get(s[0], s[1]).n === 0) ins.run(s[0], s[1], s[2], s[3], s[4]);
  });
}
seedReviews();

module.exports = { db, SITES, settingsOf };