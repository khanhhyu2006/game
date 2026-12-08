import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import { isMuted, subscribeMuted } from './audioPreferences';
export { isMuted, setMuted, subscribeMuted, toggleMuted } from './audioPreferences';

const sources = {
  click: require('../../assets/sfx/click.wav'),
  stone: require('../../assets/sfx/stone.wav'),
  pen: require('../../assets/sfx/pen.wav'),
  cannon: require('../../assets/sfx/cannon.wav'),
  splash: require('../../assets/sfx/splash.wav'),
  bell: require('../../assets/sfx/bell.wav'),
  freeze: require('../../assets/sfx/freeze.wav'),
  hammer: require('../../assets/sfx/hammer.wav'),
  shield: require('../../assets/sfx/shield.wav'),
};

export type SfxType = keyof typeof sources;
const players = new Map<SfxType, { player: AudioPlayer; revision: number }>();

subscribeMuted((muted) => {
  if (!muted) return;
  for (const entry of players.values()) {
    entry.revision++;
    entry.player.pause();
  }
});

export function playSfx(type: SfxType): void {
  if (isMuted()) return;
  try {
    const existing = players.get(type);
    if (!existing) {
      const player = createAudioPlayer(sources[type]);
      players.set(type, { player, revision: 0 });
      player.play();
      return;
    }
    const revision = ++existing.revision;
    void existing.player.seekTo(0).then(() => {
      if (existing.revision === revision && !isMuted()) existing.player.play();
    }).catch(() => {});
  } catch {
    // Unavailable audio does not block the game.
  }
}
