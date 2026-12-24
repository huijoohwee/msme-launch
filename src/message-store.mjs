// Durable records for the message channel and the curator queue, in one private SQLite file on this computer.
// It implements the gateway's MessageTurnStore contract. Every call is one transaction, on disk before it resolves.
import {chmodSync, closeSync, existsSync, openSync} from 'node:fs';
import {isAbsolute} from 'node:path';
import {DatabaseSync} from 'node:sqlite';

const APPLICATION_ID = 0x4d4c4353, SCHEMA_VERSION = 1;
const PENDING = "('received', 'handled', 'reserved')";
const failure = (code, cause) => Object.assign(new Error(code, {cause}), {code});
const parse = row => row ? JSON.parse(row.record) : null;

const SCHEMA = `
  CREATE TABLE turns (seq INTEGER PRIMARY KEY, turn_id TEXT NOT NULL UNIQUE, digest TEXT NOT NULL,
    state TEXT NOT NULL, accepted_at INTEGER NOT NULL, record TEXT NOT NULL) STRICT;
  CREATE INDEX turns_by_state ON turns (state, seq);
  CREATE TABLE conversations (seq INTEGER PRIMARY KEY, sender_key TEXT NOT NULL UNIQUE,
    window_closes_at INTEGER NOT NULL, record TEXT NOT NULL) STRICT;
  CREATE TABLE reservations (month TEXT PRIMARY KEY, used INTEGER NOT NULL) STRICT;
  CREATE TABLE refusals (seq INTEGER PRIMARY KEY, key TEXT NOT NULL UNIQUE, code TEXT NOT NULL, at INTEGER NOT NULL) STRICT;
  CREATE TABLE sending (id INTEGER PRIMARY KEY CHECK (id = 1), reason TEXT NOT NULL, at INTEGER NOT NULL) STRICT;
  CREATE TABLE queue (seq INTEGER PRIMARY KEY, id TEXT NOT NULL UNIQUE, record TEXT NOT NULL) STRICT;
  PRAGMA application_id = ${APPLICATION_ID};
  PRAGMA user_version = ${SCHEMA_VERSION};`;

function prepareFile(db, filename) {
  // One process at a time. The operating system releases the lock if that process dies.
  db.exec('PRAGMA locking_mode = EXCLUSIVE; PRAGMA temp_store = MEMORY');
  const {application_id: application} = db.prepare('PRAGMA application_id').get();
  const {user_version: version} = db.prepare('PRAGMA user_version').get();
  const used = db.prepare('SELECT 1 FROM sqlite_schema LIMIT 1').get();
  const fresh = application === 0 && version === 0 && !used;
  if (!fresh && (application !== APPLICATION_ID || version !== SCHEMA_VERSION)) throw failure('message-store-unsupported');
  // The journal briefly holds the same text as the file, so both must be private before anything is written.
  for (const path of [filename, filename + '-journal']) if (existsSync(path)) chmodSync(path, 0o600);
  // A commit survives a power cut. Deleted text is overwritten, and the journal keeps no copy of it.
  db.exec('PRAGMA journal_mode = TRUNCATE; PRAGMA synchronous = EXTRA; PRAGMA fullfsync = ON; PRAGMA secure_delete = ON');
  db.exec('BEGIN EXCLUSIVE');
  if (fresh) db.exec(SCHEMA);
  // Changing the file here takes the lock for as long as it is open, before any turn is read.
  else db.exec('PRAGMA user_version = ' + SCHEMA_VERSION);
  db.exec('COMMIT');
  if (!fresh && db.prepare('PRAGMA quick_check(1)').get().quick_check !== 'ok') throw failure('message-store-damaged');
}

function openFile(filename) {
  if (typeof filename !== 'string' || !isAbsolute(filename)) throw new TypeError('message-store-needs-absolute-path');
  closeSync(openSync(filename, 'a', 0o600));
  const db = new DatabaseSync(filename, {timeout: 0});
  try { prepareFile(db, filename); return db; } catch (error) {
    db.close();
    const code = {5: 'message-store-in-use', 11: 'message-store-damaged', 26: 'message-store-unsupported'}[error.errcode & 255];
    throw code ? failure(code, error) : error;
  }
}

