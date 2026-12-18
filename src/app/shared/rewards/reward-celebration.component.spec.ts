import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LanguageService } from '../../core/i18n/language.service';
import { RewardCelebrationComponent } from './reward-celebration.component';
import { RewardCelebration, RewardFeedbackService } from './reward-feedback.service';

describe('Reward celebration presentation', () => {
  const reward: RewardCelebration = { id: 'saved:1', title: 'Reward', amount: 125, unit: 'Coins', theme: 'temple', sound: true };
  let fixture: ComponentFixture<RewardCelebrationComponent>;
  let current: ReturnType<typeof signal<RewardCelebration | null>>;
  let reducedMotion: ReturnType<typeof signal<boolean>>;
  let frames: Map<number, FrameRequestCallback>;
  let frameId: number;

  beforeEach(async () => {
    current = signal<RewardCelebration | null>(null);
    reducedMotion = signal(false);
    frames = new Map(); frameId = 0;
    spyOn(performance, 'now').and.returnValue(100);
    spyOn(window, 'requestAnimationFrame').and.callFake(callback => {
      frames.set(++frameId, callback); return frameId;
    });
    spyOn(window, 'cancelAnimationFrame').and.callFake(id => { frames.delete(id); });
    await TestBed.configureTestingModule({
      imports: [RewardCelebrationComponent],
      providers: [
        { provide: RewardFeedbackService, useValue: { current, reducedMotion, init: () => {} } },
        { provide: LanguageService, useValue: { language: signal('en'), t: (value: unknown) => value == null ? '' : String(value) } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(RewardCelebrationComponent);
    fixture.detectChanges();
  });

  function advance(time: number): void {
    const pending = [...frames.values()]; frames.clear();
    pending.forEach(callback => callback(time)); fixture.detectChanges();
  }

  it('announces the confirmed amount once while only the decorative number counts up', () => {
    current.set(reward); fixture.detectChanges();
    const status = fixture.nativeElement.querySelector('[role="status"]') as HTMLElement;
    const announcement = status.textContent;
    expect(announcement).toContain('+125');
    expect(fixture.nativeElement.querySelectorAll('[role="status"]').length).toBe(1);
    expect(fixture.nativeElement.querySelector('.celebration').getAttribute('aria-hidden')).toBe('true');
    expect(fixture.componentInstance.displayed()).toBe(0);
    advance(490);
    expect(fixture.componentInstance.displayed()).toBeGreaterThan(0);
    expect(fixture.componentInstance.displayed()).toBeLessThan(125);
    expect(status.textContent).toBe(announcement);
    advance(880);
    expect(fixture.nativeElement.querySelector('.amount').textContent).toBe('+125');
    expect(status.textContent).toBe(announcement);
    expect(frames.size).toBe(0);
  });

  it('shows the exact reward immediately with reduced motion and starts no count animation', () => {
    reducedMotion.set(true); current.set(reward); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.celebration').classList.contains('still')).toBeTrue();
    expect(fixture.nativeElement.querySelector('.amount').textContent).toBe('+125');
    expect(frames.size).toBe(0);
  });

  it('preserves a confirmed fractional gain at the end of the count', () => {
    current.set({ ...reward, amount: .25, unit: 'Endurance', theme: 'tennis' }); fixture.detectChanges();
    advance(490);
    expect(fixture.componentInstance.displayed()).toBeGreaterThan(0);
    expect(fixture.componentInstance.displayed()).toBeLessThan(.25);
    advance(880);
    expect(fixture.componentInstance.displayed()).toBe(.25);
    expect(fixture.nativeElement.querySelector('.amount').textContent).toBe('+0.25');
    expect(fixture.nativeElement.querySelector('[role="status"]').textContent).toContain('+0.25');
  });

  it('cancels the active count when motion is disabled or the receipt is dismissed', () => {
    current.set(reward); fixture.detectChanges(); advance(250);
    reducedMotion.set(true); fixture.detectChanges();
    expect(frames.size).toBe(0);
    expect(fixture.componentInstance.displayed()).toBe(125);
    reducedMotion.set(false); current.set({ ...reward, id: 'saved:2', amount: 42 }); fixture.detectChanges();
    expect(frames.size).toBe(1);
    current.set(null); fixture.detectChanges();
    expect(frames.size).toBe(0);
    expect(fixture.nativeElement.querySelector('.celebration')).toBeNull();
    expect(fixture.nativeElement.querySelector('[role="status"]').textContent.trim()).toBe('');
  });

  it('shows a completed milestone without inventing a numerical reward', () => {
    current.set({ ...reward, amount: undefined, unit: undefined, title: 'Level complete' }); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.amount')).toBeNull();
    expect(fixture.nativeElement.querySelector('.unit')).toBeNull();
    expect(fixture.nativeElement.querySelector('[role="status"]').textContent.trim()).toBe('Level complete');
    expect(frames.size).toBe(0);
  });
});
