// The picture. Drawn fresh every frame from the time, the season and the warmth.
// The origin is the foot of the stone; 1 unit is roughly the height of the picture.

import { clamp, during, fraction, hex, lerp, mix, seeded, smooth } from './palette.js';
import { drawHouse, drawLantern } from './figures.js';

const LINE = hex('#16203c');
const PAPER = hex('#f5f3ea');
const SEAT = -0.15;

export const seatHeight = SEAT;

/** Height of the hill's surface at `x` (positive is down). */
export const hillAt = (x) => 0.16 * x * x + 0.006 * Math.sin(x * 9 + 0.6) - 0.004;

/** Weights for everything that depends on the time of year. */
export function seasonOf(years) {
  const year = years % 1;
  const finished = years >= 3;
  const last = years > 2.9;
  return {
    snow: finished ? 0.8 : Math.max(1 - smooth(0.2, 0.275, year), last ? smooth(2.96, 3, years) * 0.8 : smooth(0.965, 1, year)),
    snowfall: finished ? 0.7 : Math.max(1 - smooth(0.13, 0.2, year), last ? smooth(2.955, 2.985, years) : smooth(0.955, 0.99, year)),
    blossom: during(year, 0.285, 0.41, 0.035),
    green: during(year, 0.42, 0.72, 0.05),
    rust: during(year, 0.79, 0.915, 0.04),
    spring: during(year, 0.27, 0.48, 0.03),
    summer: during(year, 0.5, 0.74, 0.03),
    autumn: during(year, 0.77, 0.955, 0.03),
    petals: during(year, 0.34, 0.44, 0.02),
    leaves: during(year, 0.84, 0.95, 0.03),
    fireflies: during(year, 0.63, 0.735, 0.015),
  };
}

export function rainAt(years) {
  return Math.max(during(years, 0.795, 0.885, 0.008), during(years, 1.915, 1.955, 0.008), during(years, 2.503, 2.545, 0.006));
}

// ---------------------------------------------------------------- fixed shapes

const random = seeded(31);
const STARS = Array.from({ length: 90 }, () => [random() * 2 - 1, random(), 0.4 + random() * 0.9, random() * 6]);
const BITS = Array.from({ length: 190 }, () => [random(), random(), random(), random()]);
const TUFTS = Array.from({ length: 170 }, () => [random() * 2 - 1, random(), random(), random()]);
const HOUSES = Array.from({ length: 15 }, (_, index) => ({
  across: 0.44 + 0.56 * fraction(index * 0.618 + 0.12) + (random() - 0.5) * 0.03,
  down: 0.1 + 0.85 * fraction(index * 0.381 + 0.3),
  built: index < 4 ? 0 : 0.3 + (index - 4) * 0.23,
  phase: random(),
})).sort((first, second) => first.down - second.down);

const MIST = [
  [-0.62, -0.5, 0.42, 0.024, 0.004],
  [0.1, -0.565, 0.5, 0.019, 0.006],
  [0.66, -0.41, 0.46, 0.026, 0.005],
  [-0.2, -0.335, 0.36, 0.02, 0.007],
  [0.34, -0.225, 0.62, 0.024, 0.003],
  [-0.78, -0.205, 0.5, 0.022, 0.004],
];

function growTree() {
  const next = seeded(20);
  const build = (depth, length, width, angle) => {
    const branch = { depth, length, width, angle, phase: next() * 6.28, spread: 0.7 + next() * 0.6, children: [] };
    if (depth < 6) {
      const count = depth === 0 ? 3 : next() < 0.3 ? 3 : 2;
      for (let index = 0; index < count; index += 1) {
        const fan = (index - (count - 1) / 2) * (0.62 + next() * 0.34) + (next() - 0.5) * 0.3;
        branch.children.push(build(depth + 1, length * (0.7 + next() * 0.16), width * 0.63, fan));
      }
    }
    return branch;
  };
  return build(0, 0.165, 0.034, 0.12);
}
const TREE = growTree();
export const treeAt = -0.35;
export const treeGrowth = (years) => (years < 0.38 ? 0 : 0.02 + 0.98 * Math.pow(clamp((years - 0.38) / 2.1), 0.75));

let grain = null;
function woodGrain() {
  if (grain) return grain;
  const next = seeded(7);
  grain = document.createElement('canvas');
  grain.width = 1024;
  grain.height = 512;
  const pen = grain.getContext('2d');
  for (let row = 0; row < 512; row += 1) {
    const strength = Math.pow(next(), 3) * 0.3;
    pen.strokeStyle = `rgba(12,24,58,${strength})`;
    pen.lineWidth = 0.5 + next() * 0.7;
    const wave = next() * 6.28;
    const sway = 1 + next() * 2;
    pen.beginPath();
    for (let step = 0; step <= 32; step += 1) {
      const y = row + Math.sin((step / 32) * Math.PI * 2 + wave) * sway + Math.sin((step / 32) * Math.PI * 4) * 1.4;
      if (step) pen.lineTo(step * 32, y);
      else pen.moveTo(0, y);
    }
    pen.stroke();
  }
  const dots = pen.getImageData(0, 0, 1024, 512);
  for (let index = 3; index < dots.data.length; index += 4) {
    dots.data[index] = clamp(dots.data[index] + (next() - 0.5) * 34, 0, 255);
  }
  pen.putImageData(dots, 0, 0);
  return grain;
}

