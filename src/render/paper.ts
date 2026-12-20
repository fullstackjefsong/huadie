import Phaser from 'phaser';
import { H, PAPER, W } from '../theme';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function ridge(rand: () => number, octaves: number): (x: number) => number {
  const waves = Array.from({ length: octaves }, (_, i) => ({
    freq: (0.6 + rand()) * 2 ** i * 0.0025,
    phase: rand() * Math.PI * 2,
    amp: 1 / 1.8 ** i,
  }));
  const norm = waves.reduce((s, w) => s + w.amp, 0);
  return (x) => waves.reduce((s, w) => s + Math.sin(x * w.freq + w.phase) * w.amp, 0) / norm;
}

function paintPaper(ctx: CanvasRenderingContext2D, rand: () => number): void {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);

  for (let i = 0; i < 9000; i++) {
    ctx.fillStyle = `rgba(60,50,35,${0.015 + rand() * 0.04})`;
    ctx.fillRect(rand() * W, rand() * H, 1 + rand() * 1.5, 1 + rand() * 1.5);
  }
  ctx.lineWidth = 0.6;
  for (let i = 0; i < 260; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const a = rand() * Math.PI;
    const len = 6 + rand() * 22;
    ctx.strokeStyle = `rgba(90,75,50,${0.03 + rand() * 0.05})`;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.cos(a) * len * 0.5 + rand() * 4, y + Math.sin(a) * len * 0.5, x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctx.stroke();
  }

  const vignette = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.75);
  vignette.addColorStop(0, 'rgba(80,65,40,0)');
  vignette.addColorStop(1, 'rgba(80,65,40,0.16)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);
}

function paintMountains(ctx: CanvasRenderingContext2D, rand: () => number): void {
  const layers = [
    { base: 0.5, amp: 0.16, alpha: 0.1, mist: 0.22 },
    { base: 0.6, amp: 0.12, alpha: 0.16, mist: 0.18 },
    { base: 0.72, amp: 0.08, alpha: 0.26, mist: 0.14 },
  ];
  for (const layer of layers) {
    const f = ridge(rand, 5);
    const top = H * (layer.base - layer.amp);
    const grad = ctx.createLinearGradient(0, top, 0, H * (layer.base + layer.mist));
    grad.addColorStop(0, `rgba(28,26,23,${layer.alpha})`);
    grad.addColorStop(1, 'rgba(28,26,23,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 4) {
      ctx.lineTo(x, H * layer.base - f(x) * H * layer.amp);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
  }
}

/** Generates the shared rice-paper and distant-mountain textures once per game. */
export function ensureInkTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('paper')) return;
  const rand = mulberry32(15);

  const paper = scene.textures.createCanvas('paper', W, H);
  const mountains = scene.textures.createCanvas('mountains', W, H);
  if (!paper || !mountains) throw new Error('Canvas textures unavailable');

  paintPaper(paper.getContext(), rand);
  paper.refresh();
  paintMountains(mountains.getContext(), rand);
  mountains.refresh();
}
