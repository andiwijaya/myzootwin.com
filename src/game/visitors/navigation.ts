import {guardian} from '../park/parties.ts';
import {visitTargetForState,selectVisitTarget} from './graph.ts';
import {admitTicket} from '../economy/tickets.ts';
import {VISITOR_STEP,visitorCell,visitorPaths,visitorRoute} from './graph.ts';
export {visitorCell,visitorPaths,visitorRoute,visitTarget} from './graph.ts';
import {SATISFACTION_RULES,observeHabitat,resetObservation,completeFeedback,interruptedFeedback} from './satisfaction.ts';
import type {Point,Visitor,RuntimeWorld,RuntimeState} from '../core/state.ts';

/** One excursion owns the narrow corridor; two side bays wait FIFO at the entrance.
 * Positions and headings are simulation data. Rendering never advances navigation. */
export const VISIT_RULES=Object.freeze({speed:VISITOR_STEP,turn:.22,viewTicks:SATISFACTION_RULES.observationTicks,maxQueueTicks:6000,maxJourneyTicks:2400,footprint:.16});
const same=(a:Point,b:Point)=>a.x===b.x&&a.z===b.z;
export const ownsCorridor=(v:Visitor)=>v.journey?.startedTick!==null&&v.journey?.startedTick!==undefined;
function setRoute(v:Visitor,route:Point[],phase:Visitor['phase']){v.route=route;v.routeIndex=0;v.phase=phase;}
/** Preserve progress when an unrelated transaction leaves the existing route valid. */
function validRoute(s:RuntimeState,v:Visitor,destination:Point){const paths=visitorPaths(s.world);return v.route.length>0&&same(v.route[v.route.length-1],destination)&&v.route.every((p,i)=>paths.has(p.x+','+p.z)&&(i===0||Math.abs(p.x-v.route[i-1].x)+Math.abs(p.z-v.route[i-1].z)===1));}
function returnHome(s:RuntimeState,v:Visitor){if(v.phase==='leaving'&&validRoute(s,v,s.world.gate))return;const route=visitorRoute(s.world,visitorCell(v),s.world.gate);if(route.length)setRoute(v,route,'leaving');}
/** Run on a cloned transaction before validation, without changing positions or money. */
export function reconcileJourneys<S extends RuntimeState>(s:S):S{
 for(const v of s.visitors){const j=v.journey;if(!j||!ownsCorridor(v)||v.phase==='exiting')continue;
  if(v.phase==='leaving'){returnHome(s,v);continue;}
  const target=visitTargetForState(s,j.habitatId??undefined);
  if(!s.visitorFlow.open||!target||target.habitatId!==j.habitatId){interruptedFeedback(s,v,!s.visitorFlow.open?'closed':s.world.habitats.some(h=>h.id===j.habitatId)?'access-lost':'habitat-removed');returnHome(s,v);continue;}
  const route=visitorRoute(s.world,visitorCell(v),target.cell);if(!route.length){interruptedFeedback(s,v,'access-lost');returnHome(s,v);continue;}
  if(v.phase==='viewing'&&same(visitorCell(v),target.cell))continue;
  if(v.phase==='entering'&&validRoute(s,v,target.cell))continue;
  setRoute(v,route,'entering');j.dwellTicks=0;resetObservation(v);
 }return s;
}
export function visitorRemovalReason(s:RuntimeState,world:RuntimeWorld,cell:Point):'visitor-route'|'visitor-occupied'|'in-use'|null{
 for(const v of s.visitors){if(!v.arrival){if(v.route.some(p=>same(p,cell)))return 'in-use';continue;}
  const p=v.position,r=VISIT_RULES.footprint;
  if(p.x+r>cell.x&&p.x-r<cell.x+1&&p.z+r>cell.z&&p.z-r<cell.z+1)return 'visitor-occupied';
  if(ownsCorridor(v)&&!visitorRoute(world,visitorCell(v),world.gate).length)return 'visitor-route';
 }return null;
}
const center=(p:Point)=>({x:p.x+.5,z:p.z+.5});
function move(v:Visitor,to:Point,guard?:(from:Point,next:Point)=>boolean):boolean{
 const j=v.journey!,dx=to.x-v.position.x,dz=to.z-v.position.z,d=Math.hypot(dx,dz);if(d<1e-9)return true;
 const desired=Math.atan2(dx,dz),delta=Math.atan2(Math.sin(desired-j.heading),Math.cos(desired-j.heading));
 j.heading=Math.atan2(Math.sin(j.heading+Math.max(-VISIT_RULES.turn,Math.min(VISIT_RULES.turn,delta))),Math.cos(j.heading+Math.max(-VISIT_RULES.turn,Math.min(VISIT_RULES.turn,delta))));
 if(Math.abs(delta)>.1)return false;
 const amount=Math.min(d,VISIT_RULES.speed);const next={x:v.position.x+dx/d*amount,z:v.position.z+dz/d*amount};
 if(guard&&!guard(v.position,next))return false;v.position=next;
 if(d<=VISIT_RULES.speed+1e-9){v.position={...to};return true;}return false;
}
export function stepJourneys(s:RuntimeState,allow?:(s:RuntimeState,next:Point)=>boolean):Array<{visitorId:string;habitatId:string}>{
 const viewed:Array<{visitorId:string;habitatId:string}>=[],target=visitTargetForState(s),remove=new Set<string>();
 for(const v of s.visitors){const j=v.journey;if(!j)continue;
  if(v.phase==='queued'){
   j.queuedTicks++;
   if(!s.visitorFlow.open||!target||j.queuedTicks>=VISIT_RULES.maxQueueTicks){interruptedFeedback(s,v,!s.visitorFlow.open?'closed':!target?s.world.habitats.length?'access-lost':'habitat-removed':'time-limit');v.phase='exiting';}
  }
  const ownTarget=j.habitatId&&j.habitatId!==target?.habitatId?visitTargetForState(s,j.habitatId):target;
  if(ownsCorridor(v)&&(v.phase==='entering'||v.phase==='viewing')&&(!s.visitorFlow.open||!ownTarget||ownTarget.habitatId!==j.habitatId||s.tick-j.startedTick!>=VISIT_RULES.maxJourneyTicks)){interruptedFeedback(s,v,!s.visitorFlow.open?'closed':!s.world.habitats.some(h=>h.id===j.habitatId)?'habitat-removed':!ownTarget?'access-lost':'time-limit');returnHome(s,v);}
  if(v.phase==='entering'||v.phase==='leaving'){
   const p=v.route[v.routeIndex];if(!p)continue;
   if(move(v,center(p),v.phase==='entering'?(from,next)=>{const g=s.world.gate,c={x:Math.floor(next.x),z:Math.floor(next.z)};if(Math.floor(from.x)!==g.x||Math.floor(from.z)!==g.z||(c.x===g.x&&c.z===g.z))return true;if(allow&&!allow(s,c))return false;const paid=admitTicket(s,v,from,next);if(paid.ok)return true;if(paid.reason==='capacity'||paid.reason==='balance'){s.visitorFlow.open=false;s.visitorFlow.cooldownTicks=0;interruptedFeedback(s,v,'closed');}else interruptedFeedback(s,v,'access-lost');returnHome(s,v);return false;}:undefined)){if(v.routeIndex<v.route.length-1)v.routeIndex++;else if(v.phase==='entering'){v.phase='viewing';j.dwellTicks=0;resetObservation(v);}else v.phase='exiting';}
  }else if(v.phase==='viewing'){
   const habitat=s.world.habitats.find(h=>h.id===j.habitatId);if(!habitat){interruptedFeedback(s,v,'habitat-removed');returnHome(s,v);continue;}
   const mid=habitat.cells.reduce((p,c)=>({x:p.x+c.x+.5,z:p.z+c.z+.5}),{x:0,z:0}),desired=Math.atan2(mid.x/habitat.cells.length-v.position.x,mid.z/habitat.cells.length-v.position.z),delta=Math.atan2(Math.sin(desired-j.heading),Math.cos(desired-j.heading));
   j.heading=Math.atan2(Math.sin(j.heading+Math.max(-VISIT_RULES.turn,Math.min(VISIT_RULES.turn,delta))),Math.cos(j.heading+Math.max(-VISIT_RULES.turn,Math.min(VISIT_RULES.turn,delta))));
   if(Math.abs(delta)>.1)continue;
   j.dwellTicks++;observeHabitat(s,v);
   if(j.dwellTicks>=VISIT_RULES.viewTicks){if(!j.viewed&&j.habitatId){j.viewed=true;completeFeedback(s,v);s.visitorFlow.viewedTotal++;viewed.push({visitorId:v.id,habitatId:j.habitatId});}returnHome(s,v);}
  }else if(v.phase==='exiting'){
   const x=s.world.gate.x+(ownsCorridor(v)?.5:.19+v.arrival!.slot*.31);
   if(move(v,{x,z:s.world.gate.z+.88}))remove.add(v.id);
  }
 }
 s.visitors=s.visitors.filter(v=>!remove.has(v.id));
 // The center bay must clear first when a connected habitat is added to a full gate.
 if(s.visitorFlow.open&&target&&!s.visitors.some(ownsCorridor)){
  const centerGuest=s.visitors.find(v=>v.arrival?.slot===1&&!v.journey),eligible=s.visitors.filter(v=>v.phase==='queued').sort((a,b)=>a.arrival!.serial-b.arrival!.serial);
  const chosen=centerGuest?undefined:eligible.find(v=>v.arrival!.slot===1)??eligible[0];
  const family=chosen?.arrival&&guardian(s,chosen.arrival.serial);
  const assigned=family&&visitTargetForState(s,family.habitat)|| (chosen?selectVisitTarget(s):null);if(chosen&&assigned){chosen.journey!.habitatId=assigned.habitatId;chosen.journey!.startedTick=s.tick;setRoute(chosen,assigned.route.map(p=>({...p})),'entering');}
 }
 return viewed;
}
