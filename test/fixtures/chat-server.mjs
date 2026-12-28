// The chat routes alone on a free port, for tests of what they accept.
import {createServer} from 'node:http';
import {chatRoutes} from '../../scripts/place-chat.mjs';

export async function serveChat(chat) {
  const server = createServer(chatRoutes(chat));
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  return {server, url: 'http://127.0.0.1:' + server.address().port};
}
