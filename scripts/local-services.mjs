// What npm run dev adds to the site on the same port: the place chat under /chat/ and the agent tools at /mcp.
// The public output has neither. Each starts on its first request, so the map never waits for them.
const once = start => { let ready = null; return () => ready ??= start().catch(error => { ready = null; throw error; }); };

/** edition: the composed edition the site shows. saved: the result of openSavedChat, to keep chat records between runs. */
export function localServices(edition, {saved = null} = {}) {
  let base = '', opened = null, upkeep = null;
  const chat = once(async () => {
    const {chatRoutes, createRehearsal, loadChannel} = await import('./place-chat.mjs');
    opened = await createRehearsal({channel: await loadChannel(), edition, mapBase: base, saved});
    upkeep = setInterval(() => opened.upkeep().catch(error => console.error('Chat upkeep failed: ' + error.message)), 60_000).unref();
    return chatRoutes(opened);
  });
  const tools = once(async () => {
    const [{createMcpRuntime}, {createMcpHandler}] = await Promise.all([import('./mcp.mjs'), import('./mcp-http.mjs')]);
    return createMcpHandler(await createMcpRuntime({compose: async () => edition}));
  });
  return {
    /** Saved records open at once, because old questions are deleted on a clock and not on a visit. */
    async listen(url) { base = url; if (saved) await chat(); },
    /** True when the request was for the chat or the agent tools. Every other request belongs to the site. */
    async handle(req, res) {
      const {pathname} = new URL(req.url, 'http://localhost');
      const service = pathname.startsWith('/chat/') ? chat : pathname === '/mcp' ? tools : null;
      if (!service) return false;
      let answer;
      try { answer = await service(); } catch (error) {
        console.error(pathname + ' could not start: ' + error.message);
        res.writeHead(503, {'Content-Type': 'application/json', 'Cache-Control': 'no-store'}).end(JSON.stringify({error: 'This could not start. The reason is in the npm run dev window.'}));
        return true;
      }
      await answer(req, res);
      return true;
    },
    async close() { clearInterval(upkeep); if (opened) await opened.close(); else saved?.store.close(); },
  };
}
