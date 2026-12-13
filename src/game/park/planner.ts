import {providedGrounds} from '../core/park-state.ts';
import {syncWildlife,wildLocked,wildLimits} from './wildlife.ts';
import {collections,isReward} from './collections.ts';
import {careerLevel} from './progress.ts';
import {rideEdit,syncFair,venue,returnDoor} from './ride-layout.ts';
import {railLine} from './train.ts';
import {counter,eligible,syncMarket} from './market.ts';
import {isBranch,MOVE_FEE,type Branch} from './menu.ts';
import type {Point,RuntimeState} from '../core/state.ts';
import type {ZooSaveV5} from '../core/zebra-state.ts';
import type {ParkState} from '../core/park-state.ts';
import type {ParkRuntime} from '../persistence/save-v6.ts';
import {
    blankLayout,footprint,front,catalog,price,shape,validLot,isKind,safe,sameCell,SWEEP_LIMIT,LOT_LIMIT,
    type Layout,type Patch,type Lot,type Kind
} from './catalog.ts';
import { landEnabled,landReserve,parcelAt,inLand } from './land.ts';
import { invalidTerrain,reserved,type Block } from './paths.ts';
import { funds,transfer } from './accounts.ts';

export const tools=['place','sweep','move','rotate','copy','remove','hours','undo'] as const;
export type Tool=typeof tools[number];
export interface Draft extends Point {tool:Tool;kind:Kind;source:number;turn:number;toX:number;toZ:number}
export interface Quote {draft:Draft;command:number;operation:number;price:number}
export type Reason=Block|'invalid'|'stale'|'limit'|'locked'|'missing'|'unchanged'|'funds'|'undo'|'familyHome'|'oneHabitat'|'serviceDue'|'paused'|'storage';
export type Plan={ghost:Lot[];price:number;reason:Reason|null;quote:Quote|null};
export function brush(kind:Kind,p:Point,turn=0):Draft{
    return {tool:'place',kind,source:0,turn,x:p.x,z:p.z,toX:p.x,toZ:p.z};
}
export const lotAt=(lots:Lot[],p:Point)=>{
    const at=lots.filter(l=>footprint(l).some(c=>sameCell(c,p)));
    return at.find(l=>l.kind!=='river')??at[0];
};
export const patchLots=(layout:Layout,patch:Patch)=>{
    const remove=new Set(patch.remove);
    return [...layout.lots.filter(o=>!remove.has(o.id)),...patch.restore].sort((a,b)=>a.id-b.id);
};
/** One undo can reverse a purchase batch, restore one removed lot or return
 * one moved lot to its original cells. It cannot mint additional IDs. */
function validUndo(park:ParkState,layout:Layout,p:Patch){
    if(!shape(p,'remove,restore')||!Array.isArray(p.remove)||p.remove.length>SWEEP_LIMIT||
        !Array.isArray(p.restore)||p.restore.length>1)return false;
    const removed=layout.lots.filter(l=>p.remove.includes(l.id));
    if(removed.length!==p.remove.length||removed.some((l,i)=>l.id!==p.remove[i]))return false;
    const old=p.restore[0];
    if(!p.restore.length)return removed.length>0&&removed.every((l,i)=>
        l.id===layout.next-removed.length+i&&l.kind===removed[0].kind&&l.turn===removed[0].turn);
    if(!validLot(old,layout.next)||footprint(old).some(c=>!inLand(park,c)))return false;
    if(!removed.length)return layout.lots.length<LOT_LIMIT&&!layout.lots.some(l=>l.id===old.id);
    return removed.length===1&&removed[0].id===old.id&&removed[0].kind===old.kind;
}
const lockedReward=(s:RuntimeState,l:Lot)=>wildLocked(s,l)||isReward(l.kind)&&careerLevel(s)<collections[l.kind].level;
export function validLayout(core:ZooSaveV5,park:ParkState){
    const layout=park.layout,account=funds(park);
    const free=providedGrounds(park.slot);
    if(!layout)return !free&&!Object.hasOwn(park,'layout')&&account.construction===0&&account.resale===0;
    if(!shape(layout,'lots,next,undo')||!safe(layout.next,2)||!Array.isArray(layout.lots)||layout.lots.length>LOT_LIMIT||
        !free&&(!park.deeds?.length||!core.missions.rewards.some(r=>r.missionId==='Q01')))return false;
    let previous=0;
    for(const lot of layout.lots){
        if(!validLot(lot,layout.next)||lot.id<=previous||lockedReward(core,lot))return false;
        previous=lot.id;
    }
    const balanced=free?account.construction===0&&account.resale===0&&account.moving===0:
        account.construction-account.resale===price(layout.lots)+(railLine(park.train)?.cost??0)&&account.construction>0;
    return balanced&&
        (layout.undo===null||validUndo(park,layout,layout.undo)&&!layout.undo.restore.some(l=>lockedReward(core,l)))&&!invalidTerrain({...core,park},layout.lots);
}
export function validDraft(d:Draft){
    return shape(d,'kind,source,toX,toZ,tool,turn,x,z')&&tools.includes(d.tool)&&isKind(d.kind)
        &&safe(d.source)&&safe(d.turn,0,3)&&[d.x,d.z,d.toX,d.toZ].every(Number.isSafeInteger);
}
/** Axis-aligned strokes have an explicit elbow. Rotate the brush to choose
 * the other elbow. A request over the cap never silently truncates. */
