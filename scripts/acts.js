// What you actually do once you have stood up. Every act is worked out from the
// seconds since you left the stone, so it can be skipped, held or looked at anywhere.
//
//   seconds  how long it runs before the ending is shown; the last pose is then kept
//   beats    when each sentence of the ending is said
//   stage    where everybody is and what they are doing
//   draw     anything the ordinary cast cannot draw
//   place    somewhere other than the hill, laid over it like the next print

import { clamp, hex, lerp, smooth } from './palette.js';
import { hillAt, seatHeight, stoneOutline } from './scene.js';
import { drawLetter } from './figures.js';
import { drawCupboardRoom, drawFestival, drawHome, drawOffice, drawSoup } from './rooms.js';

const ground = (x, front = 0) => hillAt(x) + 0.008 + front;

/** Position along a list of [second, x] marks, and whether that means walking. */
export function track(seconds, marks) {
  if (seconds <= marks[0][0]) return { x: marks[0][1], moving: 0 };
  for (let index = 1; index < marks.length; index += 1) {
    const [end, to] = marks[index];
    const [start, from] = marks[index - 1];
    if (seconds < end) return { x: lerp(from, to, (seconds - start) / (end - start)), moving: Math.sign(to - from) };
  }
  return { x: marks[marks.length - 1][1], moving: 0 };
}

/** Off the stone in the first second, then along the marks. `front` is nearer to you. */
function descend(seconds, marks, front = 0) {
  const landing = marks[0][1];
  if (seconds < 1) {
    const down = smooth(0.15, 0.95, seconds);
    return {
      x: lerp(0, landing, down),
      y: lerp(seatHeight + 0.004, ground(landing, front), down) - Math.sin(down * Math.PI) * 0.045,
      rise: lerp(0.82, 1, smooth(0, 0.35, seconds)),
      stride: 0,
      look: Math.sign(landing) * down,
      front: down > 0.45,
      arms: {},
    };
  }
  const { x, moving } = track(seconds, marks);
  return { x, y: ground(x, front), rise: 1, stride: moving ? seconds * 8 : 0, look: moving, front: true, arms: {} };
}

/** Off the stone and away down the hill. */
const depart = (seconds) => descend(seconds, [[1, 0.3], [9, 2.3]]);

const reaching = (person, x, y) => [x - person.x, y - person.y];
const between = (seconds, start, end, ease = 0.4) => smooth(start, start + ease, seconds) * (1 - smooth(end - ease, end, seconds));

