import { clamp, lerp, printing, smooth } from './palette.js';
import { drawScene, frameFor, rainAt, seasonOf } from './scene.js';
import { Cast } from './cast.js';
import { ACTS } from './acts.js';
import { eased } from './figures.js';
import { Sound } from './sound.js';
import { Save } from './save.js';
import {
  FINISH, LEDGER, LENGTH, MODES, MUTTERS, NOTES, OTHER_ENDINGS, READINGS, STILL_AFTER,
  TEMPTATIONS, seasonName, spellDuration, temptationAt, timeOfDay,
} from './story.js';

const find = (selector) => document.querySelector(selector);
const page = document.body;
const canvas = find('#print');
const picture = find('#picture');
const caption = find('#caption');
const standButton = find('#stand');
const standLabel = find('#stand-label');
const seasonLabel = find('#season');
const pauseButton = find('#pause');
const soundButtons = document.querySelectorAll('[data-sound]');
const ledger = find('#ledger');

// For checking a moment without sitting through the rest: ?year=1.6&speed=4&mute
const query = new URLSearchParams(location.search);
const skipping = query.has('year') || query.has('speed');
const skipSpeed = Number(query.get('speed') ?? 1);

const save = new Save(skipping);
const sound = new Sound(query.has('mute') || save.settings.muted === true);
const cast = new Cast();
const calmMotion = matchMedia('(prefers-reduced-motion: reduce)');

let screen = 'title';
let modeName = null;
let run = null;
let years = 0;
let warmth = 0;
let clock = 0;
let jump = true;
let lastEnding = null;
let finishedFor = 0;
let seatedFor = 0;
let sinceSave = 0;
let hiddenAt = null;

const sitter = { present: false, x: 0, stepDown: 0, rise: 0, stride: 0, breath: 0, look: 0 };
const hold = { active: false, progress: 0, peak: 0 };
const breathing = { active: false, level: 0, pulse: 0 };
const attention = { calm: 0.3, look: 0, x: null, y: null };
const scenePhase = { name: 'still', seconds: 0, held: false };
let act = null;
const words = { base: '', passing: '', until: 0 };
let current = null;

// ------------------------------------------------------------------ words

function say(text, seconds = 8) {
  words.passing = text;
  words.until = clock + seconds;
}

function showWords() {
  const text = clock < words.until ? words.passing : words.base;
  if (caption.dataset.text === text) return;
  caption.dataset.text = text;
  caption.classList.remove('shown');
  requestAnimationFrame(() => {
    caption.textContent = text;
    if (text) caption.classList.add('shown');
  });
}

function setText(element, text) {
  if (element.textContent !== text) element.textContent = text;
}

function reading() {
  const lines = READINGS.find(([limit]) => warmth < limit)[1];
  return lines[Math.floor(Math.random() * lines.length)];
}

// ------------------------------------------------------------------ screens

function show(next) {
  screen = next;
  page.dataset.screen = next;
  const playing = next === 'sitting' || next === 'leaving';
  find('#side').inert = playing;
  find('#margin').inert = !playing;
  find('#title-panel').hidden = next === 'ending';
  find('#ending-panel').hidden = next !== 'ending';
  picture.tabIndex = playing ? 0 : -1;
  if (!playing) refreshPanels();
}

function refreshPanels() {
  for (const button of document.querySelectorAll('[data-mode]')) {
    const mode = MODES[button.dataset.mode];
    const kept = save.run(button.dataset.mode);
    const at = kept ? yearsOf(button.dataset.mode, kept) : null;
    setText(button.querySelector('strong'), mode.name);
    setText(button.querySelector('span'), kept ? `Go back to it. ${seasonName(at)}.` : mode.pace);
  }
  const count = LEDGER.filter(({ id }) => save.found[id]).length;
  for (const element of document.querySelectorAll('[data-ledger-count]')) {
    setText(element, `Reasons to stand up: ${count} of ${LEDGER.length} found`);
  }
}