export function stroke(d:Draft):Point[]{
    if(d.tool!=='sweep')return [{x:d.x,z:d.z}];
    const n=Math.abs(d.x-d.toX)+Math.abs(d.z-d.toZ)+1;
    if(n>SWEEP_LIMIT)return [];
    const cells:Point[]=[{x:d.x,z:d.z}];
    let {x,z}=d;
    while(x!==d.toX||z!==d.toZ){
        if(x!==d.toX&&(d.turn%2===0||z===d.toZ))x+=Math.sign(d.toX-x);
        else z+=Math.sign(d.toZ-z);
        cells.push({x,z});
    }
    return cells;
}
type Change={layout:Layout;ghost:Lot[];price:number;moved?:Branch};
type Failure={reason:Reason;ghost?:Lot[];price?:number};
function change(s:RuntimeState,d:Draft):Change|Failure{
    if(!validDraft(d))return {reason:'invalid'};
    if(!s.park||s.park.parcels.length<2||!landEnabled(s))return {reason:'locked'};
    const layout=s.park.layout??blankLayout(),source=layout.lots.find(it=>it.id===d.source);
    let remove:number[]=[],restore:Lot[]=[],next=layout.next;
    if(d.tool==='undo'){
        if(!layout.undo)return {reason:'undo'};
        ({remove,restore}=layout.undo);
    }else if(d.tool==='place'||d.tool==='sweep'){
        if(d.source!==0)return {reason:'invalid'};
        const points=stroke(d);
        if(!points.length)return {reason:'limit'};
        restore=points.map(p=>({...p,turn:d.turn,id:next++,kind:d.kind}));
    }else{
        if(!source||source.kind!==d.kind)return {reason:'missing'};
        if(d.tool!=='copy')remove=[source.id];
        if(d.tool==='hours'){
            if(source.kind==='nursery'||catalog[source.kind].family!=='facility')return {reason:'invalid'};
            const updated={...source};
            if(source.closed)delete updated.closed;
            else updated.closed=true;
            restore=[updated];
        }
        if(d.tool==='rotate')restore=[{...source,turn:(source.turn+1)%4}];
        if(d.tool==='copy'||d.tool==='move'){
            if(d.tool==='move'&&sameCell(d,source)&&d.turn===source.turn)return {reason:'unchanged'};
            restore=[{...source,x:d.x,z:d.z,turn:d.turn,id:d.tool==='copy'?next++:source.id}];
        }
    }
    const taken=layout.lots.filter(it=>remove.includes(it.id));
    const lots=patchLots(layout,{remove,restore});
    const ghost=restore.length?restore:taken;
    const moved=d.tool==='move'&&source&&isBranch(source)&&!sameCell(d,source)?source:undefined;
    const fee=moved&&counter(s.park,moved.kind)?.moves?MOVE_FEE:0;
    const amount=s.park.slot==='sandbox'?0:price(restore)-price(taken)+fee;
    const failure=(reason:Reason)=>({reason,ghost,price:amount});
    if(restore.some(l=>lockedReward(s,l)))return failure('locked');
    if(wildLimits(lots))return failure('oneHabitat');
    if(restore.some(l=>isBranch(l)&&!eligible(s,l.kind)))return failure('locked');
    if(!safe(next)||lots.length>LOT_LIMIT)return failure('limit');
    if(restore.some(l=>parcelAt(l)<0))return failure('bounds');
    if(s.park.family?.some(r=>!lots.some(l=>l.id===r.lot&&l.kind==='nursery')))return failure('familyHome');
    const restriction=rideEdit(s.park,taken,lots);
    if(restriction)return failure(restriction);
    if(d.tool!=='hours'&&reserved(s,[...taken,...restore]))return failure('busy');
    const reason=invalidTerrain(s,lots);
    if(reason)return failure(reason);
    if(amount>0&&s.currency-amount<landReserve(s))return failure('funds');
    const undo=d.tool==='undo'?null:{remove:restore.map(o=>o.id),restore:taken};
    return {layout:{next,lots,undo},ghost,price:amount,moved};
}
export function plan(s:RuntimeState,draft:Draft):Plan{
    const result=change(s,draft);
    if('reason'in result)return {ghost:structuredClone(result.ghost??[]),price:result.price??0,reason:result.reason,quote:null};
    const {price,ghost}=result;
    const quote={command:s.economy.nextCommand,operation:s.park!.nextOperation,draft:{...draft},price};
    return {price,ghost:structuredClone(ghost),reason:null,quote};
}
export function prepareEdit(s:RuntimeState,q:Quote){
    const fail=(reason:Reason)=>({ok:false,reason} as const);
    if(!s.park||s.schemaVersion!==5||!shape(q,'command,draft,operation,price'))return fail('invalid');
    if(q.command!==s.economy.nextCommand||q.operation!==s.park.nextOperation||!safe(q.command+1)||!safe(q.operation+1))return fail('stale');
    const result=change(s,q.draft);
    if('reason'in result)return fail(result.reason);
    if(result.price!==q.price)return fail('stale');
    const state=structuredClone(s) as ParkRuntime;
    state.park.layout=structuredClone(result.layout);
    syncWildlife(state.park,s.tick);
    syncFair(state.park,result.layout.lots);
    syncMarket(state,result.layout.lots,result.moved);
    if(q.price!==0&&!transfer(state,result.moved?'moving':q.price>0?'construction':'resale',Math.abs(q.price),q.operation))return fail('funds');
    state.economy.nextCommand++;state.park.nextOperation++;
    return {ok:true,state} as const;
}
export function previewCells(items:Lot[]){
    return items.flatMap(l=>[...footprint(l),...(catalog[l.kind].family==='facility'?[front(l),...(venue(l)?[returnDoor(l)]:[])]:[])]);
}
