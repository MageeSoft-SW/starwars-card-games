// Background music controller: one shared <audio> element with persisted on/off + volume.
// Browsers block autoplay, so if music is enabled it starts on the first user interaction.

export interface MusicState {
  enabled: boolean;
  volume: number;
  playing: boolean;
  error: boolean;
}

const STORAGE_KEY = 'swcg.music';

const load = (): Pick<MusicState, 'enabled' | 'volume'> => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const v = JSON.parse(raw) as Partial<MusicState>;
      return { enabled: v.enabled !== false, volume: typeof v.volume === 'number' ? v.volume : 0.3 };
    }
  } catch { /* storage unavailable */ }
  return { enabled: true, volume: 0.3 };
};

class MusicController {
  private audio: HTMLAudioElement | null = null;
  private state: MusicState = { ...load(), playing: false, error: false };
  private listeners = new Set<(s: MusicState) => void>();

  constructor() {
    if (typeof window === 'undefined') return;
    const base = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '/');
    const audio = new Audio(`${base}card_background_music.mp3`);
    audio.loop = true;
    audio.preload = 'auto';
    audio.volume = this.state.volume;
    audio.addEventListener('play', () => this.patch({ playing: true }));
    audio.addEventListener('pause', () => this.patch({ playing: false }));
    audio.addEventListener('error', () => this.patch({ error: true, playing: false }));
    this.audio = audio;

    // Start on the first interaction if the player wants music
    const kick = () => {
      if (this.state.enabled) this.play();
      window.removeEventListener('pointerdown', kick);
      window.removeEventListener('keydown', kick);
    };
    window.addEventListener('pointerdown', kick);
    window.addEventListener('keydown', kick);
  }

  getState(): MusicState {
    return this.state;
  }

  subscribe(listener: (s: MusicState) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private patch(next: Partial<MusicState>) {
    this.state = { ...this.state, ...next };
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ enabled: this.state.enabled, volume: this.state.volume })); } catch { /* ignore */ }
    this.listeners.forEach(l => l(this.state));
  }

  play() {
    this.audio?.play().catch(() => { /* blocked until a user gesture; retried on next toggle */ });
  }

  setEnabled(enabled: boolean) {
    this.patch({ enabled });
    if (enabled) this.play();
    else this.audio?.pause();
  }

  setVolume(volume: number) {
    if (this.audio) this.audio.volume = volume;
    this.patch({ volume });
  }
}

export const music = new MusicController();