// ---------------------------------------------------------------- the picture

/** Sets up the transform and the measurements that everything else shares. */
export function frameFor(canvas) {
  const { width, height } = canvas;
  const unit = Math.min(height, width * 1.12);
  const horizon = Math.max(height * 0.76, height - unit * 0.27);
  return {
    context: canvas.getContext('2d', { alpha: false }),
    width,
    height,
    unit,
    originX: width * 0.5,
    originY: horizon,
    spread: width / 2 / unit,
    top: -horizon / unit,
    bottom: (height - horizon) / unit,
  };
}

function fillDown(context, from, to, stops) {
  const gradient = context.createLinearGradient(0, from, 0, to);
  for (const [position, colour] of stops) gradient.addColorStop(position, colour);
  context.fillStyle = gradient;
}

export function drawSky(frame, colours) {
  const { context, spread, top } = frame;
  const { sky, glow } = colours;
  fillDown(context, top, -0.1, [
    [0, glow(mix(sky.top, hex('#0b1736'), 0.45), 'sky')],
    [0.13, glow(sky.top, 'sky')],
    [0.56, glow(sky.middle, 'sky')],
    [1, glow(sky.low, 'sky')],
  ]);
  context.fillRect(-spread, top, spread * 2, -top + 0.2);
}

export function drawStars(frame, colours, time) {
  const { context, spread, top } = frame;
  if (colours.dark < 0.15) return;
  for (const [across, down, size, phase] of STARS) {
    const y = top + down * (-top - 0.24);
    const twinkle = 0.65 + 0.35 * Math.sin(time * 0.8 + phase);
    context.fillStyle = colours.glow(PAPER, 'sky', (colours.dark - 0.15) * twinkle * (1 - down * 0.6));
    context.beginPath();
    context.arc(across * spread, y, size * 0.0019, 0, 7);
    context.fill();
  }
}

function drawDisc(frame, colours, timeOfDay, gloom) {
  const { context, spread } = frame;
  const daytime = timeOfDay > 0.24 && timeOfDay < 0.79;
  const passage = daytime ? (timeOfDay - 0.24) / 0.55 : fraction(timeOfDay - 0.79) / 0.45;
  const x = lerp(-0.86, 0.86, passage) * spread;
  const height = Math.sin(passage * Math.PI);
  const y = -0.12 - height * Math.min(0.46, -frame.top - 0.24);
  const radius = daytime ? 0.078 : 0.052;
  // An orange sun would print as a dark one while the sky is still only blue.
  const sun = mix(hex('#ee7b3f'), hex('#fbf3da'), smooth(0.25, 0.8, height));
  const colour = daytime ? mix(PAPER, sun, colours.level.sky) : hex('#f8f4e2');
  const halo = context.createRadialGradient(x, y, radius * 0.9, x, y, radius * 3.4);
  halo.addColorStop(0, colours.glow(colour, 'sky', 0.34 * (1 - gloom)));
  halo.addColorStop(1, colours.glow(colour, 'sky', 0));
  context.fillStyle = halo;
  context.fillRect(x - radius * 4, y - radius * 4, radius * 8, radius * 8);
  context.fillStyle = colours.glow(colour, 'sky', 1 - gloom * 0.8);
  context.beginPath();
  context.arc(x, y, radius, 0, 7);
  context.fill();
}

function drawMist(frame, colours, time) {
  const { context, spread } = frame;
  const tone = mix(colours.sky.low, PAPER, 0.3 * (1 - colours.dark));
  for (const [across, y, length, thickness, speed] of MIST) {
    const reach = spread + length;
    const x = ((((across * spread + time * speed + reach) % (reach * 2)) + reach * 2) % (reach * 2)) - reach;
    const fade = context.createLinearGradient(x - length / 2, 0, x + length / 2, 0);
    fade.addColorStop(0, colours.glow(tone, 'sky', 0));
    fade.addColorStop(0.2, colours.glow(tone, 'sky', 0.5));
    fade.addColorStop(0.8, colours.glow(tone, 'sky', 0.5));
    fade.addColorStop(1, colours.glow(tone, 'sky', 0));
    context.fillStyle = fade;
    context.beginPath();
    context.roundRect(x - length / 2, y, length, thickness, thickness / 2);
    context.roundRect(x - length * 0.22, y + thickness * 1.25, length * 0.62, thickness * 0.8, thickness * 0.4);
    context.fill();
  }
}

const FOOT = -0.105;

