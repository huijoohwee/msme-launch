// The place chat in the panel: the conversation, and the curator's side of it below. The server draws every reply.
import {el, button} from './dom.mjs';

const act = (title, action) => button(title, 'agentic-toolbar-item touch-action', action);
const labelled = (tag, id, props = {}) => Object.assign(el(tag), {id, ...props});

export function mountChatPanel(page, {onMap}) {
  const edition = el('p', undefined, 'chat-soft'), log = labelled('div', 'chat-log', {tabIndex: 0});
  log.setAttribute('role', 'log'); log.setAttribute('aria-label', 'Chat');
  const status = labelled('p', 'chat-status', {className: 'chat-soft'}); status.setAttribute('role', 'status');
  const input = labelled('input', 'chat-text', {placeholder: 'What’s near me?', autocomplete: 'off', maxLength: 4096});
  input.setAttribute('aria-label', 'Message');
  const form = el('form', undefined, 'chat-form');
  form.append(input, Object.assign(el('button', 'Send', 'agentic-toolbar-item touch-action'), {type: 'submit'}));

  const repeat = act('Send last message again', () => post('repeat')), resume = act('Return to automatic', () => post('resume'));
  const tools = el('div', undefined, 'chat-tools');
  tools.append(repeat, act('Move clock 25 hours', () => post('later')), resume);
  const records = labelled('details', 'chat-records'), summary = el('summary', 'Curator and records');
  const queue = labelled('div', 'chat-queue'), turns = labelled('div', 'chat-turns'), outgoing = labelled('div', 'chat-outgoing');
  const body = el('div', undefined, 'chat-records-body');
  body.append(tools, el('h3', 'Curator queue'), queue, el('h3', 'Turns'), turns, el('h3', 'Outgoing requests'),
    el('p', 'Recorded by a local fixture. None left this computer.', 'chat-soft'), outgoing);
  records.append(summary, body);
  page.replaceChildren(edition, log, status, form, records);

  let busy = false;
  // Answers a curator has begun survive a redraw of the queue.
  const drafts = new Map();
  async function request(path, body) {
    if (busy) return false;
    busy = true; page.setAttribute('aria-busy', 'true');
    try {
      const response = await fetch('/chat/' + path, body ? {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)} : {cache: 'no-store'});
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw Error(data.error ?? 'That did not work. Try again.');
      render(data, Boolean(body)); return true;
    } catch (error) {
      // fetch reports a stopped server as a TypeError.
      status.textContent = error instanceof TypeError ? 'Chat is not running. Start npm run dev, then try again.' : error.message;
      return false;
    } finally { busy = false; page.removeAttribute('aria-busy'); }
  }
  const post = (path, message = {}) => request(path, message);

  function mapLink(href) {
    const url = new URL(href), here = url.origin === location.origin;
    const anchor = Object.assign(el('a', 'Open the map'), here ? {href: url.hash} : {href, target: '_blank', rel: 'noopener'});
    if (here && url.hash.startsWith('#map')) anchor.addEventListener('click', () => onMap());
    return anchor;
  }
  const linked = text => text.split(/(http:\/\/127\.0\.0\.1:\d+\/\S*)/).map(part => part.startsWith('http://127.0.0.1:') ? mapLink(part) : part);
  // Older choices stay usable, as they do in WhatsApp. The agent checks each one against the current edition.
  function reply(item) {
    const box = el('div', undefined, 'chat-message');
    box.append(...linked(item.text));
    if (item.footer) box.append(el('footer', item.footer));
    const choose = (title, message, detail) => {
      const node = button(title, 'chat-choice', () => post('send', message));
      if (detail) node.append(el('small', detail));
      return node;
    };
    const choices = item.kind === 'location-request' ? [choose('Send location 1.285, 103.83', {kind: 'location', latitude: 1.285, longitude: 103.83})]
      : (item.choices ?? []).map(choice => choose(choice.title, {kind: 'choice', id: choice.id, title: choice.title, list: item.kind === 'list'}, choice.description));
    if (choices.length) { const group = el('div', undefined, 'chat-choices'); group.append(...choices); box.append(group); }
    return box;
  }
  function answerForm(item) {
    if (!item.canAnswer) { drafts.delete(item.id); return el('p', item.answered ?? item.left, 'chat-soft'); }
    const answer = Object.assign(el('input'), {placeholder: 'Reply as the curator', value: drafts.get(item.id) ?? '', maxLength: 4096});
    answer.setAttribute('aria-label', 'Answer');
    answer.addEventListener('input', () => drafts.set(item.id, answer.value));
    const row = el('form', undefined, 'chat-form');
    row.append(answer, Object.assign(el('button', 'Reply', 'agentic-toolbar-item touch-action'), {type: 'submit'}));
    row.addEventListener('submit', event => { event.preventDefault(); if (answer.value.trim()) void post('answer', {id: item.id, text: answer.value.trim()}); });
    return row;
  }
  function question(item) {
    const entry = el('li'), place = item.place ? item.place + ' · ' : '';
    entry.append(el('p', item.text ?? 'Tapped “Ask a person”'));
    if (item.canAnswer) entry.append(el('p', place + item.left + ' left', 'chat-soft')); else if (item.place) entry.append(el('p', item.place, 'chat-soft'));
    entry.append(answerForm(item));
    return entry;
  }
  const listOf = (items, empty) => {
    if (!items.length) return el('p', empty, 'chat-soft');
    const list = el('ul'); list.append(...items); return list;
  };
  function render(state, moved) {
    const atEnd = moved || !log.childElementCount;
    edition.textContent = state.edition + '. A rehearsal: nothing is sent to WhatsApp or any other service. ' + (state.kept ? 'Questions, notes and stops are kept on this computer. The conversation is not.' : 'Nothing is kept when npm run dev stops.' + (state.note ? ' ' + state.note : ''));
    log.replaceChildren(...state.chat.map(item => item.from === 'person' ? el('div', item.text, 'chat-message chat-mine')
      : item.from === 'note' ? el('div', item.text, 'chat-message chat-note') : reply(item)));
    if (atEnd) log.scrollTop = log.scrollHeight;
    status.textContent = state.status;
    repeat.disabled = !state.canRepeat; resume.disabled = !state.canResume;
    const waiting = state.queue.filter(item => item.canAnswer).length;
    summary.textContent = 'Curator and records' + (waiting ? ' · ' + waiting + ' waiting' : '');
    queue.replaceChildren(listOf(state.queue.map(question), 'No question is waiting.'));
    turns.replaceChildren(listOf(state.turns.map(turn => el('li', turn.id + '. ' + turn.kind + ' · ' + turn.result)), 'No message yet.'));
    const open = new Set([...outgoing.querySelectorAll('details')].flatMap((node, index) => node.open ? [index] : []));
    outgoing.replaceChildren(...(state.outgoing.length ? state.outgoing.map((sent, index) => {
      const item = Object.assign(el('details'), {open: open.has(index)});
      item.append(el('summary', (index + 1) + '. ' + sent.summary), el('pre', JSON.stringify(sent.body, null, 2)));
      return item;
    }) : [el('p', 'No reply yet.', 'chat-soft')]));
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text || busy) return;
    input.value = '';
    if (!await post('send', {kind: 'text', text}) && !input.value) input.value = text;
  });
  return {refresh: () => request('state')};
}
