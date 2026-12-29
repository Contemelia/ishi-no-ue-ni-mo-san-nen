// The places people go instead of sitting. They are always in full colour, whatever
// the hill looks like, and the stone can always be seen from them.

import { clamp, hex, lerp, mix, smooth } from './palette.js';
import { drawFireworks, drawSky, drawStars, stoneOutline } from './scene.js';
import { drawLantern, drawPerson, drawSitter, eased } from './figures.js';

const LINE = hex('#16203c');
const PAPER = hex('#f5f1e6');
const FLOOR = -0.045;
const STAND = 0.085;

const between = (seconds, start, end, ease = 0.4) => smooth(start, start + ease, seconds) * (1 - smooth(end - ease, end, seconds));

function box(context, x, y, width, height, fill, stroke, line = 0.0026) {
  context.beginPath();
  context.rect(x, y, width, height);
  if (fill) {
    context.fillStyle = fill;
    context.fill();
  }
  if (stroke) {
    context.strokeStyle = stroke;
    context.lineWidth = line;
    context.stroke();
  }
}

function outline(context, colour, width, build) {
  context.beginPath();
  build(context);
  context.strokeStyle = colour;
  context.lineWidth = width;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.stroke();
}

/** The hill and the stone, small, going cold without you. */
function distantStone(context, outside, x, y, scale, warmth) {
  context.save();
  context.translate(x, y);
  context.scale(scale, scale);
  context.fillStyle = outside.ink(hex('#7d8f86'), 'hill');
  context.beginPath();
  context.moveTo(-1.6, 0.42);
  context.quadraticCurveTo(0, -0.37, 1.6, 0.42);
  context.lineTo(1.6, 3);
  context.lineTo(-1.6, 3);
  context.closePath();
  context.fill();
  stoneOutline(context);
  context.fillStyle = outside.ink(hex('#938e8c'), 'stone');
  context.fill();
  if (warmth > 0.01) {
    const ember = context.createRadialGradient(0, -0.06, 0.01, 0, -0.06, 0.22);
    ember.addColorStop(0, `rgba(255,176,90,${clamp(warmth * 1.6)})`);
    ember.addColorStop(1, 'rgba(230,110,50,0)');
    context.fillStyle = ember;
    context.fill();
  }
  context.strokeStyle = outside.ink(LINE, 'stone');
  context.lineWidth = 0.014;
  stoneOutline(context);
  context.stroke();
  context.restore();
}

function drawWindow(kit, x, y, width, height) {
  const { context, inside, outside, warmth, snowing, time } = kit;
  context.save();
  context.beginPath();
  context.rect(x, y, width, height);
  context.clip();
  const sky = context.createLinearGradient(0, y, 0, y + height);
  sky.addColorStop(0, outside.glow(outside.sky.top, 'sky'));
  sky.addColorStop(1, outside.glow(outside.sky.low, 'sky'));
  context.fillStyle = sky;
  context.fillRect(x, y, width, height);
  distantStone(context, outside, x + width / 2, y + height * 0.72, width * 1.15, warmth);
  if (snowing > 0.05) {
    context.fillStyle = outside.pale(hex('#ffffff'), 'sky', snowing);
    context.beginPath();
    for (let flake = 0; flake < 16; flake += 1) {
      const across = x + ((flake * 0.618) % 1) * width;
      const down = y + ((flake * 0.37 + time * 0.09) % 1) * height;
      context.moveTo(across + 0.0024, down);
      context.arc(across, down, 0.0024, 0, 7);
    }
    context.fill();
  }
  context.restore();
  const wood = inside.ink(hex('#5b3d2b'), 'figure');
  box(context, x, y, width, height, null, inside.ink(LINE, 'figure'), 0.017);
  box(context, x, y, width, height, null, wood, 0.012);
  outline(context, wood, 0.006, (pen) => {
    pen.moveTo(x + width / 2, y);
    pen.lineTo(x + width / 2, y + height);
  });
}