function drawMountains(frame, colours, season) {
  const { context, spread } = frame;
  const mist = mix(colours.sky.low, PAPER, 0.15);

  // The great peak, off to the right, above the village.
  const centre = spread * 0.46;
  const height = 0.335;
  const reach = 0.72;
  const slope = (distance) => -height * Math.pow(1 - clamp(Math.abs(distance) / reach), 1.75) * 1.12;
  context.beginPath();
  context.moveTo(centre - reach, FOOT + 0.02);
  for (let step = -24; step <= 24; step += 1) {
    const distance = (step / 24) * reach;
    const y = Math.max(slope(distance), -height) + (Math.abs(distance) < 0.05 ? Math.sin(distance * 160) * 0.003 : 0);
    context.lineTo(centre + distance, FOOT + y);
  }
  context.lineTo(centre + reach, FOOT + 0.02);
  context.closePath();
  fillDown(context, FOOT - height, FOOT, [
    [0, colours.ink(hex('#5a7298'), 'mountain')],
    [0.55, colours.ink(hex('#7c93ac'), 'mountain')],
    [1, colours.glow(mist, 'mountain')],
  ]);
  context.fill();
  context.save();
  context.clip();
  const snowline = FOOT - height * lerp(0.74, 0.42, season.snow);
  context.beginPath();
  context.moveTo(centre - 0.6, FOOT - 0.6);
  for (let step = -30; step <= 30; step += 1) {
    const x = step * 0.0155 + Math.sin(step * 4.1) * 0.005;
    const tongue = Math.pow(Math.abs(Math.sin(step * 1.93 + 0.7)), 1.6) * lerp(0.036, 0.02, season.snow);
    context.lineTo(centre + x, snowline + (step % 2 ? tongue : -0.01) + Math.abs(x) * 0.1);
  }
  context.lineTo(centre + 0.6, FOOT - 0.6);
  context.closePath();
  context.fillStyle = colours.pale(PAPER, 'mountain', 0.95);
  context.fill();
  context.restore();

  // Nearer ranges.
  const ranges = [
    { tone: '#6d86a4', lift: 0.125, wave: [2.1, 5.3, 11], shift: 1.4 },
    { tone: '#4f7285', lift: 0.075, wave: [3.2, 7.1, 15], shift: 4.2 },
  ];
  for (const { tone, lift, wave, shift } of ranges) {
    context.beginPath();
    context.moveTo(-spread - 0.02, FOOT + 0.03);
    for (let step = 0; step <= 60; step += 1) {
      const x = lerp(-spread - 0.02, spread + 0.02, step / 60);
      const rise =
        0.5 + 0.28 * Math.sin(x * wave[0] + shift) + 0.15 * Math.sin(x * wave[1] + shift * 2) + 0.07 * Math.abs(Math.sin(x * wave[2]));
      context.lineTo(x, FOOT - lift * rise);
    }
    context.lineTo(spread + 0.02, FOOT + 0.03);
    context.closePath();
    const body = mix(hex(tone), hex('#dfe5e6'), season.snow * 0.45);
    fillDown(context, FOOT - lift, FOOT + 0.02, [
      [0, colours.ink(mix(body, hex('#a9793f'), season.autumn * 0.3), 'mountain')],
      [1, colours.glow(mist, 'mountain')],
    ]);
    context.fill();
  }
}

function drawValley(frame, colours, season, years, time) {
  const { context, spread, bottom } = frame;
  let field = hex('#a9ab7d');
  field = mix(field, hex('#9db76b'), season.spring);
  field = mix(field, hex('#6f9b57'), season.summer);
  field = mix(field, hex('#d0a452'), season.autumn);
  field = mix(field, hex('#edf0ee'), season.snow * 0.9);
  fillDown(context, FOOT, FOOT + 0.24, [
    [0, colours.pale(mix(field, PAPER, 0.4), 'village', 1, season.snow * 0.8)],
    [1, colours.pale(field, 'village', 1, season.snow * 0.55)],
  ]);
  context.fillRect(-spread, FOOT, spread * 2, bottom - FOOT);

  // Field edges and the river.
  context.strokeStyle = colours.ink(LINE, 'village', 0.22);
  context.lineWidth = 0.0016;
  context.beginPath();
  for (let row = 0; row < 7; row += 1) {
    const y = FOOT + 0.012 + row * row * 0.0052;
    context.moveTo(-spread, y + 0.004);
    context.quadraticCurveTo(0, y - 0.006, spread, y + 0.004);
  }
  for (let column = -9; column <= 9; column += 1) {
    context.moveTo(column * 0.07, FOOT + 0.01);
    context.lineTo(column * 0.17, FOOT + 0.2);
  }
  context.stroke();

  const water = context.createLinearGradient(-spread, 0, spread, 0);
  water.addColorStop(0, colours.glow(mix(colours.sky.low, colours.sky.top, 0.35), 'village'));
  water.addColorStop(1, colours.glow(mix(colours.sky.middle, PAPER, 0.35), 'village'));
  context.fillStyle = water;
  context.beginPath();
  context.moveTo(-spread, FOOT + 0.035);
  context.bezierCurveTo(-spread * 0.4, FOOT + 0.022, spread * 0.1, FOOT + 0.052, spread, FOOT + 0.02);
  context.lineTo(spread, FOOT + 0.033);
  context.bezierCurveTo(spread * 0.1, FOOT + 0.082, -spread * 0.4, FOOT + 0.048, -spread, FOOT + 0.07);
  context.closePath();
  context.fill();

  const evening = colours.dark;
  for (const house of HOUSES) {
    const built = smooth(house.built, house.built + 0.03, years);
    if (built <= 0) continue;
    const x = house.across * spread;
    const y = FOOT + 0.03 + house.down * Math.min(0.13, hillAt(x) - FOOT - 0.05);
    const scale = lerp(0.55, 1, house.down) * built;
    const lit = evening > 0.4 + house.phase * 0.4 ? 1 : 0;
    drawHouse(context, colours, { x, y, scale, lit });
    if (house.phase > 0.55 && season.summer < 0.5) {
      context.strokeStyle = colours.ink(PAPER, 'village', 0.4);
      context.lineWidth = 0.005 * scale;
      context.lineCap = 'round';
      context.beginPath();
      const drift = Math.sin(time * 0.5 + house.phase * 9) * 0.008;
      context.moveTo(x + 0.01, y - 0.068 * scale);
      context.bezierCurveTo(x + 0.012 + drift, y - 0.09, x + 0.026 - drift, y - 0.1, x + 0.034 + drift, y - 0.128);
      context.stroke();
    }
  }
}

