import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { DestroyRef, Injectable, NgZone, PLATFORM_ID, inject, signal } from '@angular/core';
import { RewardAudio } from './reward-audio';

export type RewardTheme = 'snake' | 'temple' | 'tetris' | 'power' | 'sort' | 'tennis' | 'monstrocity' | 'collection';
export interface RewardCelebration {
  /** Stable receipt/event identity: retries must not celebrate the same grant twice. */
  id: string;
  title: string;
  amount?: number;
  unit?: string;
  theme: RewardTheme;
  sound: boolean;
  /** Games with an item-by-item loot reveal can retain their own visual. */
  visual?: boolean;
}

@Injectable({ providedIn: 'root' })
export class RewardFeedbackService {
  private readonly document = inject(DOCUMENT);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly zone = inject(NgZone);
  private readonly destroyRef = inject(DestroyRef);
  private readonly audio = new RewardAudio();
  private readonly seen = new Set<string>();
  private timer?: ReturnType<typeof setTimeout>;
  private initialized = false;
  readonly current = signal<RewardCelebration | null>(null);
  readonly reducedMotion = signal(false);

  constructor() { this.destroyRef.onDestroy(() => { this.dismiss(); this.audio.destroy(); }); }

  /** Called by the app host after hydration. Audio unlock stays inside a user gesture. */
  init(): void {
    if (!this.browser || this.initialized) return;
    this.initialized = true;
    this.zone.runOutsideAngular(() => {
      const media = this.document.defaultView?.matchMedia('(prefers-reduced-motion: reduce)');
      const motion = () => this.reducedMotion.set(media?.matches ?? false);
      const unlock = () => { if (!this.document.hidden) this.audio.unlock(); };
      const visibility = () => { if (this.document.hidden) this.dismiss(); };
      motion();
      media?.addEventListener('change', motion);
      this.document.addEventListener('pointerdown', unlock, { passive: true, capture: true });
      this.document.addEventListener('keydown', unlock, { capture: true });
      this.document.addEventListener('visibilitychange', visibility);
      this.destroyRef.onDestroy(() => {
        media?.removeEventListener('change', motion);
        this.document.removeEventListener('pointerdown', unlock, true);
        this.document.removeEventListener('keydown', unlock, true);
        this.document.removeEventListener('visibilitychange', visibility);
      });
    });
  }

  celebrate(reward: RewardCelebration): void {
    if (!this.browser || !reward.id || this.seen.has(reward.id)) return;
    if (reward.amount !== undefined && (!Number.isFinite(reward.amount) || reward.amount <= 0)) return;
    this.seen.add(reward.id);
    if (this.seen.size > 256) this.seen.delete(this.seen.values().next().value!);
    if (this.document.hidden) return;
    this.dismiss();
    if (reward.visual !== false) this.current.set({ ...reward });
    if (reward.sound) this.audio.play(reward.theme);
    this.timer = setTimeout(() => this.dismiss(), 3200);
  }

  setSoundEnabled(enabled: boolean): void { if (!enabled) this.audio.stop(); }

  dismiss(): void { clearTimeout(this.timer); this.timer = undefined; this.audio.stop(); this.current.set(null); }
}