/** A plain wooden room: wall, posts, floor. */
function drawShell(kit, { wall, floor, planks = true }) {
  const { context, spread, top, bottom, inside } = kit;
  const plaster = context.createLinearGradient(0, top, 0, FLOOR);
  plaster.addColorStop(0, inside.ink(mix(hex(wall), hex('#3a2a30'), 0.42), 'figure'));
  plaster.addColorStop(0.55, inside.ink(hex(wall), 'figure'));
  plaster.addColorStop(1, inside.ink(mix(hex(wall), PAPER, 0.18), 'figure'));
  context.fillStyle = plaster;
  context.fillRect(-spread, top, spread * 2, FLOOR - top);

  const boards = context.createLinearGradient(0, FLOOR, 0, bottom);
  boards.addColorStop(0, inside.ink(mix(hex(floor), hex('#2a1c1c'), 0.22), 'figure'));
  boards.addColorStop(1, inside.ink(hex(floor), 'figure'));
  context.fillStyle = boards;
  context.fillRect(-spread, FLOOR, spread * 2, bottom - FLOOR);
  outline(context, inside.ink(LINE, 'figure', 0.4), 0.0018, (pen) => {
    if (planks) {
      for (let column = -14; column <= 14; column += 1) {
        pen.moveTo(column * 0.085, FLOOR);
        pen.lineTo(column * 0.17, bottom);
      }
    } else {
      for (const row of [0.02, 0.105, 0.21]) {
        pen.moveTo(-spread, row);
        pen.lineTo(spread, row);
      }
    }
  });

  const wood = inside.ink(hex('#6a4a35'), 'figure');
  const edge = inside.ink(LINE, 'figure');
  box(context, -spread - 0.02, -0.545, spread * 2 + 0.04, 0.03, wood, edge);
  for (const post of [-1.35, -0.9, -0.462, 0.462, 0.9, 1.35]) box(context, post - 0.014, top - 0.02, 0.028, FLOOR - top + 0.02, wood, edge);
  box(context, -spread - 0.02, FLOOR - 0.012, spread * 2 + 0.04, 0.016, wood, edge);
}

function lamplight(kit, x, y, reach, strength) {
  const { context } = kit;
  const light = context.createRadialGradient(x, y, 0.01, x, y, reach);
  light.addColorStop(0, `rgba(255,170,80,${strength})`);
  light.addColorStop(1, 'rgba(255,140,60,0)');
  context.save();
  context.globalCompositeOperation = 'lighter';
  context.fillStyle = light;
  context.fillRect(x - reach, y - reach, reach * 2, reach * 2);
  context.restore();
}

function dusk(kit, strength) {
  const { context, spread, top, bottom } = kit;
  context.fillStyle = `rgba(22,24,66,${strength})`;
  context.fillRect(-spread, top, spread * 2, bottom - top);
}

// ---------------------------------------------------------------- home, for the coat

function drawHangingCoat(kit, x, y) {
  const { context, inside } = kit;
  const cloth = inside.ink(hex('#5d7f63'), 'figure');
  const edge = inside.ink(LINE, 'figure');
  context.beginPath();
  context.moveTo(x - 0.02, y);
  context.quadraticCurveTo(x - 0.075, y + 0.008, x - 0.105, y + 0.115);
  context.lineTo(x - 0.066, y + 0.125);
  context.lineTo(x - 0.068, y + 0.175);
  context.quadraticCurveTo(x, y + 0.19, x + 0.068, y + 0.175);
  context.lineTo(x + 0.066, y + 0.125);
  context.lineTo(x + 0.105, y + 0.115);
  context.quadraticCurveTo(x + 0.075, y + 0.008, x + 0.02, y);
  context.closePath();
  context.fillStyle = cloth;
  context.fill();
  context.strokeStyle = edge;
  context.lineWidth = 0.0026;
  context.stroke();
  outline(context, inside.ink(LINE, 'figure', 0.45), 0.0018, (pen) => {
    for (const row of [0.06, 0.1, 0.14]) {
      pen.moveTo(x - 0.062, y + row);
      pen.quadraticCurveTo(x, y + row + 0.012, x + 0.062, y + row);
    }
    pen.moveTo(x, y + 0.01);
    pen.lineTo(x, y + 0.18);
  });
  context.fillStyle = inside.ink(PAPER, 'figure');
  context.beginPath();
  for (const spot of [-0.024, -0.008, 0.008, 0.024]) {
    context.moveTo(x + spot + 0.012, y + 0.006);
    context.arc(x + spot, y + 0.006, 0.012, 0, 7);
  }
  context.fill();
}

const HOOK = 0.02;
const CHEST = -0.28;

