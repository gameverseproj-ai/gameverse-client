import { RewardFeedbackService } from '../../../shared/rewards/reward-feedback.service';
import { GameShellComponent, GamePage } from '../../../shared/components/game-shell/game-shell.component';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { Component, HostListener, OnDestroy, afterNextRender, inject, signal, viewChild } from '@angular/core';
import { MockPowerApi } from '../../../core/api/mock/mock-power.api';
import { GameFacade } from '../../../core/facades/game.facade';
import { PowerAction, PowerState, PowerStrikeResult } from '../../../core/models/power.model';
import { REP_TIMEOUT, localDay } from './power-engine';
import { PowerSceneComponent, PunchGesture } from './power-scene.component';
import { PowerExercise } from './power-exercises';
import { PowerTrainingComponent } from './power-training.component';
import { exerciseSeconds } from './training-rig';
import { CHALLENGERS } from './power-challengers';
import { PowerAudio } from './power-audio';
@Component({ selector: 'app-power', standalone: true, imports: [GameShellComponent, TranslatePipe, PowerSceneComponent, PowerTrainingComponent], templateUrl: './power.component.html', styleUrl: './power.component.scss' })
export class PowerComponent implements OnDestroy {
  readonly gamePage = signal<GamePage>('play');
  changePage(page: GamePage): void { this.gamePage.set(page); if(page !== 'play') this.cancel(); }
  private readonly rewardFeedback = inject(RewardFeedbackService);
  private readonly api = inject(MockPowerApi);
  private readonly games = inject(GameFacade);
  readonly state = signal<PowerState | null>(null);
  readonly mode = signal<'battle' | 'machine' | 'gym'>('battle');
  readonly charging = signal(false);
  readonly position = signal(0);
  readonly meterResult = signal<PowerStrikeResult | null>(null);
  get meterPercent(): number { const result = this.meterResult(); return result && result.maxDamage > 0 ? Math.min(100, result.damage / result.maxDamage * 100) : 0; }
  readonly impact = signal(false);
  readonly feedback = signal('Your next big hit starts here.');
  readonly error = signal('');
  readonly locked = signal(false);
  readonly exercises = signal<PowerExercise[]>([]);
  readonly now = signal(Date.now());
  private clock?: ReturnType<typeof setInterval>;
  get selectedExercise() { return this.exercises().find(e => e.index === this.exercise()); }
  selectExercise(index: number): void { if (!this.locked()) { this.exercise.set(index); this.repPulse.set(0); } }
  remaining(index: number): number { const s = this.state(); return s ? Math.min(10, Math.max(0, Math.ceil((s.repTimes[index] + REP_TIMEOUT - this.now()) / 1000))) : 0; }
  /** The server day already asked about; it owns the clock, so one reload per value is enough. */
  private dayReloaded = '';
  private tick(): void {
    this.now.set(Date.now()); const s = this.state(); if (!s || this.error() || this.loading) return;
    // The server rolls the day in its own zone, which can lag the browser's by
    // hours; reloading once per server day keeps this from looping until then.
    if (s.day !== localDay(this.now()) && s.day !== this.dayReloaded) { this.dayReloaded = s.day; this.load(); return; }
    if (this.exercises().some(e => s.reps[e.index] > 0 && s.reps[e.index] < e.reps && this.remaining(e.index) === 0)) {
      this.load(); this.feedback.set('A 10-second pause resets an unfinished set. Start again when ready.');
    }
  }
  readonly scene = viewChild(PowerSceneComponent);
  readonly sound = signal(true);
  readonly exercise = signal(0);
  readonly repPulse = signal(0);
  readonly animationRep = signal(0);
  private readonly audio = new PowerAudio();
  private timer?: ReturnType<typeof setTimeout>;
  private strikeTimer?: ReturnType<typeof setTimeout>;
  private readonly faces = CHALLENGERS;
  constructor() { afterNextRender(() => { this.load(); this.clock = setInterval(() => this.tick(), 250); }); }
  get face() { return this.faces[((this.state()?.stage ?? 1) - 1) % this.faces.length]; }
  get maxHp() { return this.state()?.maxHp ?? 0; }
  get level() { return 1 + Math.floor(((this.state()?.strength ?? 20) - 20) / 10); }
  private loading = false;
  load(): void { this.error.set(''); this.loading = true; this.api.getBootstrap().subscribe({ next: data => { this.loading = false; this.exercises.set(data.settings.rules.exercises); if (!this.selectedExercise) this.exercise.set(this.exercises()[0]?.index ?? 0); this.state.set(data.progress.state); this.games.bootstrap.set(data); }, error: () => { this.loading = false; this.error.set('Could not load saved progress. Check browser storage and retry.'); } }); }
  switchMode(mode: 'battle' | 'machine' | 'gym'): void { this.cancel(); this.mode.set(mode); this.audio.unlock(); if (mode === 'gym') this.audio.gym(); this.feedback.set(mode === 'gym' ? 'Complete each set to permanently increase your strength.' : 'Pull down to wind up, steer your fist, then release to punch.'); if (this.state()) this.load(); }
  toggleSound(): void { this.sound.update(value => !value); this.audio.enabled = this.sound(); this.rewardFeedback.setSoundEnabled(this.sound()); if (this.sound()) this.audio.unlock(); }
  grab(): void { this.meterResult.set(null); this.audio.unlock(); this.audio.pull(); }
  strike(gesture: PunchGesture): void {
    if (!this.state() || this.locked() || this.error() || this.mode() === 'gym') return;
    const before = this.state()!, mode = this.mode() as 'battle' | 'machine';
    this.meterResult.set(null);
    this.audio.unlock(); this.audio.swing(); this.locked.set(true);
    this.strikeTimer = setTimeout(() => {
      this.send({ type: 'hit', mode, ...gesture }, after => {
        const result = after.lastStrike;
        if (!result) { this.error.set('Progress could not be saved. Check browser storage, then reload to continue.'); return; }
        const hit = result.damage;
        if (hit) this.audio.hit(hit / result.maxDamage);
        if (mode === 'machine') this.meterResult.set(result);
        const quality = hit === 0 ? 'Miss! Aim at the center of the dummy.' : hit >= result.maxDamage * .95 ? 'POWER HIT!' : 'Good hit!';
        this.feedback.set(mode === 'machine' ? `${quality} ${result.points} points${result.points > before.best ? ' · NEW RECORD!' : ''}` : after.stage > before.stage ? `${this.faceName(before.stage)} knocked out! Level ${after.stage} unlocked.` : hit ? `${quality} −${hit} HP` : quality);
        if (after.stage > before.stage) this.rewardFeedback.celebrate({ id: `power:stage:${after.stage}:${after.wins}`, title: 'Level complete', theme: 'power', sound: this.sound() });
        else if (after.best > before.best) this.rewardFeedback.celebrate({ id: `power:record:${after.best}`, title: 'New personal best', theme: 'power', sound: this.sound() });
      });
    }, 140);
  }
  private faceName(stage: number): string { return this.faces[(stage - 1) % this.faces.length].name; }
  rep(index: number): void {
    if (this.locked() || this.error() || !this.state()) return;
    const before = this.state()!;
    this.audio.unlock(); this.animationRep.set(before.reps[index]); this.exercise.set(index); this.repPulse.update(value => value + 1); this.audio.rep(index % 3);
    this.send({ type: 'rep', exercise: index }, after => {
      const exercise = this.exercises().find(e => e.index === index)!;
      const gain = after.strength - before.strength;
      if (after.reps[index] === exercise.reps && before.reps[index] < exercise.reps && gain > 0)
        this.rewardFeedback.celebrate({ id: `power:set:${after.day}:${index}:${after.strength}`, title: '✓ Completed', amount: gain, unit: 'strength', theme: 'power', sound: this.sound() });
      this.feedback.set(after.reps[index] === exercise.reps ? `${exercise.name} complete! +${exercise.gain} permanent strength.` : `${exercise.name}: ${after.reps[index]} / ${exercise.reps}. Keep going!`);
    });
  }
  private send(action: PowerAction, done: (state: PowerState) => void): void {
    this.locked.set(true);
    this.api.act(action).subscribe({ next: data => { this.exercises.set(data.settings.rules.exercises); if (!this.selectedExercise) this.exercise.set(this.exercises()[0]?.index ?? 0); this.state.set(data.progress.state); this.games.bootstrap.set(data); done(data.progress.state); this.impact.set(true); }, error: () => { this.error.set('Progress could not be saved. Check browser storage, then reload to continue.'); } });
    this.timer = setTimeout(() => { this.locked.set(false); this.impact.set(false); }, action.type === 'rep' ? exerciseSeconds(this.exercise()) * 1000 : 420);
  }
  @HostListener('window:blur') cancel(): void { this.scene()?.cancel(); this.charging.set(false); }
  @HostListener('document:visibilitychange') visibility(): void { if (document.hidden) this.cancel(); }
  ngOnDestroy(): void { this.cancel(); clearTimeout(this.timer); clearTimeout(this.strikeTimer); this.audio.close(); clearInterval(this.clock); }
}
