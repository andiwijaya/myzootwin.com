import type {Point} from '../../core/state.ts';
import type {LionHabitat,LionResource,ZooWorld} from '../../core/species.ts';
export const LION_GROUND=Object.freeze({margin:.65,propClearance:.72,separation:.9,speed:.055,turn:.16,rampHeight:.65,rampLength:2,seekTimeout:600});
export const lionDistance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
const key=(p:Point)=>`${p.x},${p.z}`;
export const lionBounds=(h:LionHabitat)=>({x:Math.min(...h.cells.map(c=>c.x)),z:Math.min(...h.cells.map(c=>c.z))});
// Fast reject for obviously separated props, retaining the exact hypot
// comparison near the boundary used by legacy saves.
const separated=(p:Point,q:Point,d:number)=>Number.isFinite(q.x)&&Number.isFinite(q.z)&&
 (Math.abs(p.x-q.x)>=d||Math.abs(p.z-q.z)>=d||lionDistance(p,q)>=d-1e-8);
const center=(r:LionResource)=>({x:r.cell.x+.5,z:r.cell.z+.5});
/** Build one local geometric context per query. Motion and validation always check current geometry. */
function groundContext(world:Pick<ZooWorld,'resources'>,h:LionHabitat){
 const bounds=lionBounds(h),r=LION_GROUND,obstacles=world.resources.filter(q=>q.habitatId===h.id&&q.kind!=='lion-kopje').map(q=>({x:q.cell.x+.5,z:q.cell.z+.5})),rock=world.resources.find((q):q is LionResource=>q.habitatId===h.id&&q.kind==='lion-kopje'),c=rock?center(rock):null;
 const allowed=(p:Point,others:readonly Point[]=[])=>h.cells.length===49&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&p.x>=bounds.x+r.margin&&p.x<=bounds.x+7-r.margin&&p.z>=bounds.z+r.margin&&p.z<=bounds.z+7-r.margin&&obstacles.every(q=>separated(p,q,r.propClearance))&&others.every(q=>separated(p,q,r.separation));
 return {allowed,height(p:Point){if(!c||Math.abs(p.x-c.x)>.5||p.z<c.z-.5||p.z>c.z+2)return 0;return r.rampHeight*Math.max(0,Math.min(1,(c.z+2-p.z)/2));},bounds,
  motionAllowed(from:Point,to:Point,others:readonly Point[]=[]){
   if(!allowed(from,others)||!allowed(to,others))return false;
   const dx=to.x-from.x,dz=to.z-from.z,length2=dx*dx+dz*dz;
   const clearance=(p:Point,radius:number)=>{const t=length2?Math.max(0,Math.min(1,((p.x-from.x)*dx+(p.z-from.z)*dz)/length2)):0;return Math.hypot(from.x+dx*t-p.x,from.z+dz*t-p.z)>=radius-1e-8;};
   if(!obstacles.every(p=>clearance(p,r.propClearance))||!others.every(p=>clearance(p,r.separation)))return false;
   if(!c)return true;
   // A ramp is continuous at its southern foot, never across an elevated side/north ledge.
   // Clip analytically: resampling the same diagonal after every tiny step must not change legality.
   let enter=0,exit=1;
   for(const [origin,delta,min,max] of [[from.x,dx,c.x-.5,c.x+.5] as const,[from.z,dz,c.z-.5,c.z+2] as const]){
    if(delta===0){if(origin<min||origin>max)return true;continue;}
    const a=(min-origin)/delta,b=(max-origin)/delta;enter=Math.max(enter,Math.min(a,b));exit=Math.min(exit,Math.max(a,b));if(enter>exit)return true;
   }
   const heightAt=(t:number)=>r.rampHeight*Math.max(0,Math.min(1,(c.z+2-(from.z+dz*t))/2));
   return !(enter>0&&heightAt(enter)>1e-8||exit<1&&heightAt(exit)>1e-8);
  }};
}
type GroundContext=ReturnType<typeof groundContext>;
/** Kopje has a level northern crown and a two-tile south ramp. */
export function lionGroundHeight(world:Pick<ZooWorld,'resources'>,h:LionHabitat,p:Point):number{return groundContext(world,h).height(p);}
export function lionPointAllowed(world:Pick<ZooWorld,'resources'>,h:LionHabitat,p:Point,others:readonly Point[]=[]):boolean{return groundContext(world,h).allowed(p,others);}
function segmentAllowed(context:GroundContext,from:Point,to:Point,others:readonly Point[]):boolean{
 if(!context.allowed(from,others)||!context.allowed(to,others))return false;
 const d=lionDistance(from,to),steps=Math.max(1,Math.ceil(d/.08));let prior=from,priorY=context.height(from);
 for(let i=1;i<=steps;i++){const p={x:from.x+(to.x-from.x)*i/steps,z:from.z+(to.z-from.z)*i/steps},y=context.height(p);if(!context.allowed(p,others)||Math.abs(y-priorY)>lionDistance(prior,p)*.5+1e-7)return false;prior=p;priorY=y;}
 return true;
}
export function lionSegmentAllowed(world:Pick<ZooWorld,'resources'>,h:LionHabitat,from:Point,to:Point,others:readonly Point[]=[]):boolean{return segmentAllowed(groundContext(world,h),from,to,others);}
/** Stricter future motion; legacy checkpoint acceptance above deliberately stays unchanged. */
export function lionMotionSegmentAllowed(world:Pick<ZooWorld,'resources'>,h:LionHabitat,from:Point,to:Point,others:readonly Point[]=[]):boolean{const context=groundContext(world,h);return context.motionAllowed(from,to,others)&&segmentAllowed(context,from,to,others);}
function groundNodes(context:GroundContext,others:readonly Point[]):Point[]{const b=context.bounds,points:Point[]=[];for(let z=1;z<=6;z+=.5)for(let x=1;x<=6;x+=.5){const p={x:b.x+x,z:b.z+z};if(context.allowed(p,others))points.push(p);}return points;}
export function lionGroundNodes(world:Pick<ZooWorld,'resources'>,h:LionHabitat,others:readonly Point[]=[]):Point[]{return groundNodes(groundContext(world,h),others);}
/** Deterministic bounded 121-node BFS; every segment checks fence, props, neighbors and ramp slope. */
export function lionGroundRoute(world:Pick<ZooWorld,'resources'>,h:LionHabitat,from:Point,to:Point,others:readonly Point[]=[]):Point[]|null{
 const context=groundContext(world,h),segment=(a:Point,b:Point)=>context.motionAllowed(a,b,others)&&segmentAllowed(context,a,b,others);
 if(!context.allowed(from,others)||!context.allowed(to,others))return null;
 if(segment(from,to))return [{...to}];
 const points=groundNodes(context,others),nodes=new Map(points.map(p=>[key(p),p]));
 const starts=points.filter(p=>lionDistance(from,p)<=.76&&segment(from,p)).sort((a,b)=>lionDistance(from,a)-lionDistance(from,b)||a.z-b.z||a.x-b.x);
 const queue=[...starts],parents=new Map(starts.map(p=>[key(p),null as string|null]));let end:string|null=null;
 for(let i=0;i<queue.length;i++){
  const p=queue[i]!;if(lionDistance(p,to)<=.76&&segment(p,to)){end=key(p);break;}
  for(const q of [{x:p.x,z:p.z-.5},{x:p.x-.5,z:p.z},{x:p.x+.5,z:p.z},{x:p.x,z:p.z+.5}])if(nodes.has(key(q))&&!parents.has(key(q))&&segment(p,q)){parents.set(key(q),key(p));queue.push(q);}
 }
 if(end===null)return null;const route:Point[]=[{...to}];for(let cursor:string|null=end;cursor!==null;cursor=parents.get(cursor)??null)route.unshift({...nodes.get(cursor)!});return route;
}