export function atHome(seconds) {
  const walkIn = clamp(seconds / 1.5);
  const walkOver = smooth(3.1, 3.9, seconds);
  const back = smooth(7.2, 8, seconds);
  const you = { x: lerp(lerp(lerp(-0.4, HOOK, walkIn), CHEST + 0.12, walkOver), -0.03, back), y: STAND, rise: 1, look: 0, arms: {}, stride: 0 };
  if (walkIn < 1 || (walkOver > 0 && walkOver < 1) || (back > 0 && back < 1)) you.stride = seconds * 8;
  const taking = between(seconds, 1.6, 2.9, 0.4);
  if (taking > 0) you.arms = { left: [lerp(-0.078, -0.05, taking), lerp(-0.124, -0.41, taking)], right: [lerp(0.078, 0.05, taking), lerp(-0.124, -0.41, taking)] };
  const searching = between(seconds, 4, 7.1, 0.5);
  if (searching > 0) {
    you.rise = lerp(1, 0.42, searching);
    you.look = -1;
    you.arms = { left: [-0.12, -0.12 + Math.sin(seconds * 9) * 0.02], right: [-0.05, -0.11 - Math.sin(seconds * 9) * 0.02] };
  }
  const found = between(seconds, 7.4, 9.1, 0.4);
  if (found > 0) you.arms = { left: [-0.1, lerp(-0.124, -0.37, found)], right: [0.1, lerp(-0.124, -0.37, found)] };
  if (seconds > 9) you.look = 1;
  you.coat = seconds > 2.7;
  you.mittens = seconds > 7 ? [-1, 1] : seconds > 3.3 ? [1] : [];
  return you;
}

export function drawHome(kit) {
  const { context, inside, seconds, time } = kit;
  drawShell(kit, { wall: '#d9c59b', floor: '#b48a5a' });
  drawWindow(kit, 0.17, -0.44, 0.22, 0.2);
  const edge = inside.ink(LINE, 'figure');
  const hook = HOOK;
  box(context, hook - 0.12, -0.462, 0.24, 0.018, inside.ink(hex('#7a573d'), 'figure'), edge);
  outline(context, edge, 0.005, (pen) => {
    for (const peg of [-0.08, 0, 0.08]) {
      pen.moveTo(hook + peg, -0.45);
      pen.lineTo(hook + peg, -0.436);
    }
  });
  if (!atHome(seconds).coat) drawHangingCoat(kit, hook, -0.44);

  // The chest where the other glove is.
  const chest = CHEST;
  box(context, chest - 0.1, -0.065, 0.2, 0.115, inside.ink(hex('#8a5c3c'), 'figure'), edge);
  outline(context, inside.ink(LINE, 'figure', 0.7), 0.0022, (pen) => {
    pen.moveTo(chest - 0.1, -0.03);
    pen.lineTo(chest + 0.1, -0.03);
    pen.rect(chest - 0.012, -0.04, 0.024, 0.02);
  });
  const opened = seconds > 3.8;
  if (opened) {
    context.save();
    context.translate(chest - 0.1, -0.065);
    context.rotate(-1.15);
    box(context, 0, -0.018, 0.2, 0.018, inside.ink(hex('#9b6b47'), 'figure'), edge);
    context.restore();
  } else box(context, chest - 0.106, -0.085, 0.212, 0.022, inside.ink(hex('#9b6b47'), 'figure'), edge);

  // Things that are not a glove.
  const thrown = [[4.4, '#c9d4dc', 0.13], [4.95, '#7f9fb4', -0.1], [5.5, '#d8a0a0', 0.19], [6.05, '#e6dcc0', 0.05]];
  for (const [start, colour, reach] of thrown) {
    const flight = clamp((seconds - start) / 0.9);
    if (flight <= 0) continue;
    const x = chest + 0.02 + reach * flight;
    const y = lerp(-0.08, 0.12 + Math.abs(reach) * 0.2, flight) - Math.sin(flight * Math.PI) * 0.26;
    context.save();
    context.translate(x, y);
    context.rotate(flight * (reach > 0 ? 5 : -5));
    context.beginPath();
    context.moveTo(-0.013, -0.024);
    context.lineTo(0.009, -0.024);
    context.lineTo(0.009, 0.004);
    context.quadraticCurveTo(0.03, 0.008, 0.026, 0.02);
    context.lineTo(-0.006, 0.02);
    context.quadraticCurveTo(-0.014, 0.014, -0.013, -0.024);
    context.closePath();
    context.fillStyle = inside.ink(hex(colour), 'figure');
    context.fill();
    context.strokeStyle = edge;
    context.lineWidth = 0.0022;
    context.stroke();
    context.restore();
  }

  drawSitter(context, inside, eased(atHome, seconds));
  dusk(kit, 0.2);
  lamplight(kit, -0.42, -0.36, 0.5, 0.26);
  drawLantern(context, inside, { x: -0.41, y: -0.4, scale: 1.7, sway: Math.sin(time * 0.6) * 0.03 });
}

