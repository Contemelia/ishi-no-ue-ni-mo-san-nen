// People, animals and props. All lengths are in "hill units": 1 is roughly the
// height of the picture. Each function draws with its feet (or seat) at 0, 0.

import { hex, lerp, clamp, smooth } from './palette.js';

const LINE = hex('#16203c');
const SKIN = hex('#eac3a0');
const STRAW = hex('#dcb56a');
const STRAW_DARK = hex('#a37a3a');
const WHITE = hex('#f5f1e6');

function shape(context, fill, stroke, build, width = 0.0024) {
  context.beginPath();
  build(context);
  if (fill) {
    context.fillStyle = fill;
    context.fill();
  }
  if (stroke) {
    context.strokeStyle = stroke;
    context.lineWidth = width;
    context.lineJoin = 'round';
    context.lineCap = 'round';
    context.stroke();
  }
}

function placed(context, { x = 0, y = 0, facing = 1, scale = 1, turn = 0 }, draw) {
  context.save();
  context.translate(x, y);
  if (turn) context.rotate(turn);
  context.scale(facing * scale, scale);
  draw();
  context.restore();
}

const COAT = hex('#5d7f63');
const MITTEN = hex('#e0a33c');

/** One bent arm from the shoulder to wherever the hand has to be. */
function drawArm(context, ink, { side, shoulder, hand, cloth, mitten, thick = 1 }) {
  const across = hand[0] - shoulder[0];
  const down = hand[1] - shoulder[1];
  const far = Math.hypot(across, down) || 0.001;
  const half = 0.074;
  const bend = Math.sqrt(Math.max(0, half * half - (far * far) / 4));
  const outward = [-down / far, across / far];
  const way = side * outward[0] + outward[1] * 0.7 >= 0 ? 1 : -1;
  const elbow = [(shoulder[0] + hand[0]) / 2 + outward[0] * bend * way, (shoulder[1] + hand[1]) / 2 + outward[1] * bend * way];
  // The sleeve stops short of the hand, so that there is a hand to see.
  const forearm = Math.hypot(hand[0] - elbow[0], hand[1] - elbow[1]) || 0.001;
  const along = (short) => {
    const part = Math.max(0.1, 1 - short / forearm);
    return [lerp(elbow[0], hand[0], part), lerp(elbow[1], hand[1], part)];
  };
  const wrist = along(0.031 * thick);
  const cuff = along(0.05 * thick);

  shape(context, ink(mitten ? MITTEN : SKIN), ink(LINE, 0.9), (pen) => pen.arc(hand[0], hand[1], mitten ? 0.0165 : 0.0118, 0, 7), 0.0018);
  if (mitten) {
    shape(context, ink(MITTEN), ink(LINE, 0.9), (pen) => pen.ellipse(hand[0] - side * 0.014, hand[1] + 0.004, 0.0068, 0.0095, side * 0.6, 0, 7), 0.0016);
  }
  const sleeve = (width, colour) => {
    shape(context, null, colour, (pen) => {
      pen.moveTo(...shoulder);
      pen.lineTo(...elbow);
      pen.lineTo(...wrist);
    }, 0.037 * thick + width);
    shape(context, null, colour, (pen) => {
      pen.moveTo(...cuff);
      pen.lineTo(...wrist);
    }, 0.045 * thick + width);
  };
  sleeve(0.0052, ink(LINE));
  sleeve(0, ink(cloth));
}

/** Where a hand is when it has nothing to do. */
function restingHand(side, rise = 0, stride = 0) {
  const swing = stride ? Math.sin(stride) * 0.014 * side : 0;
  return [side * lerp(0.016, 0.078, rise) + swing, lerp(-0.047, -0.124, rise)];
}

/**
 * Stops hands from snapping between poses. A pose is worked out from the time alone, so
 * the hands can simply be averaged over the last quarter of a second.
 */
export function eased(pose, seconds) {
  const now = pose(seconds);
  const before = [now];
  for (let step = 1; step < 6; step += 1) before.push(pose(Math.max(0, seconds - step * 0.05)));
  const arms = {};
  for (const [name, side] of [['left', -1], ['right', 1]]) {
    if (!before.some((then) => then.arms?.[name])) continue;
    const hands = before.map((then) => then.arms?.[name] ?? restingHand(side, then.rise, then.stride));
    arms[name] = [0, 1].map((axis) => hands.reduce((sum, hand) => sum + hand[axis], 0) / hands.length);
  }
  return { ...now, arms };
}

