// Who is on the hill, where they are going, and what they left behind.

import { clamp, during, hex, lerp, smooth } from './palette.js';
import { hillAt, seatHeight, treeAt, treeGrowth, drawOtherStone } from './scene.js';
import {
  drawBowl, drawCamera, drawCat, drawClipboard, drawKite, drawLantern, drawLetter,
  drawPerson, drawSitter, drawSparrow, hatHeight,
} from './figures.js';

const within = (years, from, to) => years >= from && years < to;

/** Somebody who walks to where they are wanted, and off the edge when they are not. */
class Actor {
  constructor(speed) {
    this.speed = speed;
    this.x = null;
    this.facing = -1;
    this.stride = 0;
    this.moving = false;
  }

  update(target, exit, delta, jump) {
    const goal = target ?? exit;
    if (jump) {
      this.x = target;
      this.moving = false;
      return;
    }
    if (this.x === null) {
      if (target === null) return;
      this.x = exit;
    }
    const distance = goal - this.x;
    const step = this.speed * delta;
    this.moving = Math.abs(distance) > step;
    if (this.moving) {
      this.x += Math.sign(distance) * step;
      this.facing = Math.sign(distance);
      this.stride += delta * 9;
    } else {
      this.x = target === null ? null : goal;
      this.stride = 0;
    }
  }

  get present() {
    return this.x !== null;
  }
}

export class Cast {
  constructor() {
    this.cat = new Actor(0.075);
    this.child = new Actor(0.12);
    this.neighbour = new Actor(0.075);
    this.clerk = new Actor(0.08);
    this.photographer = new Actor(0.075);
    this.writer = new Actor(0.06);
    this.guests = [new Actor(0.07), new Actor(0.085)];
    this.sparrow = { state: 'away', progress: 0 };
    this.puffs = [];
    this.catOnStone = 0;
  }

  /** Moves everybody. `jump` places them at once, after loading or skipping. */
  update({ years, spread, delta, jump, calm, rain, sitterPresent, sitterRise, finished }) {
    const edge = spread + 0.14;
    const reach = (wanted) => Math.min(wanted, spread * 0.86);
    const go = (actor, target, exit = edge) => actor.update(target, exit, delta, jump);

    let cat = null;
    if (within(years, 0.05, 0.142)) cat = reach(0.37);
    else if (within(years, 1.09, 1.26)) cat = reach(0.3);
    else if (within(years, 1.5, 1.76)) cat = 0.292;
    else if (years >= 1.99) cat = 0.292;
    go(this.cat, cat);
    this.catAsleep = within(years, 1.6, 1.76) || years >= 2.45;

    go(this.child, within(years, 0.288, 0.385) ? reach(0.5) : within(years, 1.342, 1.42) ? -0.24 : within(years, 2.665, 2.76) ? reach(0.36) : null);
    go(this.neighbour, within(years, 1.175, 1.225) ? reach(0.3) : within(years, 2.66, 2.765) ? reach(0.47) : null);
    go(this.clerk, within(years, 2.043, 2.132) ? reach(0.33) : null);
    go(this.photographer, within(years, 2.555, 2.64) ? reach(0.46) : null);
    go(this.writer, years >= 2.82 ? -Math.min(0.37, spread * 0.8) : null, -edge);
    go(this.guests[0], within(years, 2.663, 2.768) ? -spread * 0.72 : null, -edge);
    go(this.guests[1], within(years, 2.668, 2.77) ? -spread * 0.52 : null, -edge);

    // The cat moves to the lap, or takes the stone once it is free and warm.
    this.onLap = sitterPresent && within(years, 2.27, 2.42);
    const wantsStone = finished && !sitterPresent;
    this.catOnStone = jump && !wantsStone ? 0 : clamp(this.catOnStone + (wantsStone ? delta * 0.7 : -delta * 2));

    // A sparrow lands if you have been still for long enough.
    const sparrow = this.sparrow;
    const welcome = calm > 0.72 && rain < 0.1 && sitterPresent && sitterRise < 0.05;
    const scared = calm < 0.35 || rain > 0.3 || !sitterPresent || sitterRise > 0.05;
    let landed = false;
    if (sparrow.state === 'away' && welcome) Object.assign(sparrow, { state: 'coming', progress: 0 });
    else if (sparrow.state === 'coming') {
      sparrow.progress += delta / 2.4;
      if (scared) sparrow.state = 'leaving';
      else if (sparrow.progress >= 1) {
        sparrow.state = 'perched';
        landed = true;
      }
    } else if (sparrow.state === 'perched' && scared) Object.assign(sparrow, { state: 'leaving', progress: 1 });
    else if (sparrow.state === 'leaving') {
      sparrow.progress -= delta / 1.3;
      if (sparrow.progress <= 0) sparrow.state = 'away';
    }

    for (const puff of this.puffs) puff.age += delta;
    this.puffs = this.puffs.filter((puff) => puff.age < 2.6);
    return { landed };
  }