// ---------------------------------------------------------------- the wrong person, and a cupboard

/** There, no, back where it was. */
function cupboardAt(seconds) {
  const over = smooth(2.2, 4.4, seconds);
  const back = smooth(6.4, 8.8, seconds);
  return {
    place: lerp(-0.1, 0.05, over - back),
    carrying: (seconds > 1.9 && seconds < 4.6) || (seconds > 6.1 && seconds < 9),
    stride: (over > 0 && over < 1) || (back > 0 && back < 1) ? seconds * 7 : 0,
  };
}

export function withCupboard(seconds) {
  const { place, carrying, stride } = cupboardAt(seconds);
  const you = { x: place + 0.178, y: STAND, rise: 1, look: -1, stride, arms: {} };
  if (carrying) you.arms = { left: [-0.076, -0.2], right: [-0.05, -0.13] };
  else if (seconds > 9.4) {
    const wipe = between(seconds, 9.4, 11.4, 0.4);
    you.arms = { right: [lerp(0.078, 0.045, wipe), lerp(-0.124, -0.3, wipe)] };
    you.look = seconds > 10.6 ? 1 : 0;
  }
  return you;
}

export function drawCupboardRoom(kit) {
  const { context, inside, seconds, time } = kit;
  drawShell(kit, { wall: '#cfd3c0', floor: '#c7ae74', planks: false });
  drawWindow(kit, 0.19, -0.46, 0.2, 0.18);
  const edge = inside.ink(LINE, 'figure');

  const { place, carrying, stride } = cupboardAt(seconds);
  const lifted = carrying ? 0.018 + Math.abs(Math.sin(seconds * 7)) * 0.004 : 0;

  const wide = 0.2;
  const tall = 0.29;
  const base = STAND - 0.008 - lifted;
  context.save();
  context.translate(place, base);
  context.rotate(carrying ? Math.sin(seconds * 3.5) * 0.025 : 0);
  box(context, -wide / 2, -tall, wide, tall, inside.ink(hex('#7c4f33'), 'figure'), edge, 0.0034);
  const iron = inside.ink(hex('#2b2430'), 'figure');
  for (let row = 0; row < 4; row += 1) {
    const y = -tall + 0.012 + row * 0.068;
    for (const column of row === 1 ? [0] : [-1, 1]) {
      const width = row === 1 ? wide - 0.024 : wide / 2 - 0.016;
      const x = row === 1 ? -wide / 2 + 0.012 : column < 0 ? -wide / 2 + 0.012 : 0.004;
      box(context, x, y, width, 0.056, inside.ink(hex('#94623f'), 'figure'), inside.ink(LINE, 'figure', 0.8), 0.002);
      outline(context, iron, 0.0045, (pen) => {
        pen.moveTo(x + width / 2 - 0.013, y + 0.026);
        pen.quadraticCurveTo(x + width / 2, y + 0.038, x + width / 2 + 0.013, y + 0.026);
      });
    }
  }
  context.fillStyle = iron;
  for (const [x, y] of [[-1, -1], [1, -1], [-1, 0], [1, 0]]) context.fillRect(x * (wide / 2 - 0.009) - 0.009, y ? -tall : -0.018, 0.018, 0.018);
  context.restore();

  const unsure = between(seconds, 4.7, 6.1, 0.3);
  drawPerson(context, inside, {
    x: place - 0.17, y: STAND, height: 0.31, robe: hex('#8a5a4a'), sash: hex('#ead9a8'), hair: 'bun', facing: 1, stride, time,
    wave: unsure, holds: unsure > 0 ? null : () => {},
  });
  drawSitter(context, inside, eased(withCupboard, seconds));
}

// ---------------------------------------------------------------- soup

