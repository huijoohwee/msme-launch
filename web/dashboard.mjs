import {createNativeDashboard} from 'dashboard-owner';
import {createDesignIcon, hydrateDesignIcons} from 'design-icons';

const {DashboardCanvasLayout, DashboardCardGrid, DashboardPrimitive} = createNativeDashboard(document);
const fullDate = new Intl.DateTimeFormat('en-SG', {dateStyle:'full', timeZone:'UTC'});
const weekday = new Intl.DateTimeFormat('en-SG', {weekday:'short', timeZone:'UTC'});

function recentBoardDates(lastDay, selectDay) {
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
    button.addEventListener('click', () => selectDay(day));
    strip.append(button);
    buttons.push(button);
    if (offset === -6) {
      const dates = [day, lastDay].map(value => Object.assign(document.createElement('time'),{dateTime:value,textContent:value}));
      label.append(dates[0], 'to', dates[1]);
    }
  }
  label.prepend(createDesignIcon('CalendarClock'));
  group.append(label, strip);
  return {group, select(day) {
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.day === day));
  }};
}

function metric(id, label, icon, value, accent) {
  const eyebrow = document.createElement('span');
  eyebrow.className = 'metric-label';
  eyebrow.append(createDesignIcon(icon), label);
  return {id, eyebrow, title:new Intl.NumberFormat('en-SG').format(value), accent};
}

export function mountDashboard(snapshot, selectDay) {
  hydrateDesignIcons(document);
  const main = document.getElementById('main');
  const heading = DashboardPrimitive({kind:'heading', level:1, children:'Launch board'});
  heading.id = 'heading';
  const intro = DashboardPrimitive({kind:'text', children:''});
  intro.id = 'intro';
  const source = document.createElement('p');
  source.className = 'edition-line';
  const edition = document.createElement('span');
  edition.id = 'edition';
  edition.textContent = snapshot.sample ? 'Sample edition' : 'Local edition';
  source.append(createDesignIcon('Globe2'), 'Singapore', document.createTextNode(' / '), edition);
  const title = document.createElement('div');
  title.append(source, heading);
  const calendar = recentBoardDates(snapshot.day, selectDay);
  const metrics = document.createElement('div');
  const cardSlot = document.createElement('div');
  const label = document.createElement('span');
  label.textContent = 'View totals';
  const disclosure = DashboardPrimitive({kind:'disclosure', title:label, children:cardSlot});
  const compact = matchMedia('(max-width:730px)');
  const fitMetrics = () => {
    if (compact.matches) {
      disclosure.querySelector('.agentic-panel-body').append(cardSlot);
      metrics.replaceChildren(disclosure);
    } else {
      metrics.replaceChildren(cardSlot);
    }
  };
  fitMetrics();
  compact.addEventListener('change', fitMetrics);
  const connection = document.getElementById('connection');
  const content = document.createDocumentFragment();
  content.append(document.getElementById('workspace'), document.getElementById('listing'));
  main.replaceChildren(DashboardCanvasLayout({
    ariaLabel:'Dashboard content', beforeHeader:connection, title, description:intro, hero:calendar.group, metrics, children:content,
  }));
  return function updateDashboard(rows, boardDay, isListing) {
    calendar.select(boardDay);
    metrics.parentElement.hidden = isListing;
    if (isListing) return;
    cardSlot.replaceChildren(DashboardCardGrid({
      ariaLabel:'Current view totals', headingLevel:2, titleClassName:'metric-value', cards:[
        metric('listings', boardDay ? 'Daily launches' : 'Listings', 'Rocket', rows.length, 'primary'),
        metric('votes', 'Recorded votes', 'BarChart3', rows.reduce((sum,r) => sum + r.votes, 0), 'secondary'),
        metric('areas', 'Neighbourhoods', 'Map', new Set(rows.map(r => r.area)).size, 'success'),
      ],
    }));
  };
}