const SPARKS = [hex('#ffd27a'), hex('#8fe0d2'), hex('#ffa26b'), hex('#c9d4ff'), hex('#ffe9b8')];

export function drawFireworks(frame, colours, amount, time) {
  if (amount <= 0 || colours.dark < 0.25) return;
  const { context, spread } = frame;
  for (let index = 0; index < 4; index += 1) {
    const clock = time / 3.4 + index * 0.25;
    const turn = Math.floor(clock);
    const life = fraction(clock);
    const x = spread * (0.34 + 0.52 * fraction(turn * 0.618 + index * 0.37));
    const y = -0.4 - 0.16 * fraction(turn * 0.414 + index * 0.21);
    const size = 0.07 + 0.06 * fraction(turn * 0.732 + index * 0.5);
    const colour = SPARKS[(turn * 2 + index) % SPARKS.length];
    context.lineCap = 'round';
    if (life < 0.24) {
      const climb = life / 0.24;
      context.strokeStyle = colours.glow(colour, 'village', 0.55 * amount);
      context.lineWidth = 0.0022;
      context.beginPath();
      context.moveTo(x, lerp(FOOT, y, Math.max(0, climb - 0.16)));
      context.lineTo(x, lerp(FOOT, y, climb));
      context.stroke();
      continue;
    }
    const open = (life - 0.24) / 0.76;
    const reach = size * (1 - Math.pow(1 - Math.min(1, open * 1.5), 3));
    context.strokeStyle = colours.glow(colour, 'village', (1 - smooth(0.45, 1, open)) * 0.95 * amount);
    context.lineWidth = 0.0024;
    context.beginPath();
    for (let spoke = 0; spoke < 22; spoke += 1) {
      const angle = (spoke / 22) * Math.PI * 2;
      const fall = open * open * 0.05;
      const inner = reach * lerp(0.2, 0.72, open);
      context.moveTo(x + Math.cos(angle) * inner, y + Math.sin(angle) * inner + fall * 0.7);
      context.lineTo(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach + fall);
    }
    context.stroke();
  }
}

function drawHill(frame, colours, season, time) {
  const { context, spread, bottom } = frame;
  let grass = hex('#97916a');
  grass = mix(grass, hex('#86ab55'), season.spring);
  grass = mix(grass, hex('#4f8a4c'), season.summer);
  grass = mix(grass, hex('#b9873f'), season.autumn);
  const ground = mix(grass, hex('#f3f4f0'), season.snow);

  context.beginPath();
  context.moveTo(-spread - 0.02, bottom + 0.02);
  for (let step = 0; step <= 48; step += 1) {
    const x = lerp(-spread - 0.02, spread + 0.02, step / 48);
    context.lineTo(x, hillAt(x));
  }
  context.lineTo(spread + 0.02, bottom + 0.02);
  context.closePath();
  fillDown(context, -0.01, bottom, [
    [0, colours.pale(mix(ground, PAPER, 0.16), 'hill', 1, season.snow)],
    [0.35, colours.pale(ground, 'hill', 1, season.snow * 0.8)],
    [1, colours.ink(mix(ground, hex('#24425c'), 0.62), 'hill')],
  ]);
  context.fill();
  context.strokeStyle = colours.ink(LINE, 'hill', 0.75);
  context.lineWidth = 0.0024;
  context.stroke();

  // Grass, in strokes. It bends together.
  context.lineCap = 'round';
  const blade = mix(grass, hex('#1d3a3c'), 0.5);
  const flowers = season.spring > season.autumn ? hex('#fff6dc') : hex('#a8324a');
  const flowering = Math.max(season.spring, season.autumn);
  for (const [across, down, size, phase] of TUFTS) {
    const x = across * spread;
    const y = hillAt(x) + 0.004 + down * down * (bottom - hillAt(x) - 0.01);
    if (Math.abs(x) < 0.24 && y < 0.045) continue;
    const scale = (0.6 + size * 0.7) * lerp(1, 1.7, down);
    const lean = Math.sin(time * 0.9 + x * 5 + phase * 2) * 0.005 + 0.003;
    const reach = 0.017 * scale * lerp(1, 0.45, season.snow);
    context.strokeStyle = colours.ink(blade, 'hill', lerp(0.75, 0.5, season.snow));
    context.lineWidth = 0.0022 * scale;
    context.beginPath();
    for (const fan of [-0.0052, 0, 0.0055]) {
      context.moveTo(x + fan * 0.4 * scale, y);
      context.quadraticCurveTo(x + fan * scale, y - reach * 0.6, x + (fan * 1.6 + lean) * scale, y - reach * (fan ? 0.8 : 1.1));
    }
    context.stroke();
    if (flowering > 0.05 && phase > 0.62) {
      context.fillStyle = colours.ink(flowers, 'hill', flowering);
      context.beginPath();
      context.arc(x + lean * scale, y - reach * 1.2, 0.0036 * scale, 0, 7);
      context.arc(x + 0.009 * scale + lean, y - reach * 0.8, 0.0028 * scale, 0, 7);
      context.fill();
    }
  }
}

