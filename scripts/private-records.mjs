// Where npm run dev keeps the chat records and the deal: named folders under one private root, outside every repository.
// The layout holds one folder for each product, so a shared owner can take this over without moving anyone's files.
import {execFileSync} from 'node:child_process';
import {chmodSync, mkdirSync} from 'node:fs';
import {homedir} from 'node:os';
import {isAbsolute, join} from 'node:path';

const PRODUCT = 'msme-launch';
export function privatePaths(env = process.env, home = homedir()) {
  const root = env.MSME_PRIVATE_ROOT || join(home, '.agentic', 'private');
  if (!isAbsolute(root)) throw Error('MSME_PRIVATE_ROOT must be an absolute folder.');
  const folder = join(root, PRODUCT);
  return {root, folder, chat: join(folder, 'chat-log'), deals: join(folder, 'deals'), deal: join(folder, 'deals', 'deal.json')};
}

/** A linked worktree previews unfinished code, so it never opens the real records unless a private root is named for it. */
export function keepsRecords(checkout, env = process.env) {
  if (env.MSME_PRIVATE_ROOT) return true;
  const [own, shared] = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-dir', '--git-common-dir'], {cwd: checkout, encoding: 'utf8'}).trim().split('\n');
  return own === shared;
}

/**
 * Opens the records for one run. A file named on the command line must open. A default that cannot open never stops the map:
 * the chat runs unsaved and says so, and the deal tab shows the reason instead of an empty deal.
 */
export async function openRecords({store, dossier, unsaved = false} = {}, {checkout, env = process.env} = {}) {
  const standard = !unsaved && (!store || !dossier) && keepsRecords(checkout, env) ? privatePaths(env) : null;
  if (standard) for (const path of [standard.root, standard.folder, standard.chat, standard.deals]) { mkdirSync(path, {recursive: true, mode: 0o700}); chmodSync(path, 0o700); }
  const {openSavedChat, savedChatError} = await import('./place-chat.mjs');
  const {closedDossier, openDossier} = await import('./deal-review.mjs');
  const records = {saved: null, dossier: null, chatNote: null, lines: []};
  if (store || standard) try {
    records.saved = await openSavedChat(store ?? standard.chat); records.lines.push('Chat records: ' + (store ?? standard.chat));
  } catch (error) {
    if (store) throw Error(savedChatError(error));
    records.chatNote = savedChatError(error); records.lines.push('Chat records: not saved. ' + records.chatNote);
  }
  if (dossier || standard) try {
    records.dossier = await openDossier(dossier ?? standard.deal, {create: Boolean(dossier)}); records.lines.push('Deal: ' + (dossier ?? standard.deal));
  } catch (error) {
    if (dossier) { records.saved?.store.close(); throw error; }
    records.dossier = closedDossier(error); records.lines.push('Deal: not opened. ' + error.message);
  }
  if (!records.lines.length) records.lines.push('Chat and deal records: not saved' + (unsaved ? '' : ', because this is a branch preview') + '. They are lost when this stops.');
  return records;
}
