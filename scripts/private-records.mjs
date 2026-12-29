// Which private files npm run dev opens for the chat records, the deal and the prospects. Agentic Database owns the folders and how files are kept.
import {join} from 'node:path';
import {databaseModule} from './owners.mjs';

const PRODUCT = 'msme-launch', FOLDERS = ['chat-log', 'deals', 'prospects'];
const located = ({root, folder, folders}) => ({root, folder, chat: folders['chat-log'], deals: folders.deals, deal: join(folders.deals, 'deal.json'), prospects: join(folders.prospects, 'prospects.json')});
export async function privatePaths(env = process.env, home) {
  const shared = await databaseModule('private-folder');
  return located(shared.privatePaths(PRODUCT, FOLDERS, {root: env.MSME_PRIVATE_ROOT, home}));
}

/** A linked worktree previews unfinished code, so it never opens the real records unless a private root is named for it. */
export async function keepsRecords(checkout, env = process.env) {
  return Boolean(env.MSME_PRIVATE_ROOT) || !(await databaseModule('private-folder')).isLinkedWorktree(checkout);
}

/**
 * Opens the records for one run. A file named on the command line must open. A default that cannot open never stops the map:
 * the chat runs unsaved and says so, and the deal and prospects tabs show the reason instead of an empty record.
 */
export async function openRecords({store, dossier, unsaved = false} = {}, {checkout, env = process.env} = {}) {
  const {openPrivateFolders} = await databaseModule('private-folder');
  const standard = !unsaved && (!store || !dossier) && await keepsRecords(checkout, env) ? located(openPrivateFolders(PRODUCT, FOLDERS, {root: env.MSME_PRIVATE_ROOT})) : null;
  const {openSavedChat, savedChatError} = await import('./place-chat.mjs');
  const {closedDossier, openDossier} = await import('./deal-review.mjs');
  const {closedProspectBook, openProspectBook} = await import('./prospects.mjs');
  const records = {saved: null, dossier: null, prospects: null, chatNote: null, lines: []};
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
  if (standard) try {
    records.prospects = await openProspectBook(standard.prospects); records.lines.push('Prospects: ' + standard.prospects);
  } catch (error) { records.prospects = closedProspectBook(error); records.lines.push('Prospects: not opened. ' + error.message); }
  if (!records.lines.length) records.lines.push('Chat, deal and prospect records: not saved' + (unsaved ? '' : ', because this is a branch preview') + '. They are lost when this stops.');
  return records;
}