export function drawSoup(kit) {
  const { context, inside, seconds, time, top } = kit;
  drawShell(kit, { wall: '#c79a68', floor: '#9b6d45' });
  drawWindow(kit, 0.15, -0.46, 0.24, 0.2);
  const edge = inside.ink(LINE, 'figure');

  // The hearth.
  const iron = inside.ink(hex('#2e2830'), 'figure');
  context.beginPath();
  context.moveTo(-0.12, 0.07);
  context.lineTo(0.12, 0.07);
  context.lineTo(0.155, 0.15);
  context.lineTo(-0.155, 0.15);
  context.closePath();
  context.fillStyle = inside.ink(hex('#4b3a38'), 'figure');
  context.fill();
  context.strokeStyle = edge;
  context.lineWidth = 0.009;
  context.stroke();
  for (let flame = 0; flame < 5; flame += 1) {
    const x = -0.034 + flame * 0.017;
    const high = 0.045 + 0.018 * Math.sin(time * 7 + flame * 1.9);
    context.fillStyle = flame % 2 ? '#ffd27a' : '#f28a3c';
    context.beginPath();
    context.moveTo(x - 0.013, 0.112);
    context.quadraticCurveTo(x - 0.012, 0.112 - high * 0.6, x + Math.sin(time * 5 + flame) * 0.004, 0.112 - high);
    context.quadraticCurveTo(x + 0.013, 0.112 - high * 0.5, x + 0.013, 0.112);
    context.fill();
  }
  outline(context, iron, 0.006, (pen) => {
    pen.moveTo(0, top);
    pen.lineTo(0, -0.09);
    pen.moveTo(-0.05, -0.04);
    pen.quadraticCurveTo(0, -0.13, 0.05, -0.04);
  });
  context.fillStyle = iron;
  context.beginPath();
  context.moveTo(-0.062, -0.045);
  context.bezierCurveTo(-0.075, 0.035, -0.04, 0.05, 0, 0.05);
  context.bezierCurveTo(0.04, 0.05, 0.075, 0.035, 0.062, -0.045);
  context.closePath();
  context.fill();
  context.strokeStyle = edge;
  context.lineWidth = 0.0026;
  context.stroke();
  context.fillStyle = inside.ink(hex('#e2b86a'), 'figure');
  context.beginPath();
  context.ellipse(0, -0.045, 0.06, 0.01, 0, 0, 7);
  context.fill();
  outline(context, 'rgba(255,244,224,0.5)', 0.006, (pen) => {
    for (const side of [-0.024, 0.004, 0.028]) {
      const drift = Math.sin(time * 1.3 + side * 90) * 0.014;
      pen.moveTo(side, -0.06);
      pen.bezierCurveTo(side + drift, -0.1, side - drift, -0.14, side + drift, -0.19);
    }
  });

  // One bowl, a refill, and then the second.
  const refill = between(seconds, 5.1, 6.7, 0.4);
  drawPerson(context, inside, {
    x: -0.245, y: 0.1, height: 0.31, robe: hex('#7d6248'), sash: hex('#dcc48e'), hair: 'bun', facing: 1, seated: true, time,
    holds: (x, y) => outline(context, iron, 0.018, (pen) => {
      const dip = Math.sin(seconds * 2.2) * 0.03;
      pen.moveTo(x, y);
      pen.lineTo(x + 0.22, y + 0.03 + dip);
      pen.moveTo(x + 0.22, y + 0.03 + dip);
      pen.lineTo(x + 0.225, y + 0.08 + dip);
    }),
  });

  const first = Math.max(between(seconds, 1.4, 2.7, 0.35), between(seconds, 3.2, 4.7, 0.35));
  const second = between(seconds, 7, 8.2, 0.35);
  const paused = smooth(8.7, 9.2, seconds) * 0.55;
  const sip = Math.max(first, second, paused);
  const bowl = [lerp(0, -0.12, refill), lerp(lerp(-0.066, -0.165, sip), -0.1, refill)];
  const you = {
    x: 0.262, y: 0.108, rise: 0, tilt: Math.max(first, second) * 0.13,
    look: seconds > 9 ? 1 : seconds > 5 && seconds < 6.7 ? -1 : -0.3,
    breath: 0.3 + 0.3 * Math.sin(seconds * 1.4),
    shawl: 0, arms: { left: [bowl[0] - 0.021, bowl[1] + 0.004], right: [bowl[0] + 0.021, bowl[1] + 0.004] },
  };
  drawSitter(context, inside, you);
  context.save();
  context.translate(you.x + bowl[0], you.y + bowl[1]);
  context.rotate(-Math.max(first, second) * 0.35);
  context.beginPath();
  context.moveTo(-0.026, -0.018);
  context.bezierCurveTo(-0.024, 0.006, -0.012, 0.012, -0.009, 0.012);
  context.lineTo(0.009, 0.012);
  context.bezierCurveTo(0.012, 0.012, 0.024, 0.006, 0.026, -0.018);
  context.closePath();
  context.fillStyle = inside.ink(hex('#3b5d6b'), 'figure');
  context.fill();
  context.strokeStyle = edge;
  context.lineWidth = 0.0024;
  context.stroke();
  context.restore();
  if (sip < 0.8) {
    outline(context, 'rgba(255,248,232,0.55)', 0.003, (pen) => {
      for (const side of [-0.008, 0.008]) {
        const drift = Math.sin(time * 1.7 + side * 300) * 0.006;
        pen.moveTo(you.x + bowl[0] + side, you.y + bowl[1] - 0.024);
        pen.quadraticCurveTo(you.x + bowl[0] + side + drift, you.y + bowl[1] - 0.04, you.x + bowl[0] + side - drift, you.y + bowl[1] - 0.056);
      }
    });
  }
  dusk(kit, 0.3);
  lamplight(kit, 0, 0.06, 0.62, 0.5 + 0.05 * Math.sin(time * 6));
}

