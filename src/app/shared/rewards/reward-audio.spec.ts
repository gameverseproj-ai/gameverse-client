import { RewardAudio } from './reward-audio';

describe('Reward audio lifecycle', () => {
  let audio: RewardAudio;
  let context: any;
  let oscillators: any[];
  let gains: any[];

  beforeEach(() => {
    oscillators = []; gains = [];
    context = {
      state: 'running', currentTime: 12, destination: {},
      resume: jasmine.createSpy('resume').and.returnValue(Promise.resolve()),
      close: jasmine.createSpy('close').and.returnValue(Promise.resolve()),
      createOscillator: jasmine.createSpy('createOscillator').and.callFake(() => {
        const oscillator = { frequency: { value: 0 }, type: 'sine', onended: null, connect: jasmine.createSpy('connect'), disconnect: jasmine.createSpy('disconnect'), start: jasmine.createSpy('start'), stop: jasmine.createSpy('stop') };
        oscillators.push(oscillator); return oscillator;
      }),
      createGain: jasmine.createSpy('createGain').and.callFake(() => {
        const gain = { gain: { setValueAtTime: jasmine.createSpy(), linearRampToValueAtTime: jasmine.createSpy(), exponentialRampToValueAtTime: jasmine.createSpy() }, connect: jasmine.createSpy('connect'), disconnect: jasmine.createSpy('disconnect') };
        gains.push(gain); return gain;
      }),
    };
    spyOn(window, 'AudioContext').and.returnValue(context);
    audio = new RewardAudio();
  });

  afterEach(() => audio.destroy());

  it('creates no audio before a user gesture unlocks playback', () => {
    audio.play('temple');
    expect(window.AudioContext).not.toHaveBeenCalled();
    expect(oscillators.length).toBe(0);
    audio.unlock(); audio.play('temple');
    expect(oscillators.length).toBeGreaterThan(0);
    expect(oscillators.every(oscillator => oscillator.start.calls.first().args[0] >= context.currentTime)).toBeTrue();
  });

  it('retries interrupted playback on the next gesture without scheduling silent voices', () => {
    context.state = 'interrupted';
    audio.unlock(); audio.play('power');
    expect(context.resume).toHaveBeenCalledTimes(1);
    expect(oscillators.length).toBe(0);
    context.state = 'running'; audio.play('power');
    expect(oscillators.length).toBeGreaterThan(0);
  });

  it('disconnects scheduled and playing voices when muted and does not stack replacement sounds', () => {
    audio.unlock(); audio.play('temple');
    const originalOscillators = [...oscillators], originalGains = [...gains];
    audio.play('tetris');
    expect(originalOscillators.every(oscillator => oscillator.disconnect.calls.count() === 1)).toBeTrue();
    expect(originalGains.every(gain => gain.disconnect.calls.count() === 1)).toBeTrue();
    audio.stop();
    expect(oscillators.every(oscillator => oscillator.disconnect.calls.count() === 1)).toBeTrue();
    expect(gains.every(gain => gain.disconnect.calls.count() === 1)).toBeTrue();
  });

  it('releases the audio context when the host is destroyed', () => {
    audio.unlock(); audio.play('temple'); audio.destroy();
    expect(context.close).toHaveBeenCalledTimes(1);
    expect(oscillators.every(oscillator => oscillator.disconnect.calls.count() === 1)).toBeTrue();
  });
});