/** Draws the tree and returns places to hang things from. */
function drawTree(frame, colours, season, years, time) {
  const growth = treeGrowth(years);
  const hooks = [];
  if (growth <= 0) return hooks;
  const { context } = frame;
  const size = lerp(0.1, 1, growth);
  const reached = 1 + growth * 6.2;
  const tips = [];
  const bark = mix(hex('#6a4a3a'), hex('#39293a'), 0.25);

  const branch = (part, x, y, heading) => {
    const grown = clamp(reached - part.depth);
    if (grown <= 0) return;
    const sway = Math.sin(time * 0.7 + part.phase) * 0.006 * part.depth;
    const angle = lerp(heading + part.angle, 0, 0.1) + sway;
    const length = part.length * size * grown;
    const endX = x + Math.sin(angle) * length;
    const endY = y - Math.cos(angle) * length;
    const bendX = x + Math.sin(angle - 0.18 * part.spread) * length * 0.5;
    const bendY = y - Math.cos(angle - 0.18 * part.spread) * length * 0.5;
    context.lineWidth = Math.max(0.0014, part.width * size * lerp(0.6, 1, grown)) + 0.0032;
    context.strokeStyle = colours.ink(LINE, 'tree');
    context.beginPath();
    context.moveTo(x, y);
    context.quadraticCurveTo(bendX, bendY, endX, endY);
    context.stroke();
    context.lineWidth -= 0.0032;
    context.strokeStyle = colours.ink(bark, 'tree');
    context.stroke();
    if (part.depth === 3) hooks.push([endX, endY]);
    if (part.depth >= 4 || grown < 1 || !part.children.length) tips.push([endX, endY, part.phase, part.depth]);
    for (const child of part.children) branch(child, endX, endY, angle);
  };
  context.lineCap = 'round';
  branch(TREE, treeAt, hillAt(treeAt) + 0.008, 0);

  const clump = (colour, alpha, radius, shiftX, shiftY, keep) => {
    context.fillStyle = colours.ink(colour, 'tree', alpha);
    context.beginPath();
    for (const [x, y, phase] of tips) {
      if (fraction(phase * 7.3) > keep) continue;
      const reach = radius * (0.7 + fraction(phase * 3.1) * 0.6) * lerp(0.42, 1, growth);
      const nudge = Math.sin(time * 0.7 + phase) * 0.003;
      context.moveTo(x + shiftX + nudge + reach, y + shiftY);
      context.arc(x + shiftX + nudge, y + shiftY, reach, 0, 7);
    }
    context.fill();
  };
  if (season.green > 0.01) {
    clump(hex('#2f6248'), season.green, 0.034, 0.003, 0.005, 1);
    clump(hex('#4e8c54'), season.green, 0.026, -0.003, -0.005, 1);
    clump(hex('#86b56a'), season.green * 0.9, 0.013, -0.01, -0.014, 0.7);
  }
  if (season.blossom > 0.01) {
    clump(hex('#d78ba0'), season.blossom, 0.031, 0.003, 0.005, 0.95);
    clump(hex('#f0b6c0'), season.blossom, 0.024, -0.003, -0.004, 1);
    clump(hex('#fff0ec'), season.blossom, 0.011, -0.009, -0.011, 0.75);
  }
  if (season.rust > 0.01) {
    clump(hex('#9c4a2f'), season.rust, 0.031, 0.003, 0.005, 0.85);
    clump(hex('#cf7a35'), season.rust, 0.024, -0.003, -0.004, 0.85);
    clump(hex('#ecb255'), season.rust * 0.9, 0.011, -0.009, -0.012, 0.6);
  }
  if (season.snow > 0.3 && growth > 0.2) {
    context.fillStyle = colours.pale(PAPER, 'tree', season.snow * 0.95);
    context.beginPath();
    for (const [x, y, phase] of tips) {
      if (fraction(phase * 5.7) > 0.6) continue;
      context.moveTo(x + 0.012, y - 0.001);
      context.ellipse(x, y - 0.002, 0.012, 0.0042, 0, 0, 7);
    }
    context.fill();
  }
  return hooks;
}

export function stoneOutline(context) {
  context.beginPath();
  context.moveTo(-0.218, 0.03);
  context.bezierCurveTo(-0.25, 0.02, -0.252, -0.012, -0.24, -0.036);
  context.lineTo(-0.212, -0.092);
  context.bezierCurveTo(-0.2, -0.118, -0.178, -0.126, -0.156, -0.136);
  context.bezierCurveTo(-0.126, -0.152, -0.1, -0.15, -0.066, -0.151);
  context.lineTo(0.092, -0.155);
  context.bezierCurveTo(0.124, -0.155, 0.142, -0.146, 0.158, -0.128);
  context.lineTo(0.206, -0.074);
  context.bezierCurveTo(0.226, -0.05, 0.25, -0.03, 0.252, -0.004);
  context.bezierCurveTo(0.254, 0.018, 0.24, 0.032, 0.216, 0.034);
  context.bezierCurveTo(0.1, 0.048, -0.1, 0.048, -0.218, 0.03);
  context.closePath();
}

