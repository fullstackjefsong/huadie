import type { Key } from '../i18n';

/** Illusions stop mattering at forty (不惑); words stop mattering at sixty (耳顺). */
export type Tag = 'illusion' | 'words';

export interface Kind {
  air: boolean;
  width: number;
  /** Heights above the ground; ground obstacles have bottom 0 and must be jumped, air obstacles must be crouched under. */
  top: number;
  bottom: number;
  label: Key;
  tag?: Tag;
  glyph?: { zh: string; en: string };
}

const ground = (width: number, top: number, label: Key, tag?: Tag): Kind => ({ air: false, width, top, bottom: 0, label, tag });
const air = (width: number, label: Key, tag?: Tag, glyph?: string | { zh: string; en: string }): Kind => ({
  air: true,
  width,
  top: 108,
  bottom: 58,
  label,
  tag,
  glyph: typeof glyph === 'string' ? { zh: glyph, en: glyph } : glyph,
});

export const KINDS = {
  homework: ground(50, 36, 'obHomework'),
  exam: ground(46, 40, 'obExam'),
  gaokao: ground(54, 44, 'obGaokao'),
  phone: ground(40, 42, 'obPhone', 'illusion'),
  rejection: ground(54, 34, 'obRejection'),
  bills: ground(46, 42, 'obBills'),
  mortgage: ground(62, 46, 'obMortgage'),
  overtime: ground(60, 38, 'obOvertime'),
  layoff: ground(58, 40, 'obLayoff'),
  checkup: ground(44, 44, 'obCheckup'),
  illness: ground(66, 38, 'obIllness'),
  farewell: ground(42, 46, 'obFarewell'),
  nest: ground(60, 30, 'obNest'),
  pills: ground(40, 40, 'obPills'),
  taunt: air(80, 'obTaunt', 'words', { zh: '哈哈', en: 'HA HA' }),
  compare: air(80, 'obCompare', 'illusion'),
  peers: air(84, 'obPeers', 'illusion'),
  likes: air(76, 'obLikes', 'illusion', '99+'),
  heartbreak: air(72, 'obHeartbreak'),
  deadline: air(72, 'obDeadline'),
  nag: air(80, 'obNag', 'words', '?'),
  boss: air(76, 'obBoss'),
  anxiety: air(84, 'obAnxiety'),
  rebel: air(84, 'obRebel', 'words', '!'),
  gossip: air(80, 'obGossip', 'words', '…'),
  criticism: air(80, 'obCriticism', 'words'),
  praise: air(80, 'obPraise', 'words', { zh: '好！', en: 'Bravo' }),
  ageism: air(80, 'obAgeism', 'words', { zh: '老了', en: 'too old' }),
} satisfies Record<string, Kind>;

export type KindId = keyof typeof KINDS;
export type DreamId = 'storm' | 'fever';
export type FormId = 'young' | 'adult' | 'middle' | 'mature' | 'elder' | 'sage';

export interface Placed { kind: KindId; x: number }

export interface Leg {
  from: number;
  to: number;
  /** Time moves at this pace (px/s); the traveler never controls it. */
  speed: number;
  travel: number;
  /** Charge spent per year of this stretch of life. */
  drain: number;
  stumbleCost: number;
  form: FormId;
  stage: Key;
  idle: Key;
  dreams: { kind: DreamId; x: number }[];
  obstacles: Placed[];
  marks: { age: number; key: Key }[];
  passes: Tag[];
  foresight: boolean;
  free: boolean;
}

const at = (...pairs: [KindId, number][]): Placed[] => pairs.map(([kind, x]) => ({ kind, x }));
const marks = (...pairs: [number, Key][]) => pairs.map(([age, key]) => ({ age, key }));

