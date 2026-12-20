import Phaser from 'phaser';
import { INK } from '../theme';

const INK_COLOR = Phaser.Display.Color.HexStringToColor(INK).color;

function drawWing(g: Phaser.GameObjects.Graphics): void {
  const upper = new Phaser.Curves.Path(0, -1)
    .cubicBezierTo(-34, -12, -12, -30, -38, -30)
    .cubicBezierTo(0, 0, -31, 0, -16, 2);
  const lower = new Phaser.Curves.Path(0, 1)
    .cubicBezierTo(-22, 23, -14, 4, -28, 14)
    .cubicBezierTo(0, 4, -16, 32, -6, 20);
  g.fillStyle(INK_COLOR, 0.82);
  g.fillPoints(upper.getPoints(24), true);
  g.fillStyle(INK_COLOR, 0.62);
  g.fillPoints(lower.getPoints(24), true);
}

/** A small procedural ink butterfly; wings flap by scaling around the body axis. */
export class InkButterfly extends Phaser.GameObjects.Container {
  private left: Phaser.GameObjects.Graphics;
  private right: Phaser.GameObjects.Graphics;
  private phase = 0;
  flapRate = 0.011;

  constructor(scene: Phaser.Scene, x: number, y: number, size = 1) {
    super(scene, x, y);
    this.left = scene.make.graphics({}, false);
    this.right = scene.make.graphics({}, false);
    drawWing(this.left);
    drawWing(this.right);
    this.right.scaleX = -1;

    const body = scene.make.graphics({}, false);
    body.fillStyle(INK_COLOR, 0.95);
    body.fillEllipse(0, 2, 3.5, 24);
    body.lineStyle(1, INK_COLOR, 0.9);
    body.beginPath();
    body.moveTo(-1, -9);
    body.lineTo(-7, -20);
    body.moveTo(1, -9);
    body.lineTo(7, -20);
    body.strokePath();

    this.add([this.left, this.right, body]);
    this.setScale(size);
    scene.add.existing(this);
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.flap, this);
    this.once(Phaser.GameObjects.Events.DESTROY, () => scene.events.off(Phaser.Scenes.Events.UPDATE, this.flap, this));
  }

  private flap(_time: number, delta: number): void {
    this.phase += delta * this.flapRate;
    // Quick downstroke, slower recovery — reads as a real flutter rather than a metronome.
    const s = 0.18 + 0.82 * Math.abs(Math.cos(this.phase + 0.35 * Math.sin(this.phase)));
    this.left.scaleX = s;
    this.right.scaleX = -s;
  }
}
