import Phaser from 'phaser';
import type { FormId } from '../game/life';

const INK = 0x1c1a17;
const SOFT = 0x4a453d;
const SEAL = 0xb23a2b;
const PAPER = 0xefe8da;
const GRAY = 0x9d968a;
const WHITE = 0xebe5d8;

type G = Phaser.GameObjects.Graphics;
type P = { x: number; y: number };

export type FigureId = FormId | 'child' | 'father' | 'mother';

interface Form {
  leg: number;
  torso: number;
  head: number;
  shoulders: number;
  hips: number;
  limb: number;
  belly?: number;
  stoop?: number;
  hair?: 'gray' | 'white' | 'topknot' | 'long' | 'short';
  beard?: 'short' | 'long';
  robe?: number;
  sash?: boolean;
  color?: number;
}

const FORMS: Record<FigureId, Form> = {
  child: { leg: 32, torso: 28, head: 14, shoulders: 19, hips: 17, limb: 5.5 },
  young: { leg: 48, torso: 36, head: 12, shoulders: 21, hips: 17, limb: 5, sash: true },
  adult: { leg: 48, torso: 37, head: 12.5, shoulders: 26, hips: 20, limb: 5.5, sash: true },
  middle: { leg: 47, torso: 38, head: 12.5, shoulders: 28, hips: 24, limb: 5.8, belly: 7, sash: true },
  mature: { leg: 47, torso: 38, head: 12.5, shoulders: 27, hips: 23, limb: 5.6, belly: 5, hair: 'gray', sash: true },
  elder: { leg: 46, torso: 37, head: 12.5, shoulders: 25, hips: 21, limb: 5.2, stoop: 0.17, hair: 'white', beard: 'short', sash: true },
  sage: { leg: 47, torso: 38, head: 12.5, shoulders: 24, hips: 20, limb: 5, stoop: 0.03, hair: 'topknot', beard: 'long', robe: 0.68, sash: true },
  father: { leg: 66, torso: 50, head: 15, shoulders: 31, hips: 24, limb: 7, hair: 'short', color: SOFT },
  mother: { leg: 62, torso: 46, head: 14, shoulders: 25, hips: 22, limb: 6, hair: 'long', robe: 0.62, color: SOFT },
};

export interface Pose {
  /** Gait phase in radians. */
  phase: number;
  /** Gait amplitude: 0 standing still, 1 full stride. */
  stride: number;
  lift: number;
  velocity: number;
  airborne: boolean;
  /** Landing squash, 1 at touchdown and easing to 0. */
  squash: number;
  /** Arms open into wings, 0..1. */
  glide: number;
  lean?: number;
  /** Both hands reach toward this point, as when lifting a child. */
  reach?: P;
}

export const STILL: Pose = { phase: 0, stride: 0, lift: 0, velocity: 0, airborne: false, squash: 0, glide: 0 };

/** The middle joint of a two-segment limb; `bend` +1 points it forward (knees), -1 backward (elbows). */
function joint(a: P, b: P, l1: number, l2: number, bend: number): P {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Phaser.Math.Clamp(Math.hypot(dx, dy), 0.001, l1 + l2 - 0.01);
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  const ux = dx / d;
  const uy = dy / d;
  return { x: a.x + ux * along + uy * h * bend, y: a.y + uy * along - ux * h * bend };
}

/** Pulls a target in so a limb of total length `reach` can touch it. */
function within(origin: P, target: P, reach: number): P {
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const d = Math.hypot(dx, dy);
  if (d <= reach) return target;
  return { x: origin.x + (dx / d) * reach, y: origin.y + (dy / d) * reach };
}

function limb(g: G, a: P, b: P, l1: number, l2: number, bend: number, width: number, color: number, alpha: number): P {
  const end = within(a, b, l1 + l2 - 0.02);
  const mid = joint(a, end, l1, l2, bend);
  g.lineStyle(width, color, alpha);
  g.beginPath();
  g.moveTo(a.x, a.y);
  g.lineTo(mid.x, mid.y);
  g.lineTo(end.x, end.y);
  g.strokePath();
  g.fillStyle(color, alpha);
  g.fillCircle(mid.x, mid.y, width / 2);
  g.fillCircle(end.x, end.y, width / 2);
  return end;
}

