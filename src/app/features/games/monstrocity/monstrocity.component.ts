import { RewardFeedbackService } from '../../../shared/rewards/reward-feedback.service';
import { ClientMonstrocityApi } from './monstrocity-client.api';
import { syncDelay, shouldSampleInput } from './monstrocity-sync-policy';
import { assistedAim, stoneFlight } from './monstrocity-aim';
import { searchLoot, LootReward } from './monstrocity-loot';
import { MonstrocityAvatarComponent } from './monstrocity-avatar.component';
import { UserPrefsService } from '../../../core/services/user-prefs.service';
import { Component, ElementRef, NgZone, afterNextRender, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { MONSTROCITY_API, MONSTROCITY_PREVIEW, Command, MonstrocityError } from './monstrocity.api';
import { HttpMonstrocityApi } from './monstrocity-http.api';
import { LocalMonstrocityApi } from './monstrocity-local.api';
import { Config, Input, Snapshot } from './monstrocity.types';
import { MonstrocityScene } from './monstrocity.scene';
import { worldInput } from './monstrocity.input';
import { MonstrocityMotion, stickInput, inputTickBudget } from './monstrocity-motion';
import { MonstrocityMonsterComponent } from './monstrocity-monster.component';
import { MusicService } from '../../../core/audio/music.service';
import { MonstrocityMusic } from './monstrocity-music';
import { mapFor } from './monstrocity.map';
const memory = { getItem: (_: string) => null, setItem: (_: string, __: string) => { } };
@Component({ selector: 'app-monstrocity', standalone: true, imports: [RouterLink, TranslatePipe, MonstrocityMonsterComponent, MonstrocityAvatarComponent], providers: [{ provide: MONSTROCITY_API, useFactory: () => inject(MONSTROCITY_PREVIEW) ? new LocalMonstrocityApi(typeof localStorage === 'undefined' ? memory : localStorage) : new ClientMonstrocityApi(inject(HttpMonstrocityApi)) }], templateUrl: './monstrocity.component.html', styleUrls: ['./monstrocity-map.scss', './monstrocity-camera.scss', './monstrocity.component.scss', './monstrocity-combat.scss', './monstrocity-loot.scss', './monstrocity-health.scss'] })
export class MonstrocityComponent {
    readonly api = inject(MONSTROCITY_API);
    private readonly rewardFeedback = inject(RewardFeedbackService);
    readonly sound = signal(true);
    private zone = inject(NgZone);
    readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
    readonly state = signal<Snapshot | null>(null);
    readonly config = signal<Config | null>(null);
    readonly started = signal(false);
    readonly foundLoot = signal<LootReward[]>([]);
    private lootTimer = 0;
    readonly busy = signal(false);
    readonly error = signal('');
    readonly loading = signal(true);
    readonly modal = signal<'map' | 'inventory' | 'dialogue' | null>(null);
    private readonly prefs = inject(UserPrefsService);
    readonly cameraMode = signal<'overhead' | 'follow'>('overhead');
    readonly hero = signal<'male' | 'female'>('female');
    readonly hit = signal(false);
    private hitTimer = 0;
    readonly toast = signal('');
    readonly aiming = signal<{
        x: number;
        y: number;
    } | null>(null);
    readonly launchOrigin = signal({x:.72,y:.8});
    readonly projectile = signal<{
        x: number;
        y: number;
        originX:number;
        originY:number;
    } | null>(null);
    readonly throwQueued = signal(false);
    readonly retrievingStone = signal(false);
    private retrievalTimer = 0;
    readonly flight = signal<ReturnType<typeof stoneFlight>|null>(null);
    private aimLocked = false;
    private pendingThrow: {x:number;y:number;encounterId:string;assisted:boolean}|null = null;
    private flightStarted = 0;
    readonly joystick = signal({ x: 0, y: 0 });
    get cityMap() { return mapFor(this.run?.mapVersion ?? this.config()?.mapVersion); }
    readonly mapZoom=signal(1);
    readonly mapDistrict=signal('');
    private readonly mapFocus=signal<{x:number;z:number}|null>(null);
    resetMap(){this.mapZoom.set(1);this.mapFocus.set(null);this.mapDistrict.set('');}
    selectMapDistrict(event:Event){
        const id=(event.target as HTMLSelectElement).value,q=this.cityMap.districts.find(q=>q.id===id);
        if(!q){this.resetMap();return;}
        this.mapDistrict.set(id);this.mapFocus.set({x:q.x,z:q.z});this.mapZoom.set(3);
    }
    zoomMap(delta:number){this.mapZoom.update(z=>Math.max(1,Math.min(4,z+delta)));}
    get mapViewBox(){const e=this.cityMap.extent+5,size=e*2/this.mapZoom();const clamp=(v:number)=>Math.max(-e+size/2,Math.min(e-size/2,v));return `${clamp(this.mapFocus()?.x??this.run?.position.x??0)-size/2} ${clamp(this.mapFocus()?.z??this.run?.position.z??0)-size/2} ${size} ${size}`;}
    get buildings() { return this.cityMap.buildings; }
    readonly musicMuted = signal(false);
    private music = new MonstrocityMusic();
    private sharedMusic = inject(MusicService);
    private releaseMusic?: () => void;
    private scene?: MonstrocityScene;
    private observer?: ResizeObserver;
    private frame = 0;
    private last = 0;
    private tick = 0;
    private lastSync = 0;
    private sequence = 0;
    private frames: Input[] = [];
    private motion = new MonstrocityMotion();
    private tail: Promise<unknown> = Promise.resolve();
    private syncing = false;
    private disposed = false;
    private keys = new Set<string>();
    private toastTimer = 0;
    private shotTimer = 0;
    private swordTap = 0;
    private lastOpener?: HTMLElement;
    private stickPointer: number | null = null;
    private stickOrigin = { x: 0, y: 0 };
    private cameraPointer: {
        id: number;
        x: number;
        y: number;
    } | null = null;
    private aimPointer: number | null = null;
    get run() { return this.state()?.run; }
    get paused() { return !!this.modal() || !!this.error() || !this.started() || this.run?.status === 'dead'; }
    get action() { return this.run?.nearby.find(p => p.state === 'available' && (p.kind !== 'resident' || this.scene?.isResidentOutside(p.id))); }
    get dayLabel() { return this.run ? this.run.survivedDays + 1 : 1; }
    get phaseLabel() { return ({ day: 'Daylight', evening: 'Evening', night: 'Night', morning: 'Morning' })[this.run?.phase ?? 'day']; }
    get phaseClock() { const t = Math.ceil((this.run?.phaseRemainingMs ?? 0) / 1000); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; }
    get energy() { return Math.ceil(this.run?.energy ?? 100); }
    get recovery() { return Math.ceil((this.run?.recoveryRemainingActiveMs ?? 0) / 1000); }
    get combat() { return this.run?.combat; }
    private combatReceivedAt = 0;
    readonly combatVisualClock = signal(0);
    private retrievalStarted = 0;
    private retrievalDuration = 420;
    get visualCombatMs() { return (this.combat?.elapsedActiveMs ?? 0) + (this.paused ? 0 : Math.min(750,Math.max(0,this.combatVisualClock()-this.combatReceivedAt))); }
    get approach() { const m = this.config()?.monsters.find(m => m.id === this.combat?.monsterId); return Math.min(1, this.visualCombatMs / ((m?.approachSeconds ?? 24) * 1000)); }
    get targetLocked() { return this.aimLocked && !!this.aiming(); }
    get monsterArt() {
        const id=this.combat?.monsterId ?? this.run?.notice?.monsterId;
        return this.config()?.monsters.find(m => m.id === id)?.artId==='twigwalker' ? 'twigwalker' : 'mossback';
    }
    get monsterName() { return this.monsterArt === 'twigwalker' ? 'Twigwalker' : 'Mossback'; }
    get monsterLives() {
        return this.combat?.phase === 'won' ? 0 : Math.max(0, this.combat?.hitsRemaining ?? 0);
    }
    get monsterMaxLives() {
        const monster = this.config()?.monsters.find(m => m.id === this.combat?.monsterId);
        return Math.max(1, this.monsterLives, monster?.hitsToDefeat ?? 0);
    }
    get monsterSize() { if (!this.combat)
        return 100; const m = this.config()?.monsters.find(m => m.id === this.combat!.monsterId); return 180 / (1 - .47 * Math.min(1, this.visualCombatMs / ((m?.approachSeconds ?? 24) * 1000))); }
    get swordCount() { const i = this.state()?.profile.inventory.find(i => i.itemId === 'sword'); return (i?.collected ?? 0) + (i?.purchased ?? 0); }
    get reloadRemaining() { return Math.max(0,(this.combat?.nextThrowActiveMs ?? 0)-(this.combat?.elapsedActiveMs ?? 0)); }
    get reloading() { return !!this.combat && ['approaching','sword-window'].includes(this.combat.phase) && (this.reloadRemaining > 0 || this.retrievingStone()) && !this.projectile() && !this.throwQueued(); }
    get canAim() { return this.shotReady && !this.reloading && !this.projectile() && !this.throwQueued() && !this.paused; }
    get reloadProgress() { return this.retrievingStone() ? Math.max(0,Math.min(1,(this.combatVisualClock()-this.retrievalStarted)/this.retrievalDuration)) : Math.max(0,Math.min(1,1-this.reloadRemaining/((this.config()?.stoneCooldownSeconds ?? .9)*1000))); }
    get retrievalSeconds() { return this.retrievalDuration/1000; }
    get shotReady() { return !!this.combat && this.combat.elapsedActiveMs >= this.combat.nextThrowActiveMs && !this.busy(); }
    constructor() { afterNextRender(() => void this.init()); }
    private async init() {
        this.releaseMusic = this.sharedMusic.reserveSoundtrack();
        try {
            try { this.musicMuted.set(localStorage.getItem('monstrocity.music-muted') === 'true'); this.sound.set(localStorage.getItem('gameverse.monstrocity.sound') !== 'false'); } catch {}
            const b = await this.api.bootstrap();
            if (this.disposed)
                return;
            this.state.set(b.snapshot);
            this.config.set(b.config);
            this.hero.set(this.prefs.avatar(this.api.local) ?? b.snapshot.profile.character);
            this.cameraMode.set(this.prefs.camera(this.api.local));
            document.addEventListener('keydown', this.keydown);
            document.addEventListener('keyup', this.keyup);
            document.addEventListener('visibilitychange', this.visibility);
            window.addEventListener('pagehide', this.pagehide);
            window.addEventListener('blur', this.blur);
            window.addEventListener('pointerup', this.pointerEnd);
            window.addEventListener('pointercancel', this.pointerEnd);
            this.zone.runOutsideAngular(() => this.frame = requestAnimationFrame(this.loop));
        }
        catch {
            this.error.set('Monstrocity could not load. Reload to try again.');
        }
        finally {
            this.loading.set(false);
        }
    }
    get sceneReady() { return !!this.scene; }
    reload() { window.location.reload(); }

    private prepareScene() {
        if (this.scene?.mapVersion === this.cityMap.version) return;
        const canvas = this.canvas().nativeElement;
        this.scene?.destroy();
        this.scene = undefined;
        this.scene = new MonstrocityScene(canvas, this.cityMap.version, this.hero() === 'female');
        this.scene.setCameraMode(this.cameraMode());
        this.scene.resize(canvas.clientWidth, canvas.clientHeight);
        if (!this.observer) {
            this.observer = new ResizeObserver(([entry]) => {
                this.scene?.resize(entry.contentRect.width, entry.contentRect.height);
            });
            this.observer.observe(canvas);
        }
    }
    toggleCamera() { const mode=this.cameraMode()==='overhead'?'follow':'overhead';this.cameraMode.set(mode);this.prefs.setCamera(mode,this.api.local);this.scene?.setCameraMode(mode); }
    choose(value: 'male' | 'female') { if (this.busy() || this.loading()) return; this.hero.set(value); this.prefs.setAvatar(value, this.api.local); this.scene?.setCharacter(value === 'female'); }
    private apply(s: Snapshot, authoritative = false) {
        this.combatReceivedAt=performance.now();this.combatVisualClock.set(this.combatReceivedAt);
        if (this.disposed)
            return;
        const previous = this.state();
        if (!authoritative && previous?.run && s.run && previous.run.id === s.run.id && previous.run.revision > s.run.revision)
            return;
        if (s.run?.notice && s.run.notice.encounterId!==previous?.run?.notice?.encounterId && this.sound()) this.music.effect('arrival');
        if (previous?.run?.combat && s.run?.combat && previous.run.combat.hitsRemaining > s.run.combat.hitsRemaining) {
            if(this.sound())this.music.effect('hit');
            this.hit.set(true);
            clearTimeout(this.hitTimer);
            this.hitTimer = window.setTimeout(() => this.hit.set(false), 180);
        }
        if (authoritative) { this.frames = []; this.motion.reset(); this.sequence = s.session?.lastAcceptedInputSequence ?? 0; }
        const rewards=authoritative ? [] : searchLoot(previous,s);
        if(rewards.length){
            this.rewardFeedback.celebrate({ id: `monstrocity:loot:${s.run!.id}:${s.run!.revision}`, title: 'Found supplies', theme: 'monstrocity', sound: this.sound(), visual: false });
            this.foundLoot.set(rewards);clearTimeout(this.lootTimer);this.lootTimer=window.setTimeout(()=>this.foundLoot.set([]),3200);}
        if(previous?.run?.id!==s.run?.id || s.run?.status==='dead'){this.foundLoot.set([]);clearTimeout(this.lootTimer);}
        this.motion.accept(s);
        this.state.set(s);
        if (this.scene && this.scene.mapVersion !== this.cityMap.version) this.prepareScene();
        if (s.run && !s.run.combat) this.scene?.syncResidents(s.run);
        if (s.run?.status === 'dead') { this.clearInput(); this.modal.set(null); }
        if (s.run?.dialogue)
            this.modal.set('dialogue');
    }
    private queue<T>(fn: () => Promise<T>): Promise<T> { const result = this.tail.then(fn); this.tail = result.catch(() => { }); return result; }
    private handle(e: unknown) { if (this.disposed)
        return; if (e instanceof MonstrocityError) {
        if (e.snapshot)
            this.apply(e.snapshot, !!this.api.clientDriven);
        if (e.code === 'COOLDOWN') return;
        if (['NO_ITEM','OUT_OF_RANGE','TARGET_UNAVAILABLE','INVALID_STATE'].includes(e.code)) {
            this.notify(e.code === 'NO_ITEM' ? 'No supplies left.' : 'This action is no longer available.'); return;
        }
        this.error.set(e.code === 'SESSION_CONFLICT' ? 'This journey is open in another tab.' : e.code === 'NO_ITEM' ? 'No supplies left.' : e.code === 'RUN_DEAD' ? '' : e.code === 'SESSION_EXPIRED' ? 'Your journey is waiting. Reconnect to continue.' : 'The action could not finish. Please try again.');
        if (!['SESSION_CONFLICT', 'NO_ITEM', 'RUN_DEAD', 'SESSION_EXPIRED'].includes(e.code)) this.errorDetail.set(e.code);
    }
    else {
        this.error.set('The action could not finish. Please try again.');
        this.errorDetail.set(e instanceof Error ? e.name : 'unknown');
    } this.clearInput(); }
    /** The code behind a generic failure, shown small under the message so a screenshot says what failed. */
    readonly errorDetail = signal('');
    private startMusic() { this.zone.runOutsideAngular(() => { void this.music.start(this.musicMuted()).catch(() => {}); }); }
    toggleSound() { this.sound.update(value => !value); this.rewardFeedback.setSoundEnabled(this.sound()); try { localStorage.setItem('gameverse.monstrocity.sound', String(this.sound())); } catch {} }
    toggleMusic() { this.musicMuted.update(v => !v); this.music.mute(this.musicMuted()); this.startMusic(); try { localStorage.setItem('monstrocity.music-muted', String(this.musicMuted())); } catch {} }
    async begin() { this.startMusic(); if (this.busy() || this.loading() || !!this.error())
        return; this.prefs.setAvatar(this.hero(), this.api.local); this.busy.set(true); this.error.set(''); try {
        // The welcome screen is a portrait. Allocate WebGL only on entry,
        // before creating or resuming a server session.
        await new Promise<void>(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));
        if (this.disposed) return;
        this.prepareScene();
        await this.queue(async () => { if (this.run?.status !== 'active') { const bootstrap = await this.api.bootstrap(); this.config.set(bootstrap.config); this.apply(bootstrap.snapshot, true); } this.lastSync=performance.now(); const s = this.run?.status === 'active' ? await this.api.resume(this.run.id, false, crypto.randomUUID()) : await this.api.create({ character: this.hero(), configVersion: this.config()!.version }, crypto.randomUUID()); this.apply(s, true); this.sequence = s.session?.lastAcceptedInputSequence ?? 0; this.frames = []; this.motion.reset(); this.motion.accept(s); this.tick = 0; this.started.set(true); this.modal.set(null); });
    }
    catch (e) {
        this.handle(e);
    }
    finally {
        this.busy.set(false);
    } }
    async reconnect(takeover = false) { this.error.set(''); if (!this.run)
        return; this.busy.set(true); try {
        await this.queue(async () => { this.lastSync=performance.now(); const s = await this.api.resume(this.run!.id, takeover, crypto.randomUUID()); this.apply(s, true); this.sequence = s.session?.lastAcceptedInputSequence ?? 0; this.frames = []; this.motion.reset(); this.motion.accept(s); this.tick = 0; this.modal.set(null); this.started.set(true); });
    }
    catch (e) {
        this.handle(e);
    }
    finally {
        this.busy.set(false);
    } }
    private async command(name: Command, body: Record<string, unknown> = {}) { if (!this.run || this.busy())
        return; this.busy.set(true); try {
        await this.queue(async () => { await this.flush(); const s = this.state()!; if (s.run?.status !== 'active')
            return; this.lastSync=performance.now(); this.apply(await this.api.command(s.run.id, name, { sessionId: s.session!.id, expectedRevision: s.run.revision, ...body }, crypto.randomUUID())); });
    }
    catch (e) {
        this.handle(e);
    }
    finally {
        this.busy.set(false);
    } }
    async openModal(value: 'map' | 'inventory', event: Event) { if (this.busy() || this.modal())
        return; this.lastOpener = event.currentTarget as HTMLElement; this.clearInput(); this.modal.set(value); await this.command('pause', { reason: value }); requestAnimationFrame(() => document.querySelector<HTMLElement>('.monstro-modal button')?.focus()); }
    async closeModal() { if (this.busy())
        return; await this.command('unpause'); if (!this.error()) {
        this.modal.set(null);
        this.lastOpener?.focus();
    } }
    backdrop(e: MouseEvent) { if (e.target === e.currentTarget)
        void this.closeModal(); }
    async interact() { const target = this.action; if (!target || this.busy())
        return; await this.command(target.kind === 'resident' ? 'talk' : 'search', { targetId: target.id }); }
    async consume(itemId: string) { await this.command('consume', { itemId }); }
    async sword() { const now = performance.now(); if (now - this.swordTap < 450 && this.swordTap > 0) {
        this.swordTap = 0;
        await this.command('sword', { encounterId: this.combat?.encounterId });
    }
    else {
        this.swordTap = now;
        this.notify('Tap the sword again to win.');
    } }
    private notify(message: string) { this.toast.set(message); clearTimeout(this.toastTimer); this.toastTimer = window.setTimeout(() => this.toast.set(''), 2500); }
    private async flush(heartbeat = false) { if ((!heartbeat && this.frames.length === 0) || !this.started() || !this.run || this.run.status === 'dead' || document.hidden)
        return; const frames = this.frames.splice(0, this.config()!.transport.maxBatchFrames); const s = this.state()!; this.lastSync=performance.now(); const next = await this.api.sync(s.run!.id, { sessionId: s.session!.id, frames }); const before = s.profile.inventory.reduce((sum, i) => sum + i.collected, 0); if (next.profile.inventory.reduce((sum, i) => sum + i.collected, 0) > before)
        this.notify('Supplies added to your bag.'); this.apply(next); }
    private loop = (time: number) => {
        if (this.disposed)
            return;
        const dt = Math.min(.05, (time - this.last) / 1000 || .016);
        this.last = time;
        this.combatVisualClock.set(time);
        if (!document.hidden) {
            const shot=this.projectile();
            if(shot)this.flight.set(stoneFlight(shot,(time-this.flightStarted)/((this.config()?.stoneFlightSeconds??.45)*1000)));
            if(this.pendingThrow){if(this.paused||this.combat?.encounterId!==this.pendingThrow.encounterId){this.pendingThrow=null;this.throwQueued.set(false);}else void this.sendThrow();}
            this.music.setState(!!this.combat, this.run?.phase === 'night', this.paused);
            if (this.started()) {
                const snapshot = this.state(), config = this.config();
                const position = snapshot && config && !this.paused ? this.motion.position(snapshot, config) : snapshot?.run?.position;
                this.scene?.render(snapshot?.run && position ? { ...snapshot, run: { ...snapshot.run, position } } : snapshot, dt, this.paused, config?.moveUnitsPerSecond,this.monsterArt);
            }
            if (this.started() && !this.error() && this.run?.status === 'active') {
                const interval = (this.config()?.transport.inputTickMs ?? 50) / 1000;
                // A stalled animation frame must not turn the latest thumb position into a burst of old steps.
                this.tick = inputTickBudget(this.tick, dt, interval);
                while (this.tick >= interval) {
                    this.tick -= interval;
                    const stick = this.joystick();
                    let x = stick.x + (this.keys.has('ArrowRight') || this.keys.has('d') ? 1 : 0) - (this.keys.has('ArrowLeft') || this.keys.has('a') ? 1 : 0);
                    let y = stick.y + (this.keys.has('ArrowDown') || this.keys.has('s') ? 1 : 0) - (this.keys.has('ArrowUp') || this.keys.has('w') ? 1 : 0);
                    const length = Math.max(1, Math.hypot(x, y));
                    x /= length;
                    y /= length;
                    if (this.paused || this.combat) {
                        x = 0;
                        y = 0;
                    }
                    if (shouldSampleInput(x, y, this.frames.length) && this.frames.length < this.config()!.transport.maxBatchFrames) {
                        const input = { sequence: ++this.sequence, ...(this.scene?.movementInput(x,y) ?? worldInput(x, y)) };
                        this.frames.push(input);
                        this.motion.add(input);
                    }
                }
                if ((time - this.lastSync >= (this.api.clientDriven ? 50 : syncDelay(this.config()!.transport, this.frames.length > 0, !!this.combat && !this.paused)) || this.frames.length >= this.config()!.transport.maxBatchFrames) && !this.syncing && !this.busy()) {
                    this.lastSync = time;
                    this.syncing = true;
                    this.zone.run(() => { void this.queue(() => this.flush(true)).catch(e => this.handle(e)).finally(() => this.syncing = false); });
                }
            }
        }
        this.frame = requestAnimationFrame(this.loop);
    };
    stickDown(e: PointerEvent) { if (this.paused || this.combat || this.stickPointer !== null)
        return; e.preventDefault(); this.stickPointer = e.pointerId; this.stickOrigin = { x: e.clientX, y: e.clientY }; try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* Window pointer handlers still release the stick. */ } this.stickMove(e); }
    stickMove(e: PointerEvent) { if (e.pointerId !== this.stickPointer)
        return;
        if (e.pointerType === 'mouse' && e.buttons === 0) { this.stickUp(e); return; }
        e.preventDefault();
        this.joystick.set(stickInput(e.clientX - this.stickOrigin.x, e.clientY - this.stickOrigin.y)); }
    stickUp(e: PointerEvent) { if (this.stickPointer === e.pointerId) {
        this.stickPointer = null;
        this.joystick.set({ x: 0, y: 0 });
    } }
    cameraDown(e: PointerEvent) { if (this.paused || this.combat)
        return; this.cameraPointer = { id: e.pointerId, x: e.clientX, y: e.clientY }; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); }
    cameraMove(e: PointerEvent) { const p = this.cameraPointer; if (p?.id !== e.pointerId)
        return; this.scene?.panBy(e.clientX - p.x, e.clientY - p.y); p.x = e.clientX; p.y = e.clientY; }
    cameraUp(e: PointerEvent) { if (this.cameraPointer?.id === e.pointerId) {
        this.cameraPointer = null;
        this.scene?.releasePan();
    } }
    aimDown(e: PointerEvent) {
        if (!this.canAim || !e.isPrimary || e.button !== 0 || !this.combat || !['approaching','sword-window'].includes(this.combat.phase) || this.aimPointer !== null) return;
        e.preventDefault(); this.aimLocked=false; this.aimPointer=e.pointerId;
        const arena=e.currentTarget as HTMLElement,hand=arena.querySelector<HTMLElement>('.throwing-hand');
        if(hand){const r=arena.getBoundingClientRect(),h=hand.getBoundingClientRect();this.launchOrigin.set({x:(h.left+h.width*.28-r.left)/r.width,y:(h.top+h.height*.25-r.top)/r.height});}
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); this.aimMove(e);
    }
    aimMove(e: PointerEvent) {
        if (e.pointerId !== this.aimPointer) return;
        const arena=e.currentTarget as HTMLElement,r=arena.getBoundingClientRect();
        const monster=arena.querySelector('.monster')?.getBoundingClientRect();
        // Keep a target acquired by a beginner through the release/flick gesture.
        if(monster && (this.run?.survivedDays ?? 0)<30 && e.clientX>=monster.left-20 && e.clientX<=monster.right+20 && e.clientY>=monster.top-20 && e.clientY<=monster.bottom+20)this.aimLocked=true;
        if(this.aimLocked && this.run?.combat && this.config()){this.aiming.set(assistedAim(this.run,this.config()!));return;}
        this.aiming.set({x:Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),y:Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))});
    }
    aimUp(e: PointerEvent) {
        if (this.aimPointer !== e.pointerId) return;
        if(e.type==='pointerup')this.aimMove(e);
        const aim=this.aiming();this.aimPointer=null;this.aiming.set(null);
        if(e.type!=='pointerup'||!aim||this.paused||!this.combat)return;
        // Keep exactly one release until accepted or the encounter ends; network latency must not discard it.
        this.pendingThrow={...aim,encounterId:this.combat.encounterId,assisted:this.aimLocked};
        this.throwQueued.set(true);void this.sendThrow();
    }
    private async sendThrow() {
        const pending=this.pendingThrow;
        if(!pending || this.busy() || !this.shotReady || this.paused)return;
        this.busy.set(true);
        try {
            await this.queue(async()=>{
                const syncStarted=performance.now();
                await this.flush();
                const latency=(performance.now()-syncStarted)/2000;
                const s=this.state()!,combat=s.run?.combat;
                if(!combat||combat.encounterId!==pending.encounterId||!['approaching','sword-window'].includes(combat.phase)) {this.pendingThrow=null;this.throwQueued.set(false);return;}
                if(combat.elapsedActiveMs<combat.nextThrowActiveMs)return;
                this.pendingThrow=null;
                const aim=pending.assisted ? assistedAim(s.run!,this.config()!,latency) : pending;
                const result=await this.api.command(s.run!.id,'throw',{sessionId:s.session!.id,expectedRevision:s.run!.revision,encounterId:pending.encounterId,aimX:aim.x,aimY:aim.y},crypto.randomUUID());
                this.apply(result);
                this.throwQueued.set(false);
                if(this.disposed)return;
                const origin=this.launchOrigin();this.projectile.set({x:aim.x,y:aim.y,originX:origin.x,originY:origin.y});this.flightStarted=performance.now();
                this.flight.set(stoneFlight(this.projectile()!,0));
                if(this.sound())this.music.effect('throw');
                clearTimeout(this.shotTimer);this.shotTimer=window.setTimeout(()=>{this.projectile.set(null);this.flight.set(null);this.beginRetrieval()},(this.config()?.stoneFlightSeconds??.45)*1000);
            });
        } catch(e) {
            if(e instanceof MonstrocityError && e.code==='COOLDOWN' && this.combat?.encounterId===pending.encounterId) {this.pendingThrow=pending;this.throwQueued.set(true);}
            else {this.pendingThrow=null;this.throwQueued.set(false);}
            this.handle(e);
        } finally {this.busy.set(false);}
    }
    private beginRetrieval() {
        if(this.disposed || !this.combat || !['approaching','sword-window'].includes(this.combat.phase))return;
        this.retrievingStone.set(true);clearTimeout(this.retrievalTimer);
        this.retrievalStarted=performance.now();this.retrievalDuration=Math.max(420,Math.min(1200,this.reloadRemaining));
        this.retrievalTimer=window.setTimeout(()=>this.retrievingStone.set(false),this.retrievalDuration);
    }
    private pointerEnd = (e: PointerEvent) => { this.stickUp(e); this.cameraUp(e); };
    private blur = () => { this.clearInput(); };
    private clearInput() { this.tick = 0; clearTimeout(this.retrievalTimer);this.retrievingStone.set(false); this.pendingThrow=null;this.throwQueued.set(false); this.keys.clear(); this.joystick.set({ x: 0, y: 0 }); this.stickPointer = null; this.cameraPointer = null; this.aimPointer = null; this.aiming.set(null); this.scene?.releasePan(); }
    private keydown = (e: KeyboardEvent) => { if (this.modal() && e.key === 'Tab') {
        const controls = Array.from(document.querySelectorAll<HTMLElement>('.monstro-modal button:not(:disabled),.monstro-modal a'));
        const first = controls[0], last = controls[controls.length - 1];
        if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last?.focus();
        }
        else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first?.focus();
        }
        return;
    } if (e.key === 'Escape') {
        e.preventDefault();
        if (this.modal())
            void this.closeModal();
        return;
    } if ((e.target as HTMLElement).matches('input,textarea'))
        return; if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd'].includes(e.key)) {
        e.preventDefault();
        this.keys.add(e.key);
    } };
    private keyup = (e: KeyboardEvent) => this.keys.delete(e.key);
    private visibility = () => { this.clearInput(); if (document.hidden) {
        this.music.setState(false, false, true); this.disconnect(); }
    else if (this.started() && this.run?.status === 'active')
        void this.reconnect(); };
    private pagehide = () => {
        const s = this.state();
        if (this.api.leave && this.started() && s?.run?.status === 'active' && s.session && ['active','paused'].includes(s.session.status))
            this.api.leave(s.run.id, {sessionId:s.session.id, expectedRevision:s.run.revision}, crypto.randomUUID());
        else this.disconnect();
    };
    private disconnect() { if (!this.started() || this.run?.status !== 'active')
        return; void this.queue(async () => { const s = this.state(); if (!s?.run || !s.session)
        return; try {
        const next = await this.api.command(s.run.id, 'disconnect', { sessionId: s.session.id, expectedRevision: s.run.revision }, crypto.randomUUID());
        this.apply(next);
    }
    catch { /* resume reconciles missing disconnect */ } }); }
    ngOnDestroy() { if (typeof document === 'undefined')
        return; this.disconnect(); this.music.destroy(); this.releaseMusic?.(); this.disposed = true; cancelAnimationFrame(this.frame); clearTimeout(this.lootTimer); clearTimeout(this.toastTimer); clearTimeout(this.shotTimer); clearTimeout(this.retrievalTimer); clearTimeout(this.hitTimer); this.observer?.disconnect(); this.scene?.destroy(); if (typeof document !== 'undefined') {
        document.removeEventListener('keydown', this.keydown);
        document.removeEventListener('keyup', this.keyup);
        document.removeEventListener('visibilitychange', this.visibility);
        window.removeEventListener('pagehide', this.pagehide);
        window.removeEventListener('blur', this.blur);
        window.removeEventListener('pointerup', this.pointerEnd);
        window.removeEventListener('pointercancel', this.pointerEnd);
    } }
}