const yearsOf = (name, kept) =>
  clamp(MODES[name].realTime ? (Date.now() - kept.startedAt) / 1000 / MODES[name].secondsPerYear : kept.elapsed / MODES[name].secondsPerYear, 0, LENGTH);

function begin(name) {
  modeName = name;
  const mode = MODES[name];
  const kept = save.run(name);
  run = kept ? { ...kept } : { startedAt: Date.now(), elapsed: 0, lastSeen: Date.now() };
  if (skipping && query.has('year')) run.elapsed = Number(query.get('year')) * mode.secondsPerYear;
  years = mode.realTime ? yearsOf(name, run) : clamp(run.elapsed / mode.secondsPerYear, 0, LENGTH);
  const resumed = Boolean(kept) || (skipping && years > 0);

  Object.assign(hold, { active: false, progress: 0, peak: 0 });
  Object.assign(breathing, { active: false, level: 0, pulse: 0 });
  Object.assign(words, { base: '', passing: '', until: 0 });
  attention.calm = 0.3;
  current = null;
  act = null;
  scenePhase.held = false;
  finishedFor = 0;
  seatedFor = 0;
  jump = true;
  cast.sparrow.state = 'away';

  Object.assign(sitter, { present: true, x: 0, stepDown: 0, rise: 0, stride: 0 });
  if (resumed) {
    scenePhase.name = 'seated';
    const away = (Date.now() - run.lastSeen) / 1000;
    if (mode.realTime && away > 3600) {
      const days = Math.floor(away / 86400);
      const hours = Math.floor(away / 3600);
      const spell = days ? `${days} day${days === 1 ? '' : 's'}` : `${hours} hour${hours === 1 ? '' : 's'}`;
      say(`You were away for ${spell}. You did not get up.`, 9);
    } else if (!skipping) {
      say('The stone waited for you.', 6);
    }
  } else {
    Object.assign(scenePhase, { name: 'arriving', seconds: 0 });
    sitter.present = false;
  }

  setText(pauseButton, mode.pauseLabel);
  sound.start();
  show('sitting');
  picture.focus({ preventScroll: true });
  keep();
}

function keep() {
  if (!run || screen !== 'sitting') return;
  run.lastSeen = Date.now();
  save.keepRun(modeName, { ...run, elapsed: run.elapsed + hiddenSeconds() });
}

const hiddenSeconds = () =>
  hiddenAt !== null && modeName && MODES[modeName].countsWhileHidden ? (Date.now() - hiddenAt) / 1000 : 0;

function pause() {
  keep();
  run = null;
  goToTitle();
}

function goToTitle() {
  years = 0;
  current = null;
  sitter.present = false;
  scenePhase.name = 'still';
  act = null;
  jump = true;
  show('title');
  find('#title').focus({ preventScroll: true });
}

function standUp() {
  const finished = years >= LENGTH;
  let id = 'nothing';
  if (finished) id = 'warm';
  else if (current) id = current.id;
  else if (seatedFor < 12 && years < 0.05) id = 'instant';
  leaveFor(id);
}

/** Goes and does the thing. */
function leaveFor(id) {
  const source = TEMPTATIONS.find((temptation) => temptation.id === id) ?? OTHER_ENDINGS[id];
  lastEnding = { id, years, reason: source.reason, title: source.title, ending: source.ending, fresh: save.find(id) };

  save.dropRun(modeName);
  run = null;
  act = ACTS[id];
  act.lines = act.say ?? source.ending.match(/[^.?!]+[.?!]+/g).map((line) => line.trim());
  Object.assign(scenePhase, { name: 'leaving', seconds: 0, held: false });
  Object.assign(words, { base: '', until: 0 });
  hold.active = false;
  breathing.active = false;
  if (document.activeElement === standButton) picture.focus({ preventScroll: true });
  show('leaving');
  if (id === 'warm') sound.bell();
}