/** The one who sits. `rise` runs from 0 (seated) to 1 (standing). */
export function drawSitter(context, colours, options) {
  const { rise = 0, breath = 0, look = 0, stride = 0, shawl = 0, snow = 0 } = options;
  const { arms = null, coat = false, mittens = [], tilt = 0, kick = [0, 0], rosette = false } = options;
  const ink = (colour, alpha) => colours.ink(colour, 'figure', alpha);
  const outline = ink(LINE);
  const robe = hex('#3f5f8f');
  const robeDark = hex('#2d4570');
  const trousers = hex('#6b6a78');

  placed(context, options, () => {
    const walking = Math.sin(stride);
    const lift = lerp(0, 0.118, rise) + (stride ? Math.abs(walking) * 0.004 : 0);
    const shoulderY = -0.158 - lift - breath * 0.007;
    const shoulderX = 0.058 + breath * 0.003;
    const waistY = -0.058 - lift;
    const kneeX = lerp(0.132, 0.05, rise);

    if (rise > 0.4) {
      const show = smooth(0.4, 0.8, rise);
      if (kick[0] || kick[1]) {
        for (const [colour, width] of [[LINE, 0.021], [SKIN, 0.0165]]) {
          shape(context, null, ink(colour), (pen) => {
            pen.moveTo(-0.022, -0.045);
            pen.lineTo(-0.013 + kick[0], -0.01 + kick[1]);
          }, width);
        }
      }
      for (const side of [-1, 1]) {
        const step = stride ? Math.max(0, walking * side) * 0.012 : 0;
        shape(context, ink(hex('#3a3340'), show), null, (pen) =>
          pen.ellipse(side * 0.022 + 0.006 + (side < 0 ? kick[0] : 0), -0.004 - step + (side < 0 ? kick[1] : 0), 0.018, 0.0075, side < 0 ? kick[1] * 8 : 0, 0, 7));
      }
    }

    // Crossed legs when seated, a long skirt when standing.
    const hem = lerp(0.004, -0.008, rise);
    shape(context, ink(trousers), outline, (pen) => {
      pen.moveTo(-0.062, waistY);
      pen.bezierCurveTo(-0.09, waistY + 0.012, -kneeX - lerp(0.02, 0, rise), lerp(-0.045, -0.08, rise), -kneeX, hem - 0.01);
      pen.quadraticCurveTo(-kneeX + 0.004, hem + 0.004, -kneeX + 0.02, hem + 0.003);
      pen.quadraticCurveTo(0, hem + 0.008, kneeX - 0.02, hem + 0.003);
      pen.quadraticCurveTo(kneeX - 0.004, hem + 0.004, kneeX, hem - 0.01);
      pen.bezierCurveTo(kneeX + lerp(0.02, 0, rise), lerp(-0.045, -0.08, rise), 0.09, waistY + 0.012, 0.062, waistY);
      pen.closePath();
    });
    shape(context, null, ink(LINE, 0.55 * (1 - rise)), (pen) => {
      pen.moveTo(-0.085 * (1 - rise * 0.75), hem - 0.012);
      pen.quadraticCurveTo(-0.02, -0.035 - lift * 0.7, 0.02, -0.022 - lift * 0.7);
      pen.moveTo(0.085 * (1 - rise * 0.75), hem - 0.014);
      pen.quadraticCurveTo(0.04, -0.03 - lift * 0.7, 0.0, -0.028 - lift * 0.7);
    }, 0.0018);

    const folded = 1 - smooth(0.02, 0.3, rise);
    if (folded > 0) {
      context.globalAlpha = folded;
      for (const side of [-1, 1]) {
        shape(context, ink(hex('#e8c4a2')), ink(LINE, 0.85), (pen) =>
          pen.ellipse(side * 0.036, -0.003, 0.021, 0.0085, side * -0.12, 0, 7), 0.0018);
        shape(context, ink(side < 0 ? trousers : hex('#7b7a88')), outline, (pen) => {
          pen.moveTo(side * 0.03, -0.064);
          pen.bezierCurveTo(side * 0.09, -0.066, side * 0.15, -0.046, side * 0.148, -0.02);
          pen.bezierCurveTo(side * 0.147, 0.004, side * 0.1, 0.006, side * 0.066, -0.004);
          pen.quadraticCurveTo(side * 0.02, -0.016, side * -0.016, -0.02);
          pen.quadraticCurveTo(side * -0.004, -0.05, side * 0.03, -0.064);
        });
      }
      context.globalAlpha = 1;
    }

    // Body.
    shape(context, ink(robe), outline, (pen) => {
      pen.moveTo(-0.066, waistY + 0.008);
      pen.bezierCurveTo(-0.07, waistY - 0.04, -shoulderX - 0.012, shoulderY + 0.03, -shoulderX, shoulderY + 0.01);
      pen.quadraticCurveTo(-shoulderX + 0.012, shoulderY - 0.012, -0.018, shoulderY - 0.016);
      pen.lineTo(0.018, shoulderY - 0.016);
      pen.quadraticCurveTo(shoulderX - 0.012, shoulderY - 0.012, shoulderX, shoulderY + 0.01);
      pen.bezierCurveTo(shoulderX + 0.012, shoulderY + 0.03, 0.07, waistY - 0.04, 0.066, waistY + 0.008);
      pen.quadraticCurveTo(0, waistY + 0.016, -0.066, waistY + 0.008);
    });
    shape(context, ink(WHITE), ink(LINE, 0.7), (pen) => {
      pen.moveTo(-0.019, shoulderY - 0.017);
      pen.lineTo(0.004, shoulderY + 0.034);
      pen.lineTo(0.019, shoulderY - 0.017);
      pen.closePath();
    }, 0.0016);
    shape(context, null, ink(LINE, 0.75), (pen) => {
      pen.moveTo(0.021, shoulderY - 0.016);
      pen.quadraticCurveTo(0.004, shoulderY + 0.04, -0.03, waistY + 0.004);
      pen.moveTo(-0.021, shoulderY - 0.016);
      pen.lineTo(0.005, shoulderY + 0.036);
    }, 0.0026);

    if (coat) {
      shape(context, ink(COAT), outline, (pen) => {
        const low = waistY + lerp(0.03, 0.075, rise);
        pen.moveTo(-0.082, low);
        pen.bezierCurveTo(-0.092, waistY - 0.03, -shoulderX - 0.026, shoulderY + 0.03, -shoulderX - 0.008, shoulderY + 0.006);
        pen.quadraticCurveTo(-shoulderX + 0.008, shoulderY - 0.018, -0.016, shoulderY - 0.018);
        pen.lineTo(0.016, shoulderY - 0.018);
        pen.quadraticCurveTo(shoulderX - 0.008, shoulderY - 0.018, shoulderX + 0.008, shoulderY + 0.006);
        pen.bezierCurveTo(shoulderX + 0.026, shoulderY + 0.03, 0.092, waistY - 0.03, 0.082, low);
        pen.quadraticCurveTo(0, low + 0.012, -0.082, low);
      });
      shape(context, null, ink(LINE, 0.45), (pen) => {
        for (const row of [0.05, 0.088, 0.126]) {
          pen.moveTo(-0.078, shoulderY + row);
          pen.quadraticCurveTo(0, shoulderY + row + 0.014, 0.078, shoulderY + row);
        }
        pen.moveTo(0.002, shoulderY + 0.02);
        pen.lineTo(0.002, waistY + 0.04);
      }, 0.0018);
      shape(context, ink(WHITE), ink(LINE, 0.7), (pen) => {
        for (const spot of [-0.036, -0.018, 0, 0.018, 0.036]) {
          pen.moveTo(spot + 0.0135, shoulderY + 0.004 - Math.abs(spot) * 0.35);
          pen.arc(spot, shoulderY + 0.004 - Math.abs(spot) * 0.35, 0.0135, 0, 7);
        }
      }, 0.0014);
    }

    if (rosette) {
      shape(context, ink(hex('#e0a640')), ink(LINE), (pen) => {
        for (let petal = 0; petal < 8; petal += 1) {
          const angle = (petal / 8) * Math.PI * 2;
          pen.moveTo(-0.034 + Math.cos(angle) * 0.0135 + 0.006, shoulderY + 0.042 + Math.sin(angle) * 0.0135);
          pen.arc(-0.034 + Math.cos(angle) * 0.0135, shoulderY + 0.042 + Math.sin(angle) * 0.0135, 0.006, 0, 7);
        }
      }, 0.0014);
      shape(context, ink(WHITE), ink(LINE), (pen) => pen.arc(-0.034, shoulderY + 0.042, 0.0105, 0, 7), 0.0014);
      shape(context, ink(hex('#e0a640')), ink(LINE), (pen) => {
        pen.moveTo(-0.042, shoulderY + 0.056);
        pen.lineTo(-0.046, shoulderY + 0.086);
        pen.lineTo(-0.034, shoulderY + 0.076);
        pen.lineTo(-0.023, shoulderY + 0.086);
        pen.lineTo(-0.027, shoulderY + 0.056);
      }, 0.0014);
    }

    if (arms) {
      for (const side of [-1, 1]) {
        const hand = (side < 0 ? arms.left : arms.right) ?? restingHand(side, rise, stride);
        drawArm(context, ink, {
          side, hand, shoulder: [side * (shoulderX - 0.012), shoulderY + 0.014],
          cloth: coat ? COAT : side < 0 ? robe : robeDark, mitten: mittens.includes(side), thick: coat ? 1.16 : 1,
        });
      }
    }

    // Sleeves meet in the lap, or hang when standing.
    const handX = lerp(0.016, 0.071, rise);
    const handY = lerp(-0.047, -0.165, rise);
    const elbowX = lerp(0.106, 0.09, rise);
    const elbowY = lerp(-0.082, -0.215, rise) - breath * 0.003;
    if (!arms) shape(context, ink(SKIN), ink(LINE, 0.8), (pen) => {
      pen.ellipse(-handX, handY + 0.004, 0.015, 0.0095, 0.25, 0, 7);
      pen.moveTo(handX + 0.015, handY + 0.004);
      pen.ellipse(handX, handY + 0.004, 0.015, 0.0095, -0.25, 0, 7);
    }, 0.0016);
    for (const side of arms ? [] : [-1, 1]) {
      const swing = stride ? walking * 0.012 * side : 0;
      shape(context, ink(side < 0 ? robe : robeDark), outline, (pen) => {
        pen.moveTo(side * (shoulderX - 0.004), shoulderY + 0.002);
        pen.bezierCurveTo(side * (shoulderX + 0.022), shoulderY + 0.03, side * elbowX, elbowY - 0.02, side * (elbowX - 0.002), elbowY + 0.018);
        pen.quadraticCurveTo(side * (handX + 0.034), handY + 0.018, side * (handX + 0.006) + swing, handY + 0.012);
        pen.lineTo(side * (handX + 0.004) + swing, handY - 0.012);
        pen.quadraticCurveTo(side * (handX + 0.03), handY - 0.02, side * (shoulderX - 0.012), shoulderY + 0.045);
        pen.closePath();
      });
    }

    if (shawl > 0) {
      context.globalAlpha = shawl;
      shape(context, ink(hex('#dd9f3d')), outline, (pen) => {
        pen.moveTo(-0.03, shoulderY - 0.02);
        pen.bezierCurveTo(-0.075, shoulderY - 0.012, -0.094, shoulderY + 0.03, -0.09, shoulderY + 0.056);
        pen.quadraticCurveTo(-0.05, shoulderY + 0.066, -0.006, shoulderY + 0.046);
        pen.quadraticCurveTo(0.05, shoulderY + 0.066, 0.09, shoulderY + 0.056);
        pen.bezierCurveTo(0.094, shoulderY + 0.03, 0.075, shoulderY - 0.012, 0.03, shoulderY - 0.02);
        pen.quadraticCurveTo(0, shoulderY + 0.012, -0.03, shoulderY - 0.02);
      });
      shape(context, null, ink(hex('#8a5a1c'), 0.8), (pen) => {
        pen.moveTo(-0.084, shoulderY + 0.044);
        pen.quadraticCurveTo(-0.046, shoulderY + 0.053, -0.006, shoulderY + 0.034);
        pen.quadraticCurveTo(0.046, shoulderY + 0.053, 0.084, shoulderY + 0.044);
      }, 0.003);
      context.globalAlpha = 1;
    }

    // Head, mostly under the hat.
    context.save();
    context.translate(look * 0.005, shoulderY - 0.034);
    context.rotate(look * 0.07 + tilt);
    shape(context, ink(SKIN), outline, (pen) => {
      pen.moveTo(-0.027, -0.012);
      pen.bezierCurveTo(-0.028, 0.014, -0.014, 0.029, 0, 0.029);
      pen.bezierCurveTo(0.014, 0.029, 0.028, 0.014, 0.027, -0.012);
      pen.closePath();
    }, 0.002);
    shape(context, null, ink(LINE, 0.8), (pen) => {
      pen.moveTo(-0.005 + look * 0.004, 0.0165);
      pen.quadraticCurveTo(look * 0.004, 0.0185, 0.006 + look * 0.004, 0.016);
    }, 0.0018);
    shape(context, ink(hex('#6f4a3a'), 0.42), null, (pen) => {
      pen.moveTo(-0.028, -0.012);
      pen.quadraticCurveTo(0, 0.022, 0.028, -0.012);
      pen.closePath();
    });

    const brim = -0.004;
    const apex = -0.076;
    shape(context, ink(STRAW), outline, (pen) => {
      pen.moveTo(-0.108, brim);
      pen.quadraticCurveTo(-0.05, apex + 0.022, -0.006, apex);
      pen.quadraticCurveTo(0, apex - 0.004, 0.006, apex);
      pen.quadraticCurveTo(0.05, apex + 0.022, 0.108, brim);
      pen.quadraticCurveTo(0, brim + 0.03, -0.108, brim);
    });
    shape(context, null, ink(STRAW_DARK, 0.75), (pen) => {
      for (const reach of [-0.086, -0.058, -0.03, 0, 0.03, 0.058, 0.086]) {
        pen.moveTo(reach * 0.06, apex + 0.004);
        pen.quadraticCurveTo(reach * 0.5, apex + 0.03, reach, brim + 0.012 * (1 - Math.abs(reach) / 0.108) + 0.001);
      }
      pen.moveTo(-0.062, apex + 0.043);
      pen.quadraticCurveTo(0, apex + 0.068, 0.062, apex + 0.043);
    }, 0.0014);
    if (snow > 0.02) {
      shape(context, ink(WHITE), ink(LINE, 0.35), (pen) => {
        const reach = 0.075 * snow;
        const depth = 0.011 * snow;
        pen.moveTo(-reach, apex + 0.05 * snow + 0.002);
        pen.quadraticCurveTo(-reach * 0.5, apex - depth + 0.012, 0, apex - depth);
        pen.quadraticCurveTo(reach * 0.5, apex - depth + 0.012, reach, apex + 0.05 * snow + 0.002);
        pen.quadraticCurveTo(reach * 0.6, apex + 0.045 * snow, reach * 0.35, apex + 0.05 * snow);
        pen.quadraticCurveTo(0, apex + 0.032 * snow, -reach * 0.4, apex + 0.05 * snow);
        pen.quadraticCurveTo(-reach * 0.7, apex + 0.042 * snow, -reach, apex + 0.05 * snow + 0.002);
      }, 0.0014);
    }
    context.restore();
  });
}