// ---------------------------------------------------------------- the meeting

const CHAIR = 0.36;

export function inTheMeeting(seconds) {
  const creep = smooth(3.8, 5, seconds) * (1 - smooth(8.2, 9.2, seconds));
  const lower = between(seconds, 5.1, 7.9, 1.1);
  const you = {
    x: lerp(0.205, CHAIR - 0.012, creep), y: STAND + 0.02, rise: 1 - lower * 0.5, rosette: true,
    look: lower > 0.2 ? -1 : creep > 0.1 && creep < 0.9 ? 1 : -0.6, stride: creep > 0.02 && creep < 0.98 ? seconds * 7 : 0, arms: {},
  };
  if (seconds > 9.6) you.arms = { left: [0.02, -0.17], right: [-0.02, -0.158] };
  return you;
}

export function drawOffice(kit) {
  const { context, inside, seconds, time } = kit;
  drawShell(kit, { wall: '#b9c4c6', floor: '#8c7a6c' });
  drawWindow(kit, 0.17, -0.47, 0.22, 0.19);
  const edge = inside.ink(LINE, 'figure');

  // A chart, going up.
  outline(context, inside.ink(hex('#6a4a35'), 'figure'), 0.009, (pen) => {
    pen.moveTo(-0.385, -0.42);
    pen.lineTo(-0.42, 0.075);
    pen.moveTo(-0.265, -0.42);
    pen.lineTo(-0.232, 0.075);
  });
  box(context, -0.42, -0.42, 0.19, 0.25, inside.ink(PAPER, 'figure'), edge, 0.003);
  context.fillStyle = edge;
  context.font = "600 0.052px 'Yu Mincho','Hiragino Mincho ProN','Noto Serif JP',serif";
  context.textAlign = 'center';
  context.save();
  context.translate(-0.325, -0.36);
  context.scale(0.001, 0.001);
  context.font = "600 52px 'Yu Mincho','Hiragino Mincho ProN','Noto Serif JP',serif";
  context.fillText('着席', 0, 12);
  context.restore();
  outline(context, inside.ink(LINE, 'figure', 0.8), 0.0024, (pen) => {
    pen.moveTo(-0.4, -0.32);
    pen.lineTo(-0.4, -0.19);
    pen.lineTo(-0.25, -0.19);
  });
  outline(context, inside.ink(hex('#2f8f86'), 'figure'), 0.006, (pen) => {
    const shown = smooth(0.6, 3, seconds);
    const marks = [[-0.395, -0.2], [-0.365, -0.215], [-0.335, -0.212], [-0.305, -0.25], [-0.28, -0.262], [-0.258, -0.312]];
    pen.moveTo(...marks[0]);
    for (let index = 1; index < marks.length; index += 1) if (shown >= index / marks.length) pen.lineTo(...marks[index]);
  });

  // The only chair. Nobody uses it.
  const chair = CHAIR;
  const seat = -0.022;
  outline(context, edge, 0.0135, (pen) => {
    pen.moveTo(chair + 0.045, STAND);
    pen.lineTo(chair + 0.05, seat - 0.13);
    pen.moveTo(chair - 0.045, STAND);
    pen.lineTo(chair - 0.043, seat);
    pen.lineTo(chair + 0.047, seat);
  });
  outline(context, inside.ink(hex('#a5714a'), 'figure'), 0.0085, (pen) => {
    pen.moveTo(chair + 0.045, STAND);
    pen.lineTo(chair + 0.05, seat - 0.13);
    pen.moveTo(chair - 0.045, STAND);
    pen.lineTo(chair - 0.043, seat);
    pen.lineTo(chair + 0.047, seat);
  });

  // Everybody notices.
  const staring = seconds > 6 && seconds < 9.4;
  const people = [
    { x: -0.035, y: 0.055, robe: '#4a5268', sash: '#b9a14e', hair: 'bob', height: 0.29 },
    { x: 0.075, y: 0.062, robe: '#5a4a4e', sash: '#7fa3a8', hair: 'short', height: 0.31 },
  ];
  for (const { x, y, robe, sash, hair, height } of people) {
    drawPerson(context, inside, { x, y, height, robe: hex(robe), sash: hex(sash), hair, suit: true, facing: staring ? 1 : -1, time });
  }
  drawPerson(context, inside, {
    x: -0.15, y: STAND, height: 0.315, robe: hex('#3c4152'), sash: hex('#c8963e'), hair: 'short', suit: true, facing: staring ? 1 : -1, time,
    holds: staring ? null : (x, y) => outline(context, inside.ink(hex('#6a4a35'), 'figure'), 0.012, (pen) => {
      pen.moveTo(x, y);
      pen.lineTo(x + 0.14, y - 0.24 + Math.sin(seconds * 3) * 0.03);
    }),
  });
  drawSitter(context, inside, eased(inTheMeeting, seconds));
}