function showEnding() {
  scenePhase.seconds = Math.max(scenePhase.seconds, act.seconds);
  const { years: sat, ending, title, fresh, id } = lastEnding;
  setText(find('#ending-title'), `You sat for ${spellDuration(sat)}.`);
  setText(find('#ending-text'), ending);
  setText(find('#ending-found'), fresh ? `New in your list: ${title.toLowerCase()}.` : '');
  setText(find('#again'), id === 'warm' ? 'Sit down again' : 'Sit back down');
  setText(find('#copy'), 'Copy result');
  show('ending');
  find('#ending-title').focus({ preventScroll: true });
}

function openLedger() {
  const known = LEDGER.filter(({ id }) => save.found[id]);
  find('#ledger-list').replaceChildren(
    ...known.map(({ title, ending }) => {
      const item = document.createElement('li');
      const name = document.createElement('strong');
      name.textContent = title;
      const text = document.createElement('p');
      text.textContent = ending;
      item.append(name, text);
      return item;
    }),
  );
  const left = LEDGER.length - known.length;
  let rest = `${left} more to find.`;
  if (!known.length) rest = 'You haven’t stood up yet. Each time you do, the reason is kept here.';
  else if (!left) rest = 'That is all of them.';
  setText(find('#ledger-rest'), rest);
  ledger.showModal();
}

async function copyResult() {
  const { id, years: sat, reason } = lastEnding;
  const result = id === 'warm'
    ? 'I sat on a cold stone for three years. It is warm now.'
    : `I sat on a cold stone for ${spellDuration(sat)}, then stood up for ${reason}.`;
  const text = `${result}\n石の上にも三年 ${location.origin}${location.pathname}`;
  try {
    await navigator.clipboard.writeText(text);
    setText(find('#copy'), 'Copied');
  } catch {
    setText(find('#copy'), 'Could not copy');
  }
}

// ------------------------------------------------------------------ input

function setSound(muted) {
  sound.setMuted(muted);
  for (const button of soundButtons) {
    setText(button, muted ? 'Turn sound on' : 'Turn sound off');
  }
}

function press() {
  if (screen !== 'sitting' || scenePhase.name !== 'seated') return;
  hold.active = true;
  hold.peak = 0;
}

function release() {
  if (!hold.active) return;
  hold.active = false;
  if (screen === 'sitting' && hold.peak > 0.35 && !current?.blocked) say('You sit back down. That doesn’t count.', 4);
}

standButton.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return;
  standButton.setPointerCapture(event.pointerId);
  press();
});
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) standButton.addEventListener(type, release);
standButton.addEventListener('contextmenu', (event) => event.preventDefault());
standButton.addEventListener('keydown', (event) => {
  if (event.key !== ' ' && event.key !== 'Enter') return;
  event.preventDefault();
  if (!event.repeat) press();
});
standButton.addEventListener('keyup', (event) => {
  if (event.key === ' ' || event.key === 'Enter') release();
});
// Screen readers and switches send a bare click: treat it as a toggle.
standButton.addEventListener('click', (event) => {
  if (event.detail !== 0) return;
  if (hold.active) release();
  else press();
});

function breatheIn() {
  if (screen === 'sitting' && scenePhase.name === 'seated') breathing.active = true;
}

function breatheOut() {
  if (!breathing.active) return;
  breathing.active = false;
  if (breathing.level < 0.55) return;
  cast.exhale(breathing.level);
  breathing.pulse = breathing.level;
  attention.calm = clamp(attention.calm + 0.28);
  say(reading(), 4.5);
}

picture.addEventListener('pointerdown', (event) => {
  if (event.button !== 0 || screen !== 'sitting') return;
  picture.setPointerCapture(event.pointerId);
  breatheIn();
});
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) picture.addEventListener(type, breatheOut);
picture.addEventListener('contextmenu', (event) => {
  if (screen === 'sitting') event.preventDefault();
});
picture.addEventListener('keydown', (event) => {
  if (event.key !== ' ' || screen !== 'sitting') return;
  event.preventDefault();
  if (!event.repeat) breatheIn();
});
picture.addEventListener('keyup', (event) => {
  if (event.key === ' ') breatheOut();
});

