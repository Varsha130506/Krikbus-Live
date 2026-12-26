// SQLite is the fast working copy; Postgres (DATABASE_URL) is the permanent one.
// On start, data is loaded from Postgres. Every write is then copied back in order.
import { DatabaseSync } from 'node:sqlite';
import pg from 'pg';

const url = process.env.DATABASE_URL;
export const db = new DatabaseSync(url ? ':memory:' : process.env.DB_FILE || 'krikbuzz.db');

const schema = `
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, email TEXT UNIQUE, name TEXT, hash TEXT, role TEXT);
CREATE TABLE IF NOT EXISTS balls(seq INTEGER PRIMARY KEY, game INT, innings INT, "over" INT, data TEXT);
CREATE TABLE IF NOT EXISTS predictions(user_id INT, game INT, innings INT, "over" INT, bucket TEXT, points INT,
  UNIQUE(user_id,game,innings,"over"));
CREATE TABLE IF NOT EXISTS chat(id INTEGER PRIMARY KEY, user_id INT, name TEXT, text TEXT, at BIGINT);`;
db.exec(schema);

function insertSql(table, row, mark) {
  const keys = Object.keys(row);
  return `INSERT INTO ${table}(${keys.map(k => `"${k}"`)}) VALUES(${keys.map((_, i) => mark(i))}) ON CONFLICT DO NOTHING`;
}

let pool, queue = Promise.resolve();
if (url) {
  pg.types.setTypeParser(20, Number); // BIGINT as a number
  pool = new pg.Pool({ connectionString: url, max: 1 });
  pool.on('error', e => console.error('Postgres:', e.message));
  await pool.query(schema);
  const loads = {
    users: 'SELECT * FROM users',
    predictions: 'SELECT * FROM predictions',
    balls: 'SELECT * FROM balls ORDER BY seq DESC LIMIT 5000',
    chat: 'SELECT * FROM chat ORDER BY id DESC LIMIT 50',
  };
  for (const [table, sql] of Object.entries(loads)) {
    for (const row of (await pool.query(sql)).rows)
      db.prepare(insertSql(table, row, () => '?')).run(...Object.values(row));
  }
  console.log('Loaded data from Postgres');
  process.on('SIGTERM', () => queue.then(() => process.exit(0)));
}

function copyToPostgres(sql, args, result) {
  const table = sql.match(/^INSERT INTO (\w+)/)?.[1];
  let text, values = args;
  if (table) {
    const row = db.prepare(`SELECT * FROM ${table} WHERE rowid=?`).get(result.lastInsertRowid);
    text = insertSql(table, row, i => `$${i + 1}`);
    values = Object.values(row);
  } else {
    let n = 0; // "over" is a reserved word in Postgres
    text = sql.replace(/\?/g, () => `$${++n}`).replace(/\bover\b/g, '"over"');
  }
  queue = queue.then(() => pool.query(text, values)).catch(e => console.error('Postgres write failed:', e.message));
}

// A hub calls this after subscribing, to pick up balls saved while it was starting
export async function refreshBalls() {
  if (!pool) return;
  const last = db.prepare('SELECT MAX(seq) m FROM balls').get().m || 0;
  for (const row of (await pool.query('SELECT * FROM balls WHERE seq > $1', [last - 50])).rows)
    db.prepare(insertSql('balls', row, () => '?')).run(...Object.values(row));
}

export const all = (sql, ...a) => db.prepare(sql).all(...a);
export const get = (sql, ...a) => db.prepare(sql).get(...a);
// Balls nobody is watching stay in memory, so the free database can sleep
let watching = false;
export const setWatching = value => { watching = value; };
export function run(sql, ...args) {
  const result = db.prepare(sql).run(...args);
  if (pool && result.changes && (watching || !/\bballs\b/.test(sql))) copyToPostgres(sql, args, result);
  return result;
}
