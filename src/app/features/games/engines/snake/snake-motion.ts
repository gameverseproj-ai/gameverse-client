import { SnakeCell } from './snake-engine';
/** Each segment travels from its own previous cell, including around corners. */
export function interpolateSnake(previous: readonly SnakeCell[], current: readonly SnakeCell[], progress: number): SnakeCell[] {
    const t = Math.max(0, Math.min(1, progress));
    return current.map((to, i) => {
        const from = previous[i] ?? previous[previous.length - 1] ?? to;
        return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
    });
}
export function turnAngle(from: number, to: number, amount: number): number {
    const difference = Math.atan2(Math.sin(to - from), Math.cos(to - from));
    return from + difference * Math.max(0, Math.min(1, amount));
}
