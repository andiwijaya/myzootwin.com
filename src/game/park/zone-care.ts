import {quietWindow} from './night-safari.ts';
import type {RuntimeState} from '../core/state.ts';
import type {ParkRuntime} from '../persistence/save-v6.ts';
import type {Reason} from './planner.ts';
import {animals,isWild,regions,type Wild} from './regions.ts';
import {supply,welfare,costs,CAPACITY,type Exhibit,type Resource} from './wildlife.ts';
import {path} from './zone-route.ts';
import {safe,shape} from './catalog.ts';
import {debit} from '../economy/spending.ts';
import {landReserve} from './land.ts';

type Care='food'|'water'|'play'|'greet';
export interface Provision {
    range:Wild;command:number;operation:number;action:Care;
    price:number;revision:number;
}
type Issue='reserve'|'full'|'wait'|'care'|'closed'|'quiet'|'habitat'|'funds';
const refill=(row:Exhibit,key:Resource)=>row[key].remaining;
function offer(s:RuntimeState,row:Exhibit,action:Care){
    const spec=animals[row.kind],span=4*spec.ticks,material=action==='food'||action==='water';
    const revision=material?refill(row,action):action==='greet'?row.contact:row.toy;
    const quiet=material?0:quietWindow(s.park?.journal,s.tick,row.kind);
    const remaining=quiet||(material||revision<0?0:Math.max(0,revision+span*(action==='greet'?3:1)-row.ticks));
    const cost=material?costs[action]:0;
    const tight=material&&s.currency-cost<landReserve(s);
    // Exactly one free serving if an empty habitat cannot be replenished
    // without consuming the original care reserve. No cash refund.
    const aid=material&&!revision&&tight;
    const price=aid?0:cost;
    const issue:Issue|null=!row.lot?'reserve':material&&revision===CAPACITY?'full':
        quiet?'quiet':remaining?'wait':tight&&!aid?'funds':action==='greet'?(
            spec.zone!=='petting'?'habitat':welfare(row).welfare<80||!row.water.remaining||!row.food.remaining?'care':
                s.park?.layout?.lots.find(l=>l.id===row.lot)?.closed?'closed':null):null;
    return {issue,revision,aid,price,remaining};
}
export function prepareProvision(s:RuntimeState,q:Provision){
    const fail=(reason:Reason)=>({ok:false,reason} as const);
    if(!s.park||s.schemaVersion!==5||!shape(q,'action,command,operation,price,range,revision')||
        !isWild(q.range)||!['food','water','play','greet'].includes(q.action))return fail('invalid');
    if(q.command!==s.economy.nextCommand||q.operation!==s.park.nextOperation||
        !safe(q.command+1)||!safe(q.operation+1))return fail('stale');
    const row=s.park.wildlife?.find(r=>r.kind===q.range);
    if(!row?.lot)return fail('missing');
    const {issue,revision,aid,price}=offer(s,row,q.action);
    if(revision!==q.revision||q.price!==price)return fail('stale');
    if(issue)return fail(issue==='funds'?'funds':issue==='full'?'unchanged':'locked');
    const state=structuredClone(s) as ParkRuntime;
    const copy=state.park.wildlife!.find(r=>r.kind===row.kind)!;
    if(q.action==='food'||q.action==='water'){
        const bin=copy[q.action];
        if(aid){bin.remaining++;bin.aid++}
        else{
            if(debit(state,price,'supplies','','care-zone-'+row.kind.toLowerCase()+'-'+q.action))return fail('funds');
            bin.manual+=CAPACITY-bin.remaining;bin.remaining=CAPACITY;
        }
    }else if(q.action==='play')copy.toy=row.ticks;
    else copy.contact=row.ticks;
    state.economy.nextCommand++;state.park.nextOperation++;
    return {ok:true,state} as const;
}
export function habitatView(s:RuntimeState){
    const p=s.park;
    return (p?.wildlife??[]).map(row=>{
        const k=row.kind,spec=animals[k];
        const choices=(['food','water','play','greet'] as const).map(action=>{
            const result=offer(s,row,action);
            const q:Provision={range:k,command:s.economy.nextCommand,operation:p!.nextOperation,
                action,revision:result.revision,price:result.price};
            return {...result,q};
        });
        const closed=!!p?.layout?.lots.find(l=>l.id===row.lot)?.closed;
        const current=path(k,row.ticks,supply(row,closed));
        const use=p?.flow?.usage.find(v=>v.kind===k);
        return {kind:k,zone:spec.zone,region:regions[spec.zone],lot:row.lot,closed,...welfare(row),
            foodLeft:row.food.remaining,waterLeft:row.water.remaining,choices,
            visits:use?.count??0,benefit:use?.gain??0,action:current.action};
    });
}
export type HabitatView=ReturnType<typeof habitatView>;