// ---------------------------------------------------------------- the summer festival

export function drawFestival(kit) {
  const { context, frame, inside, outside, night, seconds, time, spread, bottom, warmth } = kit;
  drawSky(frame, night);
  drawStars(frame, night, time);
  context.save();
  context.beginPath();
  context.rect(-spread, frame.top, spread * 2, -0.04 - frame.top);
  context.clip();
  distantStone(context, outside, -0.29, -0.245, 0.26, warmth);
  drawFireworks(frame, night, 1, time * 1.15);
  context.restore();

  const earth = context.createLinearGradient(0, -0.05, 0, bottom);
  earth.addColorStop(0, night.ink(hex('#a07a58'), 'hill'));
  earth.addColorStop(1, night.ink(hex('#6d5048'), 'hill'));
  context.fillStyle = earth;
  context.fillRect(-spread, -0.05, spread * 2, bottom + 0.06);
  const edge = inside.ink(LINE, 'figure');

  // The drum tower.
  const beat = seconds * 1.55;
  const wood = inside.ink(hex('#7a573d'), 'figure');
  outline(context, edge, 0.017, (pen) => {
    for (const side of [-1, 1]) {
      pen.moveTo(side * 0.115, 0.045);
      pen.lineTo(side * 0.09, -0.4);
    }
  });
  outline(context, wood, 0.012, (pen) => {
    for (const side of [-1, 1]) {
      pen.moveTo(side * 0.115, 0.045);
      pen.lineTo(side * 0.09, -0.4);
    }
    pen.moveTo(-0.108, -0.06);
    pen.lineTo(0.096, -0.19);
    pen.moveTo(0.108, -0.06);
    pen.lineTo(-0.096, -0.19);
  });
  const hit = Math.abs(Math.sin(beat * Math.PI));
  drawPerson(context, inside, { x: -0.028, y: -0.205, height: 0.17, robe: hex('#3d6f73'), sash: hex('#efe3c4'), hair: 'short', facing: 1, time: 0, wave: hit });
  context.fillStyle = inside.ink(hex('#8a4b36'), 'figure');
  context.beginPath();
  context.ellipse(0.045, -0.265, 0.034, 0.038, 0, 0, 7);
  context.fill();
  context.strokeStyle = edge;
  context.lineWidth = 0.0026;
  context.stroke();
  context.fillStyle = inside.ink(PAPER, 'figure');
  context.beginPath();
  context.ellipse(0.036, -0.265, 0.022, 0.031, 0, 0, 7);
  context.fill();
  context.stroke();
  for (let stripe = 0; stripe < 10; stripe += 1) {
    box(context, -0.115 + stripe * 0.023, -0.222, 0.023, 0.05, inside.ink(stripe % 2 ? PAPER : hex('#2f7f8a'), 'figure'), null);
  }
  box(context, -0.115, -0.222, 0.23, 0.05, null, edge);
  context.beginPath();
  context.moveTo(-0.135, -0.4);
  context.lineTo(0, -0.47);
  context.lineTo(0.135, -0.4);
  context.closePath();
  context.fillStyle = inside.ink(hex('#4d5d72'), 'figure');
  context.fill();
  context.stroke();

  for (const side of [-1, 1]) {
    const end = [side * (spread + 0.05), -0.5];
    const sag = (part) => [lerp(side * 0.12, end[0], part), lerp(-0.41, end[1], part) + Math.sin(part * Math.PI) * 0.09];
    outline(context, edge, 0.002, (pen) => {
      pen.moveTo(...sag(0));
      for (let part = 1; part <= 12; part += 1) pen.lineTo(...sag(part / 12));
    });
    const count = Math.max(3, Math.round(spread / 0.13));
    for (let part = 1; part <= count; part += 1) {
      const [x, y] = sag(part / (count + 0.5));
      drawLantern(context, inside, { x, y, scale: 1.35, sway: Math.sin(time * 0.9 + part) * 0.08 });
    }
  }

  // Everybody knows the steps.
  const step = Math.floor(beat) % 4;
  const ease = smooth(0, 0.45, beat % 1);
  const pose = (index) => [[0, 1], [1, 0], [1, 1], [0, 0]][index % 4];
  const [leftNow, rightNow] = pose(step);
  const [leftWas, rightWas] = pose(step + 3);
  const shuffle = Math.sin(beat * Math.PI * 0.5) * 0.014;
  const dancers = [
    [-0.36, '#6a4a72', '#e6c069', 'bun', 0.29], [-0.215, '#3f5f8f', '#efe3c4', 'short', 0.31],
    [0.215, '#8a4f63', '#f0dcae', 'bun', 0.3], [0.36, '#4d7a6a', '#e9ddc0', 'bob', 0.28],
    [-0.56, '#7d6248', '#dcc48e', 'short', 0.3], [0.56, '#5a5f86', '#e6c069', 'bun', 0.29],
    [-0.76, '#4d7a6a', '#e9ddc0', 'bob', 0.29], [0.76, '#8a5a4a', '#ead9a8', 'short', 0.31],
  ];
  for (const [x, robe, sash, hair, height] of dancers) {
    if (Math.abs(x) > spread + 0.1) continue;
    drawPerson(context, inside, {
      x: x + shuffle, y: 0.075, height, robe: hex(robe), sash: hex(sash), hair, facing: 1, time: 0,
      raise: lerp(leftWas, leftNow, ease), wave: lerp(rightWas, rightNow, ease),
    });
  }

  // One person does not.
  const eating = smooth(6.6, 7.2, seconds);
  const wild = seconds * 5.1;
  const bite = eating * (0.5 + 0.5 * Math.sin(seconds * 2.4));
  const you = {
    x: Math.sin(seconds * 2.3) * 0.035 * (1 - eating * 0.6), y: 0.145, rise: 1 - Math.max(0, Math.sin(wild * 0.8)) * 0.35 * (1 - eating),
    turn: Math.sin(wild) * 0.1 * (1 - eating * 0.75), look: Math.sin(wild * 0.5), stride: eating < 1 ? wild : 0,
    arms: {
      left: [-0.12 - 0.02 * Math.sin(wild), -0.27 + Math.sin(wild) * 0.11 * (1 - eating * 0.7)],
      right: [lerp(0.12 + 0.02 * Math.cos(wild * 1.3), lerp(0.085, 0.028, bite), eating), lerp(-0.27 + Math.cos(wild * 1.3) * 0.11, lerp(-0.25, -0.272, bite), eating)],
    },
  };
  drawSitter(context, inside, you);
  if (eating > 0.2) {
    context.save();
    context.translate(you.x + you.arms.right[0], you.y + you.arms.right[1]);
    context.rotate(you.turn - 0.35);
    outline(context, edge, 0.0045, (pen) => {
      pen.moveTo(0, 0.02);
      pen.lineTo(0, -0.075);
    });
    const left = 3 - Math.floor(clamp((seconds - 7.6) / 2.6, 0, 2.99));
    ['#f0b6c0', '#f5f1e6', '#8fae5c'].slice(3 - left).forEach((colour, index, all) => {
      context.fillStyle = inside.ink(hex(colour), 'figure');
      context.beginPath();
      context.arc(0, -0.068 + (index + 3 - all.length) * 0.021, 0.0118, 0, 7);
      context.fill();
      context.strokeStyle = edge;
      context.lineWidth = 0.002;
      context.stroke();
    });
    context.restore();
  }
  lamplight(kit, 0, -0.1, 0.8, 0.16);
}
