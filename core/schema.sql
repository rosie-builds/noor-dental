-- Noor Dental Suite :: shared schema
-- One SQLite file is opened by all three programs (reception / chairside / assistant).
-- WAL mode + busy_timeout in db.js lets them write concurrently.

PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS meta (
  key   TEXT PRIMARY KEY,
  value TEXT
);

CREATE TABLE IF NOT EXISTS staff (
  id       INTEGER PRIMARY KEY,
  name_ar  TEXT NOT NULL,
  name_en  TEXT NOT NULL,
  role     TEXT NOT NULL,          -- doctor | reception | assistant
  title_ar TEXT,
  title_en TEXT,
  pin      TEXT NOT NULL,
  color    TEXT,
  active   INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS chairs (
  id      INTEGER PRIMARY KEY,
  name_ar TEXT NOT NULL,
  name_en TEXT NOT NULL,
  kind    TEXT NOT NULL DEFAULT 'chair',   -- chair | imaging | lab
  active  INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS patients (
  id                 INTEGER PRIMARY KEY,
  code               TEXT UNIQUE NOT NULL,
  name               TEXT NOT NULL,
  phone              TEXT,
  gender             TEXT,                 -- male | female
  birth_year         INTEGER,
  address            TEXT,
  national_id        TEXT,
  blood_type         TEXT,
  allergies          TEXT,
  chronic            TEXT,
  notes              TEXT,
  insurance_provider TEXT,
  insurance_policy   TEXT,
  insurance_pct      INTEGER NOT NULL DEFAULT 0,
  created_at         TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS appointments (
  id          INTEGER PRIMARY KEY,
  patient_id  INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  doctor_id   INTEGER REFERENCES staff(id),
  chair_id    INTEGER REFERENCES chairs(id),
  start_at    TEXT NOT NULL,             -- 'YYYY-MM-DD HH:MM'
  end_at      TEXT NOT NULL,
  kind        TEXT NOT NULL DEFAULT 'exam',   -- exam | cleaning | filling | rct | surgery | followup | ortho
  reason      TEXT,
  notes       TEXT,
  status      TEXT NOT NULL DEFAULT 'booked', -- booked|arrived|waiting|in_chair|done|cancelled|no_show
  arrived_at  TEXT,
  created_at  TEXT NOT NULL,
  created_by  INTEGER
);
CREATE INDEX IF NOT EXISTS idx_app_start   ON appointments(start_at);
CREATE INDEX IF NOT EXISTS idx_app_patient ON appointments(patient_id);
CREATE INDEX IF NOT EXISTS idx_app_status  ON appointments(status);

CREATE TABLE IF NOT EXISTS visits (
  id              INTEGER PRIMARY KEY,
  patient_id      INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  doctor_id       INTEGER REFERENCES staff(id),
  appointment_id  INTEGER REFERENCES appointments(id),
  started_at      TEXT NOT NULL,
  ended_at        TEXT,
  chief_complaint TEXT,
  examination     TEXT,
  diagnosis       TEXT,
  notes           TEXT,
  status          TEXT NOT NULL DEFAULT 'open'   -- open | closed
);
CREATE INDEX IF NOT EXISTS idx_visit_patient ON visits(patient_id);

CREATE TABLE IF NOT EXISTS procedures (
  id       INTEGER PRIMARY KEY,
  code     TEXT NOT NULL,
  name_ar  TEXT NOT NULL,
  name_en  TEXT NOT NULL,
  category TEXT NOT NULL,
  price    REAL NOT NULL DEFAULT 0
);

-- Odontogram: one row per tooth per surface (surface 'whole' when not surface specific)
CREATE TABLE IF NOT EXISTS tooth_chart (
  id         INTEGER PRIMARY KEY,
  patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  tooth      INTEGER NOT NULL,
  surface    TEXT NOT NULL DEFAULT 'whole',   -- whole | M | O | D | B | L
  condition  TEXT NOT NULL,                   -- healthy|caries|filled|crown|rct|implant|missing|extract|bridge
  note       TEXT,
  updated_at TEXT NOT NULL,
  updated_by INTEGER,
  UNIQUE(patient_id, tooth, surface)
);
CREATE INDEX IF NOT EXISTS idx_chart_patient ON tooth_chart(patient_id);

CREATE TABLE IF NOT EXISTS plan_items (
  id           INTEGER PRIMARY KEY,
  patient_id   INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  visit_id     INTEGER REFERENCES visits(id),
  procedure_id INTEGER REFERENCES procedures(id),
  tooth        INTEGER,
  description  TEXT NOT NULL,
  price        REAL NOT NULL DEFAULT 0,
  qty          INTEGER NOT NULL DEFAULT 1,
  status       TEXT NOT NULL DEFAULT 'planned',  -- planned|in_progress|done|cancelled
  created_at   TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_plan_patient ON plan_items(patient_id);

CREATE TABLE IF NOT EXISTS prescriptions (
  id         INTEGER PRIMARY KEY,
  patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  visit_id   INTEGER REFERENCES visits(id),
  doctor_id  INTEGER REFERENCES staff(id),
  drug       TEXT NOT NULL,
  dose       TEXT,
  freq       TEXT,
  duration   TEXT,
  instructions TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_rx_patient ON prescriptions(patient_id);

CREATE TABLE IF NOT EXISTS invoices (
  id                INTEGER PRIMARY KEY,
  number            TEXT UNIQUE NOT NULL,
  patient_id        INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  visit_id          INTEGER REFERENCES visits(id),
  subtotal          REAL NOT NULL DEFAULT 0,
  discount          REAL NOT NULL DEFAULT 0,
  insurance_covered REAL NOT NULL DEFAULT 0,
  total             REAL NOT NULL DEFAULT 0,
  paid              REAL NOT NULL DEFAULT 0,
  status            TEXT NOT NULL DEFAULT 'unpaid',  -- unpaid|partial|paid|void
  note              TEXT,
  created_at        TEXT NOT NULL,
  created_by        INTEGER
);
CREATE INDEX IF NOT EXISTS idx_inv_patient ON invoices(patient_id);

CREATE TABLE IF NOT EXISTS invoice_items (
  id          INTEGER PRIMARY KEY,
  invoice_id  INTEGER NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  qty         INTEGER NOT NULL DEFAULT 1,
  price       REAL NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS payments (
  id          INTEGER PRIMARY KEY,
  invoice_id  INTEGER NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  amount      REAL NOT NULL,
  method      TEXT NOT NULL,          -- cash | card | wallet | insurance
  reference   TEXT,
  paid_at     TEXT NOT NULL,
  received_by INTEGER
);
CREATE INDEX IF NOT EXISTS idx_pay_invoice ON payments(invoice_id);

CREATE TABLE IF NOT EXISTS media (
  id         INTEGER PRIMARY KEY,
  patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  visit_id   INTEGER,
  kind       TEXT NOT NULL,          -- xray | photo | document
  title      TEXT NOT NULL,
  file       TEXT NOT NULL,          -- absolute path inside the shared data folder
  note       TEXT,
  taken_at   TEXT NOT NULL,
  added_by   INTEGER
);
CREATE INDEX IF NOT EXISTS idx_media_patient ON media(patient_id);

-- Assistant -> doctor notes (shown live on the chairside screen)
CREATE TABLE IF NOT EXISTS notes (
  id             INTEGER PRIMARY KEY,
  patient_id     INTEGER REFERENCES patients(id) ON DELETE CASCADE,
  appointment_id INTEGER,
  author_id      INTEGER REFERENCES staff(id),
  body           TEXT NOT NULL,
  priority       TEXT NOT NULL DEFAULT 'normal',   -- normal | urgent
  seen_at        TEXT,
  created_at     TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_notes_patient ON notes(patient_id);

CREATE TABLE IF NOT EXISTS prep_checks (
  id             INTEGER PRIMARY KEY,
  appointment_id INTEGER NOT NULL,
  item_key       TEXT NOT NULL,
  done           INTEGER NOT NULL DEFAULT 0,
  by_id          INTEGER,
  at             TEXT,
  UNIQUE(appointment_id, item_key)
);

CREATE TABLE IF NOT EXISTS activity (
  id        INTEGER PRIMARY KEY,
  at        TEXT NOT NULL,
  staff_id  INTEGER,
  app       TEXT,          -- reception | chairside | assistant
  action    TEXT NOT NULL,
  entity    TEXT,
  entity_id INTEGER,
  detail    TEXT
);
CREATE INDEX IF NOT EXISTS idx_activity_at ON activity(at);
