// Public posts in the panel, for a country or for the place chosen on the map: pictures and clips ranked by reactions, on the design system's collection grid.
import {el, link, button} from './dom.mjs';
import {MAP_PLACE_ID} from '../src/map-places.mjs';
import {bindCollectionPreviews} from 'collection-layout-owner';

const COUNTRIES = {singapore: 'Singapore', malaysia: 'Malaysia'};
const short = new Intl.NumberFormat('en-SG', {notation: 'compact', maximumFractionDigits: 1});
const dated = new Intl.DateTimeFormat('en-SG', {day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Singapore'});
const many = (count, one, more = one + 's') => short.format(count) + ' ' + (count === 1 ? one : more);
const names = list => new Intl.ListFormat('en-SG').format(list);

/** place: returns the place chosen on the map or open in the list, or nothing. */
export function mountSocialPanel(page, {place}) {
  const views = el('div', undefined, 'social-views'), status = el('p', undefined, 'social-status'), sort = el('div', undefined, 'social-bar');
  views.setAttribute('role', 'group'); views.setAttribute('aria-label', 'Show posts for'); status.setAttribute('role', 'status');
  const order = button('Newest first', 'agentic-toolbar-item touch-action', () => { newest = !newest; draw(); });
  const pause = button('', 'agentic-toolbar-item touch-action', () => previews.setPlaying(!previews.playing));
  const grid = el('ul', undefined, 'agentic-collection'), links = el('div', undefined, 'social-links'), note = el('p', undefined, 'social-soft');
  Object.assign(grid.dataset, {layout: 'grid', content: 'media'});
  sort.append(status, pause, order);
  page.replaceChildren(views, sort, grid, links, note);
  // Clips preview by themselves, so this button is there whenever one can play.
  const previews = bindCollectionPreviews(grid, {onChange: ({playing, count}) => { pause.hidden = !count; pause.textContent = playing ? 'Pause previews' : 'Play previews'; }});
  let view = null, result = null, newest = false, open = null, request = 0;
  // Searches already shown stay for this visit, with their pictures. Reloading the page forgets them.
  const seen = new Map();

  function detail(post) {
    const box = el('li', undefined, 'agentic-collection-item social-detail'), host = new URL(post.url).hostname;
    box.dataset.agenticCollectionDetail = '';
    const who = el('p'); who.append(el('strong', post.author.name), ' ', el('span', post.author.handle, 'social-soft'));
    const counts = [many(post.likes, 'like'), many(post.reposts, 'repost'), many(post.replies, 'reply', 'replies')].join(' · ');
    const network = post.network === 'bluesky' ? 'Bluesky' : 'Mastodon';
    box.append(who, el('p', post.text || 'This post has no words.'), el('p', dated.format(new Date(post.postedAt)) + ' · ' + counts, 'social-soft'));
    if (post.nameOnly) box.append(el('p', 'This matches the name only. It may be about another place.', 'social-soft'));
    box.append(Object.assign(link('Open on ' + (post.network === 'bluesky' ? network : host), post.url, 'agentic-toolbar-item touch-action'), {target: '_blank', rel: 'noopener noreferrer'}));
    return box;
  }
  function tile(post, over) {
    const item = el('li'), face = button('', 'agentic-collection-item', () => toggle(item, face, post));
    const wordsOnly = () => el('span', post.text, 'agentic-collection-title');
    Object.assign(face.dataset, {content: 'media', emphasis: post.reactions >= over ? 'strong' : 'soft'});
    face.setAttribute('aria-expanded', 'false');
    face.setAttribute('aria-label', post.author.name + ': ' + [...post.text].slice(0, 80).join('') + '. ' + many(post.reactions, 'reaction'));
    if (post.picture) {
      const picture = Object.assign(el('img'), {src: post.picture.src, alt: '', loading: 'lazy', decoding: 'async'});
      const preview = el('span', undefined, 'agentic-collection-preview');
      picture.addEventListener('error', () => { preview.replaceWith(wordsOnly()); previews.update(); }, {once: true});
      preview.append(picture);
      if (post.clip) { const clip = el('video'); Object.assign(clip.dataset, {agenticPreview: '', src: post.clip.src}); preview.append(clip); }
      face.append(preview);
    } else face.append(wordsOnly());
    face.append(el('span', short.format(post.reactions), 'agentic-collection-trailing'));
    item.append(face);
    return item;
  }
  function closeDetail() { open?.face.setAttribute('aria-expanded', 'false'); open?.box.remove(); open = null; }
  function toggle(item, face, post) {
    const again = open?.face === face;
    closeDetail();
    if (again) return;
    // The words follow their picture in reading order. The grid fills the gaps around them.
    const box = detail(post); item.after(box); face.setAttribute('aria-expanded', 'true'); open = {face, box};
    box.scrollIntoView({block: 'nearest'});
  }

  function drawViews() {
    const current = place(), choices = Object.entries(COUNTRIES).map(([key, name]) => ({key, name, body: {topic: key}}));
    if (current) choices.push({key: current.id, name: current.name, body: {place: current.id}});
    // A place that was searched keeps its button after the map moves on.
    if (view && !choices.some(({key}) => key === view.key)) choices.push(view);
    const focused = views.contains(document.activeElement) ? document.activeElement.dataset.key : null;
    views.replaceChildren(...choices.map(choice => {
      const node = button(choice.name, 'agentic-toolbar-item touch-action', () => show(choice));
      node.dataset.key = choice.key; node.title = choice.name; node.setAttribute('aria-pressed', String(choice.key === view?.key));
      return node;
    }));
    if (focused) [...views.children].find(node => node.dataset.key === focused)?.focus({preventScroll: true});
  }
  function draw() {
    closeDetail();
    order.hidden = result.posts.length < 2; order.textContent = newest ? 'Most reactions first' : 'Newest first';
    const {posts, tiles, networks, standOut, days} = result;
    const ranked = posts.map((post, index) => ({post, node: tiles[index]}));
    if (newest) ranked.sort((a, b) => Date.parse(b.post.postedAt) - Date.parse(a.post.postedAt));
    grid.replaceChildren(...ranked.map(({node}) => node)); previews.update();
    const period = days === 365 ? 'the past year' : 'the last ' + days + ' days', down = networks.filter(({status}) => ['unavailable', 'busy'].includes(status)).map(({label}) => label);
    const answered = networks.filter(({status}) => ['ok', 'partial'].includes(status)).map(({label}) => label);
    status.textContent = !answered.length ? names(down) + ' did not answer. Check the connection, then choose ' + view.name + ' again.'
      : (posts.length ? many(posts.length, 'post') + ' from ' + period + (standOut.count ? ' · ' + short.format(standOut.count) + ' with ' + short.format(standOut.over) + ' or more reactions' : '')
        : 'No public posts from ' + period + ' on ' + names(answered) + '. Few posts does not mean few customers.') + (down.length ? ' ' + names(down) + ' did not answer.' : '');
    links.replaceChildren(el('span', 'Search on', 'social-soft'), ...result.links.map(({label, url}) => Object.assign(link(label, url, 'agentic-toolbar-item touch-action'), {target: '_blank', rel: 'noopener noreferrer'})));
    note.textContent = result.sent.map(({label, terms}) => 'Sent to ' + label + ': ' + names(terms) + '. ').join('') +
      'Each network also sees this computer’s address. Numbers are likes, reposts and replies, not views. Nothing is kept when npm run dev stops.';
    // An answer with a network missing is shown and asked for again on the next visit.
    if (networks.some(({status}) => !['ok', 'not-asked'].includes(status))) seen.delete(view.key);
  }
  async function show(choice) {
    view = choice; drawViews();
    const token = ++request;
    if (!seen.has(choice.key)) {
      closeDetail(); order.hidden = true; links.replaceChildren(); note.textContent = '';
      status.textContent = 'Searching for posts…'; page.setAttribute('aria-busy', 'true');
      grid.replaceChildren(...Array.from({length: 6}, () => { const blank = el('li'), face = el('div', undefined, 'agentic-collection-item'); face.dataset.content = 'media'; blank.setAttribute('aria-hidden', 'true'); blank.append(face); return blank; })); previews.update();
      try {
        const response = await fetch('/social/posts', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(choice.body)});
        const answer = await response.json().catch(() => ({}));
        if (!response.ok) throw Error(answer.error ?? 'The search did not work. Try again.');
        seen.set(choice.key, {...answer, tiles: answer.posts.map(post => tile(post, answer.standOut.over))});
      } catch (error) {
        if (token !== request) return;
        // fetch reports a stopped server as a TypeError.
        grid.replaceChildren(); previews.update(); status.textContent = error instanceof TypeError ? 'Social search is not running. Start npm run dev, then try again.' : error.message;
        return;
      } finally { if (token === request) page.removeAttribute('aria-busy'); }
      if (token !== request) return;
    }
    // A search left behind for this view no longer keeps the tab busy.
    page.removeAttribute('aria-busy');
    result = seen.get(choice.key); draw();
  }
  return {
    placeChanged: drawViews,
    /** A listing's own button names its place on the page. Otherwise the tab opens on the country in view, which says nothing about the reader. */
    async refresh() {
      const asked = page.dataset.place, current = place();
      delete page.dataset.place;
      if (asked && current?.id === asked) return show({key: current.id, name: current.name, body: {place: current.id}});
      if (view && seen.has(view.key)) return drawViews();
      const key = current && MAP_PLACE_ID.test(current.id) ? 'malaysia' : 'singapore';
      return show(view ?? {key, name: COUNTRIES[key], body: {topic: key}});
    },
  };
}