/** Where the crown of the hat is, so a sparrow can find it. */
export const hatHeight = (rise, breath) => -0.27 - lerp(0, 0.118, rise) - breath * 0.007;

const FUR = hex('#f6efe2');
const GINGER = hex('#d98a3c');
const SOOT = hex('#453d45');

export function drawCat(context, colours, { pose, time, pleased = false, ...options }) {
  const ink = (colour, alpha) => colours.ink(colour, 'figure', alpha);
  const outline = ink(LINE);

  const head = (x, y, asleep) => {
    context.save();
    context.translate(x, y);
    shape(context, ink(FUR), outline, (pen) => {
      pen.moveTo(-0.0165, -0.006);
      pen.lineTo(-0.0155, -0.0225);
      pen.lineTo(-0.006, -0.0145);
      pen.quadraticCurveTo(0, -0.016, 0.006, -0.0145);
      pen.lineTo(0.0155, -0.0225);
      pen.lineTo(0.0165, -0.006);
      pen.bezierCurveTo(0.02, 0.008, 0.01, 0.0145, 0, 0.0145);
      pen.bezierCurveTo(-0.01, 0.0145, -0.02, 0.008, -0.0165, -0.006);
    }, 0.002);
    shape(context, ink(GINGER), null, (pen) => {
      pen.moveTo(0.0158, -0.0205);
      pen.lineTo(0.0068, -0.0138);
      pen.quadraticCurveTo(0.002, -0.004, 0.0085, -0.001);
      pen.quadraticCurveTo(0.016, 0, 0.0155, -0.006);
      pen.closePath();
    });
    shape(context, ink(SOOT), null, (pen) => {
      pen.moveTo(-0.015, -0.0205);
      pen.lineTo(-0.0068, -0.0138);
      pen.quadraticCurveTo(-0.0075, -0.007, -0.0158, -0.0065);
      pen.closePath();
    });
    shape(context, null, outline, (pen) => {
      if (asleep) {
        pen.moveTo(-0.0105, 0.001);
        pen.quadraticCurveTo(-0.0075, 0.004, -0.0045, 0.001);
        pen.moveTo(0.0045, 0.001);
        pen.quadraticCurveTo(0.0075, 0.004, 0.0105, 0.001);
      } else {
        pen.moveTo(-0.0075, -0.0025);
        pen.lineTo(-0.0075, 0.0015);
        pen.moveTo(0.0075, -0.0025);
        pen.lineTo(0.0075, 0.0015);
      }
      pen.moveTo(-0.0025, 0.0072);
      pen.quadraticCurveTo(0, 0.009, 0.0025, 0.0072);
    }, 0.0022);
    context.restore();
  };

  placed(context, options, () => {
    if (pose === 'walk') {
      const step = Math.sin(time * 9);
      shape(context, null, outline, (pen) => {
        pen.moveTo(-0.036, -0.038);
        pen.bezierCurveTo(-0.055, -0.05, -0.052, -0.075, -0.06 + step * 0.003, -0.086);
      }, 0.011);
      shape(context, null, ink(FUR), (pen) => {
        pen.moveTo(-0.036, -0.038);
        pen.bezierCurveTo(-0.055, -0.05, -0.052, -0.075, -0.06 + step * 0.003, -0.086);
      }, 0.007);
      for (const [x, phase] of [[-0.03, 1], [-0.02, -1], [0.022, -1], [0.032, 1]]) {
        shape(context, null, outline, (pen) => {
          pen.moveTo(x, -0.025);
          pen.lineTo(x + step * phase * 0.008, -0.002);
        }, 0.0105);
        shape(context, null, ink(FUR), (pen) => {
          pen.moveTo(x, -0.025);
          pen.lineTo(x + step * phase * 0.008, -0.002);
        }, 0.0068);
      }
      shape(context, ink(FUR), outline, (pen) => pen.ellipse(0, -0.034, 0.041, 0.0165, 0, 0, 7), 0.002);
      shape(context, ink(GINGER), null, (pen) => pen.ellipse(-0.014, -0.042, 0.016, 0.0075, 0.1, 0, 7));
      shape(context, ink(SOOT), null, (pen) => pen.ellipse(0.013, -0.044, 0.009, 0.005, -0.1, 0, 7));
      head(0.044, -0.05, false);
      return;
    }

    if (pose === 'sit') {
      const flick = Math.sin(time * 1.3) * 0.006;
      shape(context, null, outline, (pen) => {
        pen.moveTo(0.02, -0.006);
        pen.bezierCurveTo(0.05, -0.002, 0.058, -0.016, 0.05 + flick, -0.03);
      }, 0.0115);
      shape(context, null, ink(SOOT), (pen) => {
        pen.moveTo(0.02, -0.006);
        pen.bezierCurveTo(0.05, -0.002, 0.058, -0.016, 0.05 + flick, -0.03);
      }, 0.0075);
      shape(context, ink(FUR), outline, (pen) => {
        pen.moveTo(-0.017, 0.001);
        pen.bezierCurveTo(-0.022, -0.02, -0.018, -0.042, -0.012, -0.05);
        pen.lineTo(0.01, -0.05);
        pen.bezierCurveTo(0.024, -0.038, 0.034, -0.016, 0.028, 0.001);
        pen.closePath();
      }, 0.002);
      shape(context, ink(GINGER), null, (pen) => {
        pen.moveTo(0.012, -0.046);
        pen.bezierCurveTo(0.024, -0.034, 0.031, -0.02, 0.028, -0.008);
        pen.bezierCurveTo(0.016, -0.012, 0.01, -0.03, 0.012, -0.046);
      });
      shape(context, null, ink(LINE, 0.7), (pen) => {
        pen.moveTo(-0.006, -0.018);
        pen.lineTo(-0.006, 0);
        pen.moveTo(0.012, 0);
        pen.quadraticCurveTo(0.008, -0.016, 0.02, -0.02);
      }, 0.0016);
      head(-0.002, -0.06, pleased);
      return;
    }

    // Asleep in a loaf.
    const breath = Math.sin(time * 1.5) * 0.0012;
    shape(context, ink(FUR), outline, (pen) => {
      pen.moveTo(-0.046, 0.001);
      pen.bezierCurveTo(-0.054, -0.026, -0.03, -0.037 - breath, 0, -0.037 - breath);
      pen.bezierCurveTo(0.034, -0.037 - breath, 0.054, -0.022, 0.046, 0.001);
      pen.closePath();
    }, 0.002);
    shape(context, ink(GINGER), null, (pen) => {
      pen.moveTo(0.004, -0.0355 - breath);
      pen.bezierCurveTo(0.028, -0.036, 0.046, -0.026, 0.047, -0.01);
      pen.bezierCurveTo(0.03, -0.012, 0.01, -0.018, 0.004, -0.0355 - breath);
    });
    shape(context, ink(SOOT), null, (pen) => pen.ellipse(-0.004, -0.03, 0.01, 0.0055, -0.2, 0, 7));
    shape(context, null, ink(LINE, 0.8), (pen) => {
      pen.moveTo(0.045, -0.003);
      pen.quadraticCurveTo(0.018, -0.014, -0.008, -0.002);
    }, 0.002);
    head(-0.033, -0.017, true);
  });
}