function drawStone(frame, colours, { warmth, pulse, moss, season, dark }) {
  const { context } = frame;
  context.save();
  context.fillStyle = colours.ink(LINE, 'hill', 0.28);
  context.beginPath();
  context.ellipse(0.02, 0.034, 0.25, 0.02, 0, 0, 7);
  context.fill();

  stoneOutline(context);
  fillDown(context, -0.155, 0.045, [
    [0, colours.ink(hex('#c3bdb1'), 'stone')],
    [0.4, colours.ink(hex('#938e8c'), 'stone')],
    [1, colours.ink(hex('#55525f'), 'stone')],
  ]);
  context.fill();
  context.save();
  context.clip();

  // Facets.
  context.fillStyle = colours.ink(hex('#d8d2c4'), 'stone', 0.75);
  context.beginPath();
  context.moveTo(-0.22, -0.16);
  context.lineTo(0.17, -0.17);
  context.lineTo(0.12, -0.112);
  context.lineTo(0.03, -0.118);
  context.lineTo(-0.075, -0.106);
  context.lineTo(-0.15, -0.1);
  context.lineTo(-0.214, -0.088);
  context.closePath();
  context.fill();
  context.fillStyle = colours.ink(hex('#837e82'), 'stone', 0.55);
  context.beginPath();
  context.moveTo(-0.075, -0.106);
  context.lineTo(0.03, -0.118);
  context.lineTo(0.052, -0.05);
  context.lineTo(-0.01, 0.06);
  context.lineTo(-0.1, 0.06);
  context.lineTo(-0.112, -0.03);
  context.closePath();
  context.fill();
  context.fillStyle = colours.ink(hex('#6f6a72'), 'stone', 0.6);
  context.beginPath();
  context.moveTo(0.26, -0.13);
  context.lineTo(0.12, -0.112);
  context.lineTo(0.086, -0.02);
  context.lineTo(0.14, 0.06);
  context.lineTo(0.26, 0.05);
  context.closePath();
  context.fill();
  context.fillStyle = colours.ink(hex('#7b767c'), 'stone', 0.5);
  context.beginPath();
  context.moveTo(-0.26, -0.06);
  context.lineTo(-0.214, -0.088);
  context.lineTo(-0.168, -0.036);
  context.lineTo(-0.186, 0.06);
  context.lineTo(-0.27, 0.06);
  context.closePath();
  context.fill();

  // The warmth itself.
  const strength = clamp(Math.pow(warmth, 1.7) * 0.92 + pulse * (0.1 + warmth * 0.3));
  if (strength > 0.003) {
    const ember = context.createRadialGradient(0.0, -0.065, 0.004, 0.0, -0.065, lerp(0.09, 0.26, strength));
    ember.addColorStop(0, `rgba(255,190,104,${0.92 * strength})`);
    ember.addColorStop(0.4, `rgba(246,138,62,${0.74 * strength})`);
    ember.addColorStop(1, 'rgba(214,92,44,0)');
    context.fillStyle = ember;
    context.fillRect(-0.3, -0.2, 0.6, 0.3);
  }

  // Cracks, which light up before anything else does.
  const crack = clamp(Math.pow(warmth, 1.35) * 1.1 + pulse * 0.45);
  context.lineCap = 'round';
  context.lineJoin = 'round';
  const cracks = () => {
    context.beginPath();
    context.moveTo(-0.13, -0.1);
    context.lineTo(-0.085, -0.066);
    context.lineTo(-0.094, -0.03);
    context.lineTo(-0.052, 0.004);
    context.moveTo(-0.085, -0.066);
    context.lineTo(-0.03, -0.058);
    context.moveTo(0.128, -0.108);
    context.lineTo(0.086, -0.02);
    context.lineTo(0.112, 0.022);
    context.moveTo(0.086, -0.02);
    context.lineTo(0.036, -0.006);
  };
  cracks();
  context.strokeStyle = colours.ink(LINE, 'stone', 0.7);
  context.lineWidth = 0.0026;
  context.stroke();
  if (crack > 0.01) {
    cracks();
    context.strokeStyle = `rgba(255,214,140,${crack * 0.9})`;
    context.lineWidth = 0.0022 + crack * 0.0016;
    context.stroke();
  }

  if (moss > 0) {
    context.fillStyle = colours.ink(hex('#5f8a4a'), 'stone', 0.92);
    context.beginPath();
    for (let index = 0; index < 46; index += 1) {
      const [across, down, size, phase] = BITS[index];
      if (phase > moss) continue;
      const left = index % 3 !== 0;
      const x = left ? -0.23 + across * 0.13 : 0.15 + across * 0.09;
      const y = left ? -0.11 + down * 0.15 : -0.05 + down * 0.09;
      const reach = (0.005 + size * 0.012) * smooth(phase, phase + 0.25, moss + 0.05);
      context.moveTo(x + reach, y);
      context.ellipse(x, y, reach, reach * 0.66, 0, 0, 7);
    }
    context.fill();
  }
  context.restore();

  stoneOutline(context);
  context.strokeStyle = colours.ink(LINE, 'stone', 0.95);
  context.lineWidth = 0.0034;
  context.stroke();

  // Snow lies on the stone only while the stone is cold.
  const snow = season.snow * (1 - smooth(0.25, 0.62, warmth));
  if (snow > 0.02) {
    context.fillStyle = colours.pale(hex('#ffffff'), 'stone', snow);
    context.beginPath();
    context.moveTo(-0.224, -0.07);
    context.bezierCurveTo(-0.212, -0.126, -0.172, -0.144, -0.146, -0.152);
    context.bezierCurveTo(-0.11, -0.168, 0.05, -0.17, 0.098, -0.166);
    context.bezierCurveTo(0.15, -0.162, 0.17, -0.132, 0.216, -0.07);
    context.quadraticCurveTo(0.196, -0.098, 0.18, -0.092);
    context.quadraticCurveTo(0.164, -0.118, 0.138, -0.116);
    context.quadraticCurveTo(0.09, -0.136, 0.05, -0.126);
    context.quadraticCurveTo(-0.02, -0.14, -0.07, -0.124);
    context.quadraticCurveTo(-0.12, -0.132, -0.142, -0.106);
    context.quadraticCurveTo(-0.186, -0.104, -0.224, -0.07);
    context.fill();
    context.strokeStyle = colours.ink(LINE, 'stone', snow * 0.55);
    context.lineWidth = 0.0018;
    context.stroke();
  }

  // Snow or grass gathers at the foot.
  if (season.snow > 0.05) {
    const drift = season.snow * (1 - smooth(0.4, 0.8, warmth) * 0.75);
    context.fillStyle = colours.pale(PAPER, 'hill', drift);
    context.beginPath();
    context.moveTo(-0.27, 0.036);
    context.quadraticCurveTo(-0.2, 0.0, -0.13, 0.028);
    context.quadraticCurveTo(-0.02, 0.018, 0.1, 0.031);
    context.quadraticCurveTo(0.2, 0.0, 0.28, 0.038);
    context.quadraticCurveTo(0, 0.075, -0.27, 0.036);
    context.fill();
  }
  context.restore();
  return dark;
}

