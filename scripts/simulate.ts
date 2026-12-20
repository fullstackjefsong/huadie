// Plays every stretch of life with a simple bot and measures how forgiving each obstacle is.
// Run with: npm run simulate
import { readFileSync } from 'node:fs';
import { BODY, JUMP, KINDS, LEGS, STATIONS, fall, overlapsX, timeToApex, type Leg } from '../src/game/life.ts';

const DT = 1 / 120;
const tApex = timeToApex();
let failures = 0;

const solid = (leg: Leg) => leg.obstacles
  .map((o) => ({ ...KINDS[o.kind], x: o.x, id: o.kind }))
  .filter((o) => !(o.tag && leg.passes.includes(o.tag)));

const hits = (o: { x: number; width: number; top: number; bottom: number }, d: number, lift: number, height: number) =>
  overlapsX(d, o.x, o.width) && lift < o.top && lift + height > o.bottom;

function botRun(leg: Leg): string[] {
  const obstacles = solid(leg);
  const body = { lift: 0, velocity: 0 };
  const jumped = new Set<number>();
  const struck = new Set<number>();
  let holding = false;
  for (let d = 0; d < leg.travel; d += leg.speed * DT) {
    obstacles.forEach((o, i) => {
      if (!o.air && !jumped.has(i) && d >= o.x + o.width / 2 - leg.speed * tApex && body.lift === 0) {
        jumped.add(i);
        body.velocity = JUMP.velocity;
        holding = true;
      }
    });
    fall(body, DT, holding);
    if (body.lift === 0) holding = false;
    const duck = body.lift === 0 && obstacles.some((o) => o.air && d > o.x - 60 - BODY.halfWidth && d < o.x + o.width + BODY.halfWidth);
    obstacles.forEach((o, i) => {
      if (!struck.has(i) && hits(o, d, body.lift, duck ? BODY.duck : BODY.stand)) struck.add(i);
    });
  }
  return [...struck].map((i) => `${obstacles[i].id}@${obstacles[i].x}`);
}

/** Milliseconds of takeoff timing that clear a ground obstacle with a held jump. */
function jumpWindow(leg: Leg, o: { x: number; width: number; top: number; bottom: number }): number {
  let clear = 0;
  for (let start = o.x - 600; start < o.x; start += 1) {
    const body = { lift: 0, velocity: JUMP.velocity };
    let ok = true;
    for (let d = start; d < o.x + o.width + BODY.halfWidth; d += leg.speed * DT) {
      fall(body, DT, true);
      if (hits(o, d, body.lift, BODY.stand)) { ok = false; break; }
      if (body.lift === 0 && d < o.x - BODY.halfWidth) { ok = false; break; }
    }
    if (ok) clear += 1;
  }
  return Math.round(clear / leg.speed * 1000);
}

console.log(`apex ${tApex.toFixed(3)} s`);
LEGS.forEach((leg, index) => {
  if (leg.free) return;
  const seconds = leg.travel / leg.speed;
  const failed = botRun(leg);
  const windows = solid(leg).filter((o) => !o.air).map((o) => jumpWindow(leg, o));
  const last = Math.max(...leg.obstacles.map((o) => o.x + KINDS[o.kind].width));
  const late = last > leg.travel - 120;
  if (failed.length || late || Math.min(...windows) < 110) failures++;
  console.log(
    `leg ${index} ${leg.from}-${leg.to}: ${seconds.toFixed(1)} s, ${(seconds / (leg.to - leg.from)).toFixed(2)} s/yr, ` +
    `bot hits [${failed.join(', ')}], min jump window ${Math.min(...windows)} ms${late ? ', LAST OBSTACLE TOO LATE' : ''}`,
  );
});

// Every text key the game data references must exist in both languages.
const zh = JSON.parse(readFileSync(new URL('../src/i18n/zh.json', import.meta.url), 'utf8')) as Record<string, string>;
const en = JSON.parse(readFileSync(new URL('../src/i18n/en.json', import.meta.url), 'utf8')) as Record<string, string>;
const keys = new Set<string>();
LEGS.forEach((leg) => [leg.stage, leg.idle, ...leg.marks.map((m) => m.key)].forEach((k) => keys.add(k)));
Object.values(KINDS).forEach((k) => keys.add(k.label));
STATIONS.forEach((s) => [s.heading, s.verse, s.prompt, s.update, s.a?.title, s.a?.body, s.a?.outcome, s.b?.title, s.b?.body, s.b?.outcome, s.arrival?.outcome, s.arrival?.go]
  .forEach((k) => k && keys.add(k)));
const missing = [...keys].filter((k) => !(k in zh) || !(k in en));
const mismatched = [...Object.keys(zh).filter((k) => !(k in en)), ...Object.keys(en).filter((k) => !(k in zh))];
if (missing.length || mismatched.length) failures++;
console.log(`text keys: ${keys.size} referenced, missing [${missing.join(', ')}], zh/en mismatched [${mismatched.join(', ')}]`);
process.exit(failures ? 1 : 0);
