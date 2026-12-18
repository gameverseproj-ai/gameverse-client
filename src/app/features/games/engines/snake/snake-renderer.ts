import { GameRenderer, RenderContext } from '../base/game-renderer.interface';
import { SnakeCell, SnakeState } from './snake-engine';
import { SnakeItemId } from '../../../../core/models/snake.model';
import { firstTreasurePath } from './snake-trail';
import { interpolateSnake, turnAngle } from './snake-motion';
type Spark = {
    x: number;
    y: number;
    vx: number;
    vy: number;
    born: number;
    color: string;
    size: number;
};
export const GARDEN_INSET = .08;
export const GARDEN_SPAN = 1 - GARDEN_INSET * 2;
/** Art, movement and effects share one coordinate system; gameplay remains server-configured. */
export class SnakeRenderer implements GameRenderer<SnakeState> {
    private context!: RenderContext;
    private garden?: HTMLImageElement;
    private previous: SnakeCell[] = [];
    private current: SnakeCell[] = [];
    private lastTick = -1;
    private tickAt = 0;
    private lastFrame = 0;
    private angle = 0;
    private biteAt = -10000;
    private impactAt = -10000;
    private particles: Spark[] = [];
    private collected = 0;
    private wasDead = false;
    private wasWon = false;
    private reduced = false;
    private flowers = 0;
    private hintPath: SnakeCell[] = [];
    private mode: 'lobby' | 'play' = 'lobby';
    init(context: RenderContext): void {
        this.context = context;
        this.garden = new Image();
        this.garden.src = '/assets/snake/moon-garden-v1.jpg';
    }
    configure(mode: 'lobby' | 'play', reduced: boolean, flowers: number): void {
        this.mode = mode;
        this.reduced = reduced;
        this.flowers = Math.min(6, flowers);
    }
    reset(): void {
        this.previous = [];
        this.current = [];
        this.lastTick = -1;
        this.collected = 0;
        this.wasDead = false;
        this.wasWon = false;
        this.hintPath = [];
        this.angle = 0;
        this.biteAt = this.impactAt = -10000;
        this.particles = [];
    }
    render(s: SnakeState, now = performance.now()): void {
        const { ctx: c, width: w, height: h } = this.context;
        const dt = Math.min(50, now - (this.lastFrame || now));
        this.lastFrame = now;
        const inset = w * GARDEN_INSET, size = w * GARDEN_SPAN, cell = size / s.gridSize;
        const time = this.reduced ? 0 : now;
        c.clearRect(0, 0, w, h);
        c.fillStyle = '#122f32';
        c.fillRect(0, 0, w, h);
        if (this.garden?.complete && this.garden.naturalWidth)
            c.drawImage(this.garden, 0, 0, w, h);
        else {
            const grass = c.createRadialGradient(w * .4, h * .3, 0, w * .5, h * .5, w * .7);
            grass.addColorStop(0, '#326d57');
            grass.addColorStop(1, '#102d34');
            c.fillStyle = grass;
            c.fillRect(0, 0, w, h);
        }
        this.drawGardenLife(time, w);
        c.save();
        const impact = this.reduced ? 0 : Math.max(0, 1 - (now - this.impactAt) / 350);
        c.translate(inset + Math.sin(now * .08) * impact * 3, inset);
        if (this.mode === 'play') {
            c.fillStyle = '#092d2a55';
            c.fillRect(0, 0, size, size);
            c.strokeStyle = '#c7f7c810';
            c.lineWidth = .7;
            c.beginPath();
            for (let i = 1; i < s.gridSize; i++) {
                c.moveTo(i * cell, 0);
                c.lineTo(i * cell, size);
                c.moveTo(0, i * cell);
                c.lineTo(size, i * cell);
            }
            c.stroke();
            c.strokeStyle = s.dead ? '#ffb0a8' : '#c9e5a867';
            c.lineWidth = 2;
            c.strokeRect(0, 0, size, size);
            if (s.tick !== this.lastTick) {
                this.previous = s.tick === this.lastTick + 1 ? this.current : s.snake.map(p => ({ ...p }));
                this.current = s.snake.map(p => ({ ...p }));
                this.lastTick = s.tick;
                this.tickAt = now;
                this.hintPath = firstTreasurePath(s);
            }
            if (s.collected.length > this.collected) {
                this.collected = s.collected.length;
                this.biteAt = now;
                this.burst((s.snake[0].x + .5) * cell, (s.snake[0].y + .5) * cell, now, 16);
            }
            if (s.dead && !this.wasDead) {
                this.impactAt = now;
                this.wasDead = true;
                this.burst((s.snake[0].x + .5) * cell, (s.snake[0].y + .5) * cell, now, 10, '#ffc1bd');
            }
            if (s.won && !this.wasWon) {
                this.wasWon = true;
                for (let i = 0; i < 5; i++)
                    this.burst(size * (i + 1) / 6, size * .35, now, 14);
            }
            if (!s.collected.length && !s.dead) {
                for (let i = 0; i < this.hintPath.length; i++) {
                    const p = this.hintPath[i];
                    c.fillStyle = `rgba(232,237,177,${this.reduced ? .35 : .2 + (Math.sin(time / 400 - i * .65) + 1) * .12})`;
                    c.beginPath();
                    c.arc((p.x + .5) * cell, (p.y + .5) * cell, cell * .065, 0, Math.PI * 2);
                    c.fill();
                }
            }
            if (!s.won)
                this.drawItem(s.food.item.id, (s.food.x + .5) * cell, (s.food.y + .5) * cell, cell * .95, time);
            const progress = s.running ? Math.min(1, (now - this.tickAt) / s.tickMs) : 1;
            const points = interpolateSnake(this.previous, this.current, progress).map(p => ({ x: (p.x + .5) * cell, y: (p.y + .5) * cell }));
            const target = { RIGHT: 0, DOWN: Math.PI / 2, LEFT: Math.PI, UP: -Math.PI / 2 }[s.direction];
            this.angle = turnAngle(this.angle, target, this.reduced ? 1 : dt / 85);
            this.drawSnake(points, cell, this.angle, time, now, s.dead, s.won);
        }
        else {
            // A breathing, coiled portrait uses exactly the same material and face as the playable snake.
            const points = Array.from({ length: 20 }, (_, i) => {
                const a = .2 + i * .24, radius = 45 + i * 3.4;
                return { x: size * .49 + Math.cos(a) * radius, y: size * .39 + Math.sin(a) * radius * .65 };
            });
            this.drawSnake(points, 74, -.45 + Math.sin(time / 1600) * .08, time, now, false, false);
            this.drawItem('crystal', size * .72, size * .32, 44, time);
        }
        this.drawParticles(now);
        c.restore();
    }
    private drawSnake(points: SnakeCell[], cell: number, angle: number, time: number, now: number, dead: boolean, won: boolean): void {
        if (!points.length)
            return;
        const c = this.context.ctx;
        c.lineCap = 'round';
        c.lineJoin = 'round';
        c.strokeStyle = '#071d2d66';
        c.lineWidth = cell * .74;
        c.beginPath();
        points.forEach((p, i) => i ? c.lineTo(p.x, p.y + cell * .15) : c.moveTo(p.x, p.y + cell * .15));
        c.stroke();
        c.strokeStyle = '#a34380';
        c.lineWidth = cell * .66;
        c.beginPath();
        points.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y));
        c.stroke();
        for (let i = points.length - 1; i >= 0; i--) {
            const p = points[i], head = i === 0;
            const bite = this.reduced ? 0 : Math.max(0, 1 - Math.abs((now - this.biteAt - i * 36) - 100) / 180);
            const breathing = this.mode === 'lobby' ? Math.sin(time / 650 - i * .22) * .025 : 0;
            const r = cell * (head ? .47 : .36) * (1 + bite * .22 + breathing);
            c.save();
            c.translate(p.x, p.y);
            if (head)
                c.rotate(angle);
            const jelly = c.createRadialGradient(-r * .34, -r * .45, r * .05, 0, 0, r * 1.2);
            jelly.addColorStop(0, '#fff0ec');
            jelly.addColorStop(.25, '#ffb8ce');
            jelly.addColorStop(.65, dead ? '#cb8db0' : '#f583b8');
            jelly.addColorStop(1, '#ae3e8b');
            c.fillStyle = jelly;
            c.beginPath();
            c.ellipse(0, 0, r * (head ? 1.09 : 1), r, 0, 0, Math.PI * 2);
            c.fill();
            c.strokeStyle = '#ffdce683';
            c.lineWidth = cell * .025;
            c.stroke();
            c.fillStyle = '#fff8';
            c.beginPath();
            c.ellipse(-r * .25, -r * .49, r * .36, r * .14, -.35, 0, Math.PI * 2);
            c.fill();
            if (head) {
                const blink = dead ? 0 : Math.max(0, 1 - Math.abs((time % 3800) - 180) / 90);
                for (const side of [-1, 1]) {
                    c.fillStyle = '#e8549c';
                    c.beginPath();
                    c.ellipse(cell * .12, side * cell * .33, cell * .12, cell * .065, 0, 0, Math.PI * 2);
                    c.fill();
                    c.fillStyle = '#fff9f0';
                    c.beginPath();
                    c.ellipse(cell * .22, side * cell * .2, cell * .145, cell * .16 * (1 - blink * .9), 0, 0, Math.PI * 2);
                    c.fill();
                    if (dead || won) {
                        c.strokeStyle = '#4b274b';
                        c.lineWidth = cell * .035;
                        c.beginPath();
                        c.arc(cell * .24, side * cell * .2, cell * .07, 0, Math.PI, won);
                        c.stroke();
                    }
                    else {
                        c.fillStyle = '#39243f';
                        c.beginPath();
                        c.ellipse(cell * .265, side * cell * .2, cell * .075, cell * .1 * (1 - blink * .9), 0, 0, Math.PI * 2);
                        c.fill();
                        c.fillStyle = 'white';
                        c.beginPath();
                        c.arc(cell * .28, side * cell * .2 - cell * .035, cell * .025, 0, Math.PI * 2);
                        c.fill();
                    }
                }
                c.fillStyle = '#622c54';
                c.beginPath();
                c.ellipse(cell * .39, 0, cell * (.035 + bite * .1), cell * (.07 + bite * .04), 0, 0, Math.PI * 2);
                c.fill();
                if (bite > .2) {
                    c.fillStyle = '#ff9fa9';
                    c.beginPath();
                    c.ellipse(cell * .44, 0, cell * .06, cell * .04, 0, 0, Math.PI * 2);
                    c.fill();
                }
                // A tiny leaf crest gives the hero a recognizable silhouette.
                c.fillStyle = '#9fe5b2';
                c.beginPath();
                c.ellipse(-cell * .32, -cell * .21, cell * .17, cell * .075, -.65, 0, Math.PI * 2);
                c.fill();
            }
            c.restore();
        }
    }
    private drawGardenLife(time: number, w: number): void {
        const c = this.context.ctx;
        if (!this.reduced)
            for (let i = 0; i < 14; i++) {
                const x = (.04 + ((i * .173) % .92)) * w + Math.sin(time / 1800 + i) * 7;
                const y = (.04 + ((i * .277) % .92)) * w + Math.cos(time / 2100 + i) * 9;
                const alpha = .18 + (Math.sin(time / 900 + i) + 1) * .18;
                c.fillStyle = `rgba(249,242,170,${alpha})`;
                c.beginPath();
                c.arc(x, y, 1.6 + (i % 2), 0, Math.PI * 2);
                c.fill();
            }
        for (let i = 0; i < this.flowers; i++) {
            const x = w * (.18 + i * .128), y = w * .948;
            c.save();
            c.translate(x, y);
            c.rotate(Math.sin(time / 1800 + i) * .1);
            for (let p = 0; p < 5; p++) {
                c.fillStyle = i % 2 ? '#ffaccf' : '#ffe3a3';
                c.beginPath();
                c.ellipse(Math.cos(p * 1.257) * 7, Math.sin(p * 1.257) * 7, 6, 4, p * 1.257, 0, Math.PI * 2);
                c.fill();
            }
            c.fillStyle = '#fff4b7';
            c.beginPath();
            c.arc(0, 0, 3, 0, Math.PI * 2);
            c.fill();
            c.restore();
        }
    }
    private burst(x: number, y: number, now: number, count: number, color?: string): void {
        if (this.reduced)
            return;
        for (let i = 0; i < count; i++) {
            const a = i / count * Math.PI * 2;
            this.particles.push({ x, y, vx: Math.cos(a) * (25 + i % 4 * 16), vy: Math.sin(a) * (25 + i % 3 * 20) - 25, born: now, color: color ?? ['#ffe5a1', '#ffd1e8', '#a3f5c8'][i % 3], size: 2 + i % 3 });
        }
        this.particles = this.particles.slice(-100);
    }
    private drawParticles(now: number): void {
        const c = this.context.ctx;
        this.particles = this.particles.filter(p => now - p.born < 800);
        for (const p of this.particles) {
            const t = (now - p.born) / 1000;
            c.globalAlpha = 1 - t / .8;
            c.fillStyle = p.color;
            c.beginPath();
            c.arc(p.x + p.vx * t, p.y + p.vy * t + 45 * t * t, p.size * (1 - t * .6), 0, Math.PI * 2);
            c.fill();
        }
        c.globalAlpha = 1;
    }
    private drawItem(id: SnakeItemId, x: number, y: number, size: number, now: number): void {
        const c = this.context.ctx, bob = Math.sin(now / 480) * size * .05, pulse = .9 + Math.sin(now / 380) * .1;
        c.save();
        c.translate(x, y);
        // Glow halo and ground shadow, so the souvenir reads from across the garden.
        const halo = c.createRadialGradient(0, 0, size * .1, 0, 0, size * .95 * pulse);
        halo.addColorStop(0, '#fff8b8aa');
        halo.addColorStop(.5, '#ffe67a44');
        halo.addColorStop(1, '#ffe67a00');
        c.fillStyle = halo;
        c.beginPath();
        c.arc(0, 0, size * .95 * pulse, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#2d6b3444';
        c.beginPath();
        c.ellipse(0, size * .4, size * .36, size * .11, 0, 0, Math.PI * 2);
        c.fill();
        c.translate(0, bob);
        c.scale(size, size);
        const box = (x: number, y: number, w: number, h: number, color: string) => { c.fillStyle = color; c.beginPath(); c.roundRect(x, y, w, h, .07); c.fill(); };
        if (id === 'crystal') {
            for (const [x, y, k, color, light] of [[-.2, .04, .6, '#5ff0c8', '#c8fff0'], [.17, .12, .5, '#6cc2ff', '#d6efff'], [0, -.12, 1, '#b48bff', '#ead9ff']] as const) {
                c.save();
                c.translate(x, y);
                c.scale(k, k);
                c.fillStyle = color;
                c.beginPath();
                c.moveTo(0, -.4);
                c.lineTo(.23, -.1);
                c.lineTo(.13, .35);
                c.lineTo(-.14, .35);
                c.lineTo(-.2, -.1);
                c.closePath();
                c.fill();
                c.fillStyle = light;
                c.beginPath();
                c.moveTo(0, -.4);
                c.lineTo(-.2, -.1);
                c.lineTo(-.14, .35);
                c.lineTo(-.03, .3);
                c.lineTo(-.06, -.1);
                c.closePath();
                c.fill();
                c.strokeStyle = '#ffffffcc';
                c.lineWidth = .03;
                c.beginPath();
                c.moveTo(0, -.4);
                c.lineTo(.23, -.1);
                c.lineTo(.13, .35);
                c.stroke();
                c.restore();
            }
        }
        else if (id === 'tree') {
            box(-.07, .1, .14, .3, '#b86f93');
            for (const [y, r, color] of [[.05, .32, '#5ddba8'], [-.16, .24, '#86f0c6'], [-.32, .14, '#c6ffe7']] as const) {
                c.fillStyle = color;
                c.beginPath();
                c.arc(0, y, r, 0, Math.PI * 2);
                c.fill();
            }
            c.fillStyle = '#ffffff70';
            c.beginPath();
            c.ellipse(-.1, -.2, .09, .05, -.5, 0, Math.PI * 2);
            c.fill();
            for (const [px, py] of [[-.18, .06], [.14, -.04], [.02, -.3]]) {
                c.fillStyle = '#ff8ac4';
                c.beginPath();
                c.arc(px, py, .045, 0, Math.PI * 2);
                c.fill();
            }
        }
        else if (id === 'island') {
            c.fillStyle = '#9d7ad6';
            c.beginPath();
            c.moveTo(-.4, 0);
            c.lineTo(.4, 0);
            c.lineTo(.12, .42);
            c.closePath();
            c.fill();
            c.fillStyle = '#7ee6b4';
            c.beginPath();
            c.ellipse(0, 0, .43, .14, 0, 0, Math.PI * 2);
            c.fill();
            c.fillStyle = '#b7ffdc';
            c.beginPath();
            c.ellipse(-.1, -.03, .22, .06, 0, 0, Math.PI * 2);
            c.fill();
            box(.13, 0, .08, .32, '#7fd1ff');
            box(-.11, -.3, .15, .25, '#c2a0ff');
            box(-.11, -.36, .15, .06, '#ecdcff');
        }
        else {
            const color = id === 'temple' ? '#ffc257' : id === 'factory' ? '#c48bff' : '#ff8a8e';
            const light = id === 'temple' ? '#ffe9a8' : id === 'factory' ? '#e6ccff' : '#ffc5c7';
            box(-.34, -.2, .68, .55, color);
            box(-.34, -.2, .68, .1, light);
            if (id === 'temple') {
                box(-.27, -.32, .54, .16, '#ffd978');
                box(-.18, -.44, .36, .16, '#fff0bc');
            }
            if (id === 'factory') {
                box(-.28, -.47, .15, .3, '#bba2ff');
                box(.1, -.4, .17, .23, '#ecafff');
                box(-.3, -.52, .21, .09, '#98e8f0');
            }
            if (id === 'gym') {
                box(-.19, -.39, .38, .2, '#ffd184');
                box(-.43, -.31, .86, .07, '#eec8ff');
            }
            box(-.105, .06, .21, .29, '#4b2f59');
            box(-.27, -.08, .1, .1, '#fff6cf');
            box(.17, -.08, .1, .1, '#fff6cf');
            c.strokeStyle = '#fff1cf';
            c.lineWidth = .03;
            c.beginPath();
            c.arc(0, .12, .11, Math.PI, 0);
            c.stroke();
        }
        c.restore();
    }
    async loadTheme(_theme: string): Promise<void> { }
    destroy(): void { this.particles = []; this.garden = undefined; }
}