/** Everybody else. `height` is the standing height. */
export function drawPerson(context, colours, options) {
  const { height, robe, sash, hair, young = false, stride = 0, seated = false, suit = false, wave = 0, raise = 0, holds, time = 0 } = options;
  const ink = (colour, alpha) => colours.ink(colour, 'figure', alpha);
  const outline = ink(LINE);

  placed(context, { ...options, scale: height }, () => {
    const line = 0.0024 / height;
    const swing = Math.sin(stride);
    const drop = seated ? 0.3 : 0;
    context.translate(0, drop - (stride ? Math.abs(swing) * 0.015 : 0));

    if (seated) {
      shape(context, ink(robe), outline, (pen) => {
        pen.moveTo(-0.2, -0.46);
        pen.bezierCurveTo(-0.38, -0.44, -0.4, -0.29, -0.3, -0.29);
        pen.lineTo(0.3, -0.29);
        pen.bezierCurveTo(0.4, -0.29, 0.38, -0.44, 0.2, -0.46);
        pen.closePath();
      }, line);
    } else if (suit) {
      for (const side of [-1, 1]) {
        shape(context, ink(robe), outline, (pen) => {
          pen.moveTo(side * 0.005, -0.44);
          pen.lineTo(side * 0.115, -0.44);
          pen.lineTo(side * 0.105 + swing * side * 0.05, -0.02);
          pen.lineTo(side * 0.025 + swing * side * 0.05, -0.02);
          pen.closePath();
        }, line);
        shape(context, ink(hex('#2b2430')), null, (pen) =>
          pen.ellipse(side * 0.07 + swing * side * 0.05 + 0.02, -0.014, 0.065, 0.024, 0, 0, 7));
      }
    } else {
      for (const side of [-1, 1]) {
        shape(context, ink(hex('#3a3340')), null, (pen) =>
          pen.ellipse(side * 0.07 + 0.02, -0.014 - Math.max(0, swing * side) * 0.04, 0.062, 0.025, 0, 0, 7));
      }
    }

    const hemY = suit ? -0.4 : -0.045;
    if (!seated) {
      shape(context, ink(robe), outline, (pen) => {
        const flare = suit ? 0.15 : 0.175;
        pen.moveTo(-0.075, -0.75);
        pen.bezierCurveTo(-0.17, -0.74, -0.16, -0.6, -0.14, -0.48);
        pen.quadraticCurveTo(-flare - 0.01, -0.25, -flare, hemY);
        pen.quadraticCurveTo(0, hemY + 0.035, flare, hemY);
        pen.quadraticCurveTo(flare + 0.01, -0.25, 0.14, -0.48);
        pen.bezierCurveTo(0.16, -0.6, 0.17, -0.74, 0.075, -0.75);
        pen.closePath();
      }, line);
    } else {
      shape(context, ink(robe), outline, (pen) => {
        pen.moveTo(-0.075, -0.75);
        pen.bezierCurveTo(-0.17, -0.74, -0.17, -0.56, -0.18, -0.4);
        pen.lineTo(0.18, -0.4);
        pen.bezierCurveTo(0.17, -0.56, 0.17, -0.74, 0.075, -0.75);
        pen.closePath();
      }, line);
    }

    shape(context, ink(WHITE), null, (pen) => {
      pen.moveTo(-0.05, -0.755);
      pen.lineTo(0.008, suit ? -0.56 : -0.64);
      pen.lineTo(0.05, -0.755);
      pen.closePath();
    });
    if (suit) {
      shape(context, ink(sash), null, (pen) => {
        pen.moveTo(-0.014, -0.745);
        pen.lineTo(0.014, -0.745);
        pen.lineTo(0.02, -0.6);
        pen.lineTo(0.004, -0.57);
        pen.lineTo(-0.014, -0.6);
        pen.closePath();
      });
    } else {
      shape(context, ink(sash), ink(LINE, 0.6), (pen) => {
        pen.rect(-0.148, seated ? -0.5 : -0.53, 0.296, 0.085);
      }, line * 0.7);
    }

    // Arms: the far one hangs, the near one waves or carries.
    const handX = holds ? 0.24 : lerp(0.17, 0.27, wave);
    const handY = holds ? -0.5 : lerp(-0.38, -0.93 + Math.sin(time * 7) * 0.03, wave);
    if (raise > 0) {
      const upX = lerp(-0.17, -0.27, raise);
      const upY = lerp(-0.38, -0.95, raise);
      shape(context, ink(SKIN), outline, (pen) => pen.arc(upX, upY, 0.034, 0, 7), line);
      shape(context, ink(robe), outline, (pen) => {
        pen.moveTo(-0.075, -0.735);
        pen.quadraticCurveTo(-0.17, -0.7, upX - 0.01, upY + lerp(-0.045, 0.045, raise));
        pen.lineTo(upX + 0.04, upY + 0.05);
        pen.quadraticCurveTo(-0.13, -0.53, -0.07, -0.6);
      }, line);
    } else shape(context, ink(robe), outline, (pen) => {
      pen.moveTo(-0.09, -0.73);
      pen.bezierCurveTo(-0.2, -0.68, -0.22, -0.5, -0.2 - swing * 0.03, -0.38);
      pen.lineTo(-0.11 - swing * 0.03, -0.37);
      pen.quadraticCurveTo(-0.12, -0.52, -0.08, -0.6);
    }, line);
    shape(context, ink(SKIN), outline, (pen) => pen.arc(handX, handY, 0.034, 0, 7), line);
    shape(context, ink(robe), outline, (pen) => {
      pen.moveTo(0.075, -0.735);
      pen.quadraticCurveTo(0.17, -0.7, handX + 0.01, handY - 0.045 + wave * 0.09);
      pen.lineTo(handX - 0.04, handY + 0.05);
      pen.quadraticCurveTo(0.13, -0.53, 0.07, -0.6);
    }, line);

    // Head. Children have more of it.
    if (young) {
      context.translate(0, 0.27);
      context.scale(1.34, 1.34);
    }
    shape(context, ink(SKIN), outline, (pen) => pen.ellipse(0, -0.86, 0.088, 0.1, 0, 0, 7), line);
    shape(context, ink(hex('#2a2230')), null, (pen) => {
      if (hair === 'bun') {
        pen.arc(-0.03, -1.0, 0.045, 0, 7);
        pen.moveTo(0.09, -0.875);
        pen.bezierCurveTo(0.1, -1.0, -0.1, -1.0, -0.1, -0.84);
        pen.quadraticCurveTo(-0.075, -0.9, -0.03, -0.92);
        pen.quadraticCurveTo(0.05, -0.93, 0.09, -0.875);
      } else if (hair === 'bob') {
        pen.moveTo(0.096, -0.8);
        pen.bezierCurveTo(0.125, -1.02, -0.125, -1.02, -0.108, -0.79);
        pen.lineTo(-0.062, -0.79);
        pen.lineTo(-0.058, -0.895);
        pen.lineTo(0.066, -0.895);
        pen.lineTo(0.066, -0.8);
        pen.closePath();
      } else {
        pen.moveTo(0.092, -0.87);
        pen.bezierCurveTo(0.1, -0.995, -0.1, -1.0, -0.094, -0.85);
        pen.quadraticCurveTo(-0.07, -0.915, 0, -0.915);
        pen.quadraticCurveTo(0.06, -0.915, 0.092, -0.87);
      }
    });
    shape(context, null, outline, (pen) => {
      pen.moveTo(0.012, -0.862);
      pen.lineTo(0.012, -0.846);
      pen.moveTo(0.056, -0.862);
      pen.lineTo(0.056, -0.846);
      pen.moveTo(0.02, -0.808);
      pen.quadraticCurveTo(0.035, -0.798, 0.05, -0.81);
    }, line * 0.9);

    if (holds) holds(handX, handY);
  });
}

