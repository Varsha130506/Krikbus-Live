import { DatabaseSync } from 'node:sqlite';
export const db = new DatabaseSync(process.env.DB_FILE || 'krikbuzz.db');
db.exec(`PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, email TEXT UNIQUE, name TEXT, hash TEXT, role TEXT);
CREATE TABLE IF NOT EXISTS balls(seq INTEGER PRIMARY KEY, game INT, innings INT, over INT, data TEXT);
CREATE TABLE IF NOT EXISTS predictions(user_id INT, game INT, innings INT, over INT, bucket TEXT, points INT,
  UNIQUE(user_id,game,innings,over));
CREATE TABLE IF NOT EXISTS chat(id INTEGER PRIMARY KEY, user_id INT, name TEXT, text TEXT, at INT);`);
export const all = (sql, ...a) => db.prepare(sql).all(...a);
export const get = (sql, ...a) => db.prepare(sql).get(...a);
export const run = (sql, ...a) => db.prepare(sql).run(...a);
