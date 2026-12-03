import {DatabaseSync} from 'node:sqlite';
import {validDay} from './launches.mjs';

function requireValue(ok, reason) {
  if (!ok) throw new Error(reason);
}
function identifier(value, label) {
  requireValue(typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}$/.test(value), 'invalid-' + label);
  return value;
}
function note(value, label) {
  requireValue(typeof value === 'string' && value.trim() && value.length <= 600, 'invalid-' + label);
  return value.trim();
}
function instant(value) {
  requireValue(typeof value === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().replace('.000Z','Z') === value, 'invalid-utc-time');
  return value;
}
function money(amount, currency) {
  requireValue(Number.isSafeInteger(amount) && amount > 0 && typeof currency === 'string' && /^[A-Z]{3}$/.test(currency), 'invalid-amount-or-currency');
}

export function openLedger(path) {
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA busy_timeout = 3000;
    CREATE TABLE IF NOT EXISTS packs (
      id TEXT PRIMARY KEY, business TEXT NOT NULL, amount INTEGER NOT NULL, currency TEXT NOT NULL,
      consent TEXT NOT NULL, intakeAt TEXT NOT NULL, paidAt TEXT, deliveredAt TEXT, refundedAt TEXT,
      receipt TEXT UNIQUE, verifier TEXT, materials TEXT, refundReference TEXT UNIQUE
    );
    CREATE TABLE IF NOT EXISTS events (
      id TEXT PRIMARY KEY, payload TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS observations (
      id TEXT PRIMARY KEY, business TEXT NOT NULL, at TEXT NOT NULL, kind TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS observation_window ON observations(business, at);
    CREATE TABLE IF NOT EXISTS rejections (
      business TEXT PRIMARY KEY, reason TEXT NOT NULL, at TEXT NOT NULL
    );
  `);
  return db;
}

export function packStatus(db, id) {
  const row=db.prepare('SELECT * FROM packs WHERE id=?').get(identifier(id,'pack'));
  requireValue(row, 'pack-not-found');
  const state=row.refundedAt ? 'refunded' : row.deliveredAt ? 'delivered' : row.paidAt ? 'ready-to-fulfil' : 'awaiting-payment';
  const dueAt=new Date(Date.parse(row.intakeAt) + 48*3600000).toISOString();
  return {...row,state,dueAt,late:row.deliveredAt ? Date.parse(row.deliveredAt)>Date.parse(dueAt) : null};
}

function apply(db, cmd, data) {
  const at=instant(data.at);
  if (cmd === 'observe') {
    const business=identifier(data.business,'business');
    requireValue(['page-view','link-open'].includes(data.kind),'invalid-observation');
    db.prepare('INSERT INTO observations VALUES(?,?,?,?)').run(data.event,business,at,data.kind);
    return {business};
  }
  if (cmd === 'reject') {
    const business=identifier(data.business,'business');
    const reason=note(data.reason,'reason');
    const updated=db.prepare('INSERT INTO rejections VALUES(?,?,?) ON CONFLICT(business) DO UPDATE SET reason=excluded.reason,at=excluded.at WHERE excluded.at >= rejections.at').run(business,reason,at);
    requireValue(updated.changes===1,'out-of-order');
    return {business};
  }
  const id=identifier(data.pack,'pack');
  if (cmd === 'open') {
    const business=identifier(data.business,'business');
    money(data.amountMinor,data.currency);
    db.prepare('INSERT INTO packs(id,business,amount,currency,consent,intakeAt) VALUES(?,?,?,?,?,?)')
      .run(id,business,data.amountMinor,data.currency,note(data.consentRef,'consent'),at);
    return {pack:id};
  }
  const pack=packStatus(db,id);
  requireValue(at >= (pack.refundedAt || pack.deliveredAt || pack.paidAt || pack.intakeAt),'out-of-order');
  if (cmd === 'confirm-payment') {
    const receipt=identifier(data.receipt,'receipt');
    const verifier=note(data.verifiedBy,'human-verifier');
    requireValue(data.amountMinor === pack.amount && data.currency === pack.currency,'receipt-mismatch');
    requireValue(pack.state === 'awaiting-payment','pack-already-processed');
    db.prepare('UPDATE packs SET paidAt=?, receipt=?, verifier=? WHERE id=?').run(at,receipt,verifier,id);
  } else if (cmd === 'deliver') {
    requireValue(pack.state === 'ready-to-fulfil','pack-not-ready');
    db.prepare('UPDATE packs SET deliveredAt=?,materials=? WHERE id=?').run(at,note(data.materialsRef,'materials'),id);
  } else if (cmd === 'refund') {
    requireValue(pack.state === 'ready-to-fulfil' || pack.state === 'delivered','pack-not-refundable');
    requireValue(data.amountMinor === pack.amount && data.currency === pack.currency,'refund-mismatch');
    db.prepare('UPDATE packs SET refundedAt=?,refundReference=? WHERE id=?').run(at,identifier(data.refundRef,'refund-reference'),id);
  } else throw Error('unknown-action');
  return {pack:id};
}

// An event and its state transition commit together. Reusing an event with new bytes is a conflict.
export function recordEvent(db, cmd, data) {
  requireValue(data && typeof data === 'object' && !Array.isArray(data),'event-object-required');
  const event=identifier(data.event,'event');
  const payload=JSON.stringify([cmd,Object.fromEntries(Object.keys(data).sort().map(key=>[key,data[key]]))]);
  db.exec('BEGIN IMMEDIATE');
  try {
    const seen=db.prepare('SELECT payload FROM events WHERE id=?').get(event);
    if (seen) requireValue(seen.payload === payload,'event-conflict');
    else {
      apply(db,cmd,data);
      db.prepare('INSERT INTO events VALUES(?,?)').run(event,payload);
    }
    const result=data.pack ? packStatus(db,data.pack) : {business:data.business};
    db.exec('COMMIT');
    return {...result,replayed:Boolean(seen)};
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function rejectionFeedback(db, business) {
  const row=db.prepare('SELECT business,reason,at FROM rejections WHERE business=?').get(identifier(business,'business'));
  requireValue(row,'rejection-not-recorded');
  return row;
}

export function founderRecap(db, business, launchDay, now=Date.now()) {
  identifier(business,'business');
  requireValue(validDay(launchDay),'invalid-launch-day');
  const start=Date.parse(launchDay+'T00:00:00+08:00');
  const end=start+7*86400000;
  requireValue(now>=end,'observation-window-open');
  const utc=ms=>new Date(ms).toISOString().replace('.000Z','Z');
  const counts={'page-view':0,'link-open':0};
  for (const {kind,total} of db.prepare('SELECT kind,COUNT(*) AS total FROM observations WHERE business=? AND at>=? AND at<? GROUP BY kind')
    .all(business,utc(start),utc(end))) counts[kind]=total;
  return {business,launchDay,from:utc(start),until:utc(end),recordedEvents:counts};
}
