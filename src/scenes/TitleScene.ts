import Phaser from 'phaser';
import { i18n } from '../i18n';
import { InkButterfly } from '../render/butterfly';
import { MOUNTAIN_BLEED, MOUNTAIN_LAYERS, ensureInkTextures } from '../render/paper';
import { H, INK, INK_SOFT, SEAL, W, inkText } from '../theme';

const ANALECTS_2_4 = ['子曰', '吾十有五而志于学', '三十而立', '四十而不惑', '五十而知天命', '六十而耳顺', '七十而从心所欲不逾矩'];
const STUDIOS = 'SONG Labs × Pine+Rain Studio';
const HOLD_MS = 1400;
const PAPER_RGB = [239, 232, 218] as const;
const CX = W / 2 - 60;
const GLYPH_ALPHA = 0.45;

export class TitleScene extends Phaser.Scene {
  private ready = false;
  private armed = true;
  private holding = false;
  private held = 0;
  private leaving = false;

  private bloom!: Phaser.GameObjects.Image;
  private cardLogo!: Phaser.GameObjects.Image;
  private cardCredit!: Phaser.GameObjects.Text;
  private mountains: Phaser.GameObjects.Image[] = [];
  private mists: Phaser.GameObjects.Image[] = [];
  private glyphs: Phaser.GameObjects.Text[] = [];
  private seal!: Phaser.GameObjects.Rectangle;
  private title!: Phaser.GameObjects.Text;
  private titleHalo!: Phaser.GameObjects.Text;
  private subtitle!: Phaser.GameObjects.Text;
  private prompt!: Phaser.GameObjects.Text;
  private stroke!: Phaser.GameObjects.Graphics;
  private langButton!: Phaser.GameObjects.Text;
  private footer!: Phaser.GameObjects.Container;
  private skipHint!: Phaser.GameObjects.Text;
  private butterfly?: InkButterfly;

  constructor() {
    super('title');
  }

  preload(): void {
    this.load.image('songlabs', 'brand/songlabs-400.png');
    this.load.image('songlabs-sm', 'brand/songlabs-128.png');
  }

  create(): void {
    this.ready = false;
    this.armed = true;
    this.holding = false;
    this.held = 0;
    this.leaving = false;
    this.mountains = [];
    this.mists = [];
    this.glyphs = [];

    ensureInkTextures(this);
    this.add.image(0, 0, 'paper').setOrigin(0);
    this.buildLandscape();
    this.buildAnalects();
    this.buildCard();
    this.buildTitle();

    this.refreshText();
    const off = i18n.onChange(() => this.refreshText());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, off);

