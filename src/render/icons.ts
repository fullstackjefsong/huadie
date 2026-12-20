import Phaser from 'phaser';
import { KINDS, type DreamId, type KindId } from '../game/life';

const INK = 0x1c1a17;
const SOFT = 0x4a453d;
const SEAL = 0xb23a2b;
const CARD = 0xded4c2;
const PAPER = 0xefe8da;
const WHITE = 0xf7f3ea;

type G = Phaser.GameObjects.Graphics;

function bubble(g: G, x: number, y: number, w: number, h: number, a: number, jagged = false): void {
  g.fillStyle(CARD, a * 0.95);
  g.lineStyle(2, SOFT, a * 0.8);
  if (jagged) {
    const points: Phaser.Math.Vector2[] = [];
    for (let i = 0; i < 18; i++) {
      const angle = (i / 18) * Math.PI * 2;
      const r = i % 2 ? 0.86 : 1.06;
      points.push(new Phaser.Math.Vector2(x + w / 2 + Math.cos(angle) * w / 2 * r, y + h / 2 + Math.sin(angle) * h / 2 * r));
    }
    g.fillPoints(points, true);
    g.strokePoints(points, true);
    return;
  }
  g.fillRoundedRect(x, y, w, h, 14);
  g.strokeRoundedRect(x, y, w, h, 14);
  g.fillTriangle(x + w * 0.22, y + h - 2, x + w * 0.16, y + h + 11, x + w * 0.38, y + h - 2);
  g.lineBetween(x + w * 0.22, y + h, x + w * 0.16, y + h + 11);
  g.lineBetween(x + w * 0.16, y + h + 11, x + w * 0.38, y + h);
}

function star(g: G, cx: number, cy: number, r: number, color: number, a: number): void {
  const points: Phaser.Math.Vector2[] = [];
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const radius = i % 2 ? r * 0.45 : r;
    points.push(new Phaser.Math.Vector2(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius));
  }
  g.fillStyle(color, a);
  g.fillPoints(points, true);
}

function heart(g: G, cx: number, cy: number, s: number, color: number, a: number): void {
  g.fillStyle(color, a);
  g.fillCircle(cx - s * 0.5, cy - s * 0.2, s * 0.56);
  g.fillCircle(cx + s * 0.5, cy - s * 0.2, s * 0.56);
  g.fillTriangle(cx - s * 1.04, cy, cx + s * 1.04, cy, cx, cy + s * 1.15);
}

function cross(g: G, cx: number, cy: number, r: number, a: number): void {
  g.lineStyle(3, SEAL, a * 0.9);
  g.lineBetween(cx - r, cy - r, cx + r, cy + r);
  g.lineBetween(cx + r, cy - r, cx - r, cy + r);
}

/** Where a kind's glyph text sits relative to the icon centre. */
export function glyphOffset(id: KindId): number {
  return id === 'likes' ? 12 : 0;
}

/** Vertical centre of an air icon, with a gentle bob seeded by its place on the road. */
export function airCentre(id: KindId, ground: number, seed: number, t: number): number {
  const kind = KINDS[id];
  return ground - (kind.top + kind.bottom) / 2 + Math.sin(t * 0.003 + seed * 0.01) * 3;
}