function head(g: G, f: Form, c: P, alpha: number, sway: number): void {
  const color = f.color ?? INK;
  const r = f.head;
  if (f.hair === 'long') {
    g.fillStyle(color, alpha * 0.9);
    g.fillPoints([
      new Phaser.Math.Vector2(c.x - r * 0.2, c.y - r),
      new Phaser.Math.Vector2(c.x - r * 1.15, c.y - r * 0.2),
      new Phaser.Math.Vector2(c.x - r * 1.5 - sway, c.y + r * 2.2),
      new Phaser.Math.Vector2(c.x - r * 0.3, c.y + r * 1.6),
    ], true);
  }
  g.fillStyle(color, alpha * 0.92);
  g.fillCircle(c.x, c.y, r);
  if (f.hair === 'gray' || f.hair === 'white' || f.hair === 'topknot') {
    const tone = f.hair === 'gray' ? GRAY : WHITE;
    g.fillStyle(tone, alpha);
    g.beginPath();
    g.slice(c.x, c.y, r + 1, Math.PI * 0.92, Math.PI * 1.84, false);
    g.closePath();
    g.fillPath();
    g.fillStyle(color, alpha * 0.92);
    g.fillCircle(c.x + 1, c.y + 2.5, r - 2.5);
    if (f.hair === 'topknot') {
      g.fillStyle(WHITE, alpha);
      g.fillCircle(c.x - r * 0.35, c.y - r - 3, 5.2);
      g.lineStyle(1.5, SOFT, alpha * 0.8);
      g.strokeCircle(c.x - r * 0.35, c.y - r - 3, 5.2);
      g.lineStyle(1.8, SEAL, alpha * 0.85);
      g.lineBetween(c.x - r * 0.35 - 8, c.y - r - 4, c.x - r * 0.35 + 8, c.y - r - 2);
    }
  }
  if (f.beard) {
    const long = f.beard === 'long';
    g.fillStyle(WHITE, alpha);
    g.fillPoints([
      new Phaser.Math.Vector2(c.x - r * 0.1, c.y + r * 0.45),
      new Phaser.Math.Vector2(c.x + r * 0.95, c.y + r * 0.2),
      new Phaser.Math.Vector2(c.x + r * 0.55 - (long ? sway : 0), c.y + r * (long ? 2.6 : 1.45)),
    ], true);
    g.lineStyle(1, SOFT, alpha * 0.6);
    g.lineBetween(c.x + r * 0.95, c.y + r * 0.2, c.x + r * 0.55 - (long ? sway : 0), c.y + r * (long ? 2.6 : 1.45));
  }
  g.fillStyle(PAPER, alpha * 0.9);
  g.fillCircle(c.x + r * 0.38, c.y - r * 0.18, Math.max(1.6, r * 0.13));
}

