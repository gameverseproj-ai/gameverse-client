import { MockTennisApi } from './tennis.api';
describe('Tennis mock adapter', () => {
  beforeEach(() => localStorage.removeItem('gameverse.tennis.mock.v1'));
  afterEach(() => localStorage.removeItem('gameverse.tennis.mock.v1'));
  it('exposes all four playable practice sports in the demo catalog', async () => {
    const catalog = await new MockTennisApi().bootstrap();
    expect(catalog.enabledSports).toEqual(['tennis', 'ping-pong', 'badminton', 'squash']);
    expect(catalog.sports.every(sport => sport.enabled)).toBeTrue();
  });
  it('does not charge twice for an owned racket', async () => {
    const api = new MockTennisApi();
    await api.profile();
    const a = await api.equip('spin');
    const b = await api.equip('spin');
    expect(a.coins).toBe(100);
    expect(b.coins).toBe(100);
    expect(b.racket).toBe('spin');
    await expectAsync(api.equip('power')).toBeRejectedWithError(
      'Not enough demo coins',
    );
  });
  it('keeps room previews waiting and validates usernames', async () => {
    const api = new MockTennisApi();
    await expectAsync(api.createRoom('tennis', '!')).toBeRejected();
    const r = await api.createRoom('tennis', 'friend_1');
    expect(r.status).toBe('waiting');
    expect(r.invitedUsername).toBe('friend_1');
    await api.cancelRoom(r.id);
    await api.cancelRoom(r.id);
  });
  it('caps upgrades and persists the separate demo profile', async () => {
    const api = new MockTennisApi();
    await api.profile();
    const reps = Array.from({ length: 20 }, (_, i) => ({
      sequence: i + 1,
      elapsedMs: i * 600,
      action: 'rep' as const,
    }));
    for (let i = 0; i < 20; i++) await api.train(await api.startTraining(), reps);
    await api.completePractice(120);
    const loaded = await new MockTennisApi().profile();
    expect(loaded.power).toBe(10);
    expect(loaded.endurance).toBe(2);
    expect(loaded.coins).toBe(200);
  });
});

import { DEFAULT_LOOK } from './tennis-wardrobe';
describe('Tennis wardrobe',()=>{
  const look={...DEFAULT_LOOK,athlete:'aya',kit:'midnight',head:'visor',shoes:'mint'};
  beforeEach(()=>localStorage.removeItem('gameverse.tennis.mock.v1'));
  afterEach(()=>localStorage.removeItem('gameverse.tennis.mock.v1'));
  it('saves the set, shares items across athletes and keeps racket ownership separate',async()=>{
    const api=new MockTennisApi();
    const first=await api.dress({look,expectedPrice:180});
    expect(first.coins).toBe(20);
    expect(first.owned).toEqual(['starter']);
    const second=await api.dress({look:{...look,athlete:'leo'},expectedPrice:0});
    expect(second.coins).toBe(20);
    expect((await new MockTennisApi().profile()).look).toEqual(second.look);
  });
  it('rejects invalid slots, price changes and insufficient balances atomically',async()=>{
    const api=new MockTennisApi();
    await api.equip('spin');
    const before=await api.profile();
    await expectAsync(api.dress({look:{...look,kit:'cap'},expectedPrice:0})).toBeRejected();
    await expectAsync(api.dress({look,expectedPrice:1})).toBeRejected();
    await expectAsync(api.dress({look,expectedPrice:180})).toBeRejected();
    expect(await api.profile()).toEqual(before);
  });
});
