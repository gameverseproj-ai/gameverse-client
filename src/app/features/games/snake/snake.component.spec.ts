import { RewardFeedbackService } from '../../../shared/rewards/reward-feedback.service';
import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { of, Subject } from 'rxjs';
import { SnakeComponent } from './snake.component';
import { SNAKE_API } from '../../../core/api/snake.api';
import { SnakeMockServer } from '../../../core/api/mock/snake-mock-server';
import { GameFacade } from '../../../core/facades/game.facade';
import { SnakeFinishRequest, SnakeReceipt } from '../../../core/models/snake.model';
describe('Snake garden session', () => {
    let component: SnakeComponent;
    let rewards: jasmine.SpyObj<RewardFeedbackService>;
    let server: SnakeMockServer;
    let finishes: {
        request: SnakeFinishRequest;
        response: Subject<SnakeReceipt>;
    }[];
    beforeEach(() => {
        rewards = jasmine.createSpyObj<RewardFeedbackService>('rewards', ['celebrate', 'setSoundEnabled']);
        spyOn(window, 'requestAnimationFrame').and.returnValue(1);
        spyOn(window, 'cancelAnimationFrame');
        server = new SnakeMockServer();
        finishes = [];
        TestBed.configureTestingModule({ providers: [provideRouter([]),
                { provide: RewardFeedbackService, useValue: rewards },
                { provide: GameFacade, useValue: { bootstrap: signal(server.getBootstrap()) } },
                { provide: SNAKE_API, useValue: {
                        getBootstrap: () => of(server.getBootstrap()),
                        startRun: (id: string) => of(server.startRun(id)),
                        finishRun: (request: SnakeFinishRequest) => { const response = new Subject<SnakeReceipt>(); finishes.push({ request, response }); return response; },
                    } },
            ] });
        TestBed.overrideComponent(SnakeComponent, { set: { template: '<canvas #board></canvas>', imports: [] } });
        const fixture = TestBed.createComponent(SnakeComponent);
        component = fixture.componentInstance;
        spyOn<any>(component, 'prepareAudio').and.stub();
        fixture.detectChanges();
        component.start();
    });
    it('waits for a valid first direction and does not charge elapsed time while waiting', () => {
        expect(component.screen()).toBe('arming');
        component['engine'].update(2000);
        expect(component['engine'].state.elapsedMs).toBe(0);
        component.steer('LEFT');
        expect(component.screen()).toBe('arming');
        component.steer('UP');
        expect(component.screen()).toBe('playing');
        for (let i = 0; i < 12; i++)
            component['engine'].update(50);
        expect(component['engine'].state.direction).toBe('UP');
    });
    it('pauses safely before the first move, then waits again when resumed', () => {
        component.pause();
        expect(component.screen()).toBe('paused');
        component.resume();
        expect(component.screen()).toBe('arming');
        expect(component['engine'].state.running).toBeFalse();
    });
    it('ignores direction input while a secondary page is open', () => {
        component.gamePage.set('help');
        component.steer('UP');
        expect(component['engine'].state.running).toBeFalse();
    });
    it('settles immediately but does not show a credited reward before acknowledgement', () => {
        component.steer('RIGHT');
        component['engine'].state.dead = true;
        component['frame'](performance.now());
        expect(finishes.length).toBe(1);
        expect(component.screen()).toBe('saving');
        expect(component.receipt()).toBeNull();
        expect(rewards.celebrate).not.toHaveBeenCalled();
        expect(component.displayedReward()).toBe(0);
        const receipt = server.finishRun(finishes[0].request);
        finishes[0].response.next(receipt);
        expect(component.screen()).toBe('saving');
        component['frame'](performance.now() + 1000);
        expect(component.screen()).toBe('lost');
        expect(component.receipt()).toEqual(receipt);
        component['frame'](performance.now() + 2000);
        expect(finishes.length).toBe(1);
    });
    it('celebrates a positive saved reward once, after the result reveal, respecting mute', () => {
        component.sound.set(false);
        component.steer('RIGHT');
        component['engine'].state.collected.push(component['run']!.items[0].id);
        component['engine'].state.dead = true;
        component['frame'](performance.now());
        const receipt = server.finishRun(finishes[0].request);
        finishes[0].response.next(receipt);
        expect(rewards.celebrate).not.toHaveBeenCalled();
        component['frame'](performance.now() + 1000);
        expect(rewards.celebrate).toHaveBeenCalledOnceWith(jasmine.objectContaining({
            id: `snake:${receipt.runId}`, amount: receipt.earned, sound: false,
        }));
        component['frame'](performance.now() + 2000);
        expect(rewards.celebrate).toHaveBeenCalledTimes(1);
    });
    it('retries an uncertain settlement with the same request and prevents a new run', () => {
        component.steer('RIGHT');
        component['engine'].state.dead = true;
        component['frame'](performance.now());
        finishes[0].response.error(new Error('offline'));
        component.start();
        expect(component.screen()).toBe('saving');
        component.retry();
        expect(finishes.length).toBe(2);
        expect(finishes[1].request).toEqual(finishes[0].request);
        expect(rewards.celebrate).not.toHaveBeenCalled();
    });
});
