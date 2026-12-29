import {el} from './dom.mjs';

/** Adds one tab after another tab of the panel. Its content loads when the tab first opens, and is asked to refresh each time. */
function addTab(previous, {key, label, icon, cls, load}) {
  let shown = null;
  const page = el('section', undefined, 'agentic-panel-tab-layout ' + cls);
  page.id = key; page.hidden = true;
  Object.assign(page.dataset, {panelTab: key, panelLabel: label, panelIcon: icon});
  previous.after(page);
  let loading = null;
  page.addEventListener('panelshow', () => {
    loading ??= load(page);
    loading.then(content => { shown = content; return content.refresh(); }).catch(error => {
      loading = null; console.error(label + ' unavailable', error);
      page.replaceChildren(el('p', label + ' could not open. Choose another tab, then ' + label + ', to try again.'));
    });
  });
  return {page, get content() { return shown; }};
}

/** The tabs for what npm run dev serves beside the site: public social posts, the place chat, the agent tools, local prospects and the private deal review. */
export function addServiceTabs(previous, options) {
  const social = addTab(previous, {key: 'social', label: 'Social', icon: 'Share2', cls: 'social-posts',
    load: page => import('social-panel').then(({mountSocialPanel}) => mountSocialPanel(page, options))});
  const chat = addTab(social.page, {key: 'chat', label: 'Chat', icon: 'MessageCircle', cls: 'place-chat',
    load: page => import('chat-panel').then(({mountChatPanel}) => mountChatPanel(page, options))});
  const tools = addTab(chat.page, {key: 'agent-tools', label: 'Tools', icon: 'Plug', cls: 'agent-tools',
    load: page => import('tools-panel').then(({mountToolsPanel}) => mountToolsPanel(page))});
  const prospects = addTab(tools.page, {key: 'prospects', label: 'Prospects', icon: 'LocateFixed', cls: 'prospects',
    load: page => import('prospects-panel').then(({mountProspectsPanel}) => mountProspectsPanel(page, options))});
  addTab(prospects.page, {key: 'deal', label: 'Deal', icon: 'FileText', cls: 'deal-review',
    load: page => import('deal-panel').then(({mountDealPanel}) => mountDealPanel(page))});
  return {placeChanged() { social.content?.placeChanged(); prospects.content?.placeChanged(); }};
}
