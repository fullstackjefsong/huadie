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
  // Found only on the other path.
  trend: ground(50, 40, 'obTrend'),
  trendAir: air(80, 'obTrend'),
  crisis: ground(64, 150, 'obCrisis'),
  restart: ground(52, 36, 'obRestart'),
  tide: ground(380, 26, 'obTide'),
  antiaging: ground(42, 44, 'obAntiaging'),
  filter: air(80, 'obFilter'),
} satisfies Record<string, Kind>;

export type KindId = keyof typeof KINDS;

/**
 * A stumble also leaves a software fault. On the stations' path, self-repair patches it within seconds;
 * on the other path nothing patches it, so faults persist across legs and stack until a station is taken.
 */
export type Bug = 'lag' | 'fog' | 'jitter' | 'weak';
const BUGS: Partial<Record<KindId, Bug>> = {
  phone: 'lag', likes: 'lag', peers: 'lag', compare: 'lag', trend: 'lag', trendAir: 'lag', filter: 'lag',
  anxiety: 'fog', deadline: 'fog', overtime: 'fog', boss: 'fog', checkup: 'fog', illness: 'fog', crisis: 'fog', tide: 'fog',
  taunt: 'jitter', nag: 'jitter', rebel: 'jitter', gossip: 'jitter', criticism: 'jitter', praise: 'jitter', ageism: 'jitter',
  heartbreak: 'jitter', rejection: 'jitter',
};
export const bugOf = (kind: KindId): Bug => BUGS[kind] ?? 'weak';
export const BUG_TIME = { patched: 3, max: 6 };
export const INPUT_LAG = 0.12;

/** The other path runs a little faster: lighter, brighter, and quicker to spend. */
export const B_SPEED = 1.06;

/** Station indices whose software updates change how the road behaves. */
export const UPDATE = { will: 0, stand: 1, clear: 2, mandate: 3, ear: 4 } as const;
export type DreamId = 'storm' | 'fever';
export type FormId = 'young' | 'adult' | 'middle' | 'mature' | 'elder' | 'sage';

export interface Placed { kind: KindId; x: number }
/** An obstacle met only on the other path; a pair is one real obstacle and one mirage, never knowable in advance. */
export type Extra = Placed | { pair: [KindId, KindId]; x: number };

export interface Leg {
  from: number;
  to: number;
  /** Time moves at this pace (px/s); the traveler never controls it. */
  speed: number;
  travel: number;
  /** Charge spent per year of this stretch of life on the stations' path. */
  drain: number;
  /** Extra charge spent per year when the previous station was declined; no dodge can avoid it. */
  bDrain: number;
  /** Charge a stumble costs before Will 1.0 halves it. */
  stumbleCost: number;
  form: FormId;
  stage: Key;
  idle: Key;
  dreams: { kind: DreamId; x: number }[];
  obstacles: Placed[];
  extras: Extra[];
  marks: { age: number; key: Key }[];
  free: boolean;
}

const at = (...pairs: [KindId, number][]): Placed[] => pairs.map(([kind, x]) => ({ kind, x }));
const marks = (...pairs: [number, Key][]) => pairs.map(([age, key]) => ({ age, key }));
export const PAIR_GAP = 150;

/**
 * Lays out a busy stretch of life: waves of obstacles separated by breathing space.
 * On the other path, each breathing space holds that path's own obstacle instead.
 */
function course(kinds: KindId[], rests: (KindId | [KindId, KindId])[], wave = 5, gaps = [350, 370, 340, 380, 360], rest = 1100) {
  const obstacles: Placed[] = [];
  const extras: Extra[] = [];
  let x = 380;
  kinds.forEach((kind, i) => {
    obstacles.push({ kind, x });
    if (i === kinds.length - 1) return;
    if ((i + 1) % wave) {
      x += gaps[i % gaps.length];
      return;
    }
    const spec = rests[(i + 1) / wave - 1];
    const centre = x + (KINDS[kind].width + rest) / 2;
    if (typeof spec === 'string') extras.push({ kind: spec, x: Math.round(centre - KINDS[spec].width / 2) });
    else if (spec) extras.push({ pair: spec, x: Math.round(centre - (PAIR_GAP + KINDS[spec[1]].width) / 2) });
    x += rest;
  });
  return { obstacles, extras, travel: x + 450 };
}

const L30 = course(
  ['mortgage', 'nag', 'overtime', 'deadline', 'bills', 'boss', 'mortgage', 'likes', 'overtime', 'peers', 'anxiety',
    'bills', 'nag', 'deadline', 'layoff', 'overtime', 'boss', 'mortgage', 'compare', 'bills', 'deadline', 'mortgage'],
  ['crisis', 'trend', 'restart', 'trend'],
  5, [340, 360, 330, 370, 350],
);
const L40 = course(
  ['layoff', 'peers', 'rebel', 'checkup', 'phone', 'anxiety', 'illness', 'likes', 'deadline', 'layoff', 'compare', 'mortgage',
    'checkup', 'peers', 'overtime', 'rebel', 'illness', 'phone', 'anxiety', 'layoff', 'likes', 'checkup', 'compare', 'mortgage'],
  [['checkup', 'anxiety'], ['layoff', 'peers'], 'trend', ['phone', 'compare']],
);
const L50 = course(
  ['checkup', 'criticism', 'nest', 'gossip', 'layoff', 'anxiety', 'farewell', 'praise', 'pills', 'criticism', 'nest',
    'gossip', 'checkup', 'illness', 'praise', 'farewell', 'criticism', 'pills', 'anxiety', 'layoff', 'farewell'],
  ['tide', 'antiaging', 'tide', 'antiaging'],
);