export const LEGS: Leg[] = [
  {
    from: 0, to: 15, speed: 260, travel: 5400, drain: 1, stumbleCost: 1, form: 'young', stage: 'stChild', idle: 'hintTime',
    dreams: [{ kind: 'storm', x: 380 }, { kind: 'fever', x: 820 }],
    obstacles: at(['homework', 1650], ['taunt', 2350], ['exam', 3000], ['compare', 3650], ['phone', 4250], ['heartbreak', 4850]),
    marks: marks([3, 'mk3'], [7, 'mk7'], [11, 'mk11'], [14, 'mk14']),
    passes: [], foresight: false, free: false,
  },
  {
    from: 15, to: 30, speed: 280, travel: 5600, drain: 1, stumbleCost: 0.5, form: 'young', stage: 'stStudy', idle: 'l1Idle',
    dreams: [],
    obstacles: at(
      ['gaokao', 520], ['likes', 1150], ['rejection', 1750], ['heartbreak', 2330], ['phone', 2880],
      ['peers', 3420], ['rejection', 3950], ['deadline', 4450], ['bills', 4980],
    ),
    marks: marks([20, 'mk20'], [25, 'mk25'], [29, 'mk29']),
    passes: [], foresight: false, free: false,
  },
  {
    from: 30, to: 40, speed: 330, travel: 4125, drain: 0.9, stumbleCost: 0.5, form: 'adult', stage: 'stStand', idle: 'l2Idle',
    dreams: [],
    obstacles: at(
      ['mortgage', 380], ['nag', 760], ['overtime', 1120], ['deadline', 1480], ['bills', 1860], ['boss', 2230],
      ['mortgage', 2580], ['likes', 2930], ['overtime', 3280], ['peers', 3640],
    ),
    marks: marks([33, 'mk33'], [36, 'mk36'], [39, 'mk39']),
    passes: [], foresight: false, free: false,
  },
  {
    from: 40, to: 50, speed: 360, travel: 4140, drain: 0.8, stumbleCost: 0.5, form: 'middle', stage: 'stClear', idle: 'l3Idle',
    dreams: [],
    obstacles: at(
      ['layoff', 380], ['peers', 700], ['rebel', 1020], ['checkup', 1380], ['phone', 1680], ['anxiety', 1980],
      ['illness', 2360], ['likes', 2680], ['deadline', 2980], ['layoff', 3360], ['compare', 3620], ['mortgage', 3800],
    ),
    marks: marks([42, 'mk42'], [45, 'mk45'], [49, 'mk49']),
    passes: ['illusion'], foresight: false, free: false,
  },
  {
    from: 50, to: 60, speed: 350, travel: 4200, drain: 0.8, stumbleCost: 0.5, form: 'mature', stage: 'stMandate', idle: 'l4Idle',
    dreams: [],
    obstacles: at(
      ['checkup', 380], ['criticism', 730], ['nest', 1100], ['gossip', 1450], ['layoff', 1800], ['anxiety', 2150],
      ['farewell', 2520], ['praise', 2860], ['pills', 3220], ['criticism', 3560], ['farewell', 3880],
    ),
    marks: marks([52, 'mk52'], [55, 'mk55'], [59, 'mk59']),
    passes: ['illusion'], foresight: true, free: false,
  },
  {
    from: 60, to: 70, speed: 250, travel: 4500, drain: 0.5, stumbleCost: 0.5, form: 'elder', stage: 'stEar', idle: 'l5Idle',
    dreams: [],
    obstacles: at(
      ['ageism', 420], ['pills', 920], ['praise', 1400], ['gossip', 1880], ['farewell', 2380],
      ['criticism', 2880], ['checkup', 3380], ['ageism', 3880],
    ),
    marks: marks([62, 'mk62'], [65, 'mk65'], [69, 'mk69']),
    passes: ['illusion', 'words'], foresight: true, free: false,
  },
  {
    from: 70, to: 80, speed: 200, travel: 8000, drain: 0.5, stumbleCost: 0, form: 'sage', stage: 'stFree', idle: 'l6Idle',
    dreams: [],
    // The burdens of a whole life return as faint ink; passing through them makes them bloom.
    obstacles: at(
      ['homework', 450], ['taunt', 880], ['exam', 1310], ['heartbreak', 1740], ['gaokao', 2170], ['nag', 2600],
      ['mortgage', 3030], ['deadline', 3460], ['layoff', 3890], ['criticism', 4320], ['illness', 4750], ['farewell', 5180], ['ageism', 5610],
    ),
    marks: [],
    passes: ['illusion', 'words'], foresight: false, free: true,
  },
];