addEventListener('pointermove', (event) => {
  const box = canvas.getBoundingClientRect();
  attention.look = clamp(((event.clientX - box.left) / box.width - 0.5) * 2.4, -1, 1);
  if (attention.x !== null) {
    const travelled = Math.hypot(event.clientX - attention.x, event.clientY - attention.y);
    attention.calm = clamp(attention.calm - travelled / 1500);
  }
  attention.x = event.clientX;
  attention.y = event.clientY;
});

for (const button of document.querySelectorAll('[data-mode]')) button.addEventListener('click', () => begin(button.dataset.mode));
for (const button of soundButtons) {
  button.addEventListener('click', () => {
    setSound(!sound.muted);
    save.set('muted', sound.muted);
  });
}
for (const button of document.querySelectorAll('[data-ledger]')) button.addEventListener('click', openLedger);
pauseButton.addEventListener('click', pause);
find('#skip').addEventListener('click', showEnding);
addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && screen === 'leaving') showEnding();
});
find('#again').addEventListener('click', () => begin(modeName));
find('#lengths').addEventListener('click', goToTitle);
find('#copy').addEventListener('click', copyResult);
if (!('closedBy' in HTMLDialogElement.prototype)) {
  ledger.addEventListener('click', (event) => {
    if (event.target === ledger) ledger.close();
  });
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    hiddenAt = Date.now();
    release();
    breatheOut();
    keep();
    sound.suspend();
    return;
  }
  const gap = hiddenSeconds();
  if (run && gap) {
    run.elapsed += gap;
    if (gap > 20) jump = true;
  }
  if (run && screen === 'sitting' && hiddenAt && Date.now() - hiddenAt > 20000) {
    say(gap ? 'You looked away for a while. You did not get up.' : 'The stone waited for you.', 6);
  }
  hiddenAt = null;
  previousFrame = performance.now();
  if (!sound.muted) sound.resume();
});
addEventListener('pagehide', keep);

// ------------------------------------------------------------------ one moment

function moveSitter(delta, passed, spread) {
  if (!scenePhase.held) scenePhase.seconds += delta;
  const { name, seconds } = scenePhase;

  if (name === 'arriving') {
    const walk = clamp((seconds - 0.7) / 3.1);
    const climb = smooth(3.8, 4.5, seconds);
    const settle = smooth(4.6, 5.6, seconds);
    sitter.present = seconds > 0.7;
    sitter.x = lerp(lerp(-spread - 0.12, -0.27, walk), 0, climb);
    sitter.stepDown = 1 - climb;
    sitter.rise = 1 - settle;
    sitter.stride = walk < 1 ? seconds * 8 : 0;
    if (seconds > 5.7) {
      scenePhase.name = 'seated';
      sitter.stepDown = 0;
      say('Hold down on the picture to take a breath and feel the stone.', 8);
    }
  } else if (name === 'seated') {
    const target = hold.active ? 1 : 0;
    const seconds = MODES[modeName].holdSeconds;
    hold.progress = clamp(hold.progress + (target ? passed / seconds : -passed * 1.8));
    if (current?.blocked && hold.progress > 0.16) {
      hold.progress = 0.16;
      if (hold.active && clock > words.until) say('The cat opens one eye.', 4);
    }
    hold.peak = Math.max(hold.peak, hold.progress);
    sitter.rise = smooth(0, 1, hold.progress) * 0.82;
    if (hold.progress >= 1) standUp();
  } else if (name === 'leaving' && screen === 'leaving') {
    const said = act.beats.findLastIndex((beat) => seconds >= beat);
    words.base = act.lines[said] ?? '';
    if (seconds > act.seconds) showEnding();
  }
}