/** The light the stone throws on whatever is near it. */
function drawStoneLight(frame, colours, warmth, pulse) {
  const strength = clamp(Math.pow(warmth, 1.4) + pulse * (0.1 + warmth * 0.25)) * lerp(0.16, 0.66, colours.dark);
  if (strength < 0.004) return;
  const { context } = frame;
  const reach = lerp(0.2, 0.6, warmth);
  const light = context.createRadialGradient(0, -0.07, 0.02, 0, -0.07, reach);
  light.addColorStop(0, `rgba(255,150,66,${strength * 0.62})`);
  light.addColorStop(0.45, `rgba(240,112,48,${strength * 0.22})`);
  light.addColorStop(1, 'rgba(220,90,40,0)');
  context.save();
  context.globalCompositeOperation = 'lighter';
  context.fillStyle = light;
  context.fillRect(-reach, -0.07 - reach, reach * 2, reach * 2);
  context.restore();
}

export function drawOtherStone(frame, colours, x, amount, sun = 1) {
  if (amount <= 0) return;
  const { context } = frame;
  const y = hillAt(x);
  context.save();
  context.globalAlpha = amount;
  const shaft = context.createLinearGradient(x, y - 0.6, x, y);
  shaft.addColorStop(0, 'rgba(255,240,190,0)');
  shaft.addColorStop(1, `rgba(255,240,190,${0.62 * sun})`);
  context.fillStyle = shaft;
  context.beginPath();
  context.moveTo(x - 0.02, y - 0.6);
  context.lineTo(x + 0.05, y - 0.6);
  context.lineTo(x + 0.115, y + 0.012);
  context.lineTo(x - 0.115, y + 0.012);
  context.closePath();
  context.fill();
  context.beginPath();
  context.moveTo(x - 0.085, y + 0.012);
  context.bezierCurveTo(x - 0.1, y - 0.03, x - 0.07, y - 0.07, x - 0.02, y - 0.072);
  context.bezierCurveTo(x + 0.05, y - 0.076, x + 0.095, y - 0.04, x + 0.088, y + 0.012);
  context.quadraticCurveTo(x, y + 0.024, x - 0.085, y + 0.012);
  context.closePath();
  fillDown(context, y - 0.075, y + 0.02, [
    [0, colours.ink(mix(hex('#8d8f9c'), hex('#fff1d0'), sun), 'stone')],
    [1, colours.ink(mix(hex('#55586a'), hex('#a69a90'), sun), 'stone')],
  ]);
  context.fill();
  context.strokeStyle = colours.ink(LINE, 'stone');
  context.lineWidth = 0.0026;
  context.stroke();
  context.restore();
}