/** An upright ink figure; feet stay planted on the ground while running and fold up through a jump. */
export function drawFigure(g: G, id: FigureId, x: number, ground: number, pose: Pose, alpha = 1): void {
  if (alpha <= 0.002) return;
  const f = FORMS[id];
  const color = f.color ?? INK;
  const L = f.leg;
  const v = Phaser.Math.Clamp(pose.velocity / 600, -1, 1);
  const tuck = pose.airborne ? 1 - Math.abs(v) : 0;
  const glide = pose.glide;
  const stretch = pose.airborne && v > 0.5 ? 1 + (v - 0.5) * 0.16 : 1;

  const hip: P = { x, y: ground - pose.lift - L * 0.96 };
  if (!pose.airborne) hip.y += -Math.abs(Math.cos(pose.phase)) * 2.6 * pose.stride + 3 * pose.stride + pose.squash * L * 0.24;
  else hip.y -= tuck * L * 0.12;
  const lean = (pose.lean ?? 0) + (f.stoop ?? 0) * (1 - glide) + glide * 0.22 + (pose.airborne ? -0.06 * v : 0);
  const torso = f.torso * stretch * (1 - pose.squash * 0.06);
  const shoulder: P = { x: hip.x + Math.sin(lean) * torso, y: hip.y - Math.cos(lean) * torso };
  const neck = f.head + 2;
  const headAt: P = {
    x: shoulder.x + Math.sin(lean * 1.4) * neck + (f.stoop ?? 0) * 14,
    y: shoulder.y - Math.cos(lean * 1.4) * neck,
  };
  const sway = Math.sin(pose.phase * 0.5) * 3 + (pose.airborne ? v * 5 : 0) + glide * 6;

  const feet: P[] = [0, 1].map((i) => {
    const p = pose.phase + i * Math.PI;
    if (!pose.airborne) {
      return {
        x: hip.x + Math.sin(p) * L * 0.44 * pose.stride + 2,
        y: ground - pose.lift - Math.max(0, Math.cos(p)) * L * 0.34 * pose.stride,
      };
    }
    const front = i === 0;
    const air: P = v >= 0
      ? { x: hip.x + (front ? L * 0.34 * tuck + 5 : -L * 0.26 + L * 0.12 * tuck), y: hip.y + L * (0.95 - (front ? 0.5 : 0.32) * tuck) }
      : { x: hip.x + (front ? L * 0.26 : -L * 0.12), y: hip.y + L * (0.96 - (front ? 0.38 : 0.26) * tuck) };
    const trail: P = { x: hip.x - L * (front ? 0.45 : 0.6), y: hip.y + L * (front ? 0.78 : 0.7) };
    return { x: Phaser.Math.Linear(air.x, trail.x, glide), y: Phaser.Math.Linear(air.y, trail.y, glide) };
  });

  const arm = f.torso * 0.98;
  const hands: P[] = [0, 1].map((i) => {
    const sign = i === 0 ? 1 : -1;
    if (pose.reach) return { x: pose.reach.x - sign * 3, y: pose.reach.y + i * 4 };
    let hand: P;
    if (!pose.airborne) {
      const p = pose.phase + i * Math.PI;
      hand = { x: shoulder.x - Math.sin(p) * arm * 0.5 * pose.stride + 3, y: shoulder.y + arm * (0.84 - 0.1 * pose.stride) };
    } else {
      const up = Math.max(0, v);
      const spread = 1 - up;
      hand = { x: shoulder.x + sign * arm * 0.72 * spread + 8 * up, y: shoulder.y - arm * 0.86 * up - arm * 0.12 * spread };
    }
    const flutter = Math.sin(pose.phase * 0.9 + i) * 6;
    const wing: P = { x: shoulder.x + sign * arm * 0.98, y: shoulder.y - arm * 0.2 + flutter };
    return { x: Phaser.Math.Linear(hand.x, wing.x, glide), y: Phaser.Math.Linear(hand.y, wing.y, glide) };
  });

  const thigh = L * 0.5;
  const upper = arm * 0.5;
  if (glide > 0.05) {
    g.fillStyle(SOFT, alpha * 0.22 * glide);
    hands.forEach((hand) => {
      g.fillTriangle(shoulder.x, shoulder.y, hand.x, hand.y, (hand.x + hip.x) / 2, hip.y - 4);
      g.fillTriangle(shoulder.x, shoulder.y, hand.x, hand.y, hand.x - (hand.x - shoulder.x) * 0.2, hand.y + 18);
    });
  }

  limb(g, hip, feet[1], thigh, thigh, 1, f.limb, color, alpha * 0.62);
  limb(g, shoulder, hands[1], upper, upper, -1, f.limb * 0.85, color, alpha * 0.6);
  limb(g, hip, feet[0], thigh, thigh, 1, f.limb, color, alpha * 0.88);

  if (f.robe) {
    const hem = L * f.robe;
    const trail = (pose.airborne ? v * 10 : 0) + glide * 18 + pose.stride * 6;
    const flutter = Math.sin(pose.phase * 1.3) * 3;
    g.fillStyle(id === 'sage' ? SOFT : color, alpha * (id === 'sage' ? 0.82 : 0.88));
    g.fillPoints([
      new Phaser.Math.Vector2(hip.x - f.hips * 0.6, hip.y - 6),
      new Phaser.Math.Vector2(hip.x + f.hips * 0.6, hip.y - 6),
      new Phaser.Math.Vector2(hip.x + f.hips * 0.95 - trail * 0.3, hip.y + hem + flutter),
      new Phaser.Math.Vector2(hip.x - f.hips * 1.1 - trail, hip.y + hem * 0.95 - flutter),
    ], true);
  }

  const px = Math.cos(lean);
  const py = Math.sin(lean);
  g.fillStyle(color, alpha * 0.9);
  g.fillPoints([
    new Phaser.Math.Vector2(shoulder.x - (px * f.shoulders) / 2, shoulder.y - (py * f.shoulders) / 2),
    new Phaser.Math.Vector2(shoulder.x + (px * f.shoulders) / 2, shoulder.y + (py * f.shoulders) / 2),
    new Phaser.Math.Vector2(hip.x + (px * f.hips) / 2, hip.y + (py * f.hips) / 2 + 2),
    new Phaser.Math.Vector2(hip.x - (px * f.hips) / 2, hip.y - (py * f.hips) / 2 + 2),
  ], true);
  g.fillCircle(shoulder.x, shoulder.y + 2, f.shoulders * 0.42);
  if (f.belly) g.fillEllipse((shoulder.x + hip.x) / 2 + f.belly * 0.9, (shoulder.y + hip.y) / 2 + 6, f.hips + f.belly, torso * 0.62);
  if (f.sash) {
    g.lineStyle(2.4, SEAL, alpha * 0.8);
    g.lineBetween(shoulder.x - (px * f.shoulders) / 2.6, shoulder.y + 3, hip.x + (px * f.hips) / 2.4, hip.y - 2);
  }

  limb(g, shoulder, hands[0], upper, upper, -1, f.limb * 0.85, color, alpha * 0.9);
  head(g, f, headAt, alpha, sway);
}