function follow(before) {
  const next = temptationAt(years);
  if (next !== current) {
    if (current && !jump) say(current.stayed, 8);
    current = next;
    if (next && !jump) words.until = Math.min(words.until, clock + 1.5);
  }
  if (!jump) {
    for (const note of NOTES) if (before < note.at && years >= note.at) say(note.say, 10);
    if (Math.floor(before) < Math.floor(years)) sound.bell();
  }

  if (years >= LENGTH) {
    words.base = FINISH.findLast(({ after }) => finishedFor >= after).say;
  } else {
    words.base = current?.say ?? '';
  }

  if (!hold.active && hold.progress === 0) {
    const mutter = seatedFor < 24 || years >= LENGTH ? MUTTERS[0] : MUTTERS[Math.floor(seatedFor / 17) % MUTTERS.length];
    setText(standLabel, current?.button ?? mutter);
  }
  standButton.classList.toggle('blocked', Boolean(current?.blocked));
  standButton.classList.toggle('tempting', Boolean(current) && !current.blocked);
  setText(seasonLabel, seasonName(years));
}

let picturePixels = 1;
function fitCanvas() {
  const ratio = Math.min(devicePixelRatio || 1, 2);
  const { clientWidth, clientHeight } = canvas;
  const cap = Math.sqrt(Math.min(1, 3.2e6 / Math.max(1, clientWidth * clientHeight * ratio * ratio)));
  const width = Math.max(2, Math.round(clientWidth * ratio * cap * picturePixels));
  const height = Math.max(2, Math.round(clientHeight * ratio * cap * picturePixels));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
}

const inside = printing(LENGTH, 0.5, 0);
const night = printing(LENGTH, 0.95, 0);

/** Lays somewhere else over the hill, like the next sheet in a set of prints. */
function drawPlace(frame, outside, moment) {
  const { context, spread, top, bottom } = frame;
  const seconds = scenePhase.seconds - act.place.from;
  // With reduced motion it is simply there.
  const across = calmMotion.matches ? Number(seconds > 0.4) : smooth(0, 0.95, seconds);
  if (across <= 0) return;
  const edge = lerp(spread + 0.03, -spread, across);
  context.save();
  context.beginPath();
  context.rect(edge, top, spread * 2, bottom - top);
  context.clip();
  context.translate(edge + spread, 0);
  act.place.draw({ context, frame, spread, top, bottom, inside, outside, night, seconds, ...moment });
  context.restore();
  if (across < 1) {
    context.save();
    context.shadowColor = 'rgba(6,14,40,0.6)';
    context.shadowBlur = 30;
    context.fillStyle = '#eef1ec';
    context.fillRect(edge - 0.018, top, 0.018, bottom - top);
    context.restore();
  }
}

let previousFrame = performance.now();
let drawingCost = 8;

