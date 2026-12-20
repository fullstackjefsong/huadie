import Phaser from 'phaser';
import { sound } from '../audio/sound';
import { INK, inkText } from '../theme';

/** A small ♪ toggle; faded when muted. M toggles it from the keyboard. */
export function addMuteButton(scene: Phaser.Scene, x: number, y: number): Phaser.GameObjects.Text {
  const button = inkText(scene, x, y, '♪', 22, INK).setPadding(12, 6, 12, 6).setDepth(30);
  const paint = (muted: boolean) => button.setText(muted ? '♪̸' : '♪').setAlpha(muted ? 0.35 : 0.85);
  paint(sound.muted);
  button.setInteractive({ useHandCursor: true }).on('pointerdown', () => sound.toggleMute());
  const off = sound.onMute(paint);
  const onKey = (event: KeyboardEvent) => {
    if (event.code === 'KeyM' && !event.repeat) sound.toggleMute();
  };
  scene.input.keyboard?.on('keydown', onKey);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    off();
    scene.input.keyboard?.off('keydown', onKey);
  });
  return button;
}
