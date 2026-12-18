import assert from 'node:assert/strict';
import { build } from 'esbuild';
const compiled=await build({stdin:{contents:"export * from './src/app/features/games/engines/snake/snake-motion';export * from './src/app/features/games/engines/snake/snake-trail';export {SnakeEngine} from './src/app/features/games/engines/snake/snake-engine';export {SnakeMockServer} from './src/app/core/api/mock/snake-mock-server';",resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',write:false});
const {interpolateSnake,turnAngle,firstTreasurePath,trailProgress,SnakeEngine,SnakeMockServer}=await import(`data:text/javascript;base64,${Buffer.from(compiled.outputFiles[0].text).toString('base64')}`);
const before=[{x:3,y:2},{x:2,y:2},{x:1,y:2}];
const after=[{x:3,y:1},{x:3,y:2},{x:2,y:2}];
assert.deepEqual(interpolateSnake(before,after,0),before);
assert.deepEqual(interpolateSnake(before,after,1),after);
assert.deepEqual(interpolateSnake(before,after,.5),[{x:3,y:1.5},{x:2.5,y:2},{x:1.5,y:2}], 'The neck follows its own path rather than jumping from the previous head');
for(let f=0;f<=1;f+=.05){const positions=interpolateSnake(before,after,f);positions.forEach((p,i)=>assert.ok(Math.hypot(p.x-before[i].x,p.y-before[i].y)<=1.00001,'No segment travels two cells in one tick'));}
const grown=[...after,{x:1,y:2}];assert.deepEqual(interpolateSnake(before,grown,.5)[3],before[2],'New tail grows in place');
assert.deepEqual(interpolateSnake(before,after,-5),before);assert.deepEqual(interpolateSnake(before,after,9),after);
const a=turnAngle(Math.PI-.1,-Math.PI+.1,.5);assert.ok(Math.abs(a-Math.PI)<1e-10,'Face turns through the short arc across ±pi');
console.log('PASS: continuous segment paths, corner movement, tail growth, interpolation bounds and shortest-arc face rotation.');

assert.equal(trailProgress(2,61).completed,0);assert.equal(trailProgress(3,61).completed,1);
assert.equal(trailProgress(3,61).target,8);assert.equal(trailProgress(8,61).target,15);
assert.equal(trailProgress(15,61).target,61);assert.equal(trailProgress(61,61).fraction,1);
assert.equal(trailProgress(0,2).target,2,'Short server levels keep their own victory goal');
const server=new SnakeMockServer();const rules=server.getBootstrap().settings.rules;
for(const random of [0,.25,.5,.75,.999]){
 const engine=new SnakeEngine(()=>random);engine.init({level:rules.levels[0],items:rules.items});
 const state=engine.state,original=JSON.stringify(state),path=firstTreasurePath(state);
 const distance=Math.abs(state.snake[0].x-state.food.x)+Math.abs(state.snake[0].y-state.food.y);
 assert.ok(distance>=3&&distance<=5,'First reward is close enough to discover quickly');
 assert.ok(path.length>0);assert.equal(JSON.stringify(state),original,'Hints must never mutate gameplay');
 assert.deepEqual(path.at(-1),{x:state.food.x,y:state.food.y});
 let last=state.snake[0];
 for(const cell of path){assert.equal(Math.abs(cell.x-last.x)+Math.abs(cell.y-last.y),1);assert.ok(!state.snake.slice(1).some(p=>p.x===cell.x&&p.y===cell.y));last=cell;}
 state.collected.push(state.food.item.id);assert.deepEqual(firstTreasurePath(state),[],'Hint disappears after learning by doing');
}
console.log('PASS: short trail milestones, server-goal compatibility, nearby first treasure and safe non-mutating onboarding paths.');
