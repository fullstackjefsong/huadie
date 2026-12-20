import Phaser from 'phaser';
import { i18n } from '../i18n';
import { ensureInkTextures } from '../render/paper';
import { H, INK_SOFT, W, inkText } from '../theme';

/** Placeholder until M1 builds the crawling-to-fourteen prologue. */
export class PrologueScene extends Phaser.Scene {
  constructor() {
    super('prologue');
  }

  create(): void {
    ensureInkTextures(this);
    this.add.image(0, 0, 'paper').setOrigin(0);
    this.add.image(0, 0, 'mountains').setOrigin(0).setAlpha(0.6);

    const heading = inkText(this, W / 2, H * 0.42, '', 72);
    const note = inkText(this, W / 2, H * 0.42 + 80, '', 24, INK_SOFT);
    const back = inkText(this, W / 2, H * 0.86, '', 18, INK_SOFT).setAlpha(0.6);

    const refresh = () => {
      heading.setText(i18n.t('prologue'));
      note.setText(i18n.t('inPreparation'));
      back.setText(i18n.t('back'));
    };
    refresh();
    const off = i18n.onChange(refresh);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, off);

    const leave = () => this.scene.start('title');
    this.input.keyboard?.once('keydown-ESC', leave);
    this.input.keyboard?.on('keydown-L', () => i18n.toggle());
    this.input.once('pointerdown', leave);

    this.cameras.main.fadeIn(1400, 239, 232, 218);
  }
}
