// The chat or deal routes alone on a free port, for tests of what they accept.
import {createServer} from 'node:http';
import {dealRoutes} from '../../scripts/deal-review.mjs';
import {chatRoutes} from '../../scripts/place-chat.mjs';

async function listen(handler) {
  const server = createServer(handler);
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  return {server, url: 'http://127.0.0.1:' + server.address().port};
}
export const serveChat = chat => listen(chatRoutes(chat));
export const serveDeal = dossier => listen(dealRoutes(dossier));