export const LEGS: Leg[] = [
  {
    from: 0, to: 15, speed: 260, travel: 5400, drain: 1, bDrain: 0, stumbleCost: 1, form: 'young', stage: 'stChild', idle: 'hintTime',
    dreams: [{ kind: 'storm', x: 380 }, { kind: 'fever', x: 820 }],
    obstacles: at(['homework', 1650], ['taunt', 2350], ['exam', 3000], ['compare', 3650], ['phone', 4250], ['heartbreak', 4850]),
    extras: [],
    marks: marks([3, 'mk3'], [7, 'mk7'], [11, 'mk11'], [14, 'mk14']),
    free: false,
  },
  {
    from: 15, to: 30, speed: 280, travel: 5600, drain: 1, bDrain: 0.1, stumbleCost: 1, form: 'young', stage: 'stStudy', idle: 'l1Idle',
    dreams: [],
    obstacles: at(
      ['gaokao', 520], ['likes', 1150], ['rejection', 1750], ['heartbreak', 2330], ['phone', 2880],
      ['peers', 3420], ['rejection', 3950], ['deadline', 4450], ['bills', 4980],
    ),
    extras: at(['trend', 837], ['trend', 2616], ['trend', 4202]),
    marks: marks([20, 'mk20'], [25, 'mk25'], [29, 'mk29']),
    free: false,
  },
  {
    from: 30, to: 40, speed: 330, ...L30, drain: 0.9, bDrain: 0.4, stumbleCost: 2, form: 'adult', stage: 'stStand', idle: 'l2Idle',
    dreams: [],
    marks: marks([33, 'mk33'], [36, 'mk36'], [39, 'mk39']),
    free: false,
  },
  {
    from: 40, to: 50, speed: 360, ...L40, drain: 0.8, bDrain: 0.5, stumbleCost: 2, form: 'middle', stage: 'stClear', idle: 'l3Idle',
    dreams: [],
    marks: marks([42, 'mk42'], [45, 'mk45'], [49, 'mk49']),
    free: false,
  },
  {
    from: 50, to: 60, speed: 350, ...L50, drain: 0.8, bDrain: 0.5, stumbleCost: 2, form: 'mature', stage: 'stMandate', idle: 'l4Idle',
    dreams: [],
    marks: marks([52, 'mk52'], [55, 'mk55'], [59, 'mk59']),
    free: false,
  },
  {
    from: 60, to: 70, speed: 250, travel: 4500, drain: 0.5, bDrain: 0.4, stumbleCost: 1, form: 'elder', stage: 'stEar', idle: 'l5Idle',
    dreams: [],
    obstacles: at(
      ['ageism', 420], ['pills', 920], ['praise', 1400], ['gossip', 1880], ['farewell', 2380],
      ['criticism', 2880], ['checkup', 3380], ['ageism', 3880],
    ),
    // On the other path, which self is real: the filtered face or the fight against age? Only passing through tells.
    extras: [{ pair: ['antiaging', 'filter'], x: 1110 }, { kind: 'antiaging', x: 2147 }, { pair: ['antiaging', 'filter'], x: 3080 }],
    marks: marks([62, 'mk62'], [65, 'mk65'], [69, 'mk69']),
    free: false,
  },
  {
    from: 70, to: 80, speed: 200, travel: 8000, drain: 0.5, bDrain: 0, stumbleCost: 0, form: 'sage', stage: 'stFree', idle: 'l6Idle',
    dreams: [],
    // The burdens of a whole life return as faint ink; passing through them makes them bloom.
    obstacles: at(
      ['homework', 450], ['taunt', 880], ['exam', 1310], ['heartbreak', 1740], ['gaokao', 2170], ['nag', 2600],
      ['mortgage', 3030], ['deadline', 3460], ['layoff', 3890], ['criticism', 4320], ['illness', 4750], ['farewell', 5180], ['ageism', 5610],
    ),
    extras: [],
    marks: [],
    free: true,
  },
];

/** One obstacle as it is actually met on this run of a leg. */
export interface Run {
  kind: KindId;
  x: number;
  /** Indistinguishable from a real obstacle until it is passed through. */
  mirage: boolean;
  /** A trend that changes from a ground obstacle to an air one at the last moment. */
  flips: boolean;
  /** Met only because the station was declined; its cost counts as the path's, not the traveler's. */
  path: boolean;
}

export function buildCourse(leg: Leg, onB: boolean, random: () => number = Math.random): Run[] {
  const runs: Run[] = leg.obstacles.map(({ kind, x }) => ({ kind, x, mirage: false, flips: false, path: false }));
  if (onB) {
    leg.extras.forEach((extra) => {
      if ('pair' in extra) {
        const groundIsReal = random() < 0.5;
        runs.push({ kind: extra.pair[0], x: extra.x, mirage: !groundIsReal, flips: false, path: true });
        runs.push({ kind: extra.pair[1], x: extra.x + PAIR_GAP, mirage: groundIsReal, flips: false, path: true });
      } else {
        runs.push({ kind: extra.kind, x: extra.x, mirage: false, flips: extra.kind === 'trend' && random() < 0.5, path: true });
      }
    });
  }
  return runs.sort((a, b) => a.x - b.x);
}

/** Where a flipping trend changes shape: just after the moment a well-timed jump would leave the ground. */
export function flipPoint(run: Run, speed: number, tApex: number): number {
  return run.x + KINDS.trend.width / 2 - speed * tApex + 12;
}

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
