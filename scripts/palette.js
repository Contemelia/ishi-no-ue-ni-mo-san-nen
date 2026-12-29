// Colour. Early Japanese prints were blue only (aizuri-e); full colour came later.
// Every colour here is stored in full and pushed back to blue until the warmth of
// the stone has reached that part of the picture.

export const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
export const lerp = (from, to, amount) => from + (to - from) * amount;
export const fraction = (value) => value - Math.floor(value);
export const smooth = (from, to, value) => {
  const amount = clamp((value - from) / (to - from));
  return amount * amount * (3 - 2 * amount);
};
/** 1 inside [start, end], easing in and out over `edge` on both sides. */
export const during = (value, start, end, edge) =>
  smooth(start - edge, start, value) * (1 - smooth(end, end + edge, value));

export const mix = (first, second, amount) => [
  lerp(first[0], second[0], amount),
  lerp(first[1], second[1], amount),
  lerp(first[2], second[2], amount),
];

export const hex = (text) => [1, 3, 5].map((start) => parseInt(text.slice(start, start + 2), 16));

export function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** Reads a list of [position, colour] stops at `position`. */
export function along(stops, position) {
  for (let index = 1; index < stops.length; index += 1) {
    if (position <= stops[index][0]) {
      const [startAt, startColour] = stops[index - 1];
      const [endAt, endColour] = stops[index];
      return mix(startColour, endColour, (position - startAt) / (endAt - startAt || 1));
    }
  }
  return stops[stops.length - 1][1];
}

const BLUES = [
  [0, hex('#0a1734')],
  [0.22, hex('#173163')],
  [0.45, hex('#35609c')],
  [0.7, hex('#86a8cd')],
  [0.88, hex('#d3dfe8')],
  [1, hex('#f3f5f1')],
];

const luminance = (colour) => (colour[0] * 0.299 + colour[1] * 0.587 + colour[2] * 0.114) / 255;

// Time of day runs from 0 (midnight) through 0.5 (noon) to 1.
const LIGHT = [
  [0, [0.38, 0.47, 0.72]],
  [0.2, [0.4, 0.49, 0.74]],
  [0.28, [0.86, 0.77, 0.8]],
  [0.37, [1, 1, 1]],
  [0.65, [1, 0.99, 0.96]],
  [0.75, [0.98, 0.78, 0.7]],
  [0.84, [0.43, 0.5, 0.74]],
  [1, [0.38, 0.47, 0.72]],
];

const skyStops = (night, dawn, day, dusk) => [
  [0, hex(night)], [0.2, hex(night)], [0.28, hex(dawn)], [0.38, hex(day)],
  [0.64, hex(day)], [0.75, hex(dusk)], [0.85, hex(night)], [1, hex(night)],
];
const SKY_TOP = skyStops('#0b1736', '#44608f', '#2f6da8', '#2c3e74');
const SKY_MIDDLE = skyStops('#1a2f5c', '#c9a1ad', '#93bdd2', '#b3677f');
const SKY_LOW = skyStops('#38527f', '#f5d4ae', '#f0eedc', '#f2ab6b');

// How warm the stone must be (in years) before colour arrives in each part.
const ARRIVAL = {
  stone: [0.04, 0.7],
  figure: [0.35, 1.15],
  tree: [0.6, 1.45],
  hill: [0.75, 1.65],
  village: [1.15, 2.1],
  mountain: [1.6, 2.5],
  sky: [2.0, 2.95],
};

/** Builds the colour functions for one frame. */
export function printing(warmYears, timeOfDay, gloom) {
  const level = {};
  for (const [zone, [start, end]] of Object.entries(ARRIVAL)) level[zone] = smooth(start, end, warmYears);

  const light = along(LIGHT, timeOfDay).map((channel, index) => channel * lerp(1, [0.74, 0.79, 0.85][index], gloom));
  const dark = 1 - smooth(0.2, 0.3, timeOfDay) + smooth(0.74, 0.85, timeOfDay);

  const press = (colour, zone) => mix(along(BLUES, luminance(colour)), colour, level[zone]);
  const css = (colour, alpha) =>
    `rgba(${Math.round(colour[0])},${Math.round(colour[1])},${Math.round(colour[2])},${alpha})`;

  return {
    level,
    dark: clamp(dark),
    /** A colour under the current light. */
    ink: (colour, zone, alpha = 1) =>
      css(press([colour[0] * light[0], colour[1] * light[1], colour[2] * light[2]], zone), alpha),
    /** Snow and paper, which stay bright in poor light. */
    pale: (colour, zone, alpha = 1, paleness = 1) =>
      css(press(colour.map((channel, index) => channel * lerp(light[index], 1, 0.62 * paleness)), zone), alpha),
    /** A colour that makes its own light: lanterns, windows, fireflies, the sky. */
    glow: (colour, zone, alpha = 1) => css(press(colour, zone), alpha),
    sky: {
      top: mix(along(SKY_TOP, timeOfDay), hex('#4b5a6d'), gloom * 0.6),
      middle: mix(along(SKY_MIDDLE, timeOfDay), hex('#8b98a3'), gloom * 0.6),
      low: mix(along(SKY_LOW, timeOfDay), hex('#b7bdbd'), gloom * 0.55),
    },
  };
}