/** The welfare query is boolean and ignores moving residents. Walk the
 * directed half-cell grid backwards from each service port. Only static
 * edges are memoised. The current body and the direct segment are tested
 * for every query. Movement itself always uses the original forward BFS. */
function compileAccess(context:GroundContext){
 const points=groundNodes(context,[]),indices=new Map(points.map((p,i)=>[key(p),i]));
 const edges=new Map<number,number[]>(),goals=new Map<string,Point[]>();
 const segment=(from:Point,to:Point)=>context.motionAllowed(from,to)&&segmentAllowed(context,from,to,[]);
 function incoming(i:number){
  const prior=edges.get(i);
  if(prior)return prior;
  const p=points[i]!,near:number[]=[];
  for(const q of [{x:p.x,z:p.z-.5},{x:p.x-.5,z:p.z},{x:p.x+.5,z:p.z},{x:p.x,z:p.z+.5}]){
   const j=indices.get(key(q));
   if(j!==undefined&&segment(points[j]!,p))near.push(j);
  }
  edges.set(i,near);
  return near;
 }
 function reachable(to:Point){
  const id=key(to),prior=goals.get(id);
  if(prior)return prior;
  const found=new Set<number>();
  for(let i=0;i<points.length;i++){
   const p=points[i]!;
   if(lionDistance(p,to)<=.76&&segment(p,to))found.add(i);
  }
  for(const i of found)for(const j of incoming(i))found.add(j);
  const result=Array.from(found,i=>points[i]!);
  if(goals.size>=32)goals.clear();
  goals.set(id,result);return result;
 }
 return {count:points.length,canReach(from:Point,to:Point){
  if(!context.allowed(from)||!context.allowed(to))return false;
  if(segment(from,to))return true;
  for(const p of reachable(to)){
   if(Math.abs(p.x-from.x)>.76||Math.abs(p.z-from.z)>.76)continue;
   if(lionDistance(from,p)<=.76&&segment(from,p))return true;
  }
  return false;
 }};
}
const accessByHabitat=new WeakMap<LionHabitat,{shape:(string|number)[];access:ReturnType<typeof compileAccess>}>();
export function lionCareAccess(world:Pick<ZooWorld,'resources'>,h:LionHabitat){
 // Compare all inputs read by groundContext, including in-place edits on
 // imported maps. No world tick, stock or live object identity is a proxy.
 const shape:(string|number)[]=[h.id,h.cells.length];
 for(const p of h.cells)shape.push(p.x,p.z);
 for(const r of world.resources)if(r.habitatId===h.id)shape.push(r.kind,r.cell.x,r.cell.z);
 const prev=accessByHabitat.get(h);
 if(prev&&prev.shape.length===shape.length&&shape.every((v,i)=>v===prev.shape[i]))return prev.access;
 const access=compileAccess(groundContext(world,h));
 accessByHabitat.set(h,{shape,access});return access;
}
