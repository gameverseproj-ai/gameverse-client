import { Component, NgZone, afterNextRender, effect, inject, signal } from '@angular/core';
import { LanguageService } from '../../core/i18n/language.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { RewardFeedbackService } from './reward-feedback.service';

@Component({
  selector: 'app-reward-celebration', standalone: true, imports: [TranslatePipe],
  templateUrl: './reward-celebration.component.html', styleUrl: './reward-celebration.component.scss',
})
export class RewardCelebrationComponent {
  readonly feedback = inject(RewardFeedbackService);
  private readonly language = inject(LanguageService);
  private readonly zone = inject(NgZone);
  readonly displayed = signal(0);
  readonly particles = Array.from({ length: 18 }, (_, index) => ({
    index, x: Math.cos(index * Math.PI / 9) * (100 + index % 3 * 22),
    y: Math.sin(index * Math.PI / 9) * (70 + index % 4 * 13), delay: index % 4 * 28,
  }));

  constructor() {
    afterNextRender(() => this.feedback.init());
    effect(onCleanup => {
      const reward = this.feedback.current(), amount = reward?.amount ?? 0;
      if (!reward || !amount || this.feedback.reducedMotion()) { this.displayed.set(amount); return; }
      this.displayed.set(0);
      const precision = Number.isInteger(amount) ? 1 : 1000;
      let frame = 0;
      this.zone.runOutsideAngular(() => {
        const start = performance.now();
        const tick = (now: number) => {
          const progress = Math.min(1, (now - start) / 780);
          this.displayed.set(progress === 1 ? amount : Math.round(amount * (1 - Math.pow(1 - progress, 3)) * precision) / precision);
          if (progress < 1) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
      });
      onCleanup(() => cancelAnimationFrame(frame));
    });
  }

  number(value: number): string { return new Intl.NumberFormat(this.language.language()).format(value); }
}