function step(now) {
  requestAnimationFrame(step);
  const interval = calmMotion.matches ? 90 : 30;
  if (now - previousFrame < interval) return;
  // Movement is kept smooth, but a slow machine must not make the years longer.
  const passed = Math.min(2, (now - previousFrame) / 1000);
  const delta = Math.min(0.12, passed);
  previousFrame = now;
  clock += passed;

  fitCanvas();
  const frame = frameFor(canvas);

  const before = years;
  if (screen === 'sitting' && run) {
    if (scenePhase.name === 'seated') {
      seatedFor += passed;
      const mode = MODES[modeName];
      run.elapsed = Math.min(run.elapsed + passed * skipSpeed, LENGTH * mode.secondsPerYear);
      years = yearsOf(modeName, run);
      if (mode.realTime && skipping) years = clamp(run.elapsed / mode.secondsPerYear, 0, LENGTH);
      if (years >= LENGTH) {
        finishedFor += passed * skipSpeed;
        if (finishedFor > STILL_AFTER && save.find('still')) say(OTHER_ENDINGS.still.ending, 14);
      }
    } else if (MODES[modeName].realTime) {
      run.startedAt = Date.now();
    }
    follow(before);
    sinceSave += passed;
    if (sinceSave > 5) {
      sinceSave = 0;
      keep();
    }
  }
  moveSitter(delta, passed, frame.spread);

  // Warmth follows time, and leaves much faster than it came.
  const target = screen === 'sitting' ? years / LENGTH : (act?.warmth ?? 0) * (years / LENGTH);
  if (jump) warmth = target;
  else warmth = target < warmth ? Math.max(target, warmth - delta * Math.max(0.09, warmth * 0.42)) : Math.min(target, warmth + Math.max(delta * 0.2, 0));

  breathing.level = clamp(breathing.level + (breathing.active ? passed / 2.2 : -passed / 2));
  breathing.pulse = Math.max(0, breathing.pulse - delta / 3);
  const idleBreath = 0.18 + 0.18 * Math.sin(clock * 1.25);
  sitter.breath = Math.max(idleBreath * (1 - breathing.level), breathing.level * 1.5);
  sitter.look = lerp(sitter.look, attention.look, clamp(delta * 2.2));
  attention.calm = clamp(attention.calm + delta / 26);

  const stageAt = (seconds) => act.stage(seconds, { spread: frame.spread, top: frame.top });
  const staged = act ? { ...stageAt(scenePhase.seconds), you: eased((seconds) => stageAt(seconds).you, scenePhase.seconds) } : null;
  const performer = staged ? { ...sitter, present: true, look: 0, stepDown: 1, ...staged.you } : sitter;

  const season = seasonOf(years);
  const rain = staged?.rain === undefined ? rainAt(years) : Math.min(staged.rain, rainAt(years));
  const gloom = Math.max(rain, season.snowfall * 0.35);
  let hour = timeOfDay(years);
  if (screen === 'sitting' && MODES[modeName].realTime && !skipping) {
    const today = new Date();
    hour = (today.getHours() + today.getMinutes() / 60) / 24;
  }
  if (staged?.hour) hour = lerp(hour, Math.max(hour, staged.hour[0]), staged.hour[1]);
  const colours = printing(warmth * LENGTH, hour, gloom);
  const finished = years >= LENGTH;

  const event = cast.update({
    years, spread: frame.spread, delta, jump, calm: attention.calm, rain,
    sitterPresent: sitter.present && scenePhase.name === 'seated', sitterRise: sitter.rise, finished: finished && scenePhase.seconds > (act?.catAfter ?? Infinity),
  });
  if (event.landed && !save.settings.sparrow) {
    save.set('sparrow', true);
    say('A sparrow has mistaken you for scenery.', 6);
  }
  jump = false;

  const time = calmMotion.matches ? clock * 0.35 : clock;
  const started = performance.now();
  drawScene(
    frame, colours,
    { years, warmth, pulse: breathing.pulse, time, timeOfDay: hour, gloom, season, rain, calmMotion: calmMotion.matches },
    (layer, hooks) => {
      if (layer !== 'over') cast.draw(layer, hooks, { context: frame.context, frame, colours, years, time, sitter: performer, season, warmth, staged });
      if (!act) return;
      const { context, spread } = frame;
      act.draw?.(layer, scenePhase.seconds, { context, colours, staged, spread, time });
      if (layer === 'over' && act.place) drawPlace(frame, colours, { warmth, snowing: season.snowfall, time });
    },
  );
  // Slower machines get a slightly softer picture and keep the same pace.
  drawingCost = lerp(drawingCost, performance.now() - started, 0.04);
  if (drawingCost > 21 && picturePixels > 0.5) {
    picturePixels *= 0.85;
    drawingCost = 12;
  }

  standButton.style.setProperty('--hold', hold.progress.toFixed(3));
  showWords();
  sound.update({
    delta, time: clock, snow: season.snow, rain, dark: colours.dark, summer: season.summer, warmth,
    pulse: breathing.pulse + breathing.level * 0.5, purring: cast.onLap || Boolean(staged?.purring), fireworks: staged ? Boolean(staged.drums) : years > 1.645 && years < 1.73,
  });
}

setSound(sound.muted);
show('title');
if (skipping) window.sitting = { get state() { return { screen, years, warmth, caption: caption.textContent, button: standLabel.textContent, calm: attention.calm, cost: drawingCost, sparrow: cast.sparrow.state, phase: scenePhase.name, seconds: scenePhase.seconds }; }, sound, acts: ACTS, leaveFor, at(seconds, held = true) { Object.assign(scenePhase, { seconds, held }); } };
requestAnimationFrame(step);
