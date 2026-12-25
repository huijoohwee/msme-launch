import {createCalendarNavigator} from 'calendar-owner';
import {createDesignIcon} from 'design-icons';

const fullDate = new Intl.DateTimeFormat('en-SG', {dateStyle: 'full', timeZone: 'UTC'});
const weekday = new Intl.DateTimeFormat('en-SG', {weekday: 'short', timeZone: 'UTC'});

/** The launch board's dates: the last seven days as buttons, and a calendar for older boards. */
export function mountBoardDates(host, lastDay, onSelect) {
  const calendar = createCalendarNavigator(document, {label: 'Board date', value: lastDay, max: lastDay, showLabel: false, onSelect});
  const field = calendar.element.querySelector('input');
  if (field) field.id = field.name = 'board-month';
  host.querySelector('#date-label').append(calendar.element);

  const group = document.createElement('div');
  group.className = 'edition-calendar';
  const label = document.createElement('span');
  label.className = 'calendar-caption';
  const strip = document.createElement('div');
  strip.className = 'agentic-toggle-group';
  strip.setAttribute('role', 'group');
  strip.setAttribute('aria-label', 'Recent board dates');
  const buttons = [];
  const last = new Date(lastDay + 'T12:00:00Z');
  for (let offset = -6; offset <= 0; offset++) {
    const date = new Date(last);
    date.setUTCDate(date.getUTCDate() + offset);
    const day = date.toISOString().slice(0, 10);
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.day = day;
    button.setAttribute('aria-label', 'View launches for ' + fullDate.format(date));
    const lines = document.createElement('span');
    lines.className = 'calendar-day';
    const name = document.createElement('small');
    name.textContent = weekday.format(date);
    const number = document.createElement('strong');
    number.textContent = date.getUTCDate();
    lines.append(name, number);
    button.append(lines);
    button.addEventListener('click', () => onSelect(day));
    strip.append(button);
    buttons.push(button);
    if (offset === -6) {
      const dates = [day, lastDay].map(value => Object.assign(document.createElement('time'), {dateTime: value, textContent: value}));
      label.append(dates[0], 'to', dates[1]);
    }
  }
  label.prepend(createDesignIcon('CalendarClock'));
  group.append(label, strip);
  host.prepend(group);
  // Seven days are wider than a phone, so the strip scrolls sideways until the selected day shows.
  const reveal = () => {
    const chosen = buttons.find(button => button.getAttribute('aria-pressed') === 'true');
    if (!chosen || !strip.clientWidth) return;
    const day = chosen.getBoundingClientRect(), frame = strip.getBoundingClientRect();
    if (day.left < frame.left) strip.scrollLeft += day.left - frame.left;
    else if (day.right > frame.right) strip.scrollLeft += day.right - frame.right;
  };
  if (typeof ResizeObserver === 'function') new ResizeObserver(reveal).observe(strip);
  return {
    /** Shows the dates with this day selected, or hides them when the list is not a board. */
    show(day) {
      host.hidden = !day;
      if (!day) { calendar.close(); return; }
      calendar.setValue(day);
      for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.day === day));
      reveal();
    },
  };
}