export interface Station {
  heading: Key;
  verse: Key;
  prompt?: Key;
  /** Option A follows the Analects station; option B is the alternative. Card order is shuffled when shown. */
  a?: { title: Key; body: Key; outcome: Key };
  b?: { title: Key; body: Key; outcome: Key };
  update: Key;
  arrival?: { outcome: Key; go: Key };
}

const choice = (p: string): Station => ({
  heading: `${p}Heading` as Key,
  verse: `${p}Verse` as Key,
  prompt: `${p}Prompt` as Key,
  a: { title: `${p}ATitle` as Key, body: `${p}ABody` as Key, outcome: `${p}AOutcome` as Key },
  b: { title: `${p}BTitle` as Key, body: `${p}BBody` as Key, outcome: `${p}BOutcome` as Key },
  update: `${p}AUpdate` as Key,
});

/** STATIONS[i] is reached at the end of LEGS[i]. */
export const STATIONS: Station[] = [
  choice('s15'),
  choice('s30'),
  choice('s40'),
  choice('s50'),
  choice('s60'),
  { heading: 's70Heading', verse: 's70Verse', update: 's70Update', arrival: { outcome: 's70Outcome', go: 's70Go' } },
];

export const BODY = { halfWidth: 18, stand: 113, duck: 46 };

/** Rise is held aloft while the jump is held, hangs briefly at the apex, and falls faster than it rose. */
export const JUMP = {
  velocity: 600,
  gravityUp: 1800,
  gravityCut: 4000,
  gravityDown: 2400,
  apexBand: 110,
  apexScale: 0.45,
  buffer: 0.13,
};

export const FREE = {
  velocity: 470,
  glideGravity: 520,
  glideFall: 110,
  diveGravity: 3400,
  ceiling: 360,
  morphStart: 0.72,
  morphSpan: 0.12,
};

export const FREE_BLOSSOMS = Array.from({ length: 22 }, (_, i) => ({
  x: 620 + i * 300,
  lift: 70 + Math.round(270 * Math.abs(Math.sin(i * 1.9 + 0.4))),
}));

export interface Body { lift: number; velocity: number }

/** Advances a body by one step; returns true on the step it lands. */
export function fall(body: Body, dt: number, holding: boolean, free = false, diving = false): boolean {
  if (body.lift <= 0 && body.velocity <= 0) {
    body.lift = 0;
    body.velocity = 0;
    return false;
  }
  let gravity = body.velocity > 0 ? (holding ? JUMP.gravityUp : JUMP.gravityCut) : JUMP.gravityDown;
  if (holding && Math.abs(body.velocity) < JUMP.apexBand) gravity *= JUMP.apexScale;
  if (free && body.velocity <= 0) gravity = diving ? FREE.diveGravity : holding ? FREE.glideGravity : JUMP.gravityDown * 0.6;
  body.velocity -= gravity * dt;
  if (free && holding && !diving) body.velocity = Math.max(body.velocity, -FREE.glideFall);
  body.lift += body.velocity * dt;
  if (free && body.lift > FREE.ceiling) {
    body.lift = FREE.ceiling;
    body.velocity = Math.min(body.velocity, 0);
  }
  if (body.lift <= 0) {
    body.lift = 0;
    body.velocity = 0;
    return true;
  }
  return false;
}

/** Seconds from takeoff to the apex of a fully held jump. */
export function timeToApex(): number {
  const body = { lift: 0, velocity: JUMP.velocity };
  let t = 0;
  while (body.velocity > 0) {
    fall(body, 1 / 120, true);
    t += 1 / 120;
  }
  return t;
}

/** Charge left at an age, before stumbles; earlier stretches of life drain at their own rates. */
export function baseCharge(leg: number, age: number): number {
  let spent = 0;
  for (let i = 0; i < leg; i++) spent += (LEGS[i].to - LEGS[i].from) * LEGS[i].drain;
  spent += (age - LEGS[leg].from) * LEGS[leg].drain;
  return 100 - spent;
}

export function overlapsX(position: number, x: number, width: number): boolean {
  return position + BODY.halfWidth > x && position - BODY.halfWidth < x + width;
}
