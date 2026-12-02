const $ = id => document.getElementById(id);
let workspace;
try {
  workspace = localStorage.getItem('next-set-workspace') || crypto.randomUUID();
  localStorage.setItem('next-set-workspace', workspace);
} catch {
  workspace = crypto.randomUUID();
}

const state = { demo: true, data: null, exercise: '', selected: null, editing: null, generation: 0 };
const chart = $('chart');
let plotted = [];
let pending = false;

function message(text = '', error = false) {
  $('notice').textContent = text;
  $('notice').hidden = !text;
  $('notice').classList.toggle('error', error);
}

async function api(path, method = 'GET', data) {
  const response = await fetch(path, {
    method, headers: { 'X-Workspace': workspace, 'Content-Type': 'application/json' },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}

function endpoint(route, id = '') {
  return `/api/${route}/${state.exercise}${id ? '/' + id : ''}${state.demo ? '?demo=1' : ''}`;
}

function localDate() {
  const today = new Date();
  return new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function formatDate(date) {
  return new Date(date + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

const number = value => value.toLocaleString(undefined, { maximumFractionDigits: 2 });
const weight = value => number(value) + ' lb';
const setText = set => weight(set.weight) + ' × ' + set.reps;

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function addSet({ weight = '', reps = '', warmup = false } = {}) {
  if ($('sets').childElementCount >= 20) return;
  const set = element('fieldset', '', 'set');
  set.innerHTML = '<legend></legend><label>Weight (lb)<input name="weight" type="number" min="0" max="2000" step="any" required></label><label>Reps<input name="reps" type="number" min="1" max="100" required></label><label class="warmup"><input type="checkbox" name="warmup"> Warm-up</label><button type="button" class="remove">Remove</button>';
  set.querySelector('[name=weight]').value = weight;
  set.querySelector('[name=reps]').value = reps;
  set.querySelector('[name=warmup]').checked = warmup;
  set.querySelector('button').addEventListener('click', () => {
    if ($('sets').childElementCount > 1) set.remove();
    numberSets();
  });
  $('sets').append(set);
  numberSets();
}

function numberSets() {
  const sets = [...$('sets').children];
  sets.forEach((set, index) => {
    set.querySelector('legend').textContent = 'Set ' + (index + 1);
    const remove = set.querySelector('button');
    remove.disabled = sets.length === 1;
    remove.setAttribute('aria-label', 'Remove set ' + (index + 1));
  });
  $('add').disabled = pending || sets.length >= 20;
}

function prepareSession(session) {
  state.editing = session?.id ?? null;
  $('log-title').textContent = session ? 'Edit session' : 'Log a session';
  $('save').textContent = session ? 'Save changes' : 'Save session';
  $('cancel').hidden = !session;
  $('session-form').elements.date.value = session?.date ?? localDate();
  $('sets').replaceChildren();
  const base = session?.sets ?? Array.from({ length: state.data?.plan.target ?? 3 }, () => ({
    weight: state.data?.next.weight ?? '', reps: '',
  }));
  base.forEach(addSet);
}

function draw() {
  const ctx = chart.getContext('2d');
  const width = chart.clientWidth;
  const height = chart.clientHeight;
  if (!width || !height) return;
  const ratio = window.devicePixelRatio || 1;
  chart.width = width * ratio;
  chart.height = height * ratio;
  ctx.scale(ratio, ratio);
  const metric = $('metric').value;
  const data = (state.data?.sessions ?? []).filter(session => session.stats).map(session => ({
    id: session.id, value: metric === 'best' ? session.stats.best.weight : session.stats[metric],
  }));
  $('empty').hidden = data.length > 0;
  if (!data.length) {
    plotted = [];
    return;
  }

  const left = 48;
  const right = width - 15;
  const top = 12;
  const bottom = height - 13;
  const values = data.map(point => point.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const roughStep = Math.max((max - min) / 3, max * 0.025, 1);
  const scale = 10 ** Math.floor(Math.log10(roughStep));
  const step = Math.ceil(roughStep / scale) * scale;
  const floor = Math.max(0, Math.floor(min / step) * step);
  const ceiling = floor + step * 4;
  ctx.font = '12px system-ui';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let line = 0; line <= 4; line++) {
    const y = bottom - (bottom - top) * line / 4;
    ctx.fillStyle = '#adbab0';
    ctx.fillText(new Intl.NumberFormat(undefined, { notation: 'compact' }).format(floor + step * line), left - 7, y);
    ctx.strokeStyle = '#364137';
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(right, y);
    ctx.stroke();
  }
  plotted = data.map((point, index) => ({
    ...point,
    x: data.length === 1 ? (left + right) / 2 : left + (right - left) * index / (data.length - 1),
    y: bottom - (bottom - top) * (point.value - floor) / (ceiling - floor),
  }));
  ctx.beginPath();
  plotted.forEach(({ x, y }, index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.strokeStyle = '#daff79';
  ctx.lineWidth = 2;
  ctx.stroke();
  plotted.forEach(({ x, y, id }) => {
    ctx.beginPath();
    ctx.arc(x, y, state.selected === id ? 6 : 3, 0, 2 * Math.PI);
    ctx.fillStyle = state.selected === id ? '#fff' : '#daff79';
    ctx.fill();
  });
}

function showSelected() {
  const session = state.data?.sessions.find(item => item.id === state.selected);
  const stats = session?.stats;
  const metric = $('metric').value;
  const value = metric === 'best' ? stats?.best.weight : stats?.[metric];
  $('chart-label').textContent = value === undefined ? 'Select a chart point or session to inspect it.' :
    formatDate(session.date) + ' · ' + number(value) + (metric === 'volume' ? ' lb × reps' : ' lb');
  draw();
}

function renderHistory() {
  const history = $('history');
  history.replaceChildren();
  const sessions = state.data?.sessions ?? [];
  if (!sessions.length) {
    history.append(element('p', 'Your saved sessions will appear here.'));
    return;
  }
  for (const session of [...sessions].reverse()) {
    const row = element('div', '', 'row');
    const selected = state.selected === session.id;
    const open = element('button', '', 'history-button');
    open.type = 'button';
    open.setAttribute('aria-expanded', String(selected));
    open.append(element('span', formatDate(session.date)), element('small', session.stats ? setText(session.stats.best) + ' · ' + number(session.stats.volume) + ' volume' : 'Warm-up only'));
    open.addEventListener('click', () => selectSession(selected ? null : session.id, true));
    row.append(open);
    if (!session.demo) {
      const edit = element('button', 'Edit', 'secondary');
      edit.type = 'button';
      edit.disabled = pending;
      edit.setAttribute('aria-label', 'Edit session from ' + formatDate(session.date));
      edit.addEventListener('click', () => {
        prepareSession(session);
        $('session-form').elements.date.focus();
      });
      row.append(edit);
    }
    if (selected) {
      const details = element('div', '', 'history-details');
      if (session.stats) details.append(element('div', 'Estimated max ' + weight(session.stats.estimatedMax)));
      session.sets.forEach((set, index) => details.append(element('div', `Set ${index + 1}: ${setText(set)}${set.warmup ? ' (warm-up)' : ''}`)));
      row.append(details);
    }
    history.append(row);
  }
}

function selectSession(id, restoreFocus = false) {
  const buttons = [...$('history').querySelectorAll('.history-button')];
  const focused = buttons.indexOf(document.activeElement);
  state.selected = id;
  renderHistory();
  showSelected();
  if (restoreFocus && focused >= 0) $('history').querySelectorAll('.history-button')[focused]?.focus();
}

function render() {
  const data = state.data;
  const sessions = data?.sessions ?? [];
  const latest = sessions.at(-1);
  const best = sessions.filter(item => item.stats).reduce((top, item) =>
    !top || top.estimatedMax < item.stats.estimatedMax ? item.stats : top, null);
  $('best').textContent = best ? setText(best.best) : '—';
  $('volume').textContent = latest?.stats ? weight(latest.stats.volume) + ' × reps' : '—';
  $('count').textContent = sessions.length;
  $('history-caption').textContent = state.demo ? 'Sample workspace' : 'This browser';
  $('next-weight').textContent = data?.next.weight == null ? '—' : number(data.next.weight);
  $('next-reason').textContent = data?.next.reason ?? 'Training history is unavailable.';
  $('plan-label').textContent = data ? `${data.plan.target} sets · ${data.plan.low}–${data.plan.high} reps · +${data.plan.step} lb` : 'Training targets';
  $('log-hint').textContent = latest?.stats ? 'Last session: ' + setText(latest.stats.best) : 'Add your working sets and any warm-ups.';
  if (data) for (const key of ['low', 'high', 'target', 'step']) $('plan-form').elements[key].value = data.plan[key];
  renderHistory();
  showSelected();
}

function setBusy(busy) {
  pending = busy;
  document.querySelectorAll('#demo, #personal, #exercise, #session-form input, #plan-form input, #save, #cancel, #plan-form button').forEach(control => {
    control.disabled = busy;
  });
  $('save').disabled = busy || !state.data;
  $('plan-form').querySelector('button').disabled = busy || !state.data;
  numberSets();
  renderHistory();
}

async function load({ preserve = false, selected = null } = {}) {
  const generation = ++state.generation;
  if (!preserve) {
    state.data = null;
    state.selected = null;
    render();
    prepareSession();
  }
  setBusy(true);
  try {
    const data = await api(endpoint('history'));
    if (generation !== state.generation) return false;
    state.data = data;
    state.selected = selected || data.sessions.at(-1)?.id || null;
    render();
    prepareSession();
    return true;
  } catch {
    if (generation === state.generation) message('Could not load training history. Refresh or try another exercise.', true);
    return false;
  } finally {
    if (generation === state.generation) setBusy(false);
  }
}

$('add').addEventListener('click', () => addSet({ weight: state.data?.next.weight ?? '' }));
$('cancel').addEventListener('click', () => prepareSession());
$('metric').addEventListener('change', showSelected);
$('exercise').addEventListener('change', () => {
  state.exercise = $('exercise').value;
  message();
  load();
});
for (const [id, sample] of [['demo', true], ['personal', false]]) {
  $(id).addEventListener('click', () => {
    if (state.demo === sample && state.data) return;
    state.demo = sample;
    $('demo').setAttribute('aria-pressed', String(sample));
    $('personal').setAttribute('aria-pressed', String(!sample));
    message();
    load();
  });
}

$('session-form').addEventListener('submit', async event => {
  event.preventDefault();
  if (pending || !state.data) return;
  const date = event.currentTarget.elements.date.value;
  const sets = [...$('sets').children].map(set => ({
    weight: set.querySelector('[name=weight]').valueAsNumber,
    reps: set.querySelector('[name=reps]').valueAsNumber,
    warmup: set.querySelector('[name=warmup]').checked,
  }));
  setBusy(true);
  try {
    const saved = await api(endpoint('sessions', state.editing), state.editing ? 'PUT' : 'POST', { date, sets });
    message('Session saved.');
    if (!await load({ preserve: true, selected: saved.id })) {
      prepareSession();
      message('Session saved. Refresh to see the updated history.', true);
    }
  } catch (error) {
    message(error.message || 'Session could not be saved.', true);
  } finally {
    setBusy(false);
  }
});

$('plan-form').addEventListener('submit', async event => {
  event.preventDefault();
  if (pending || !state.data) return;
  const plan = Object.fromEntries(new FormData(event.currentTarget));
  for (const key of Object.keys(plan)) plan[key] = Number(plan[key]);
  setBusy(true);
  try {
    await api(endpoint('plan'), 'PUT', plan);
    message('Training targets saved.');
    if (!await load({ preserve: true })) message('Training targets saved. Refresh to see the updated recommendation.', true);
  } catch (error) {
    message(error.message || 'Training targets could not be saved.', true);
  } finally {
    setBusy(false);
  }
});

chart.addEventListener('click', event => {
  const rect = chart.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  const closest = plotted.reduce((best, point) => {
    const distance = Math.hypot(point.x - x, point.y - y);
    return distance < best.distance ? { point, distance } : best;
  }, { distance: 26 });
  if (closest.point) {
    selectSession(closest.point.id);
    $('history').querySelector('[aria-expanded=true]')?.scrollIntoView({ block: 'nearest' });
  }
});
new ResizeObserver(draw).observe(chart);

setBusy(true);
try {
  const exercises = await api('/api/exercises');
  for (const exercise of exercises) $('exercise').append(new Option(exercise.name, exercise.id));
  state.exercise = $('exercise').value;
  await load();
} catch {
  message('Could not connect to Next Set. Refresh to try again.', true);
}
