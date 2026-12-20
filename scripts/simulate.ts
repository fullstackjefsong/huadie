// Plays every stretch of life with simple bots and measures how forgiving each path is.
// Run with: npm run simulate
import { readFileSync } from 'node:fs';
import {
  B_SPEED, BODY, JUMP, KINDS, LEGS, STATIONS, UPDATE, baseCharge, buildCourse, fall, flipPoint, overlapsX, timeToApex,
  type KindId, type Leg, type Run,
} from '../src/game/life.ts';

const DT = 1 / 120;
const tApex = timeToApex();
const SEEDS = 200;
let failures = 0;

/** Deterministic random numbers, so a seed always lays out the same course. */
function seeded(seed: number): () => number {
  let s = seed * 2654435761 >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hits = (kind: KindId, x: number, d: number, lift: number, height: number) => {
  const k = KINDS[kind];
  return overlapsX(d, x, k.width) && lift < k.top && lift + height > k.bottom;
};

/** Updates installed while walking a stretch of life, given the choices made so far. */
function installed(path: string, leg: number): Set<number> {
  const set = new Set<number>();
  for (let i = 0; i < leg; i++) {
    if (path[i] !== 'a') continue;
    for (let j = 0; j <= i; j++) set.add(j);
  }
  return set;
}

/**
 * A bot with perfect timing that sees what a player sees: a mirage looks real until it is passed through,
 * and a trend is a ground obstacle until it flips.
 */
function botRun(leg: Leg, course: Run[], speed: number, has: Set<number>): Run[] {
  const passes = (kind: KindId) => {
    const tag = KINDS[kind].tag;
    return (tag === 'illusion' && has.has(UPDATE.clear)) || (tag === 'words' && has.has(UPDATE.ear));
  };
  const body = { lift: 0, velocity: 0 };
  const jumped = new Set<Run>();
  const struck = new Set<Run>();
  let holding = false;
  for (let d = 0; d < leg.travel; d += speed * DT) {
    course.forEach((run) => {
      if (run.flips && run.kind === 'trend' && d >= flipPoint(run, speed, tApex)) run.kind = 'trendAir';
    });
    const seen = course.filter((run) => !passes(run.kind));
    seen.forEach((run) => {
      const k = KINDS[run.kind];
      if (!k.air && !jumped.has(run) && d >= run.x + k.width / 2 - speed * tApex && body.lift === 0) {
        jumped.add(run);
        body.velocity = JUMP.velocity;
        holding = true;
      }
    });
    fall(body, DT, holding);
    if (body.lift === 0) holding = false;
    const duck = body.lift === 0 && seen.some((run) =>
      KINDS[run.kind].air && d > run.x - 60 - BODY.halfWidth && d < run.x + KINDS[run.kind].width + BODY.halfWidth);
    seen.forEach((run) => {
      if (!run.mirage && !struck.has(run) && hits(run.kind, run.x, d, body.lift, duck ? BODY.duck : BODY.stand)) struck.add(run);
    });
  }
  return [...struck];
}

interface Life { slips: number; pathCost: number; hits: number[]; charge: number; spentAt: number | null }

/** Walks a whole life from 15 to 70 along a path string like 'aaaaa' or 'bbaaa'. */
function live(path: string, random: () => number): Life {
  let slips = 0;
  let pathCost = 0;
  let spentAt: number | null = null;
  const legHits: number[] = [];
  for (let index = 1; index < LEGS.length && !LEGS[index].free; index++) {
    const leg = LEGS[index];
    const onB = path[index - 1] === 'b';
    const has = installed(path, index);
    const speed = leg.speed * (onB ? B_SPEED : 1);
    const struck = botRun(leg, buildCourse(leg, onB, random), speed, has);
    legHits.push(struck.length);
    if (onB) pathCost += (leg.to - leg.from) * leg.bDrain;
    struck.forEach((run) => {
      const price = leg.stumbleCost * (has.has(UPDATE.will) ? 0.5 : 1);
      const stationPrice = leg.stumbleCost * 0.5;
      if (run.path) pathCost += price;
      else {
        slips += Math.min(price, stationPrice);
        pathCost += Math.max(0, price - stationPrice);
      }
    });
    if (spentAt === null && baseCharge(index, leg.to) - slips - pathCost <= 0) spentAt = leg.to;
  }
  return { slips, pathCost, hits: legHits, charge: baseCharge(LEGS.length - 2, 70) - slips - pathCost, spentAt };
}

/** Milliseconds of takeoff timing that clear a ground obstacle with a held jump. */
function jumpWindow(speed: number, kind: KindId, x: number): number {
  let clear = 0;
  for (let start = x - 600; start < x; start += 1) {
    const body = { lift: 0, velocity: JUMP.velocity };
    let ok = true;
    for (let d = start; d < x + KINDS[kind].width + BODY.halfWidth; d += speed * DT) {
      fall(body, DT, true);
      if (hits(kind, x, d, body.lift, BODY.stand)) { ok = false; break; }
      if (body.lift === 0 && d < x - BODY.halfWidth) { ok = false; break; }
    }
    if (ok) clear += 1;
  }
  return Math.round(clear / speed * 1000);
}

console.log(`apex ${tApex.toFixed(3)} s`);
const allA = 'aaaaa';
LEGS.forEach((leg, index) => {
  if (leg.free || index === 0) return;
  const seconds = leg.travel / leg.speed;
  const course = buildCourse(leg, false);
  const failed = botRun(leg, course, leg.speed, installed(allA, index));
  const windows = course.filter((r) => !KINDS[r.kind].air && !r.path).map((r) => jumpWindow(leg.speed, r.kind, r.x));
  const bWindows = buildCourse(leg, true).filter((r) => !KINDS[r.kind].air && r.kind !== 'crisis' && r.kind !== 'tide')
    .map((r) => jumpWindow(leg.speed * B_SPEED, r.kind, r.x));
  const last = Math.max(...leg.obstacles.map((o) => o.x + KINDS[o.kind].width));
  const late = last > leg.travel - 120;
  if (failed.length || late || Math.min(...windows) < 110) failures++;
  console.log(
    `leg ${index} ${leg.from}-${leg.to}: ${seconds.toFixed(1)} s (${(seconds / (leg.to - leg.from)).toFixed(2)} s/yr), ` +
    `A bot hits [${failed.map((r) => `${r.kind}@${r.x}`).join(', ')}], min jump window A ${Math.min(...windows)} ms, ` +
    `B ${bWindows.length ? Math.min(...bWindows) : '-'} ms${late ? ', LAST OBSTACLE TOO LATE' : ''}`,
  );
});

function report(path: string): Life[] {
  const lives = Array.from({ length: SEEDS }, (_, seed) => live(path, seeded(seed + 1)));
  const mean = (f: (l: Life) => number) => lives.reduce((sum, l) => sum + f(l), 0) / lives.length;
  const perLeg = lives[0].hits.map((_, i) => mean((l) => l.hits[i]).toFixed(1)).join(' / ');
  const spent = lives.filter((l) => l.spentAt !== null).length;
  console.log(
    `path ${path}: perfect-timing bot hits per leg ${perLeg}; stumbles −${mean((l) => l.slips).toFixed(1)}%, ` +
    `path −${mean((l) => l.pathCost).toFixed(1)}%, charge at 70 ${mean((l) => l.charge).toFixed(1)}% ` +
    `(min ${Math.min(...lives.map((l) => l.charge)).toFixed(1)}, max ${Math.max(...lives.map((l) => l.charge)).toFixed(1)}), ` +
    `spent before 70 in ${spent}/${SEEDS}`,
  );
  return lives;
}

const a = report(allA);
if (a.some((l) => l.charge !== 40 || l.hits.some((h) => h > 0))) failures++;
const b = report('bbbbb');
if (b[0].hits.slice(1).some((_, i) => b.every((l) => l.hits[i + 1] === 0))) {
  console.log('  expected the other path to cost hits on every leg from 30 on');
  failures++;
}
report('bbaaa');
report('aabbb');

// Every text key the game references must exist in both languages.
const zh = JSON.parse(readFileSync(new URL('../src/i18n/zh.json', import.meta.url), 'utf8')) as Record<string, string>;
const en = JSON.parse(readFileSync(new URL('../src/i18n/en.json', import.meta.url), 'utf8')) as Record<string, string>;
const keys = new Set<string>([
  'hudSoftware', 'hudBugs', 'hintMirage', 'hintWall', 'hintTide', 'hintTrend', 'hintPatched', 'pathNoUpdate', 'lateInstall',
  'ledgerTitle', 'ledgerLine', 'ledgerLeft', 'ledgerLikes', 'endSeventyTitle', 'endSeventyVerse', 'endSpentTitle', 'endSpentVerse',
  'finaleTitle', 'finaleVerse', 'finaleCharge', 'stationContinue',
]);
for (let i = 0; i < 5; i++) keys.add(`u${i}`);
for (let i = 1; i < 6; i++) keys.add(`b${i}Idle`);
LEGS.forEach((leg) => [leg.stage, leg.idle, ...leg.marks.map((m) => m.key)].forEach((k) => keys.add(k)));
Object.values(KINDS).forEach((k) => keys.add(k.label));
STATIONS.forEach((s) => [s.heading, s.verse, s.prompt, s.update, s.a?.title, s.a?.body, s.a?.outcome, s.b?.title, s.b?.body, s.b?.outcome, s.arrival?.outcome, s.arrival?.go]
  .forEach((k) => k && keys.add(k)));
const missing = [...keys].filter((k) => !(k in zh) || !(k in en));
const mismatched = [...Object.keys(zh).filter((k) => !(k in en)), ...Object.keys(en).filter((k) => !(k in zh))];
const garbled = Object.keys(zh).filter((k) => /\?\?|\uFFFD/.test(zh[k]) || /\uFFFD/.test(en[k]));
if (missing.length || mismatched.length || garbled.length) failures++;
console.log(`text keys: ${keys.size} referenced, missing [${missing.join(', ')}], zh/en mismatched [${mismatched.join(', ')}], garbled [${garbled.join(', ')}]`);
process.exit(failures ? 1 : 0);