/** Draws an obstacle icon with its left edge at x, standing on (or floating above) the ground line. */
export function drawIcon(g: G, id: KindId, x: number, ground: number, a: number, t: number, seed: number): void {
  const { width: w, top } = KINDS[id];
  const cx = x + w / 2;
  const cy = airCentre(id, ground, seed, t);
  const y0 = ground - top;
  switch (id) {
    case 'homework': {
      const shapes = [[0, 0, INK, 0.82], [4, 6, SOFT, 0.7], [1, 2, INK, 0.6]] as const;
      shapes.forEach(([dx, shrink, color, alpha], i) => {
        const by = ground - 12 * (i + 1);
        g.fillStyle(color, a * alpha);
        g.fillRect(x + dx, by, w - shrink, 11);
        g.lineStyle(1, PAPER, a * 0.7);
        g.lineBetween(x + dx + 3, by + 8, x + dx + w - shrink - 3, by + 8);
      });
      g.lineStyle(3, SEAL, a * 0.8);
      g.lineBetween(x + 6, ground - 38, x + w - 4, ground - 44);
      break;
    }
    case 'gaokao':
    case 'exam': {
      if (id === 'gaokao') {
        g.lineStyle(1.5, SOFT, a * 0.6);
        g.strokeRect(x + 9, y0 - 5, w - 12, top);
      }
      g.fillStyle(CARD, a);
      g.fillRect(x + 4, y0, w - 8, top);
      g.lineStyle(1.5, SOFT, a * 0.8);
      g.strokeRect(x + 4, y0, w - 8, top);
      g.lineStyle(1.5, SOFT, a * 0.45);
      for (let y = y0 + 17; y < ground - 5; y += 7) g.lineBetween(x + 10, y, x + w - 12, y);
      cross(g, x + w - 15, y0 + 9, 5, a);
      if (id === 'gaokao') {
        g.lineStyle(2, SEAL, a * 0.8);
        g.strokeCircle(x + 14, y0 + 9, 5);
      }
      break;
    }
    case 'phone': {
      const px = x + (w - 26) / 2;
      g.fillStyle(INK, a * 0.9);
      g.fillRoundedRect(px, y0, 26, top, 5);
      g.fillStyle(CARD, a * (0.75 + 0.2 * Math.sin(t * 0.008)));
      g.fillRect(px + 3, y0 + 5, 20, top - 12);
      g.lineStyle(1.5, SOFT, a * 0.5);
      for (let i = 0; i < 3; i++) g.lineBetween(px + 6, y0 + 10 + i * 7, px + 20, y0 + 10 + i * 7);
      g.fillStyle(SEAL, a);
      g.fillCircle(px + 24, y0 + 1, 4.5);
      break;
    }
    case 'rejection': {
      g.fillStyle(CARD, a);
      g.fillRect(x, ground - top, w, top);
      g.lineStyle(1.5, SOFT, a * 0.8);
      g.strokeRect(x, ground - top, w, top);
      g.lineBetween(x, ground - top, cx, ground - top / 2);
      g.lineBetween(x + w, ground - top, cx, ground - top / 2);
      g.lineStyle(2, SEAL, a * 0.85);
      g.strokeCircle(x + w * 0.72, ground - 11, 8);
      cross(g, x + w * 0.72, ground - 11, 3.5, a);
      break;
    }
    case 'bills': {
      g.fillStyle(CARD, a);
      g.fillRect(x + 6, y0, w - 12, top);
      g.lineStyle(1.5, SOFT, a * 0.8);
      g.strokeRect(x + 6, y0, w - 12, top);
      g.beginPath();
      g.moveTo(x + 6, y0);
      for (let i = 0; i <= 6; i++) g.lineTo(x + 6 + ((w - 12) * i) / 6, y0 + (i % 2 ? 4 : 0));
      g.strokePath();
      g.lineStyle(1.5, SOFT, a * 0.45);
      for (let y = y0 + 11; y < ground - 12; y += 6) g.lineBetween(x + 11, y, x + w - 11, y);
      g.lineStyle(2.5, SEAL, a * 0.9);
      g.lineBetween(x + 12, ground - 7, x + w - 12, ground - 7);
      break;
    }
    case 'mortgage': {
      g.fillStyle(SOFT, a * 0.85);
      g.fillRect(x + 6, ground - 28, w - 12, 28);
      g.fillStyle(INK, a * 0.9);
      g.fillTriangle(x, ground - 27, cx, y0, x + w, ground - 27);
      g.fillStyle(CARD, a);
      g.fillRect(cx - 7, ground - 17, 14, 17);
      g.fillStyle(SEAL, a * 0.9);
      g.fillRect(cx - 6, ground - 12, 12, 9);
      g.lineStyle(2, SEAL, a * 0.9);
      g.beginPath();
      g.arc(cx, ground - 12, 4, Math.PI, 0);
      g.strokePath();
      break;
    }
    case 'overtime': {
      g.fillStyle(SOFT, a * 0.25);
      g.fillRect(x + 8, y0 + 4, w - 16, top - 14);
      g.lineStyle(3, INK, a * 0.85);
      g.strokeRect(x + 8, y0 + 4, w - 16, top - 14);
      g.lineStyle(1.5, SOFT, a * 0.6);
      for (let i = 0; i < 3; i++) g.lineBetween(x + 14, y0 + 11 + i * 6, x + 14 + 10 + ((i * 9) % 17), y0 + 11 + i * 6);
      g.fillStyle(INK, a * 0.9);
      g.fillRect(x, ground - 8, w, 6);
      g.fillStyle(INK, a * 0.6);
      g.fillCircle(x + w - 4, y0 - 10, 7);
      g.fillStyle(PAPER, a);
      g.fillCircle(x + w - 1, y0 - 12, 6);
      break;
    }
    case 'layoff': {
      g.lineStyle(2, SOFT, a * 0.8);
      g.lineBetween(x + w * 0.3, ground - 24, x + w * 0.3, y0);
      g.fillStyle(SOFT, a * 0.75);
      g.fillEllipse(x + w * 0.3 - 6, y0 + 6, 11, 6);
      g.fillEllipse(x + w * 0.3 + 6, y0 + 2, 11, 6);
      g.lineStyle(2, INK, a * 0.8);
      g.strokeRect(x + w * 0.52, y0 + 3, 17, 13);
      g.fillStyle(0x8c7a62, a * 0.9);
      g.fillRect(x + 4, ground - 26, w - 8, 26);
      g.fillTriangle(x + 4, ground - 26, x - 6, ground - 34, x + 12, ground - 26);
      g.fillTriangle(x + w - 4, ground - 26, x + w + 6, ground - 34, x + w - 12, ground - 26);
      g.lineStyle(1.5, INK, a * 0.5);
      g.lineBetween(x + 4, ground - 18, x + w - 4, ground - 18);
      break;
    }
    case 'checkup': {
      g.fillStyle(CARD, a);
      g.fillRect(x + 4, y0, w - 8, top);
      g.lineStyle(1.5, SOFT, a * 0.8);
      g.strokeRect(x + 4, y0, w - 8, top);
      g.fillStyle(INK, a * 0.9);
      g.fillRect(cx - 8, y0 - 3, 16, 6);
      g.lineStyle(2.5, SEAL, a * 0.9);
      const py = ground - top / 2;
      g.beginPath();
      g.moveTo(x + 8, py);
      g.lineTo(cx - 8, py);
      g.lineTo(cx - 4, py - 10);
      g.lineTo(cx + 1, py + 9);
      g.lineTo(cx + 5, py - 4);
      g.lineTo(x + w - 8, py);
      g.strokePath();
      break;
    }
    case 'illness': {
      g.lineStyle(4, INK, a * 0.85);
      g.lineBetween(x + 4, ground, x + 4, ground - 30);
      g.lineBetween(x + w - 4, ground - 12, x + w - 4, ground);
      g.fillStyle(SOFT, a * 0.85);
      g.fillRect(x + 4, ground - 20, w - 6, 9);
      g.fillStyle(CARD, a);
      g.fillEllipse(x + 15, ground - 23, 16, 7);
      g.fillRect(x + 22, ground - 24, w - 28, 6);
      g.fillStyle(SEAL, a * 0.9);
      g.fillRect(cx - 2, y0 - 2, 4, 13);
      g.fillRect(cx - 6.5, y0 + 2.5, 13, 4);
      break;
    }
    case 'farewell': {
      g.lineStyle(2, SOFT, a * 0.8);
      g.lineBetween(cx, ground, cx + 2, y0 + 12);
      g.fillStyle(SOFT, a * 0.6);
      g.fillEllipse(cx - 7, ground - 14, 12, 5);
      g.fillEllipse(cx + 8, ground - 22, 12, 5);
      const fy = y0 + 11;
      for (let i = 0; i < 14; i++) {
        const angle = (i / 14) * Math.PI * 2;
        g.lineStyle(5, SOFT, a * 0.35);
        g.lineBetween(cx + 2, fy, cx + 2 + Math.cos(angle) * 11, fy + Math.sin(angle) * 10);
        g.lineStyle(3, WHITE, a);
        g.lineBetween(cx + 2, fy, cx + 2 + Math.cos(angle) * 10, fy + Math.sin(angle) * 9);
      }
      g.fillStyle(0xbfb08a, a);
      g.fillCircle(cx + 2, fy, 3.5);
      break;
    }
    case 'nest': {
      g.fillStyle(INK, a * 0.55);
      g.fillEllipse(cx, ground - 20, w - 14, 9);
      g.fillStyle(0x6b5d48, a * 0.8);
      g.fillEllipse(cx, ground - 11, w, 20);
      g.lineStyle(1.5, INK, a * 0.55);
      for (let i = 0; i < 7; i++) {
        const sx = x + 4 + i * (w - 8) / 6;
        g.lineBetween(sx - 6, ground - 3 - (i % 3) * 4, sx + 9, ground - 17 + (i % 2) * 6);
      }
      g.lineStyle(1.5, SOFT, a * 0.6);
      const fx = cx + 14 + Math.sin(t * 0.002) * 4;
      g.lineBetween(fx, ground - 40, fx + 7, ground - 30);
      g.lineBetween(fx + 2, ground - 37, fx + 6, ground - 38);
      g.lineBetween(fx + 4, ground - 34, fx + 8, ground - 35);
      break;
    }
    case 'pills': {
      g.fillStyle(SOFT, a * 0.9);
      g.fillRect(x + 2, ground - 38, 24, 8);
      g.fillStyle(CARD, a);
      g.fillRect(x + 4, ground - 30, 20, 30);
      g.lineStyle(1.5, SOFT, a * 0.8);
      g.strokeRect(x + 4, ground - 30, 20, 30);
      g.lineStyle(2, SEAL, a * 0.7);
      g.lineBetween(x + 8, ground - 18, x + 20, ground - 18);
      g.fillStyle(SEAL, a * 0.85);
      g.fillCircle(x + 30, ground - 5, 4);
      g.fillStyle(WHITE, a);
      g.fillCircle(x + 36, ground - 5, 4);
      g.fillRect(x + 30, ground - 9, 6, 8);
      break;
    }
    case 'taunt':
    case 'nag':
    case 'gossip':
    case 'praise':
    case 'ageism':
      bubble(g, x, cy - 21, w, 42, a);
      break;
    case 'rebel':
      bubble(g, x, cy - 22, w, 44, a, true);
      break;
    case 'criticism':
      bubble(g, x, cy - 22, w, 44, a, true);
      cross(g, cx, cy, 8, a);
      break;
    case 'compare':
      bubble(g, x, cy - 21, w, 42, a);
      star(g, cx, cy, 13, SEAL, a * 0.9);
      break;
    case 'peers': {
      bubble(g, x, cy - 21, w, 42, a);
      g.lineStyle(1.5, INK, a * 0.75);
      g.strokeRect(cx - 18, cy - 12, 36, 24);
      g.fillStyle(SOFT, a * 0.7);
      g.fillTriangle(cx - 16, cy + 10, cx - 4, cy - 4, cx + 8, cy + 10);
      g.fillStyle(SEAL, a * 0.85);
      g.fillCircle(cx + 10, cy - 5, 4);
      heart(g, cx + 22, cy - 15, 5, SEAL, a);
      break;
    }
    case 'likes':
      bubble(g, x, cy - 21, w, 42, a);
      heart(g, x + 20, cy - 1, 9, SEAL, a * 0.9);
      break;
    case 'heartbreak': {
      heart(g, cx, cy - 4, 17, SEAL, a * 0.8);
      g.lineStyle(3, PAPER, a);
      g.beginPath();
      g.moveTo(cx - 1, cy - 14);
      g.lineTo(cx + 4, cy - 5);
      g.lineTo(cx - 3, cy + 3);
      g.lineTo(cx + 2, cy + 15);
      g.strokePath();
      break;
    }
    case 'deadline': {
      const shake = Math.sin(t * 0.04) * 1.5;
      g.fillStyle(INK, a * 0.85);
      g.fillCircle(cx - 15 + shake, cy - 18, 6);
      g.fillCircle(cx + 15 + shake, cy - 18, 6);
      g.fillStyle(CARD, a);
      g.fillCircle(cx + shake, cy, 21);
      g.lineStyle(2.5, INK, a * 0.85);
      g.strokeCircle(cx + shake, cy, 21);
      g.lineBetween(cx + shake, cy, cx + shake, cy - 14);
      g.lineBetween(cx + shake, cy, cx + shake + 10, cy + 3);
      g.lineStyle(3, SEAL, a * 0.9);
      g.lineBetween(cx + shake, cy - 21, cx + shake, cy - 16);
      break;
    }
    case 'boss': {
      g.fillStyle(CARD, a);
      g.fillRect(cx - 25, cy - 15, 50, 30);
      g.lineStyle(1.5, SOFT, a * 0.8);
      g.strokeRect(cx - 25, cy - 15, 50, 30);
      g.lineBetween(cx - 25, cy - 15, cx, cy + 2);
      g.lineBetween(cx + 25, cy - 15, cx, cy + 2);
      g.fillStyle(SEAL, a);
      g.fillCircle(cx + 24, cy - 15, 9);
      g.lineStyle(2.5, WHITE, a);
      g.lineBetween(cx + 24, cy - 20, cx + 24, cy - 14);
      g.fillStyle(WHITE, a);
      g.fillCircle(cx + 24, cy - 10.5, 1.4);
      break;
    }
    case 'anxiety': {
      g.lineStyle(1.6, INK, a * 0.7);
      g.beginPath();
      for (let i = 0; i <= 64; i++) {
        const r = 0.8 + 0.2 * Math.sin(i * 1.3 + t * 0.006);
        const px = cx + Math.cos(i * 0.47) * (w / 2 - 4) * r;
        const py = cy + Math.sin(i * 0.61) * 21 * r;
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.strokePath();
      break;
    }
    case 'trend':
    case 'trendAir': {
      const top0 = id === 'trend' ? y0 : cy - 20;
      if (id === 'trend') {
        g.fillStyle(CARD, a);
        g.fillRoundedRect(x, y0, w, top, 6);
        g.lineStyle(1.5, SOFT, a * 0.8);
        g.strokeRoundedRect(x, y0, w, top, 6);
      } else {
        bubble(g, x, cy - 21, w, 42, a);
      }
      const left = cx - 16;
      g.lineStyle(3, SEAL, a * 0.9);
      g.beginPath();
      g.moveTo(left, top0 + 32);
      g.lineTo(left + 10, top0 + 20);
      g.lineTo(left + 18, top0 + 26);
      g.lineTo(left + 30, top0 + 10);
      g.strokePath();
      g.fillStyle(SEAL, a * 0.9);
      g.fillTriangle(left + 33, top0 + 6, left + 24, top0 + 9, left + 32, top0 + 16);
      break;
    }
    case 'crisis': {
      for (let row = 0; row * 15 < top; row++) {
        const by = ground - (row + 1) * 15;
        const offset = row % 2 ? 0 : w / 4;
        g.fillStyle(row % 3 ? SOFT : INK, a * (0.55 + 0.1 * (row % 3)));
        g.fillRect(x, by, w, 14);
        g.lineStyle(1, PAPER, a * 0.6);
        g.lineBetween(x + offset + w / 4, by, x + offset + w / 4, by + 14);
        if (offset + w * 0.75 < w) g.lineBetween(x + offset + w * 0.75, by, x + offset + w * 0.75, by + 14);
      }
      g.lineStyle(2.5, SEAL, a * 0.8);
      g.beginPath();
      g.moveTo(cx + 4, y0 + 6);
      g.lineTo(cx - 6, y0 + 40);
      g.lineTo(cx + 6, y0 + 70);
      g.lineTo(cx - 3, y0 + 104);
      g.strokePath();
      break;
    }
    case 'restart': {
      g.fillStyle(CARD, a);
      g.fillRoundedRect(x, y0, w, top, 6);
      g.lineStyle(1.5, SOFT, a * 0.8);
      g.strokeRoundedRect(x, y0, w, top, 6);
      const ry = ground - top / 2;
      g.lineStyle(3, INK, a * 0.85);
      g.beginPath();
      g.arc(cx, ry, 11, Phaser.Math.DegToRad(-60), Phaser.Math.DegToRad(250));
      g.strokePath();
      g.fillStyle(INK, a * 0.85);
      g.fillTriangle(cx + 4, ry - 16, cx + 12, ry - 6, cx + 1, ry - 4);
      break;
    }
    case 'tide': {
      for (let i = 0; i < 3; i++) {
        g.fillStyle(i === 0 ? SOFT : INK, a * (0.22 + i * 0.12));
        g.beginPath();
        g.moveTo(x, ground);
        for (let px = 0; px <= w; px += 10) {
          const crest = Math.sin(px * 0.045 + t * 0.004 + i * 1.3) * 5 + Math.sin(px * 0.11 - t * 0.006) * 2;
          g.lineTo(x + px, ground - top + i * 7 + crest);
        }
        g.lineTo(x + w, ground);
        g.closePath();
        g.fillPath();
      }
      g.fillStyle(WHITE, a * 0.7);
      for (let px = 18; px < w; px += 46) g.fillCircle(x + px, ground - top + 2 + Math.sin(px + t * 0.005) * 3, 3);
      break;
    }
    case 'antiaging': {
      g.fillStyle(WHITE, a * 0.9);
      g.fillRoundedRect(x + 9, y0 + 14, w - 18, top - 14, 5);
      g.lineStyle(1.5, SOFT, a * 0.8);
      g.strokeRoundedRect(x + 9, y0 + 14, w - 18, top - 14, 5);
      g.fillStyle(SEAL, a * 0.6);
      g.fillRect(x + 9, ground - 14, w - 18, 10);
      g.fillStyle(INK, a * 0.85);
      g.fillRect(cx - 5, y0 + 4, 10, 10);
      g.fillCircle(cx, y0 + 3, 6);
      star(g, x + w - 4, y0 + 6, 7, SEAL, a * 0.85);
      break;
    }
    case 'filter': {
      bubble(g, x, cy - 21, w, 42, a);
      g.lineStyle(1.5, INK, a * 0.75);
      g.strokeEllipse(cx - 6, cy, 22, 28);
      g.lineBetween(cx - 11, cy - 3, cx - 8, cy - 3);
      g.lineBetween(cx - 4, cy - 3, cx - 1, cy - 3);
      g.lineBetween(cx - 9, cy + 7, cx - 3, cy + 7);
      star(g, cx + 16, cy - 8, 7, SEAL, a * 0.9);
      star(g, cx + 22, cy + 7, 4.5, SEAL, a * 0.7);
      break;
    }
  }
}

/** Dreamlike shapes an infant cannot yet understand: soft, drifting, and low enough to be carried over. */
export function drawDream(g: G, id: DreamId, cx: number, ground: number, a: number, t: number): void {
  const drift = Math.sin(t * 0.002 + cx * 0.01) * 4;
  if (id === 'storm') {
    g.fillStyle(SOFT, a * 0.32);
    g.fillCircle(cx - 30, ground - 50 + drift, 20);
    g.fillCircle(cx, ground - 60 + drift, 27);
    g.fillCircle(cx + 31, ground - 50 + drift, 19);
    g.fillEllipse(cx, ground - 40 + drift, 120, 24);
    g.lineStyle(1.2, SOFT, a * 0.4);
    for (let i = 0; i < 9; i++) {
      const rx = cx - 48 + i * 12;
      const ry = ground - 28 + ((t * 0.12 + i * 11) % 24);
      g.lineBetween(rx, ry, rx - 2, ry + 7);
    }
    if (Math.sin(t * 0.007) > 0.55) {
      g.fillStyle(INK, a * 0.45);
      g.fillPoints([
        new Phaser.Math.Vector2(cx + 4, ground - 42 + drift),
        new Phaser.Math.Vector2(cx - 8, ground - 22),
        new Phaser.Math.Vector2(cx, ground - 24),
        new Phaser.Math.Vector2(cx - 6, ground - 4),
        new Phaser.Math.Vector2(cx + 10, ground - 28),
        new Phaser.Math.Vector2(cx + 2, ground - 26),
      ], true);
    }
    return;
  }
  const pulse = 0.5 + 0.5 * Math.sin(t * 0.004);
  g.fillStyle(CARD, a * 0.5);
  g.fillRoundedRect(cx - 8, ground - 74 + drift, 16, 62, 8);
  g.lineStyle(3, SOFT, a * 0.45);
  g.strokeRoundedRect(cx - 8, ground - 74 + drift, 16, 62, 8);
  g.fillStyle(SEAL, a * 0.55);
  g.fillRect(cx - 3.5, ground - 44 - pulse * 22 + drift, 7, 30 + pulse * 22);
  g.fillCircle(cx, ground - 12 + drift, 13);
  g.lineStyle(1.5, SEAL, a * 0.3);
  for (let i = 0; i < 3; i++) {
    g.beginPath();
    for (let k = 0; k <= 9; k++) {
      const wx = cx + 26 + i * 11 + Math.sin(k * 0.9 + t * 0.006) * 4;
      const wy = ground - 14 - k * 6 + drift;
      if (k === 0) g.moveTo(wx, wy);
      else g.lineTo(wx, wy);
    }
    g.strokePath();
  }
}
export function drawNote(g: G, x: number, y: number, a: number): void {
  g.fillStyle(INK, a);
  g.fillEllipse(x, y, 10, 7);
  g.lineStyle(1.8, INK, a);
  g.lineBetween(x + 4.5, y, x + 4.5, y - 17);
  g.lineBetween(x + 4.5, y - 17, x + 11, y - 11);
}

/** A plum blossom; `open` runs from a closed bud (0) to full bloom (1). */
export function drawBlossom(g: G, cx: number, cy: number, r: number, a: number, open: number): void {
  if (open <= 0) {
    g.fillStyle(SEAL, a * 0.75);
    g.fillCircle(cx, cy, r * 0.42);
    g.fillStyle(INK, a * 0.7);
    g.fillTriangle(cx - r * 0.3, cy + r * 0.25, cx + r * 0.3, cy + r * 0.25, cx, cy + r * 0.6);
    return;
  }
  const spread = r * 0.55 * open;
  for (let i = 0; i < 5; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI * 2) / 5;
    g.fillStyle(SEAL, a * 0.7);
    g.fillCircle(cx + Math.cos(angle) * spread, cy + Math.sin(angle) * spread, r * 0.42);
  }
  g.fillStyle(WHITE, a * 0.9);
  g.fillCircle(cx, cy, r * 0.22);
  g.fillStyle(INK, a * 0.8);
  for (let i = 0; i < 5; i++) {
    const angle = (i * Math.PI * 2) / 5;
    g.fillCircle(cx + Math.cos(angle) * r * 0.3, cy + Math.sin(angle) * r * 0.3, 1.2);
  }
}

export function drawCrane(g: G, x: number, y: number, s: number, flap: number, a: number): void {
  g.lineStyle(2.2 * s, INK, a);
  g.lineBetween(x - 14 * s, y + 2 * s, x + 16 * s, y - 2 * s);
  g.lineBetween(x + 16 * s, y - 2 * s, x + 24 * s, y - 7 * s);
  g.lineStyle(1.8 * s, INK, a * 0.85);
  g.lineBetween(x, y, x - 10 * s, y - 20 * s * flap);
  g.lineBetween(x - 10 * s, y - 20 * s * flap, x - 26 * s, y - 14 * s * flap);
  g.lineBetween(x + 2 * s, y, x - 4 * s, y + 14 * s * flap);
  g.fillStyle(SEAL, a);
  g.fillCircle(x + 22 * s, y - 7 * s, 2 * s);
}
