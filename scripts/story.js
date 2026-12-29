// Everything that happens on the hill, in years since sitting down.
// A season lasts a quarter of a year and holds exactly one day, so an event's
// place in the year also decides its time of day (see `timeOfDay`).

export const LENGTH = 3;

export const MODES = {
  minutes: {
    name: 'Nine minutes',
    pace: 'Three minutes to a year.',
    secondsPerYear: 180,
    countsWhileHidden: false,
    holdSeconds: 1.3,
    pauseLabel: 'Pause',
  },
  hours: {
    name: 'Three hours',
    pace: 'An hour to a year. Leave it open in another tab.',
    secondsPerYear: 3600,
    countsWhileHidden: true,
    holdSeconds: 2,
    pauseLabel: 'Pause',
  },
  years: {
    name: 'Three years',
    pace: 'A year to a year, even with the page closed.',
    secondsPerYear: 365.25 * 86400,
    realTime: true,
    holdSeconds: 4,
    pauseLabel: 'Look away',
  },
};

export const timeOfDay = (years) => (0.28 + Math.min(years, LENGTH) * 4) % 1;

/** Things worth standing up for. */
export const TEMPTATIONS = [
  {
    id: 'cat', from: 0.05, to: 0.14, walk: 1,
    say: 'A cat. Just out of reach.',
    button: 'Stroke the cat',
    stayed: 'The cat notes that you did not chase it.',
    reason: 'a cat',
    title: 'A cat',
    ending: 'You got up to stroke the cat. It allowed this for four seconds, then remembered an appointment.',
  },
  {
    id: 'coat', from: 0.17, to: 0.24, walk: 1,
    say: 'It is very cold. You own a coat. It is at home.',
    button: 'Go home for the coat',
    stayed: 'You decide that cold is mostly an opinion.',
    reason: 'a coat',
    title: 'A coat',
    ending: 'You went home for your coat. It is a good coat. By the time you had found the other glove, the stone was cold again.',
  },
  {
    id: 'kite', from: 0.28, to: 0.37, walk: 1,
    say: 'A kite comes down beside you. Its owner looks at you hopefully.',
    button: 'Throw the kite back',
    stayed: 'The child fetches it, and looks at you with new respect.',
    reason: 'a kite',
    title: 'A kite',
    ending: 'You threw the kite back, and then you had one turn with it, and then it was dark.',
  },
  {
    id: 'name', from: 0.54, to: 0.62, walk: 1,
    say: 'Somebody in the village is calling your name.',
    button: 'See who it is',
    stayed: 'They were calling a different you.',
    reason: 'somebody calling my name',
    title: 'Your name',
    ending: 'They wanted somebody else with your name. You helped them move a cupboard anyway.',
  },
  {
    id: 'rain', from: 0.79, to: 0.89, walk: -1,
    say: 'It begins to rain.',
    button: 'Get out of the rain',
    stayed: 'You are now as wet as it is possible to be. It gets easier from here.',
    reason: 'the rain',
    title: 'The rain',
    ending: 'You ran for shelter. The rain stopped as you arrived, as it does.',
  },
  {
    id: 'soup', from: 1.07, to: 1.16, walk: 1,
    say: 'Somebody down there has made soup. You can smell the spring onions.',
    button: 'Go and have soup',
    stayed: 'You stay. Lights move about in the village.',
    reason: 'soup',
    title: 'Soup',
    ending: 'It was extremely good soup. You had two bowls. During the second one you thought about the stone.',
  },
  {
    id: 'foot', from: 1.27, to: 1.335, walk: 1,
    say: 'Your left foot has fallen asleep.',
    button: 'Walk it off',
    stayed: 'The foot wakes up. It remembers nothing.',
    reason: 'my left foot',
    title: 'Your left foot',
    ending: 'You walked it off. The foot was grateful. The stone was not consulted.',
  },
  {
    id: 'better', from: 1.52, to: 1.605, walk: 1,
    say: 'There is another stone over there. It is in the sun.',
    button: 'Try the other stone',
    stayed: 'The sun moves. The other stone is in the shade now.',
    reason: 'a better stone',
    title: 'A better stone',
    ending: 'The other stone was warmer, for an afternoon. Then the sun went round, and you had two cold stones.',
  },
  {
    id: 'festival', from: 1.64, to: 1.73, walk: 1,
    say: 'The summer festival. Drums, lanterns, something fried on a stick.',
    button: 'Go to the festival',
    stayed: 'From up here you saw every firework at once.',
    reason: 'the summer festival',
    title: 'The festival',
    ending: 'You danced badly and ate the thing on the stick. It was a wonderful night. You would do it again.',
  },
  {
    id: 'letter', from: 1.79, to: 1.87, walk: -1,
    say: 'A letter blows past. It might be for you.',
    button: 'Catch the letter',
    stayed: 'The tree has caught it. It is in no hurry to tell you what it says.',
    reason: 'a letter',
    title: 'A letter',
    ending: 'You caught the letter. It was for you. It said: stay where you are, I am on my way.',
  },
  {
    id: 'promotion', from: 2.04, to: 2.13, walk: 1,
    say: 'A man has come about your work. They would like to make you Head of Sitting. There is a meeting.',
    button: 'Attend the meeting',
    stayed: 'He writes something down, and leaves you to get on with it.',
    reason: 'a promotion',
    title: 'A promotion',
    ending: 'You are now Head of Sitting. It is all standing meetings.',
  },
  {
    id: 'lap', from: 2.27, to: 2.42, walk: 1, blocked: true,
    say: 'The cat is asleep on your lap.',
    button: 'You can’t. The cat’s asleep.',
    stayed: 'The cat gets down, and behaves as if none of that happened.',
  },
  {
    id: 'photograph', from: 2.56, to: 2.635, walk: -1,
    say: 'A photographer asks if you could step out of the picture.',
    button: 'Step out of the picture',
    stayed: 'She takes it with you in it. It wins a small prize.',
    reason: 'a photograph',
    title: 'A photograph',
    ending: 'You stepped out of the picture. It is a nice picture of a stone.',
  },
  {
    id: 'close', from: 2.87, to: 2.975, walk: 1,
    say: 'Two years and eleven months. That is basically three years.',
    button: 'Call it three years',
    stayed: 'It was not basically three years.',
    reason: 'no reason, one month early',
    title: 'Close enough',
    ending: 'You called it three years. The stone was lukewarm. You will always wonder.',
  },
];

