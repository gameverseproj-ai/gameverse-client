import { SnakeCell, SnakeState } from './snake-engine';
export const TRAIL_STEPS = [
    { finds: 3, title: 'Curious explorer' },
    { finds: 8, title: 'Treasure trail' },
    { finds: 15, title: 'Garden keeper' },
] as const;
/** Small achievements sit inside the authoritative run; they never award currency. */
export function trailProgress(collected: number, required: number) {
    const steps = TRAIL_STEPS.filter(step => step.finds < required);
    const completed = steps.filter(step => collected >= step.finds).length;
    const next = steps.at(completed);
    const previous = completed ? steps[completed - 1].finds : 0;
    const target = next?.finds ?? required;
    return { completed, next, target, previous, fraction: Math.min(1, Math.max(0, (collected - previous) / Math.max(1, target - previous))), steps };
}
/** A short, safe visual hint for the first pickup only. No autopilot or state mutation. */
export function firstTreasurePath(state: SnakeState): SnakeCell[] {
    if (state.collected.length || state.dead || state.won)
        return [];
    const head = state.snake[0];
    const blocked = new Set(state.snake.slice(1).map(p => `${p.x},${p.y}`));
    const opposite = { RIGHT: 'LEFT', LEFT: 'RIGHT', UP: 'DOWN', DOWN: 'UP' };
    const vectors = [
        { x: 1, y: 0, direction: 'RIGHT' }, { x: 0, y: -1, direction: 'UP' },
        { x: 0, y: 1, direction: 'DOWN' }, { x: -1, y: 0, direction: 'LEFT' },
    ];
    const queue: SnakeCell[][] = [[head]];
    const seen = new Set([`${head.x},${head.y}`]);
    for (let index = 0; index < queue.length; index++) {
        const path = queue[index], last = path[path.length - 1];
        if (last.x === state.food.x && last.y === state.food.y)
            return path.slice(1);
        for (const vector of vectors) {
            if (path.length === 1 && vector.direction === opposite[state.direction])
                continue;
            const cell = { x: last.x + vector.x, y: last.y + vector.y }, key = `${cell.x},${cell.y}`;
            if (cell.x < 0 || cell.y < 0 || cell.x >= state.gridSize || cell.y >= state.gridSize || blocked.has(key) || seen.has(key))
                continue;
            seen.add(key);
            queue.push([...path, cell]);
        }
    }
    return [];
}
