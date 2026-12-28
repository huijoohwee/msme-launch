import {el} from './dom.mjs';

/** Adds the Chat tab after another tab of the panel. The chat itself loads when the tab first opens. */
export function addChatTab(previous, options) {
  const page = el('section', undefined, 'agentic-panel-tab-layout place-chat');
  page.id = 'chat'; page.hidden = true;
  Object.assign(page.dataset, {panelTab: 'chat', panelLabel: 'Chat', panelIcon: 'MessageCircle'});
  previous.after(page);
  let loading = null;
  page.addEventListener('panelshow', () => {
    loading ??= import('chat-panel').then(({mountChatPanel}) => mountChatPanel(page, options));
    loading.then(chat => chat.refresh()).catch(error => {
      loading = null; console.error('Chat unavailable', error);
      page.replaceChildren(el('p', 'Chat could not open. Choose another tab, then Chat, to try again.', 'chat-soft'));
    });
  });
}