/** Endings that need no invitation. */
export const OTHER_ENDINGS = {
  instant: {
    title: 'Straight away',
    reason: 'no reason, straight away',
    ending: 'You sat down, and then you stood up. Technically, that was a squat.',
  },
  nothing: {
    title: 'Nothing in particular',
    reason: 'nothing in particular',
    ending: 'You stood up. Nobody had asked you to. You looked around for a while, as though you had meant to.',
  },
  warm: {
    title: 'Three years',
    ending: 'You stood up. The stone stayed warm. The cat had been waiting for exactly this.',
  },
  still: {
    title: 'No reason to',
    ending: 'The stone was warm, you were free to go, and you stayed where you were.',
  },
};

export const LEDGER = [
  ...TEMPTATIONS.filter((temptation) => !temptation.blocked).map(({ id, title, ending }) => ({ id, title, ending })),
  ...Object.entries(OTHER_ENDINGS).map(([id, { title, ending }]) => ({ id, title, ending })),
];

/** Things that happen without asking anything of you. */
export const NOTES = [
  { at: 0.395, say: 'Something green has come up beside the stone.' },
  { at: 0.665, say: 'Fireflies. They think you are part of the hill.' },
  { at: 0.975, say: 'One year. The stone is still cold. You have got quite good at it, though.' },
  { at: 1.185, say: 'A neighbour brings the soup up to you, and a shawl. You had not said anything.' },
  { at: 1.365, say: 'The child ties the kite to your tree. It is your tree now, apparently.' },
  { at: 1.975, say: 'Two years. There is moss on the stone, and possibly on you.' },
  { at: 2.18, say: 'Snow is settling on everything except the stone.' },
  { at: 2.505, say: 'It rains. The tree deals with most of it.' },
  { at: 2.67, say: 'This year the festival has come up the hill to you.' },
  { at: 2.79, say: 'The letter works loose from the tree. It says: stay where you are, I am on my way.' },
  { at: 2.825, say: 'And here they are.' },
];

export const FINISH = [
  { after: 0, say: 'The stone is warm.' },
  { after: 14, say: 'You can stand up now.' },
  { after: 34, say: 'You really can.' },
  { after: 54, say: 'Suit yourself.' },
];
export const STILL_AFTER = 75;

/** What the button says when it has nothing better to offer. */
export const MUTTERS = [
  'Stand up',
  'Stretch your legs',
  'Just for a second',
  'It’s only a stone',
  'Have a little walk',
  'Nobody’s watching',
  'You could come back',
  'You’ve made your point',
];

/** What a slow breath tells you about the stone, coldest first. */
export const READINGS = [
  [0.1, ['Cold.', 'Very cold.', 'Cold, even for a stone.']],
  [0.28, ['Still cold.', 'Cold, but familiar.', 'No change that you could prove.']],
  [0.46, ['Less cold, possibly.', 'Was that the stone, or was that you?', 'Cold with something behind it.']],
  [0.64, ['Not cold.', 'There is something in there.', 'About as warm as a pocket.']],
  [0.82, ['Nearly warm.', 'Warm, if you don’t think about it.', 'Warmer than the cat.']],
  [0.999, ['Almost.', 'Very nearly.', 'Any day now.']],
  [2, ['Warm.']],
];

const ORDINALS = ['First', 'Second', 'Third'];
const SEASONS = ['winter', 'spring', 'summer', 'autumn'];

export function seasonName(years) {
  if (years >= LENGTH) return 'Three years';
  return `${ORDINALS[Math.floor(years)]} ${SEASONS[Math.floor((years % 1) * 4)]}`;
}

export function spellDuration(years) {
  if (years >= LENGTH) return '3 years';
  const days = Math.floor(years * 365.25);
  if (days < 1) return 'less than a day';
  const count = (number, unit) => `${number} ${unit}${number === 1 ? '' : 's'}`;
  const months = Math.floor(years * 12);
  if (months < 1) return count(days, 'day');
  const parts = [];
  if (months >= 12) parts.push(count(Math.floor(months / 12), 'year'));
  if (months % 12) parts.push(count(months % 12, 'month'));
  return parts.join(' and ');
}

export const temptationAt = (years) =>
  TEMPTATIONS.find((temptation) => years >= temptation.from && years < temptation.to) ?? null;