function drawWeather(frame, colours, { season, rain, time, calmMotion }) {
  const { context, spread, top, bottom } = frame;
  const tall = bottom - top;
  const wide = spread * 2;

  if (rain > 0.01) {
    context.strokeStyle = colours.ink(mix(PAPER, hex('#33507c'), 0.35), 'sky', 0.5 * rain);
    context.lineWidth = 0.0015;
    context.beginPath();
    for (let index = 0; index < 150; index += 1) {
      const [across, down, size] = BITS[index];
      const fall = fraction(down + time * (calmMotion ? 0.5 : 1.35 + size * 0.5));
      const x = -spread + across * wide * 1.15 - fall * 0.1;
      const y = top + fall * tall * 1.2 - 0.1;
      context.moveTo(x, y);
      context.lineTo(x - 0.013, y + 0.11 + size * 0.06);
    }
    context.stroke();
  }

  if (season.snowfall > 0.01) {
    context.fillStyle = colours.pale(hex('#ffffff'), 'sky', 0.95);
    context.beginPath();
    const count = Math.round((calmMotion ? 60 : 130) * season.snowfall);
    for (let index = 0; index < count; index += 1) {
      const [across, down, size, phase] = BITS[index];
      const fall = fraction(down + time * (0.028 + size * 0.03));
      const x = -spread + fraction(across + time * 0.006 + Math.sin(time * 0.6 + phase * 6) * 0.008) * wide;
      const y = top + fall * tall;
      const reach = 0.0018 + size * 0.0034;
      context.moveTo(x + reach, y);
      context.arc(x, y, reach, 0, 7);
    }
    context.fill();
  }

  const flutter = (amount, colour, count, size) => {
    if (amount <= 0.01) return;
    context.fillStyle = colours.ink(colour, 'tree', 0.95);
    for (let index = 0; index < count * amount; index += 1) {
      const [across, down, , phase] = BITS[index + 60];
      const fall = fraction(down + time * (0.036 + phase * 0.022));
      const x = treeAt - 0.2 + fraction(across + time * 0.017) * (spread + 0.55) + Math.sin(time * 1.1 + phase * 9) * 0.02;
      const y = -0.6 + fall * 0.78;
      context.beginPath();
      context.ellipse(x, y, size, size * 0.5, time * 1.4 + phase * 9, 0, 7);
      context.fill();
    }
  };
  flutter(season.petals, hex('#f6c3ca'), 34, 0.0062);
  flutter(season.leaves, hex('#d07a36'), 22, 0.0085);

  if (season.fireflies > 0.01 && colours.dark > 0.3) {
    for (let index = 0; index < 26; index += 1) {
      const [across, down, size, phase] = BITS[index + 100];
      const x = (across * 2 - 1) * spread * 0.92 + Math.sin(time * 0.31 + phase * 6) * 0.05;
      const y = -0.2 + down * 0.36 + Math.sin(time * 0.43 + size * 6) * 0.035;
      const beat = Math.pow(0.5 + 0.5 * Math.sin(time * 1.1 + phase * 12), 2) * season.fireflies * colours.dark;
      const spark = context.createRadialGradient(x, y, 0, x, y, 0.017);
      spark.addColorStop(0, `rgba(238,255,170,${beat})`);
      spark.addColorStop(0.25, `rgba(210,240,120,${beat * 0.5})`);
      spark.addColorStop(1, 'rgba(190,230,110,0)');
      context.fillStyle = spark;
      context.fillRect(x - 0.02, y - 0.02, 0.04, 0.04);
    }
  }
}

function drawGrain(frame) {
  const { context, width, height } = frame;
  context.save();
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.globalCompositeOperation = 'multiply';
  context.globalAlpha = 0.34;
  const pattern = context.createPattern(woodGrain(), 'repeat');
  const scale = Math.max(1, height / 760);
  pattern.setTransform(new DOMMatrix().scale(scale));
  context.fillStyle = pattern;
  context.fillRect(0, 0, width, height);
  context.restore();
}

/**
 * Draws one frame. `actors(layer, hooks)` is called at each depth so the cast can be
 * placed: 'behind' the stone, 'on' the stone, 'front' of everything but the weather, and
 * 'over' the whole picture.
 */
export function drawScene(frame, colours, state, actors) {
  const { context, unit, originX, originY } = frame;
  const { years, warmth, pulse, time, timeOfDay, gloom, season, rain, calmMotion } = state;
  context.setTransform(unit, 0, 0, unit, originX, originY);
  context.globalAlpha = 1;

  drawSky(frame, colours);
  drawStars(frame, colours, time);
  drawDisc(frame, colours, timeOfDay, gloom);
  drawMountains(frame, colours, season);
  drawMist(frame, colours, time);
  drawValley(frame, colours, season, years, time);
  drawFireworks(frame, colours, during(years, 1.645, 1.73, 0.01), calmMotion ? 1.9 : time);
  drawHill(frame, colours, season, time);
  const hooks = drawTree(frame, colours, season, years, time);

  const festival = during(years, 2.655, 2.775, 0.012);
  if (festival > 0) {
    context.save();
    context.globalAlpha = festival;
    hooks.filter((_, index) => index % 2 === 0).slice(0, 9).forEach(([x, y], index) => {
      drawLantern(context, colours, { x, y, sway: Math.sin(time * 0.8 + index) * 0.12 });
    });
    context.restore();
  }

  actors('behind', hooks);
  drawStone(frame, colours, { warmth, pulse, moss: smooth(0.45, 2.9, years), season, dark: colours.dark });
  actors('on', hooks);
  drawStoneLight(frame, colours, warmth, pulse);
  actors('front', hooks);
  drawWeather(frame, colours, { season, rain, time, calmMotion });
  actors('over', hooks);
  drawGrain(frame);
}
