import Phaser from 'phaser';
import { i18n } from '../i18n';
import { ensureInkTextures } from '../render/paper';
import { H, INK, INK_SOFT, SEAL, W, inkText } from '../theme';

const ANALECTS_2_4 = ['子曰', '吾十有五而志于学', '三十而立', '四十而不惑', '五十而知天命', '六十而耳顺', '七十而从心所欲不逾矩'];
const HOLD_MS = 1400;

export class TitleScene extends Phaser.Scene {
  private holding = false;
  private held = 0;
  private stroke!: Phaser.GameObjects.Graphics;
  private title!: Phaser.GameObjects.Text;
  private subtitle!: Phaser.GameObjects.Text;
  private prompt!: Phaser.GameObjects.Text;
  private langButton!: Phaser.GameObjects.Text;
  private leaving = false;

  constructor() {
    super('title');
  }

  create(): void {
    this.holding = false;
    this.held = 0;
    this.leaving = false;

    ensureInkTextures(this);
    this.add.image(0, 0, 'paper').setOrigin(0);
    this.add.image(0, 0, 'mountains').setOrigin(0);

    // Analects 2.4 in classical vertical columns, read right to left. Always shown in the original.
    let lastColumn!: Phaser.GameObjects.Text;
    ANALECTS_2_4.forEach((line, i) => {
      lastColumn = inkText(this, W - 70 - i * 34, 70, [...line].join('\n'), 22, INK_SOFT)
        .setOrigin(0.5, 0)
        .setLineSpacing(4)
        .setAlpha(0.42);
    });
    this.add
      .rectangle(lastColumn.x, lastColumn.y + lastColumn.height + 20, 20, 20, Phaser.Display.Color.HexStringToColor(SEAL).color)
      .setAlpha(0.8);

    this.title = inkText(this, W / 2 - 80, H * 0.36, '', 104);
    this.subtitle = inkText(this, W / 2 - 80, H * 0.36 + 92, '', 26, INK_SOFT).setAlpha(0.85);
    this.prompt = inkText(this, W / 2 - 80, H * 0.78, '', 24, INK_SOFT);
    this.stroke = this.add.graphics();

    this.langButton = inkText(this, 56, 44, '', 24, INK)
      .setPadding(12, 6, 12, 6)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => i18n.toggle());

    this.tweens.add({ targets: this.prompt, alpha: { from: 0.35, to: 0.9 }, duration: 2200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    this.refreshText();
    const off = i18n.onChange(() => this.refreshText());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, off);

    const keyboard = this.input.keyboard;
    if (keyboard) {
      keyboard.on('keydown-RIGHT', () => (this.holding = true));
      keyboard.on('keyup-RIGHT', () => (this.holding = false));
      keyboard.on('keydown-L', () => i18n.toggle());
    }
    this.input.on('pointerdown', (_p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      if (over.length === 0) this.holding = true;
    });
    this.input.on('pointerup', () => (this.holding = false));
    this.input.on('pointerupoutside', () => (this.holding = false));

    this.cameras.main.fadeIn(1200, 239, 232, 218);
  }

  private refreshText(): void {
    const touch = this.sys.game.device.input.touch && !this.sys.game.device.os.desktop;
    this.title.setText(i18n.t('title'));
    this.subtitle.setText(i18n.t('subtitle'));
    this.prompt.setText(i18n.t(touch ? 'beginTouch' : 'begin'));
    this.langButton.setText(i18n.t('langToggle'));
  }

  update(_time: number, delta: number): void {
    if (this.leaving) return;
    // Setting out takes a sustained choice: holding fills the brushstroke, letting go lets it recede.
    this.held = Phaser.Math.Clamp(this.held + (this.holding ? delta : -delta * 1.6), 0, HOLD_MS);
    const p = this.held / HOLD_MS;

    this.stroke.clear();
    if (p > 0) {
      const width = 260 * p;
      const x0 = W / 2 - 80 - 130;
      const y = H * 0.78 + 30;
      this.stroke.fillStyle(Phaser.Display.Color.HexStringToColor(INK).color, 0.75);
      this.stroke.fillEllipse(x0 + width / 2, y, width, 5 + 3 * Math.sin(p * Math.PI));
    }

    if (p >= 1) {
      this.leaving = true;
      this.cameras.main.fadeOut(1400, 239, 232, 218);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('prologue'));
    }
  }
}