/** Crouched low under something floating at head height; the whole body stays below 46 px. */
export function drawCrouch(g: G, id: FigureId, x: number, ground: number, phase: number, alpha = 1): void {
  const f = FORMS[id];
  const color = f.color ?? INK;
  const hip: P = { x: x - 10, y: ground - 20 };
  const shoulder: P = { x: x + 10, y: ground - 27 };
  const shuffle = Math.sin(phase) * 5;
  limb(g, hip, { x: x - 10 - shuffle, y: ground }, 13, 13, 1, f.limb, color, alpha * 0.62);
  limb(g, hip, { x: x + 2 + shuffle, y: ground }, 13, 13, 1, f.limb, color, alpha * 0.88);
  g.fillStyle(color, alpha * 0.9);
  g.fillEllipse((hip.x + shoulder.x) / 2, (hip.y + shoulder.y) / 2, 34 + (f.belly ?? 0), 22);
  if (f.robe) {
    g.fillStyle(SOFT, alpha * 0.8);
    g.fillTriangle(hip.x + 8, hip.y - 8, hip.x - 22, ground - 2, hip.x + 14, ground - 2);
  }
  if (f.sash) {
    g.lineStyle(2.2, SEAL, alpha * 0.8);
    g.lineBetween(shoulder.x - 2, shoulder.y - 6, hip.x + 3, hip.y + 6);
  }
  limb(g, shoulder, { x: x + 20, y: ground - 4 }, 10, 10, -1, f.limb * 0.85, color, alpha * 0.9);
  const crouchHead = { ...f, head: Math.min(f.head, 11.5) };
  head(g, crouchHead, { x: x + 20, y: ground - 34 }, alpha, 0);
}

/** A crawling infant facing the road ahead; `carry` folds the limbs in while held aloft. */
export function drawBaby(g: G, x: number, y: number, phase: number, carry: number, alpha = 1): void {
  const reach = 18 * (1 - carry) + 7 * carry;
  const swing = Math.sin(phase) * 6 * (1 - carry);
  g.lineStyle(5, INK, alpha * 0.8);
  g.lineBetween(x + 12, y - 22, x + 16 + swing, y - 22 + reach);
  g.lineBetween(x + 6, y - 22, x + 8 - swing, y - 22 + reach);
  g.lineBetween(x - 12, y - 22, x - 9 - swing, y - 22 + reach);
  g.lineBetween(x - 18, y - 22, x - 17 + swing, y - 22 + reach);
  g.fillStyle(INK, alpha * 0.88);
  g.fillEllipse(x - 3, y - 27, 46, 24);
  g.fillCircle(x + 22, y - 38, 16);
  g.fillStyle(PAPER, alpha * 0.9);
  g.fillCircle(x + 29, y - 40, 2.2);
  if (carry > 0.3) {
    g.lineStyle(1.5, SEAL, alpha * carry * 0.6);
    g.beginPath();
    g.arc(x + 25, y - 34, 6, 0.3, Math.PI - 0.3);
    g.strokePath();
  }
}