export function drawClipboard(context, colours) {
  return (x, y) => {
    shape(context, colours.ink(hex('#b98a55'), 'figure'), colours.ink(LINE, 'figure'), (pen) => pen.rect(x - 0.06, y - 0.12, 0.15, 0.19), 0.008);
    shape(context, colours.ink(WHITE, 'figure'), null, (pen) => pen.rect(x - 0.045, y - 0.1, 0.12, 0.155));
    shape(context, null, colours.ink(LINE, 'figure', 0.7), (pen) => {
      for (const row of [0, 1, 2]) {
        pen.moveTo(x - 0.03, y - 0.07 + row * 0.04);
        pen.lineTo(x + 0.06 - row * 0.02, y - 0.07 + row * 0.04);
      }
    }, 0.007);
  };
}

export function drawLantern(context, colours, { x, y, scale = 1, sway = 0 }) {
  placed(context, { x, y, scale, turn: sway }, () => {
    shape(context, null, colours.ink(LINE, 'figure'), (pen) => {
      pen.moveTo(0, 0);
      pen.lineTo(0, 0.012);
    }, 0.0018);
    const light = context.createRadialGradient(0, 0.03, 0.002, 0, 0.03, 0.075);
    light.addColorStop(0, colours.glow([255, 178, 84], 'stone', 0.5));
    light.addColorStop(1, colours.glow([255, 150, 60], 'stone', 0));
    context.fillStyle = light;
    context.fillRect(-0.08, -0.05, 0.16, 0.16);
    shape(context, colours.glow([255, 208, 128], 'figure'), colours.ink(LINE, 'figure', 0.9), (pen) => pen.ellipse(0, 0.03, 0.0145, 0.018, 0, 0, 7), 0.0018);
    shape(context, null, colours.glow([196, 92, 44], 'figure', 0.7), (pen) => {
      for (const row of [-0.009, 0, 0.009]) {
        pen.moveTo(-0.013, 0.03 + row);
        pen.quadraticCurveTo(0, 0.033 + row, 0.013, 0.03 + row);
      }
    }, 0.0012);
  });
}

