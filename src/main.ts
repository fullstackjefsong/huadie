import Phaser from 'phaser';
import { sound } from './audio/sound';
import { JourneyScene } from './scenes/JourneyScene';
import { TitleScene } from './scenes/TitleScene';
import { H, PAPER, W } from './theme';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: W,
  height: H,
  backgroundColor: PAPER,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  render: { antialias: true },
  input: { activePointers: 2 },
  // All sound is synthesized by src/audio, so Phaser's own audio system is not needed.
  audio: { noAudio: true },
  scene: [TitleScene, JourneyScene],
});

if (import.meta.env.DEV) {
  Object.assign(window, { game, sound });
}

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
