import Phaser from 'phaser';

export const W = 1280;
export const H = 720;

export const PAPER = '#efe8da';
export const INK = '#1c1a17';
export const INK_SOFT = '#4a453d';
export const SEAL = '#b23a2b';

// Latin serifs come first (they carry no CJK glyphs), so Chinese falls through to the brush-style Kai faces.
export const FONT = '"LXGW WenKai", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, "KaiTi", "STKaiti", "Kaiti SC", "BiauKai", serif';

export function inkText(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  size: number,
  color: string = INK,
): Phaser.GameObjects.Text {
  return scene.add
    .text(x, y, text, {
      fontFamily: FONT,
      fontSize: `${size}px`,
      color,
      align: 'center',
      resolution: Math.min(window.devicePixelRatio || 1, 2),
    })
    .setOrigin(0.5);
}
