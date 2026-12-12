import assert from 'node:assert/strict';
import test from 'node:test';
import {lionCareAccess,lionGroundNodes,lionGroundRoute} from '../src/game/animals/lions/ground.ts';
import {lionWelfareParts} from '../src/game/animals/lions/welfare.ts';
import {visitorPaths,visitTargets,visitorRoute} from '../src/game/visitors/graph.ts';
import {cellKey} from '../src/game/world/placement-preview.ts';
import {readFileSync} from 'node:fs';
import {migrateToV5} from '../src/game/persistence/save-v5.ts';

// Compare the shared field with an independently traversed grid for each
// target. Keep the original north, west, east, south tie breaking.
function independent(world,from,to){
 const paths=visitorPaths(world),queue=[[from]],seen=new Set([cellKey(from)]);
 if(!paths.has(cellKey(from)))return [];
 for(let i=0;i<queue.length;i++){
  const path=queue[i],c=path.at(-1);
  if(cellKey(c)===cellKey(to))return path;
  for(const [dx,dz] of [[0,-1],[-1,0],[1,0],[0,1]]){
   const n={x:c.x+dx,z:c.z+dz},id=cellKey(n);
   if(!paths.has(id)||seen.has(id))continue;
   if(dx&&(id===cellKey(world.gate)||cellKey(c)===cellKey(world.gate)))continue;
   seen.add(id);queue.push([...path,n]);
  }
 }
 return [];
}
function match(world){
 const all=[];
 for(const h of world.habitats){
  const approaches=[];
  for(const {x,z} of h.cells)for(const [dx,dz] of [[0,-1],[-1,0],[1,0],[0,1]]){
   const cell={x:x+dx,z:z+dz};
   if(!world.tiles.some(t=>t.path&&cellKey(t.cell)===cellKey(cell)))continue;
   const route=independent(world,world.gate,cell);
   assert.deepEqual(visitorRoute(world,world.gate,cell),route);
   if(route.length>1)approaches.push({habitatId:h.id,cell,route});
  }
  const best=approaches.sort(byPath)[0];
  if(best)all.push(best);
 }
 assert.deepEqual(visitTargets(world),all.sort(byPath));
}
function byPath(a,b){return a.route.length-b.route.length||a.cell.z-b.cell.z||a.cell.x-b.cell.x||a.habitatId.localeCompare(b.habitatId);}
test('One gate traversal retains every connected approach, tie and rejection through in-place edits',()=>{
 const original=JSON.parse(readFileSync(new URL('./fixtures/giraffe-v4-golden.json',import.meta.url),'utf8'));
 const v5=migrateToV5(original.state);
 assert.ok(v5.ok);
 const {world}=v5.value,before=structuredClone(world);
 const t=visitTargets(world)[0];assert.ok(t&&t.route.length>1);
 match(world);assert.deepEqual(world,before);
 const gate=world.tiles.find(cell=>cellKey(cell.cell)===cellKey(world.gate));
 gate.path=false;match(world);assert.deepEqual(visitTargets(world),[]);
 gate.path=true;match(world);
 const near=world.tiles.find(tile=>cellKey(tile.cell)===cellKey(t.cell));
 near.occupantId='blocked';match(world);
 const away=visitTargets(world);
 assert.ok(away.every(v=>cellKey(v.cell)!==cellKey(t.cell)));
 near.occupantId=null;
 assert.deepEqual(visitTargets(world)[0],t);
 t.route[0].x=999;
 assert.deepEqual(visitTargets(world)[0].route[0],world.gate);
});
test('Savanna welfare agrees with the exact forward motion solver even as props, ramp, shape and stock change in place',()=>{
 const h={id:'savanna',kind:'lion-savanna',cells:Array.from({length:49},(_,i)=>({x:i%7,z:Math.floor(i/7)}))};
 const post=(kind,x,z)=>({kind,cell:{x,z},habitatId:h.id,stock:1,approaches:[{x:1,z:1}]});
 const rock=post('lion-kopje',3,2),wall=post('lion-meat',2,3);
 const w={habitats:[h],resources:[rock,wall,post('lion-water',2,4)]};
 const a={id:'lion-a',speciesId:'lion',habitatId:h.id,position:{x:1,z:1},hunger:50,thirst:30,energy:40,shadeRest:65,enrichment:0,socialComfort:60};
 const s={world:w,animals:[a]};
 let yes=0,no=0;
 function check(){
  const grid=lionCareAccess(w,h),points=lionGroundNodes(w,h);
  assert.equal(grid.count,points.length);
  assert.equal(lionCareAccess(w,h),grid);
  for(const goal of [{x:1,z:1},{x:5.2,z:3.7},{x:3.5,z:2.5},{x:6,z:6},{x:7,z:1}]){
   for(const from of [...points.filter((_v,i)=>i%11===0),{x:3.5,z:3.2},{x:.62,z:1},{x:5.7,z:5.35}]){
    const expected=lionGroundRoute(w,h,from,goal)!==null;
    assert.equal(grid.canReach(from,goal),expected,JSON.stringify({from,goal}));
    if(expected)yes++;else no++;
   }
  }
  return grid;
 }
 const original=check();
 assert.equal(lionWelfareParts(s,a).foodAccess,true);
 wall.stock=0;assert.equal(lionWelfareParts(s,a).foodAccess,false);wall.stock=1;
 wall.approaches[0].x=8;assert.equal(lionWelfareParts(s,a).foodAccess,false);
 wall.cell.x=1;assert.notEqual(check(),original);
 rock.cell.z=3;check();
 w.resources.push(...Array.from({length:7},(_,i)=>post('lion-water',3,i)));
 check();assert.equal(lionCareAccess(w,h).canReach({x:1,z:1},{x:5,z:5}),false);
 h.cells.pop();assert.equal(lionCareAccess(w,h).count,0);
 assert.ok(yes>50&&no>50);
});
