'use strict';
/**
 * Noor Dental Suite :: shared database handle.
 *
 * All three desktop programs point at the same SQLite file:
 *   Windows: %APPDATA%\NoorDental\noor-dental.db
 *   Linux/macOS: ~/.noor-dental/noor-dental.db
 * Override with NOOR_DATA_DIR (used by the automated UI tests).
 *
 * WAL journal mode + a busy timeout let reception, chairside and assistant
 * read and write the file at the same time without blocking each other.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const Database = require('better-sqlite3');

function dataDir() {
  if (process.env.NOOR_DATA_DIR) return path.resolve(process.env.NOOR_DATA_DIR);
  // A clinic can point all three programs at one folder (for example a shared
  // drive) by launching them with:  "Noor Dental Reception.exe" --db-dir=\\server\clinic
  const arg = process.argv.find((a) => a.startsWith('--db-dir='));
  if (arg) return path.resolve(arg.slice('--db-dir='.length).replace(/^"|"$/g, ''));
  if (process.platform === 'win32') {
    return path.join(process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'), 'NoorDental');
  }
  return path.join(os.homedir(), '.noor-dental');
}

function exportsDir() {
  return path.join(dataDir(), 'exports');
}

function mediaDir() {
  return path.join(dataDir(), 'media');
}

let db = null;

function open() {
  if (db) return db;
  const dir = dataDir();
  fs.mkdirSync(dir, { recursive: true });
  fs.mkdirSync(exportsDir(), { recursive: true });
  fs.mkdirSync(mediaDir(), { recursive: true });

  const file = path.join(dir, 'noor-dental.db');
  db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');
  db.pragma('synchronous = NORMAL');

  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  db.exec(schema);

  const seeded = db.prepare("SELECT value FROM meta WHERE key = 'seeded'").get();
  if (!seeded) {
    const { seed } = require('./seed');
    seed(db);
    db.prepare("INSERT INTO meta (key, value) VALUES ('seeded', datetime('now','localtime'))").run();
  }
  return db;
}

function get() {
  return db || open();
}

function file() {
  return path.join(dataDir(), 'noor-dental.db');
}

function close() {
  if (db) { db.close(); db = null; }
}

module.exports = { open, get, close, dataDir, exportsDir, mediaDir, file };
