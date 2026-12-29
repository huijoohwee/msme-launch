// What npm run dev adds to the site on the same port: the place chat under /chat/, the private deal review under /deal/,
// public social posts under /social/, prospects under /prospects/ and the agent tools at /mcp, which never read the deal, the posts or the prospects. The public output has none of them. Each starts on its first request, so the map never waits for them.
const once = start => { let ready = null; return () => ready ??= start().catch(error => { ready = null; throw error; }); };

/** edition: the composed edition the site shows. saved: the result of openSavedChat, to keep chat records between runs. dossier: the result of openDossier, for a deal kept in a file. chatNote: why chat records are not kept. social: the posts connector, replaced in tests so they contact no network. prospects: the result of openProspectBook, for a list kept in a file. businesses: the business connector, replaced in tests. */
export function localServices(edition, {saved = null, dossier = null, chatNote = null, social = null, prospects = null, businesses = null} = {}) {
  let base = '', opened = null, upkeep = null;
  const chat = once(async () => {
    const {chatRoutes, createRehearsal, loadChannel} = await import('./place-chat.mjs');
    opened = await createRehearsal({channel: await loadChannel(), edition, mapBase: base, saved});
    upkeep = setInterval(() => opened.upkeep().catch(error => console.error('Chat upkeep failed: ' + error.message)), 60_000).unref();
    return chatRoutes(opened, {kept: Boolean(saved), note: chatNote});
  });
  const tools = once(async () => {
    const [{createMcpRuntime}, {createMcpHandler}] = await Promise.all([import('./mcp.mjs'), import('./mcp-http.mjs')]);
    return createMcpHandler(await createMcpRuntime({compose: async () => edition}));
  });
  const deal = once(async () => {
    const {dealRoutes, openDossier} = await import('./deal-review.mjs');
    return dealRoutes(dossier ?? await openDossier());
  });
  const posts = once(async () => {
    const {loadSocialPosts, socialRoutes} = await import('./social-posts.mjs');
    return socialRoutes(edition, social ?? await loadSocialPosts());
  });
  const leads = once(async () => {
    const {createProspecting, loadBusinesses, openProspectBook, prospectRoutes} = await import('./prospects.mjs');
    return prospectRoutes(await createProspecting({businesses: businesses ?? await loadBusinesses()}), prospects ?? await openProspectBook());
  });
  return {
    /** Saved records open at once, because old questions are deleted on a clock and not on a visit. */
    async listen(url) { base = url; if (saved) await chat(); },
    /** True when the request was for one of these. Every other request belongs to the site. */
    async handle(req, res) {
      const {pathname} = new URL(req.url, 'http://localhost');
      const service = pathname.startsWith('/chat/') ? chat : pathname.startsWith('/deal/') ? deal : pathname.startsWith('/social/') ? posts : pathname.startsWith('/prospects/') ? leads : pathname === '/mcp' ? tools : null;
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