  exhale(strength) {
    for (let index = 0; index < 3 + strength * 4; index += 1) {
      this.puffs.push({ age: -index * 0.09, drift: 0.5 + Math.random() * 0.7, size: 0.6 + strength * Math.random(), rise: Math.random() });
    }
  }

  /** `staged` is what an act wants done differently from an ordinary moment. */
  draw(layer, hooks, { context, frame, colours, years, time, sitter, season, warmth, staged }) {
    const ground = (x) => hillAt(x) + 0.008;
    const acted = staged ?? {};
    const drawTheSitter = () => drawSitter(context, colours, {
      ...sitter,
      y: sitter.y ?? lerp(seatHeight + 0.004, ground(sitter.x), sitter.stepDown),
      shawl: sitter.coat ? 0 : smooth(1.203, 1.215, years),
      snow: season.snow * (1 - warmth * 0.75) * smooth(0.02, 0.1, years % 1 || 1),
    });

    if (layer === 'behind') {
      drawOtherStone(frame, colours, Math.min(0.44, frame.spread * 0.8), acted.sun === undefined ? during(years, 1.525, 1.6, 0.012) : 1, acted.sun);

      // The kite flies from the tree once it has been given to you.
      const tied = smooth(1.362, 1.375, years);
      if (tied > 0) {
        const growth = treeGrowth(years);
        const top = hooks.length ? hooks.reduce((best, hook) => (hook[1] < best[1] ? hook : best)) : [treeAt, -0.1];
        const calmWeather = 1 - season.snow * 0.7;
        const x = Math.max(-frame.spread + 0.07, treeAt - lerp(0.08, 0.27, growth) + Math.sin(time * 0.5) * 0.022);
        const y = Math.max(frame.top + 0.085, top[1] - lerp(0.04, 0.2, calmWeather) + Math.cos(time * 0.63) * 0.012);
        context.globalAlpha = tied;
        context.strokeStyle = colours.ink(hex('#16203c'), 'figure', 0.6);
        context.lineWidth = 0.0012;
        context.beginPath();
        context.moveTo(top[0], top[1]);
        context.quadraticCurveTo(top[0] - 0.02, (top[1] + y) / 2 + 0.03, x, y);
        context.stroke();
        drawKite(context, colours, { x, y, time, scale: 0.95, turn: -0.35 + Math.sin(time * 0.7) * 0.12 });
        context.globalAlpha = 1;
      }

      // The letter waits in the tree for a year.
      if (within(years, 1.872, 2.79) && hooks.length) {
        const [x, y] = hooks[Math.min(2, hooks.length - 1)];
        drawLetter(context, colours, { x, y: y + 0.008, turn: 0.5 + Math.sin(time * 1.2) * 0.12 });
      }

      const people = [
        [this.guests[0], { height: 0.29, robe: hex('#6a4a72'), sash: hex('#e6c069'), hair: 'bun' }],
        [this.guests[1], { height: 0.31, robe: hex('#3d6f73'), sash: hex('#efe3c4'), hair: 'short' }],
      ];
      for (const [actor, look] of people) {
        if (actor.present) drawPerson(context, colours, { ...look, x: actor.x, y: ground(actor.x), facing: actor.moving ? actor.facing : 1, stride: actor.moving ? actor.stride : 0, time });
      }
      return;
    }

    if (layer === 'on') {
      const seat = seatHeight + 0.004;
      if (years >= 1.2 && years < 1.44) {
        context.globalAlpha = smooth(1.2, 1.208, years) * (1 - smooth(1.42, 1.44, years));
        drawBowl(context, colours, { x: 0.165, y: seatHeight + 0.024, time });
        context.globalAlpha = 1;
      }

      if (this.catOnStone > 0) {
        const hop = this.catOnStone;
        const x = lerp(this.cat.x ?? 0.292, 0, smooth(0, 1, hop));
        const y = lerp(ground(0.292), seat, smooth(0, 0.7, hop)) - Math.sin(hop * Math.PI) * 0.07;
        drawCat(context, colours, { x, y, pose: hop < 1 ? 'walk' : 'loaf', facing: -1, time });
      }

      if (sitter.present && !sitter.front) {
        drawTheSitter();
        if (this.onLap) {
          drawCat(context, colours, { x: 0.006, y: seat - 0.03, pose: 'loaf', facing: 1, scale: 0.94, time });
        }
      }
      return;
    }

    // In front of the stone.
    if (acted.cat) {
      if (sitter.present && sitter.front) drawTheSitter();
      drawCat(context, colours, { facing: -1, ...acted.cat, y: ground(acted.cat.x) + 0.004, time });
    } else if (this.cat.present && !this.onLap && this.catOnStone === 0) {
      const { x, moving, facing } = this.cat;
      drawCat(context, colours, { x, y: ground(x) + 0.004, facing: moving ? facing : -1, pose: moving ? 'walk' : this.catAsleep ? 'loaf' : 'sit', time });
    }

    if (this.child.present) {
      const { x, moving, facing, stride } = { ...this.child, ...acted.child };
      const older = years > 2 ? 1.22 : years > 1 ? 1.1 : 1;
      const hopeful = acted.child?.wave ?? (within(years, 0.3, 0.375) && !moving ? 0.5 + 0.5 * Math.sin(time * 0.8) : 0);
      drawPerson(context, colours, {
        x, y: ground(x) + 0.004 - (acted.child?.hop ?? 0), height: 0.185 * older, robe: hex('#c96f4a'), sash: hex('#33516f'), hair: 'bob', young: true,
        facing: moving ? facing : x < 0 ? 1 : -1, stride: moving ? stride : 0, wave: hopeful, time,
      });
    }
    // The kite comes down, and is collected.
    if (acted.kite) {
      const { x, y, string } = acted.kite;
      if (string) {
        context.strokeStyle = colours.ink(hex('#16203c'), 'figure', 0.7);
        context.lineWidth = 0.0014;
        context.beginPath();
        context.moveTo(...string);
        context.quadraticCurveTo((string[0] + x) / 2 + 0.02, (string[1] + y) / 2 + 0.05, x, y);
        context.stroke();
      }
      drawKite(context, colours, { ...acted.kite, time: time * 1.6 });
    } else if (within(years, 0.274, 0.392)) {
      const landed = smooth(0.274, 0.29, years);
      const x = lerp(0.12, Math.min(0.31, frame.spread * 0.72), landed);
      const fetched = smooth(0.375, 0.39, years);
      drawKite(context, colours, {
        x: x + fetched * 0.3,
        y: lerp(frame.top - 0.1, ground(x) - 0.03, landed) - fetched * 0.7,
        turn: lerp(-1.2, 1.15, landed) - fetched * 1.2,
        time: landed < 1 ? time * 3 : time,
      });
    }

    if (this.neighbour.present) {
      const { x, moving, facing, stride } = this.neighbour;
      const turned = moving ? facing : -1;
      drawPerson(context, colours, {
        x, y: ground(x) + 0.006, height: 0.3, robe: hex('#7d6248'), sash: hex('#dcc48e'), hair: 'bun',
        facing: turned, stride: moving ? stride : 0, time,
        holds: (handX, handY) => {
          context.save();
          context.translate(handX, handY);
          context.scale(1 / 0.3, 1 / 0.3);
          drawLantern(context, colours, { x: 0, y: 0, scale: 1.1, sway: Math.sin(time * 1.4) * 0.1 });
          context.restore();
        },
      });
    }

    if (this.clerk.present) {
      const { x, moving, facing, stride } = { ...this.clerk, ...acted.clerk };
      drawPerson(context, colours, {
        x, y: ground(x) + 0.006, height: 0.31, robe: hex('#3c4152'), sash: hex('#c8963e'), hair: 'short', suit: true,
        facing: moving ? facing : -1, stride: moving ? stride : 0, time, holds: drawClipboard(context, colours),
      });
    }

    if (this.photographer.present) {
      const { x, moving, facing, stride } = this.photographer;
      drawPerson(context, colours, {
        x, y: ground(x) + 0.006, height: 0.29, robe: hex('#4d7a6a'), sash: hex('#e9ddc0'), hair: 'bob',
        facing: moving ? facing : -1, stride: moving ? stride : 0, time,
      });
      if (!moving) drawCamera(context, colours, { x: x - 0.085, y: ground(x - 0.085) + 0.012, facing: 1 });
    }

    if (this.writer.present) {
      const { x, moving, facing, stride } = this.writer;
      drawPerson(context, colours, {
        x, y: ground(x) + 0.008, height: 0.3, robe: hex('#8a4f63'), sash: hex('#f0dcae'), hair: 'bun',
        facing: moving ? facing : 1, stride: moving ? stride : 0, seated: !moving, time,
      });
    }

    // The letter blowing past, and later coming loose.
    if (acted.letter) {
      drawLetter(context, colours, acted.letter);
    } else if (within(years, 1.79, 1.872)) {
      const progress = (years - 1.79) / 0.082;
      const loop = Math.sin(time * 0.6);
      const x = lerp(frame.spread + 0.05, 0.2, smooth(0, 0.2, progress)) + loop * 0.075 - smooth(0.82, 1, progress) * 0.5;
      const y = -0.3 + Math.sin(time * 0.93) * 0.075 - smooth(0.82, 1, progress) * 0.1;
      drawLetter(context, colours, { x, y, turn: Math.sin(time * 0.8) * 0.7, scale: 1.15 });
    }
    if (within(years, 2.79, 2.875)) {
      const fall = smooth(2.79, 2.808, years);
      drawLetter(context, colours, {
        x: lerp(treeAt, -0.105, fall) + Math.sin(fall * 9) * 0.03 * (1 - fall),
        y: lerp(-0.42, seatHeight - 0.004, fall),
        turn: Math.sin(fall * 7) * 0.6 * (1 - fall) + 0.08,
      });
    }

    if (sitter.present && sitter.front && !acted.cat) drawTheSitter();

    // The sparrow.
    if (this.sparrow.state !== 'away' && sitter.present) {
      const { state, progress } = this.sparrow;
      const perchY = seatHeight + 0.004 + hatHeight(sitter.rise, sitter.breath) - (season.snow > 0.3 ? 0.012 : 0);
      const near = smooth(0, 1, progress);
      drawSparrow(context, colours, {
        x: lerp(0.5, 0.004 + sitter.look * 0.012, near),
        y: lerp(-0.72, perchY, near) - Math.sin(near * Math.PI) * 0.05,
        facing: state === 'leaving' ? 1 : -1,
        flap: state === 'perched' ? 0 : 1,
        time,
      });
    }

    // Breath, when it is cold enough to see.
    for (const puff of this.puffs) {
      if (puff.age <= 0) continue;
      const life = puff.age / 2.6;
      context.fillStyle = colours.ink(hex('#ffffff'), 'figure', 0.3 * (1 - life) * smooth(0, 0.12, life));
      context.beginPath();
      context.arc(0.014 + life * 0.11 * puff.drift, seatHeight - 0.168 - life * 0.03 * puff.rise, (0.007 + life * 0.022) * puff.size, 0, 7);
      context.fill();
    }
  }
}