export function drawKite(context, colours, options) {
  const ink = (colour, alpha) => colours.ink(colour, 'figure', alpha);
  placed(context, options, () => {
    shape(context, null, ink(hex('#d8dfe6')), (pen) => {
      const wave = Math.sin(options.time * 3) * 0.012;
      for (const side of [-1, 1]) {
        pen.moveTo(side * 0.018, 0.045);
        pen.bezierCurveTo(side * 0.03 + wave, 0.08, side * 0.004 - wave, 0.1, side * 0.022 + wave, 0.14);
      }
    }, 0.005);
    shape(context, ink(WHITE), ink(LINE), (pen) => {
      pen.moveTo(-0.034, -0.048);
      pen.lineTo(0.034, -0.048);
      pen.lineTo(0.027, 0.048);
      pen.lineTo(-0.027, 0.048);
      pen.closePath();
    });
    shape(context, ink(hex('#2f8f86')), null, (pen) => {
      pen.moveTo(-0.0335, -0.047);
      pen.lineTo(0.0335, -0.047);
      pen.lineTo(0.0318, -0.018);
      pen.quadraticCurveTo(0, -0.002, -0.0318, -0.018);
      pen.closePath();
    });
    shape(context, ink(hex('#e0a640')), ink(LINE, 0.8), (pen) => pen.arc(0, 0.014, 0.0145, 0, 7), 0.0016);
    shape(context, null, ink(LINE, 0.55), (pen) => {
      pen.moveTo(0, -0.048);
      pen.lineTo(0, 0.048);
    }, 0.0014);
  });
}

