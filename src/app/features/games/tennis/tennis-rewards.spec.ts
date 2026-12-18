import { signal } from '@angular/core';
import { TennisComponent } from './tennis.component';
import { TennisProfile } from './tennis.api';

describe('Tennis confirmed rewards', () => {
  let component: TennisComponent;
  let celebrate: jasmine.Spy;
  const profile = (endurance = 1, power = 1): TennisProfile => ({ endurance, power, coins: 0, racket: 'starter', owned: ['starter'], activeSeconds: 120 });
  beforeEach(() => {
    celebrate = jasmine.createSpy('celebrate');
    component = Object.assign(Object.create(TennisComponent.prototype), {
      profile: signal(profile()), sound: signal(false), busy: signal(false), error: signal(''),
      disposed: false, rewardFeedback: { celebrate }, practiceRewardSequence: 0, rewardSession: 'test',
      match: { state: { activeSeconds: 120 } }, api: { completePractice: async () => profile(2) },
    });
  });
  it('celebrates only a saved increase, with the actual amount and sound preference', async () => {
    await (component as any).record();
    expect(celebrate).toHaveBeenCalledOnceWith(jasmine.objectContaining({ amount: 1, unit: 'Endurance', sound: false }));
    await (component as any).record();
    expect(celebrate).toHaveBeenCalledTimes(1);
  });
  it('does not celebrate a failed practice save', async () => {
    (component as any).api.completePractice = async () => { throw new Error('Offline'); };
    await (component as any).record();
    expect(celebrate).not.toHaveBeenCalled();
    expect(component.profile()?.endurance).toBe(1);
    expect(component.error()).toBeTruthy();
  });
  it('does not celebrate a response after leaving the game', async () => {
    (component as any).api.completePractice = async () => { (component as any).disposed = true; return profile(2); };
    await (component as any).record();
    expect(celebrate).not.toHaveBeenCalled();
  });
  it('uses server match awards without inventing a prize for a zero-reward match', () => {
    Object.assign(component, {
      online: { matchId: 'm1', state: {}, applyScore: () => {}, finish: () => {} },
      rewards: signal(null), onlineStatus: signal('playing'), state: signal(null), clearRoom: () => {},
    });
    const message = { type: 'match.finished', matchId: 'm1', score: {}, profile: profile(), rewards: { coins: 0, xp: 0, won: false, enduranceBefore: 1, enduranceAfter: 1 } };
    (component as any).onMessage(message);
    expect(celebrate).not.toHaveBeenCalled();
    (component as any).onMessage({ ...message, rewards: { ...message.rewards, coins: 12 } });
    expect(celebrate).toHaveBeenCalledOnceWith(jasmine.objectContaining({ id: 'tennis:match:m1', amount: 12, unit: 'Coins' }));
  });
});
