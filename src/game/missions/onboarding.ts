import type {Point,ZooSaveV1} from '../core/state.ts';
import {analyzePaths} from '../world/paths.ts';
import {gateRoutes,starterSites} from '../world/starter-route.ts';
import {PRICES} from '../economy/prices.ts';
import {MISSION_RULES} from './engine.ts';
export type GuideCommand='preview'|'confirm'|'cancel'|'focus';
export interface FirstMissionGuide {stage:'habitat'|'path'|'claim'|'done'|'blocked';kind:'habitat'|'path'|null;target:Point|null;remaining:number;cost:number;coins:number;affordable:boolean;reward:number;habitat:boolean;connected:boolean;reason:'none'|'space'|'access';}
/** Read-only suggestions. Every construction still uses the normal preview and atomic paid command. */
export function firstMissionGuide(s:ZooSaveV1):FirstMissionGuide{
 const topology=analyzePaths(s.world),habitat=s.world.habitats.length>0,connected=topology.habitats.some(h=>h.connected),reward=MISSION_RULES.Q01.coins;
 let stage:FirstMissionGuide['stage']='habitat',kind:FirstMissionGuide['kind']='habitat',target:Point|null=null,remaining=0,cost:number=PRICES.habitat,reason:FirstMissionGuide['reason']='none';
 if(s.missions.completedIds.includes('Q01')){stage='done';kind=null;cost=0;const h=s.world.habitats[0];target=h?{x:h.cells.reduce((n,p)=>n+p.x,0)/h.cells.length,z:h.cells.reduce((n,p)=>n+p.z,0)/h.cells.length}:null;}
 else if(connected){stage='claim';kind=null;cost=0;}
 else if(!habitat){
   const plan=starterSites(s.world);
   target=plan.sites[0]?.anchor??null;
   if(!target){stage='blocked';kind=null;cost=0;reason=plan.buildable?'access':'space';}
 }
 else{
   stage='path';kind='path';cost=PRICES.path;
   const route=gateRoutes(s.world)(s.world.habitats[0].cells);
   remaining=route?.missing.length??0;
   target=route?.missing[0]??null;
   if(!target){stage='blocked';kind=null;cost=0;reason='access';}
 }
 return{stage,kind,target:target?{...target}:null,remaining,cost,coins:s.currency,affordable:s.currency>=cost,reward,habitat,connected,reason};
}