export function drawLetter(context, colours, options) {
  placed(context, options, () => {
    shape(context, colours.ink(WHITE, 'figure'), colours.ink(LINE, 'figure'), (pen) => pen.rect(-0.019, -0.0125, 0.038, 0.025), 0.002);
    shape(context, null, colours.ink(LINE, 'figure', 0.8), (pen) => {
      pen.moveTo(-0.019, -0.0125);
      pen.lineTo(0, 0.003);
      pen.lineTo(0.019, -0.0125);
    }, 0.0016);
  });
}

export function drawBowl(context, colours, { time, ...options }) {
  const ink = (colour, alpha) => colours.ink(colour, 'figure', alpha);
  placed(context, options, () => {
    shape(context, ink(hex('#7c3b34')), ink(LINE), (pen) => {
      pen.moveTo(-0.02, -0.018);
      pen.bezierCurveTo(-0.018, 0, -0.01, 0.001, -0.007, 0.001);
      pen.lineTo(0.007, 0.001);
      pen.bezierCurveTo(0.01, 0.001, 0.018, 0, 0.02, -0.018);
      pen.closePath();
    }, 0.0018);
    shape(context, null, ink(WHITE, 0.55), (pen) => {
      for (const side of [-0.006, 0.006]) {
        const drift = Math.sin(time * 1.4 + side * 200) * 0.005;
        pen.moveTo(side, -0.024);
        pen.bezierCurveTo(side + drift, -0.036, side - drift, -0.044, side + drift, -0.056);
      }
    }, 0.0026);
  });
}

