import Phaser from 'phaser';
import { sound } from '../audio/sound';
import { i18n, type Key } from '../i18n';
import { H, INK, INK_SOFT, PAPER, SEAL, W, inkText } from '../theme';

export interface ChoiceOption {
  title: Key;
  body: Key;
}

export interface ChoiceConfig {
  heading: Key;
  verse: Key;
  prompt: Key;
  options: [ChoiceOption, ChoiceOption];
  onChoose: (index: number) => void;
}

const CARD_W = 470;
const CARD_H = 250;
const CARD_Y = H * 0.64;
const ARM_DELAY = 900;

/** A two-path station decision, shown as a pair of cards like a choose-your-own-adventure page. */
export class ChoicePrompt {
  readonly container: Phaser.GameObjects.Container;
  private readonly cards: { frame: Phaser.GameObjects.Rectangle; title: Phaser.GameObjects.Text; body: Phaser.GameObjects.Text; tag: Phaser.GameObjects.Text }[];
  private readonly heading: Phaser.GameObjects.Text;
  private readonly verse: Phaser.GameObjects.Text;
  private readonly prompt: Phaser.GameObjects.Text;
  private selected = -1;
  private armedAt = Number.POSITIVE_INFINITY;
  private chosen = false;
  /** order[card] is the option shown on that card; it is reshuffled so neither path always sits first. */
  private order: [number, number] = [0, 1];

  private readonly scene: Phaser.Scene;
  private readonly config: ChoiceConfig;

  constructor(scene: Phaser.Scene, config: ChoiceConfig) {
    this.scene = scene;
    this.config = config;
    const veil = scene.add.rectangle(W / 2, H / 2, W, H, Phaser.Display.Color.HexStringToColor(PAPER).color, 0.93);
    this.heading = inkText(scene, W / 2, H * 0.16, '', 54, INK);
    this.verse = inkText(scene, W / 2, H * 0.27, '', 23, INK_SOFT);
    this.prompt = inkText(scene, W / 2, H * 0.37, '', 18, INK_SOFT).setAlpha(0.8);
    this.cards = config.options.map((_, index) => {
      const x = W / 2 + (index === 0 ? -1 : 1) * (CARD_W / 2 + 24);
      const frame = scene.add.rectangle(x, CARD_Y, CARD_W, CARD_H, 0xded4c2, 0.95)
        .setStrokeStyle(2, 0x4a453d, 0.35)
        .setInteractive({ useHandCursor: true });
      const tag = inkText(scene, x, CARD_Y - CARD_H / 2 + 30, index === 0 ? '← 1' : '2 →', 15, INK_SOFT).setAlpha(0.6);
      const title = inkText(scene, x, CARD_Y - 46, '', 31, INK);
      const body = inkText(scene, x, CARD_Y + 36, '', 19, INK_SOFT).setWordWrapWidth(CARD_W - 70, true).setLineSpacing(6);
      frame.on('pointerover', () => this.select(index));
      frame.on('pointerdown', () => this.choose(index));
      return { frame, title, body, tag };
    });
    this.container = scene.add.container(0, 0, [
      veil, this.heading, this.verse, this.prompt,
      ...this.cards.flatMap(({ frame, tag, title, body }) => [frame, tag, title, body]),
    ]).setDepth(20).setAlpha(0).setVisible(false);
    this.refreshText();
  }

  show(): void {
    this.selected = -1;
    this.chosen = false;
    this.order = Math.random() < 0.5 ? [0, 1] : [1, 0];
    this.refreshText();
    this.paint();
    this.armedAt = this.scene.time.now + ARM_DELAY;
    this.container.setVisible(true).setAlpha(0);
    this.scene.tweens.add({ targets: this.container, alpha: 1, duration: 900, ease: 'Sine.easeOut' });
  }

  hide(): void {
    this.scene.tweens.killTweensOf(this.container);
    this.container.setAlpha(0).setVisible(false);
    this.armedAt = Number.POSITIVE_INFINITY;
  }

  get active(): boolean {
    return this.container.visible && !this.chosen;
  }

  /** Returns true when the key was consumed by the prompt. */
  handleKey(code: string): boolean {
    if (!this.active) return false;
    if (code === 'ArrowLeft' || code === 'KeyA') this.select(0);
    else if (code === 'ArrowRight' || code === 'KeyD') this.select(1);
    else if (code === 'Digit1' || code === 'Numpad1') this.choose(0);
    else if (code === 'Digit2' || code === 'Numpad2') this.choose(1);
    else if ((code === 'Enter' || code === 'Space') && this.selected >= 0) this.choose(this.selected);
    else return false;
    return true;
  }

  refreshText(): void {
    this.heading.setText(i18n.t(this.config.heading));
    this.verse.setText(i18n.t(this.config.verse));
    this.prompt.setText(i18n.t(this.config.prompt));
    this.cards.forEach((card, index) => {
      card.title.setText(i18n.t(this.config.options[this.order[index]].title));
      card.body.setText(i18n.t(this.config.options[this.order[index]].body));
    });
  }

  private select(index: number): void {
    if (this.chosen) return;
    if (index !== this.selected) sound.hover();
    this.selected = index;
    this.paint();
  }

  private choose(index: number): void {
    // Ignore input already in flight when the prompt appeared, such as a late jump press.
    if (!this.active || this.scene.time.now < this.armedAt) return;
    this.chosen = true;
    sound.choose();
    this.selected = index;
    this.paint();
    this.scene.time.delayedCall(450, () => this.config.onChoose(this.order[index]));
  }

  private paint(): void {
    const seal = Phaser.Display.Color.HexStringToColor(SEAL).color;
    this.cards.forEach(({ frame, tag }, index) => {
      const on = index === this.selected;
      frame.setStrokeStyle(on ? 3 : 2, on ? seal : 0x4a453d, on ? 0.85 : 0.35);
      frame.setFillStyle(on ? 0xe6dccb : 0xded4c2, 0.95);
      tag.setAlpha(on ? 0.9 : 0.6);
    });
  }
}