    this.bindInput();
    this.playIntro();
  }

  private buildLandscape(): void {
    for (let i = 0; i < MOUNTAIN_LAYERS; i++) {
      this.mountains.push(this.add.image(-MOUNTAIN_BLEED, 0, `mountain${i}`).setOrigin(0).setAlpha(0));
      // Mist drifts between ridges so the nearer layers read as standing in front of it.
      for (let k = 0; k < 2; k++) {
        const mist = this.add
          .image(Phaser.Math.Between(0, W), H * (0.5 + i * 0.09) + Phaser.Math.Between(-20, 20), 'mist')
          .setScale(Phaser.Math.FloatBetween(3.2, 4.6), Phaser.Math.FloatBetween(0.7, 1.0))
          .setAlpha(0);
        mist.setData({ baseX: mist.x, speed: Phaser.Math.FloatBetween(0.00004, 0.00009), phase: Math.random() * 6, alpha: 0.28 + 0.08 * i });
        this.mists.push(mist);
      }
    }
  }

  // Analects 2.4 in classical vertical columns, read right to left; always shown in the original.
  private buildAnalects(): void {
    const step = 28;
    let lastX = 0;
    let lastY = 0;
    ANALECTS_2_4.forEach((line, col) => {
      const x = W - 70 - col * 34;
      [...line].forEach((ch, row) => {
        this.glyphs.push(inkText(this, x, 82 + row * step, ch, 22, INK_SOFT).setAlpha(0));
        lastX = x;
        lastY = 82 + row * step;
      });
    });
    this.seal = this.add.rectangle(lastX, lastY + step + 4, 18, 18, Phaser.Display.Color.HexStringToColor(SEAL).color).setAlpha(0);
  }

  private buildCard(): void {
    this.bloom = this.add.image(W / 2, H / 2 - 30, 'inkbloom').setAlpha(0).setScale(0.3);
    this.cardLogo = this.add.image(W / 2, H / 2 - 40, 'songlabs').setDisplaySize(210, 210).setAlpha(0);
    this.cardCredit = inkText(this, W / 2, H / 2 + 104, '', 22, INK_SOFT).setAlpha(0);
  }

  private buildTitle(): void {
    this.titleHalo = inkText(this, CX, H * 0.36, '', 104, INK).setAlpha(0);
    this.title = inkText(this, CX, H * 0.36, '', 104, INK).setAlpha(0);
    this.subtitle = inkText(this, CX, H * 0.36 + 94, '', 28, INK_SOFT).setAlpha(0);
    this.prompt = inkText(this, CX, H * 0.76, '', 24, INK_SOFT).setAlpha(0);
    this.stroke = this.add.graphics();

    this.langButton = inkText(this, 56, 44, '', 24, INK).setPadding(12, 6, 12, 6).setAlpha(0);
    this.langButton.on('pointerdown', () => i18n.toggle());

    const label = inkText(this, 0, 0, STUDIOS, 16, INK_SOFT);
    const logo = this.add.image(-label.width / 2 - 22, 0, 'songlabs-sm').setDisplaySize(30, 30);
    this.footer = this.add.container(W / 2 + 11, H - 32, [logo, label]).setAlpha(0);

    this.skipHint = inkText(this, W - 24, H - 20, '', 14, INK_SOFT).setOrigin(1, 1).setAlpha(0);
  }

  private refreshText(): void {
    const touch = this.sys.game.device.input.touch && !this.sys.game.device.os.desktop;
    this.title.setText(i18n.t('title'));
    this.titleHalo.setText(i18n.t('title'));
    this.subtitle.setText(i18n.t('subtitle'));
    this.prompt.setText(i18n.t(touch ? 'beginTouch' : 'begin'));
    this.langButton.setText(i18n.t('langToggle'));
    this.cardCredit.setText(i18n.t('credit'));
    this.skipHint.setText(i18n.t('skip'));
  }

  private bindInput(): void {
    const keyboard = this.input.keyboard;
    if (keyboard) {
      keyboard.on('keydown', (e: KeyboardEvent) => {
        if (!this.ready) return this.skip();
        if (e.code === 'ArrowRight' && this.armed) this.holding = true;
        if (e.code === 'KeyL' && !e.repeat) i18n.toggle();
      });
      keyboard.on('keyup', (e: KeyboardEvent) => {
        if (e.code === 'ArrowRight') this.holding = false;
        this.armed = true;
      });
    }
    this.input.on('pointerdown', (_p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      if (!this.ready) return this.skip();
      if (over.length === 0 && this.armed) this.holding = true;
    });
    const release = () => {
      this.holding = false;
      this.armed = true;
    };
    this.input.on('pointerup', release);
    this.input.on('pointerupoutside', release);
  }

  private fade(targets: Phaser.GameObjects.GameObject | Phaser.GameObjects.GameObject[], alpha: number, duration: number, delay: number): void {
    this.tweens.add({ targets, alpha, duration, delay, ease: 'Sine.easeInOut' });
  }

  private playIntro(): void {
    this.cameras.main.fadeIn(900, ...PAPER_RGB);
    this.fade(this.skipHint, 0.4, 1200, 1500);

    // I. A drop of ink blooms into the paper; the studio seal surfaces from it.
    this.tweens.add({ targets: this.bloom, scale: 1.5, alpha: 0.36, duration: 3400, delay: 500, ease: 'Cubic.easeOut' });
    const logoScale = this.cardLogo.scaleX;
    this.tweens.add({ targets: this.cardLogo, alpha: 1, scale: { from: logoScale * 0.94, to: logoScale }, duration: 2000, delay: 1000, ease: 'Sine.easeOut' });
    this.fade(this.cardCredit, 0.9, 1600, 2100);
    this.fade([this.cardLogo, this.cardCredit], 0, 1400, 5600);
    this.tweens.add({ targets: this.bloom, alpha: 0, scale: 2.4, duration: 1800, delay: 5300, ease: 'Sine.easeOut' });

    // II. Mountains rise out of the mist, far ridges first.
    this.mountains.forEach((m, i) => {
      m.y = 70;
      this.tweens.add({ targets: m, y: 0, alpha: 1, duration: 3400, delay: 6600 + i * 500, ease: 'Sine.easeOut' });
    });
    this.mists.forEach((m, i) => this.fade(m, m.getData('alpha') as number, 3000, 6800 + i * 250));

    // III. The passage writes itself, column by column.
    this.glyphs.forEach((g, i) => this.fade(g, GLYPH_ALPHA, 700, 8200 + i * 55));
    this.fade(this.seal, 0.8, 700, 8400 + this.glyphs.length * 55);

    // IV. A butterfly meanders across; the title condenses as it passes.
    this.time.delayedCall(9400, () => this.releaseButterfly());
    this.tweens.add({ targets: this.titleHalo, scale: { from: 1.14, to: 1.02 }, duration: 3200, delay: 11200, ease: 'Sine.easeOut' });
    this.tweens.add({ targets: this.titleHalo, alpha: 0.22, duration: 1600, delay: 11200, yoyo: true, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: this.title, alpha: 1, scale: { from: 1.04, to: 1 }, duration: 2600, delay: 11500, ease: 'Sine.easeOut' });
    this.fade(this.subtitle, 0.9, 1800, 12800);

    this.time.delayedCall(14000, () => this.finishIntro());
  }

  private releaseButterfly(): void {
    const b = new InkButterfly(this, -40, H * 0.72, 0.85);
    this.butterfly = b;
    const path = new Phaser.Curves.Spline([
      -40, H * 0.74, W * 0.16, H * 0.6, W * 0.3, H * 0.68, W * 0.46, H * 0.46, W * 0.6, H * 0.52, W * 0.78, H * 0.3, W + 60, H * 0.16,
    ]);
    const t = { v: 0 };
    this.tweens.add({
      targets: t,
      v: 1,
      duration: 9500,
      ease: 'Linear',
      onUpdate: () => {
        const p = path.getPoint(t.v);
        const n = path.getTangent(t.v);
        b.setPosition(p.x, p.y + Math.sin(t.v * 70) * 4);
        b.rotation = (Math.atan2(n.y, n.x) + Math.PI / 2) * 0.35;
      },
      onComplete: () => b.destroy(),
    });
  }

  private skip(): void {
    if (this.ready) return;
    this.tweens.killAll();
    this.time.removeAllEvents();
    this.cameras.main.resetFX();
    this.butterfly?.destroy();

    [this.bloom, this.cardLogo, this.cardCredit, this.titleHalo].forEach((o) => o.setAlpha(0));
    this.mountains.forEach((m) => m.setY(0).setAlpha(1));
    this.mists.forEach((m) => m.setAlpha(m.getData('alpha') as number));
    this.glyphs.forEach((g) => g.setAlpha(GLYPH_ALPHA));
    this.seal.setAlpha(0.8);
    this.title.setAlpha(1).setScale(1);
    this.subtitle.setAlpha(0.9);

    // The skipping press must be released before it can count as setting out.
    this.armed = false;
    this.finishIntro();
  }

  private finishIntro(): void {
    if (this.ready) return;
    this.ready = true;
    this.fade(this.skipHint, 0, 600, 0);
    this.fade([this.footer, this.langButton], 0.9, 1400, 0);
    this.langButton.setInteractive({ useHandCursor: true });
    this.tweens.add({ targets: this.prompt, alpha: 0.9, duration: 1200, ease: 'Sine.easeOut' });
    this.tweens.add({ targets: this.prompt, alpha: { from: 0.9, to: 0.35 }, duration: 2200, delay: 1200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  update(time: number, delta: number): void {
    this.mountains.forEach((m, i) => (m.x = -MOUNTAIN_BLEED + Math.sin(time * 0.00006 + i) * 18 * (i + 1)));
    this.mists.forEach((m) => {
      m.x = (m.getData('baseX') as number) + Math.sin(time * (m.getData('speed') as number) + (m.getData('phase') as number)) * 140;
    });

    if (!this.ready || this.leaving) return;
    // Setting out takes a sustained choice: holding fills the brushstroke, letting go lets it recede.
    this.held = Phaser.Math.Clamp(this.held + (this.holding ? delta : -delta * 1.6), 0, HOLD_MS);
    const p = this.held / HOLD_MS;

    this.stroke.clear();
    if (p > 0) {
      const width = 260 * p;
      this.stroke.fillStyle(Phaser.Display.Color.HexStringToColor(INK).color, 0.75);
      this.stroke.fillEllipse(CX - 130 + width / 2, H * 0.76 + 30, width, 5 + 3 * Math.sin(p * Math.PI));
    }

    if (p >= 1) {
      this.leaving = true;
      this.cameras.main.fadeOut(1400, ...PAPER_RGB);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('prologue'));
    }
  }
}
