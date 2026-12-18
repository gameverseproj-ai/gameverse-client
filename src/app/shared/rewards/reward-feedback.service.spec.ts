import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { PLATFORM_ID } from '@angular/core';
import { RewardAudio } from './reward-audio';
import { RewardCelebration, RewardFeedbackService } from './reward-feedback.service';

describe('Confirmed reward feedback', () => {
  const reward: RewardCelebration = { id: 'receipt:1', title: 'Reward', amount: 35, unit: 'Coins', theme: 'temple', sound: true };
  let service: RewardFeedbackService;
  let play: jasmine.Spy;
  beforeEach(() => {
    TestBed.configureTestingModule({});
    spyOnProperty(document, 'hidden').and.returnValue(false);
    play = spyOn(RewardAudio.prototype, 'play');
    spyOn(RewardAudio.prototype, 'stop');
    spyOn(RewardAudio.prototype, 'unlock');
    service = TestBed.inject(RewardFeedbackService);
  });

  it('uses the confirmed amount and never replays a receipt on retry', fakeAsync(() => {
    service.celebrate(reward);
    expect(service.current()?.amount).toBe(35);
    tick(3200);
    expect(service.current()).toBeNull();
    service.celebrate(reward);
    expect(service.current()).toBeNull();
    expect(play).toHaveBeenCalledTimes(1);
  }));

  it('keeps the visual celebration when sound is muted', () => {
    service.celebrate({ ...reward, sound: false });
    expect(service.current()?.id).toBe(reward.id);
    expect(play).not.toHaveBeenCalled();
  });

  it('rejects empty, zero, negative and non-finite awards', () => {
    for (const amount of [0, -10, NaN, Infinity]) service.celebrate({ ...reward, amount });
    service.celebrate({ ...reward, id: '' });
    expect(service.current()).toBeNull();
    expect(play).not.toHaveBeenCalled();
  });

  it('supports a completed level without inventing a currency amount', () => {
    service.celebrate({ ...reward, amount: undefined, title: 'Level complete' });
    expect(service.current()?.amount).toBeUndefined();
    expect(service.current()?.title).toBe('Level complete');
  });

  it('replaces rapid rewards without letting an older timeout dismiss the new one', fakeAsync(() => {
    service.celebrate(reward);
    tick(2400);
    service.celebrate({ ...reward, id: 'receipt:2', amount: 50 });
    tick(800);
    expect(service.current()?.amount).toBe(50);
    tick(2400);
    expect(service.current()).toBeNull();
  }));

  it('stops active audio on mute and permits custom item reveal visuals', () => {
    service.celebrate({ ...reward, visual: false });
    expect(service.current()).toBeNull();
    expect(play).toHaveBeenCalled();
    const stop = RewardAudio.prototype.stop as jasmine.Spy;
    stop.calls.reset();
    service.setSoundEnabled(false);
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it('clears feedback when the tab is hidden and does not replay stale awards', () => {
    service.init();
    service.celebrate(reward);
    (Object.getOwnPropertyDescriptor(document, 'hidden')!.get as jasmine.Spy).and.returnValue(true);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(service.current()).toBeNull();
    service.celebrate({ ...reward, id: 'hidden-receipt' });
    expect(service.current()).toBeNull();
    expect(play).toHaveBeenCalledTimes(1);
  });
});

describe('Reward feedback during SSR', () => {
  it('does not schedule browser animations or audio on the server', () => {
    TestBed.configureTestingModule({ providers: [{ provide: PLATFORM_ID, useValue: 'server' }] });
    const play = spyOn(RewardAudio.prototype, 'play');
    const service = TestBed.inject(RewardFeedbackService);
    service.init();
    service.celebrate({ id: 'server', title: 'Reward', theme: 'temple', amount: 1, sound: true });
    expect(service.current()).toBeNull();
    expect(play).not.toHaveBeenCalled();
  });
});