/** Opens or creates the store. Keep the file in a folder only this user can read. Throws a named error and changes nothing if it cannot. */
export function openMessageStore(filename) {
  const db = openFile(filename);
  const statements = new Map();
  const sql = text => { if (!statements.has(text)) statements.set(text, db.prepare(text)); return statements.get(text); };
  function transaction(work) {
    db.exec('BEGIN IMMEDIATE');
    try { const result = work(); db.exec('COMMIT'); return result; }
    catch (error) { if (db.isTransaction) db.exec('ROLLBACK'); throw error; }
  }

  const readTurn = turnId => parse(sql('SELECT record FROM turns WHERE turn_id = ?').get(turnId));
  const readConversation = senderKey => parse(sql('SELECT record FROM conversations WHERE sender_key = ?').get(senderKey));
  const writeTurn = turn => sql('UPDATE turns SET state = ?, accepted_at = ?, record = ? WHERE turn_id = ?')
    .run(turn.state, turn.acceptedAt, JSON.stringify(turn), turn.turnId);
  function mergeConversation(senderKey, patch) {
    const next = {senderKey, state: 'open', stateAt: 0, address: null, windowClosesAt: 0, liveUntil: 0, ...readConversation(senderKey), ...patch};
    sql(`INSERT INTO conversations (sender_key, window_closes_at, record) VALUES (?, ?, ?)
      ON CONFLICT (sender_key) DO UPDATE SET window_closes_at = excluded.window_closes_at, record = excluded.record`)
      .run(senderKey, next.windowClosesAt, JSON.stringify(next));
  }
  const closedSending = () => sql('SELECT reason, at FROM sending WHERE id = 1').get();
  const all = table => sql('SELECT record FROM ' + table + ' ORDER BY seq').all().map(parse);

  // The curator queue, with the Map methods the host already uses for its in-memory queue.
  const queue = Object.freeze({
    get size() { return sql('SELECT count(*) AS n FROM queue').get().n; },
    has: id => Boolean(sql('SELECT 1 FROM queue WHERE id = ?').get(id)),
    get: id => parse(sql('SELECT record FROM queue WHERE id = ?').get(id)) ?? undefined,
    set(id, item) {
      sql('INSERT INTO queue (id, record) VALUES (?, ?) ON CONFLICT (id) DO UPDATE SET record = excluded.record').run(id, JSON.stringify(item));
      return queue;
    },
    delete: id => sql('DELETE FROM queue WHERE id = ?').run(id).changes > 0,
    values: () => all('queue').values(),
  });

  return Object.freeze({
    queue,
    async accept(key, digest, {turn, address, windowClosesAt}) {
      return transaction(() => {
        const seen = sql('SELECT digest FROM turns WHERE turn_id = ?').get(key);
        if (seen) return seen.digest === digest ? 'replay' : 'conflict';
        sql('INSERT INTO turns (turn_id, digest, state, accepted_at, record) VALUES (?, ?, ?, ?, ?)')
          .run(key, digest, turn.state, turn.acceptedAt, JSON.stringify({...turn, digest}));
        const known = readConversation(turn.senderKey);
        // An older message delivered late must not bring back an earlier window.
        if (!known || windowClosesAt >= known.windowClosesAt) mergeConversation(turn.senderKey, {address, windowClosesAt});
        return 'new';
      });
    },
    async turn(turnId) { return readTurn(turnId); },
    async pending() { return sql('SELECT record FROM turns WHERE state IN ' + PENDING + ' ORDER BY seq').all().map(parse); },
    async conversation(senderKey) { return readConversation(senderKey); },
    async advance(turnId, from, patch, conversation = null) {
      return transaction(() => {
        const turn = readTurn(turnId);
        if (turn?.state !== from) return false;
        writeTurn({...turn, ...patch});
        if (conversation) mergeConversation(turn.senderKey, conversation);
        return true;
      });
    },
    async reserve(turnId, {month, cap, at}) {
      return transaction(() => {
        const turn = readTurn(turnId);
        if (turn?.state !== 'handled') return 'stale';
        if (closedSending()) return 'sending_closed';
        if ((sql('SELECT used FROM reservations WHERE month = ?').get(month)?.used ?? 0) >= cap) return 'cap_reached';
        sql('INSERT INTO reservations (month, used) VALUES (?, 1) ON CONFLICT (month) DO UPDATE SET used = used + 1').run(month);
        writeTurn({...turn, state: 'reserved', month, reservedAt: at});
        return 'reserved';
      });
    },
    async saveConversation(senderKey, patch) { transaction(() => mergeConversation(senderKey, patch)); },
    async closeSending(reason, at) { sql('INSERT INTO sending (id, reason, at) VALUES (1, ?, ?) ON CONFLICT (id) DO NOTHING').run(reason, at); },
    /** For an operator who has checked the charge. Nothing calls it automatically, and a restart does not reopen sending. */
    async reopenSending() { return sql('DELETE FROM sending').run().changes > 0; },
    async refuse(key, {code, at}) { sql('INSERT INTO refusals (key, code, at) VALUES (?, ?, ?) ON CONFLICT (key) DO NOTHING').run(key, code, at); },
    async purge({windowClosedBy, acceptedBefore}) {
      transaction(() => {
        for (const {record} of sql('SELECT record FROM conversations WHERE window_closes_at <= ?').all(windowClosedBy)) {
          const {senderKey, state, address} = JSON.parse(record);
          if (state === 'open') sql('DELETE FROM conversations WHERE sender_key = ?').run(senderKey);
          else if (address) mergeConversation(senderKey, {address: null});
        }
        sql('DELETE FROM turns WHERE accepted_at < ? AND state NOT IN ' + PENDING).run(acceptedBefore);
        sql('DELETE FROM refusals WHERE at < ?').run(acceptedBefore);
      });
    },
    /** Everything the channel recorded, in the same shape as the gateway's test store. */
    snapshot() {
      return {turns: all('turns'), conversations: all('conversations'),
        reservations: Object.fromEntries(sql('SELECT month, used FROM reservations ORDER BY month').all().map(row => [row.month, row.used])),
        refusals: sql('SELECT key, code, at FROM refusals ORDER BY seq').all().map(row => ({...row})), closed: closedSending() ? {...closedSending()} : null};
    },
    close() { if (db.isOpen) db.close(); },
  });
}