export const ACTS = {
  cat: {
    seconds: 10,
    beats: [0.2, 4.4],
    stage(seconds, { spread }) {
      const catX = Math.min(0.37, spread * 0.86) + 0.016 * smooth(0.2, 0.9, seconds);
      const you = descend(seconds, [[1, 0.236]]);
      const down = smooth(1.1, 1.8, seconds);
      const left = seconds - 6.1;
      const stroke = Math.sin(seconds * 3.6);
      you.rise = seconds < 1 ? you.rise : lerp(1, 0.32, down);
      you.look = down;
      const over = reaching(you, catX - 0.004 + stroke * 0.014, ground(catX) - 0.088 + Math.abs(stroke) * 0.003);
      const empty = [0.128, -0.1 + smooth(8, 9, seconds) * 0.04];
      const kept = smooth(0, 0.5, left);
      if (down > 0) you.arms = { right: [lerp(lerp(0.078, over[0], down), empty[0], kept), lerp(lerp(-0.124, over[1], down), empty[1], kept)] };
      const cat = left < 0
        ? { x: catX, pose: 'sit', pleased: down > 0.95, turn: down * stroke * 0.05 }
        : { x: catX + Math.max(0, left - 0.35) * 0.115, pose: left < 0.35 ? 'sit' : 'walk', facing: left < 0.35 ? -1 : 1 };
      return { you, cat, purring: down > 0.95 && left < 0 };
    },
  },

  coat: {
    seconds: 13,
    beats: [0.2, 5.3, 9],
    place: { from: 2.5, draw: drawHome },
    stage: (seconds) => ({ you: depart(seconds) }),
  },

  kite: {
    seconds: 12.5,
    beats: [2.5, 7, 10.4],
    say: ['You threw the kite back.', 'You had one turn with it.', 'And then it was dark.'],
    stage(seconds, { spread, top }) {
      const childX = Math.min(0.5, spread * 0.86);
      const start = Math.min(0.31, spread * 0.72);
      const you = descend(seconds, [[1, 0.245], [6.2, 0.245], [7.6, 0.02]], 0.045);
      const bend = between(seconds, 1.05, 2.3, 0.5);
      if (seconds > 1) you.rise = lerp(1, 0.3, bend);
      const thrown = clamp((seconds - 2.7) / 1.5);
      const high = Math.max(top + 0.16, -0.56);
      const wander = [Math.sin(seconds * 0.9) * 0.05, Math.cos(seconds * 1.3) * 0.025];
      const yours = smooth(6.4, 7.2, seconds);
      const aloft = [lerp(0.17, -0.2, smooth(7, 9, seconds)) + wander[0], high + wander[1]];
      const lift = [you.x + 0.1, you.y - 0.37];

      let kite;
      if (seconds < 1.6) kite = { x: start, y: ground(start) - 0.03, turn: 1.15 };
      else if (seconds < 2.7) {
        const up = smooth(1.6, 2.6, seconds);
        kite = { x: lerp(start, lift[0], up), y: lerp(ground(start) - 0.03, lift[1], up), turn: lerp(1.15, 0.2, up) };
      } else {
        const fly = smooth(0, 1, thrown);
        kite = { x: lerp(lift[0], aloft[0], fly), y: lerp(lift[1], aloft[1], fly) - Math.sin(fly * Math.PI) * 0.05, turn: lerp(0.2, wander[0] * 5, fly) };
      }

      if (seconds > 1.1 && seconds < 2.7) you.arms = { right: reaching(you, kite.x - 0.02, kite.y + 0.02) };
      else if (seconds >= 2.7 && seconds < 3.8) {
        const lower = smooth(3, 3.8, seconds);
        you.arms = { right: [lerp(0.12, 0.078, lower), lerp(-0.36, -0.124, lower)] };
      }
      const holding = [0.07 + wander[0] * 0.3, -0.34 + wander[1]];
      if (yours > 0) you.arms = { left: [lerp(-0.078, 0.045, yours), lerp(-0.124, -0.3, yours)], right: [lerp(0.078, holding[0], yours), lerp(-0.124, holding[1], yours)] };
      if (seconds > 3) you.look = seconds > 7.6 ? -0.5 : 0.8;
      you.tilt = smooth(3, 3.6, seconds) * -0.08;

      const child = [childX - 0.045, ground(childX) - 0.17];
      const hand = yours < 0.5 ? child : [you.x + holding[0], you.y + holding[1]];
      kite.string = thrown > 0.4 ? hand : null;
      kite.scale = 1.1;
      const cheering = seconds > 3 && seconds < 6.4;
      return {
        you, kite, child: { x: childX, moving: false, facing: -1, wave: thrown > 0.4 && yours < 0.5 ? 1 : 0.35, hop: cheering ? Math.abs(Math.sin(seconds * 6)) * 0.022 : 0 },
        hour: [0.93, smooth(7.4, 11, seconds)],
      };
    },
  },

  name: {
    seconds: 13,
    beats: [3.4, 6.2],
    place: { from: 2.5, draw: drawCupboardRoom },
    stage: (seconds) => ({ you: depart(seconds) }),
  },

  rain: {
    seconds: 9.5,
    beats: [0.2, 3.2],
    stage(seconds, { spread }) {
      // Beside the sapling, which is not much of a roof yet.
      const you = descend(seconds, [[1, -0.27], [1.9, Math.max(-0.45, 0.1 - spread)]], 0.012);
      you.stride *= 1.7;
      const cower = smooth(1.9, 2.4, seconds);
      if (seconds > 1) you.rise = lerp(1, 0.14, cower);
      const over = between(seconds, 0.7, 4.4, 0.6);
      const feel = smooth(4.8, 5.4, seconds);
      if (over > 0) you.arms = {
        left: [-lerp(lerp(0.016, 0.078, you.rise), 0.05, over), lerp(lerp(-0.047, -0.124, you.rise), lerp(-0.25, -0.365, you.rise), over)],
        right: [lerp(lerp(0.016, 0.078, you.rise), 0.05, over), lerp(lerp(-0.047, -0.124, you.rise), lerp(-0.25, -0.365, you.rise), over)],
      };
      if (feel > 0) you.arms = { right: [lerp(0.03, 0.14, feel), lerp(-0.05, -0.17, feel)] };
      you.look = feel ? 0.8 : -0.3;
      you.tilt = smooth(6, 6.6, seconds) * -0.16;
      return { you, rain: 1 - smooth(2.6, 3.7, seconds) };
    },
  },

  soup: {
    seconds: 14.5,
    beats: [3.4, 7.3, 10.4],
    place: { from: 2.5, draw: drawSoup },
    stage: (seconds) => ({ you: depart(seconds) }),
  },

  foot: {
    seconds: 10.5,
    beats: [0.2, 4.8, 7.3],
    stage(seconds) {
      const you = descend(seconds, [[1, 0.27], [2.6, -0.06], [4.2, 0.22]], 0.05);
      const limp = Math.sin(seconds * 5);
      if (you.stride) {
        you.stride = seconds * 5;
        you.turn = 0.09 * Math.max(0, limp);
        you.y -= Math.max(0, -limp) * 0.012;
        you.arms = { left: [-0.13, -0.24 + limp * 0.03], right: [0.13, -0.24 - limp * 0.03] };
      }
      const shake = between(seconds, 4.3, 7.1, 0.3);
      if (shake > 0) {
        you.kick = [-0.066 * shake + Math.sin(seconds * 26) * 0.007 * shake, -0.034 * shake];
        you.turn = 0.07 * shake;
        you.arms = { left: [-0.13, lerp(-0.124, -0.27, shake)], right: [0.13, lerp(-0.124, -0.25, shake)] };
      }
      const consult = smooth(7.4, 8, seconds);
      if (consult > 0) {
        you.look = -1;
        you.arms = { left: [lerp(-0.078, -0.128, consult), lerp(-0.124, -0.2, consult)] };
      }
      return { you, tingling: you.stride || shake > 0.1 ? 1 : 0 };
    },
    draw(layer, seconds, { context, colours, staged }) {
      if (layer !== 'front' || !staged.tingling || seconds < 1) return;
      const { you } = staged;
      context.strokeStyle = colours.ink(hex('#f6efe2'), 'figure', 0.95);
      context.lineWidth = 0.003;
      context.lineJoin = 'round';
      const [kickX, kickY] = you.kick ?? [0, 0];
      for (const [angle, phase] of [[2.5, 0], [3.1, 1], [3.7, 2]]) {
        const pulse = 0.03 + 0.012 * Math.abs(Math.sin(seconds * 7 + phase));
        const x = you.x - 0.02 + kickX;
        const y = you.y - 0.006 + kickY;
        const reach = (distance, side) => [x + Math.cos(angle) * distance - Math.sin(angle) * side, y + Math.sin(angle) * distance + Math.cos(angle) * side];
        context.beginPath();
        context.moveTo(...reach(pulse, 0));
        context.lineTo(...reach(pulse + 0.008, 0.006));
        context.lineTo(...reach(pulse + 0.014, -0.006));
        context.lineTo(...reach(pulse + 0.023, 0.002));
        context.stroke();
      }
    },
  },

  better: {
    seconds: 11.5,
    beats: [2.6, 7],
    stage(seconds, { spread }) {
      const there = Math.min(0.44, spread * 0.8);
      const you = descend(seconds, [[1, 0.29], [1.9, there - 0.06]]);
      const settle = smooth(1.9, 2.7, seconds);
      if (seconds > 1.9) {
        you.x = lerp(there - 0.06, there, settle);
        you.y = lerp(ground(there), hillAt(there) - 0.064, settle) - Math.sin(settle * Math.PI) * 0.03;
        you.rise = 1 - settle;
      }
      const bask = between(seconds, 3, 6.6, 0.6);
      you.breath = bask * (0.7 + 0.5 * Math.sin(seconds * 1.6));
      you.tilt = bask * 0.09;
      const chill = smooth(7.6, 8.2, seconds);
      you.look = seconds > 9 ? -1 : 0;
      if (settle > 0.6) {
        const shiver = Math.sin(seconds * 38) * 0.0022 * chill;
        you.x += shiver;
        you.arms = { left: [lerp(-0.016, 0.072, chill), lerp(-0.047, -0.112, chill)], right: [lerp(0.016, -0.07, chill), lerp(-0.047, -0.104, chill)] };
      }
      return { you, sun: 1 - smooth(5.8, 7.8, seconds), hour: [0.77, smooth(5.2, 8.6, seconds)] };
    },
  },

  festival: {
    seconds: 15,
    beats: [3.4, 9.2, 11.8],
    place: { from: 2.5, draw: drawFestival },
    stage: (seconds) => ({ you: depart(seconds), drums: seconds > 2.8 }),
  },

  letter: {
    seconds: 12.5,
    beats: [2.9, 4.7, 6.4],
    stage(seconds, { spread }) {
      const far = Math.min(0.32, spread * 0.7);
      const you = descend(seconds, [[1, 0.28], [1.5, far], [2, far], [2.5, 0.2]], 0.035);
      const leap = (start) => Math.sin(clamp((seconds - start) / 0.55) * Math.PI) * 0.085;
      const jump = leap(1.45) + leap(2.45);
      if (seconds > 1) you.y -= jump;
      const caught = seconds > 2.72;
      const path = track(seconds, [[0, 0.2], [1.7, far + 0.085], [2.72, 0.288]]);
      const settling = 1 - smooth(2.45, 2.72, seconds);
      const aloft = lerp(-0.435, lerp(-0.3, -0.47, smooth(0, 1.2, seconds)), settling);
      const flutter = [path.x + Math.sin(seconds * 3) * 0.02 * settling, aloft + Math.sin(seconds * 4) * 0.02 * settling - between(seconds, 1.65, 2.5, 0.3) * 0.08];
      const stretch = smooth(0.85, 1.55, seconds);
      if (stretch > 0 && !caught) you.arms = { left: [lerp(-0.078, -0.02, stretch), lerp(-0.124, -0.37, stretch)], right: [lerp(0.078, 0.09, stretch), lerp(-0.124, -0.39, stretch)] };
      if (!caught) return { you, letter: { x: flutter[0], y: flutter[1], turn: Math.sin(seconds * 3) * 0.6, scale: 1.15 } };
      const open = smooth(3.1, 3.8, seconds);
      const sink = smooth(9.2, 9.9, seconds) * 0.045;
      const hold = [lerp(0.088, 0, open), lerp(-0.385, -0.2, open) + sink];
      you.arms = { left: [hold[0] - 0.036, hold[1] + 0.012], right: [hold[0] + 0.036, hold[1] + 0.012] };
      you.look = seconds > 9.4 ? -1 : 0;
      return { you, reading: { x: you.x + hold[0], y: you.y + hold[1], open }, letter: { x: 9, y: 9 } };
    },
    draw(layer, seconds, { context, colours, staged }) {
      if (layer !== 'front' || !staged.reading) return;
      const { x, y, open } = staged.reading;
      if (open < 0.1) {
        drawLetter(context, colours, { x, y, scale: 1.15 });
        return;
      }
      const tall = lerp(0.026, 0.066, open);
      context.fillStyle = colours.pale(hex('#f7f3e8'), 'figure');
      context.strokeStyle = colours.ink(hex('#16203c'), 'figure');
      context.lineWidth = 0.0022;
      context.beginPath();
      context.rect(x - 0.031, y - tall + 0.014, 0.062, tall);
      context.fill();
      context.stroke();
      context.lineWidth = 0.0024;
      context.beginPath();
      for (let column = 0; column < 5; column += 1) {
        const across = x + 0.021 - column * 0.0105;
        context.moveTo(across, y - tall + 0.022);
        context.lineTo(across, y - tall + 0.022 + (tall - 0.018) * [0.9, 0.7, 1, 0.8, 0.35][column] * open);
      }
      context.stroke();
    },
  },

  promotion: {
    seconds: 14.5,
    beats: [3.6, 8.2],
    place: { from: 2.8, draw: drawOffice },
    stage: (seconds, { spread }) => ({
      you: depart(Math.max(0, seconds - 0.4) + Math.min(seconds, 0.4) * 0.5),
      clerk: { x: Math.min(0.33, spread * 0.86) + Math.max(0, seconds - 0.8) * 0.26, moving: seconds > 0.8, facing: 1, stride: seconds * 8 },
    }),
  },

  photograph: {
    seconds: 11,
    beats: [0.2, 6.6],
    stage(seconds, { spread }) {
      const edge = -spread + 0.035;
      const you = descend(seconds, [[1, -0.28], [2.6, edge - 0.07], [3.4, edge - 0.07], [4, edge]], 0.03);
      const peek = smooth(3.4, 4, seconds);
      if (seconds > 2.6) {
        you.stride = 0;
        you.look = 1;
        you.turn = peek * 0.17;
      }
      return { you };
    },
    draw(layer, seconds, { context, colours, spread, time }) {
      if (layer === 'front') {
        // Flash powder: a small puff above the camera, not a flash of the whole picture.
        const x = Math.min(0.46, spread * 0.86) - 0.085;
        const y = ground(x) - 0.215;
        const puff = clamp((seconds - 5) / 1.8);
        if (puff > 0 && puff < 1) {
          context.fillStyle = colours.pale(hex('#fff7dc'), 'figure', (1 - puff) * 0.85);
          context.beginPath();
          for (let index = 0; index < 7; index += 1) {
            const angle = index * 0.9 + 0.4;
            const out = 0.05 * smooth(0, 0.35, puff);
            const size = 0.013 + 0.026 * Math.sqrt(puff);
            context.moveTo(x + Math.cos(angle) * out + size, y - puff * 0.07 + Math.sin(angle) * out * 0.6);
            context.arc(x + Math.cos(angle) * out, y - puff * 0.07 + Math.sin(angle) * out * 0.6, size, 0, 7);
          }
          context.fill();
        }
        return;
      }
      if (layer !== 'over' || seconds < 6.2) return;
      const settle = smooth(6.2, 7, seconds);
      context.save();
      context.translate(0.03, lerp(0.7, -0.33, settle));
      context.rotate(lerp(0.3, -0.045, settle) + Math.sin(time * 0.6) * 0.004);
      context.shadowColor = 'rgba(8,16,40,0.5)';
      context.shadowBlur = 26;
      context.fillStyle = '#f4efe2';
      context.fillRect(-0.21, -0.155, 0.42, 0.325);
      context.shadowColor = 'transparent';
      context.beginPath();
      context.rect(-0.19, -0.135, 0.38, 0.25);
      context.clip();
      const paper = context.createLinearGradient(0, -0.135, 0, 0.12);
      paper.addColorStop(0, '#b79f7c');
      paper.addColorStop(1, '#e2d0ac');
      context.fillStyle = paper;
      context.fillRect(-0.19, -0.135, 0.38, 0.25);
      context.fillStyle = '#7d6446';
      context.beginPath();
      context.moveTo(-0.2, 0.09);
      context.quadraticCurveTo(0, 0.035, 0.2, 0.085);
      context.lineTo(0.2, 0.13);
      context.lineTo(-0.2, 0.13);
      context.fill();
      context.save();
      context.translate(0.02, 0.055);
      context.scale(0.56, 0.56);
      stoneOutline(context);
      context.fillStyle = '#a58d6c';
      context.fill();
      context.strokeStyle = '#3d2c1c';
      context.lineWidth = 0.006;
      context.stroke();
      context.restore();
      // Not quite out of the picture.
      context.save();
      context.translate(-0.196, -0.012);
      context.rotate(0.2);
      context.fillStyle = '#5c472f';
      context.beginPath();
      context.moveTo(-0.07, 0);
      context.quadraticCurveTo(-0.03, -0.035, 0, -0.045);
      context.quadraticCurveTo(0.03, -0.035, 0.07, 0);
      context.quadraticCurveTo(0, 0.018, -0.07, 0);
      context.fill();
      context.restore();
      context.restore();
    },
  },

  close: {
    seconds: 11.5,
    beats: [0.2, 5.2, 8],
    warmth: 0.5,
    stage(seconds) {
      const you = descend(seconds, [[1, 0.19], [1.8, 0.19], [2.9, 0.36], [3.7, 0.36], [4.6, 0.2]], 0.05);
      const stretch = between(seconds, 1, 1.9, 0.35);
      if (stretch > 0) you.arms = { left: [-0.09, lerp(-0.124, -0.4, stretch)], right: [0.09, lerp(-0.124, -0.4, stretch)] };
      if (seconds > 2.9 && seconds < 3.7) you.look = -1;
      const touch = smooth(4.7, 5.2, seconds) * (1 - smooth(7.2, 7.7, seconds));
      if (seconds > 4.6) you.look = -1;
      if (touch > 0) you.arms = { left: [lerp(-0.078, -0.125, touch), lerp(-0.124, -0.178, touch)] };
      const wonder = smooth(7.9, 8.5, seconds);
      if (wonder > 0) {
        you.arms = { left: [lerp(-0.078, 0.03, wonder), lerp(-0.124, -0.175, wonder)], right: [lerp(0.078, 0.024, wonder), lerp(-0.124, -0.262, wonder)] };
        you.tilt = 0.1 * wonder;
      }
      return { you };
    },
  },

  instant: {
    seconds: 7.5,
    beats: [0.2, 2.8],
    stage(seconds) {
      const you = descend(seconds, [[1, 0.3]], 0.03);
      const dip = Math.max(between(seconds, 1.7, 3.1, 0.6), between(seconds, 3.7, 5.1, 0.6));
      if (seconds > 1) {
        you.rise = lerp(1, 0.2, dip);
        you.arms = { left: [lerp(-0.078, -0.135, dip), lerp(-0.124, -0.17, dip)], right: [lerp(0.078, 0.135, dip), lerp(-0.124, -0.17, dip)] };
        you.look = 0;
      }
      const proud = smooth(5.7, 6.2, seconds);
      if (proud > 0) you.arms = { left: [lerp(-0.078, -0.062, proud), lerp(-0.124, -0.178, proud)], right: [lerp(0.078, 0.062, proud), lerp(-0.124, -0.178, proud)] };
      return { you };
    },
  },

  nothing: {
    seconds: 10.5,
    beats: [0.2, 2.2, 4.8],
    stage(seconds) {
      const you = descend(seconds, [[1, 0.3], [5.2, 0.3], [6, 0.37], [7, 0.37], [7.8, 0.31]], 0.03);
      if (seconds > 1 && !you.stride) you.look = Math.sin((seconds - 1) * 1.7) > 0 ? 1 : -1;
      const scratch = between(seconds, 3, 5, 0.4);
      const hips = smooth(8, 8.5, seconds);
      if (scratch > 0) you.arms = { right: [lerp(0.078, 0.07, scratch) + Math.sin(seconds * 13) * 0.004 * scratch, lerp(-0.124, -0.352, scratch)] };
      if (hips > 0) you.arms = { left: [lerp(-0.078, -0.06, hips), lerp(-0.124, -0.178, hips)], right: [lerp(0.078, 0.06, hips), lerp(-0.124, -0.178, hips)] };
      return { you };
    },
  },

  warm: {
    seconds: 11,
    beats: [0.2, 2.8, 5.2],
    warmth: 1,
    catAfter: 4.4,
    stage(seconds, { spread }) {
      const beside = Math.min(0.37, spread - 0.14);
      const you = descend(seconds, [[1, 0.2], [6.4, 0.2], [7.4, beside]], 0.05);
      const stretch = between(seconds, 1.1, 3, 0.6);
      if (stretch > 0) you.arms = { left: [-0.09, lerp(-0.124, -0.41, stretch)], right: [0.09, lerp(-0.124, -0.41, stretch)] };
      if (seconds > 3.4) you.look = -1;
      const settle = smooth(7.6, 8.5, seconds);
      if (settle > 0) you.rise = 1 - settle;
      return { you };
    },
  },
};