export function drawCamera(context, colours, options) {
  const ink = (colour, alpha) => colours.ink(colour, 'figure', alpha);
  placed(context, options, () => {
    shape(context, null, ink(LINE), (pen) => {
      for (const foot of [-0.034, 0.004, 0.036]) {
        pen.moveTo(0, -0.15);
        pen.lineTo(foot, 0);
      }
    }, 0.0045);
    shape(context, ink(hex('#6d4a35')), ink(LINE), (pen) => pen.rect(-0.026, -0.19, 0.05, 0.04));
    shape(context, ink(hex('#2a2230')), ink(LINE), (pen) => pen.rect(-0.04, -0.18, 0.015, 0.02));
    shape(context, ink(hex('#2a2230')), null, (pen) => {
      pen.moveTo(0.022, -0.196);
      pen.quadraticCurveTo(0.055, -0.185, 0.05, -0.13);
      pen.lineTo(0.022, -0.15);
    });
  });
}

export function drawSparrow(context, colours, { flap = 0, time, ...options }) {
  const ink = (colour, alpha) => colours.ink(colour, 'figure', alpha);
  placed(context, options, () => {
    const nod = flap ? 0 : Math.max(0, Math.sin(time * 2.1) - 0.86) * 0.03;
    shape(context, ink(hex('#7a5136')), ink(LINE), (pen) => {
      pen.moveTo(-0.024, -0.006);
      pen.quadraticCurveTo(-0.012, -0.016, -0.002, -0.0185);
      pen.quadraticCurveTo(0.003, -0.0275 + nod, 0.0115, -0.024 + nod);
      pen.lineTo(0.0175, -0.0205 + nod);
      pen.lineTo(0.0125, -0.018 + nod);
      pen.quadraticCurveTo(0.013, -0.003, 0, -0.002);
      pen.quadraticCurveTo(-0.01, -0.001, -0.024, -0.006);
    }, 0.0018);
    shape(context, ink(WHITE), null, (pen) => {
      pen.ellipse(0.005, -0.0095, 0.006, 0.005, -0.4, 0, 7);
    });
    shape(context, ink(LINE), null, (pen) => pen.arc(0.0085, -0.0215 + nod, 0.0011, 0, 7));
    if (flap) {
      const beat = Math.sin(time * 38) * 0.02;
      shape(context, ink(hex('#5d3c28')), ink(LINE), (pen) => {
        pen.moveTo(0.002, -0.014);
        pen.quadraticCurveTo(-0.012, -0.016 - beat * 1.5, -0.022, -0.012 - beat * 1.6);
        pen.quadraticCurveTo(-0.012, -0.008, -0.004, -0.01);
      }, 0.0016);
    } else {
      shape(context, null, ink(LINE), (pen) => {
        pen.moveTo(-0.001, -0.002);
        pen.lineTo(-0.001, 0.002);
        pen.moveTo(0.004, -0.002);
        pen.lineTo(0.004, 0.002);
      }, 0.0014);
    }
  });
}

export function drawHouse(context, colours, { x, y, scale, lit }) {
  const ink = (colour, alpha) => colours.ink(colour, 'village', alpha);
  placed(context, { x, y, scale }, () => {
    shape(context, ink(hex('#cdb898')), ink(LINE, 0.9), (pen) => pen.rect(-0.03, -0.026, 0.06, 0.027), 0.0018);
    shape(context, colours.glow([255, 196, 104], 'village', clamp(lit)), null, (pen) => {
      pen.rect(-0.019, -0.019, 0.014, 0.013);
      pen.rect(0.005, -0.019, 0.014, 0.013);
    });
    shape(context, null, ink(LINE, 0.7), (pen) => {
      pen.rect(-0.019, -0.019, 0.014, 0.013);
      pen.rect(0.005, -0.019, 0.014, 0.013);
    }, 0.0014);
    shape(context, ink(hex('#8a6f52')), ink(LINE), (pen) => {
      pen.moveTo(-0.043, -0.022);
      pen.lineTo(-0.016, -0.067);
      pen.lineTo(0.016, -0.067);
      pen.lineTo(0.043, -0.022);
      pen.closePath();
    }, 0.0018);
  });
}
