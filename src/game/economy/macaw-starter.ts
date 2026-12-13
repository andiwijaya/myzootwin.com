import { foodTransaction, foodView } from '../animals/feeding.ts';
import { waterTransaction, waterView } from '../animals/watering.ts';
import { perchTransaction, perchView } from '../animals/resting.ts';
import { reconcileWelfare } from '../animals/welfare.ts';
import { macawRuntimeView, commitMacawRuntimeView } from '../core/runtime-state.ts';
import type { ZooSave } from '../core/zoo-state.ts';
import type { ZooSaveV5 } from '../core/zebra-state.ts';
import { validateParkRuntime, parkRuntime } from '../persistence/save-v6.ts';
import { debit, MONEY_RULES, PRICES } from './spending.ts';
import { compactFinance, hasPurchaseProofRoom } from './journal.ts';

export type CareChoice='essentials'|'food'|'water'|'perch';
export type PurchaseLine={kind:'food'|'water'|'perch';action:'place'|'refill';cost:number;revision:number};
export type CareOffer={
    choice:CareChoice; habitat:string; command:number; serial:number; revision:number;
    lines:PurchaseLine[]; total:number; after:number; blocked:boolean;
};
export function careOffer(s:ZooSave,revision:number,choice:CareChoice):CareOffer|null{
    if(s.schemaVersion!==5||!parkRuntime(s)||!['essentials','food','water','perch'].includes(choice))return null;
    const view=macawRuntimeView(s);
    const home=view.world.habitats[0];
    if(!home)return null;
    const lines:PurchaseLine[]=[];
    let blocked=false;
    const command=s.economy.nextCommand;
    for(const kind of ['food','water','perch'] as const){
        if(choice==='essentials'?kind==='perch':kind!==choice)continue;
        const resource=kind==='food'?foodView(view):kind==='water'?waterView(view):perchView(view);
        let itemRevision=resource.revision;
        if(!resource.exists){
            if(!resource.canPlace)blocked=true;
            itemRevision=command+lines.length;
            lines.push({kind,action:'place',cost:PRICES[kind],revision:0});
        }
        // A starter kit never replaces remaining portions. A separately requested
        // top-up can refill a partially used container at the normal service fee.
        if(kind!=='perch'&&'stock' in resource&&(resource.stock===0||choice===kind&&resource.stock<resource.capacity)){
            lines.push({kind,action:'refill',cost:kind==='food'?PRICES.foodRefill:PRICES.waterRefill,revision:itemRevision});
        }
    }
    const total=lines.reduce((sum,line)=>sum+line.cost,0);
    return {choice,habitat:home.id,command,serial:s.park.nextOperation,revision,lines,total,after:s.currency-total,blocked};
}

type Result={ok:true;state:ZooSaveV5}|{ok:false;reason:'stale'|'busy'|'capacity'|'funds'|'full'};
export function prepareCareOffer(s:ZooSave,revision:number,q:CareOffer):Result{
    if(!q||s.schemaVersion!==5||!parkRuntime(s)||!validateParkRuntime(s).ok)return {ok:false,reason:'stale'};
    const plan=careOffer(s,revision,q.choice);
    if(!plan||JSON.stringify(plan)!==JSON.stringify(q))return {ok:false,reason:'stale'};
    if(!plan.lines.length)return {ok:false,reason:'full'};
    if(plan.blocked)return {ok:false,reason:'busy'};
    if(plan.after<0)return {ok:false,reason:'funds'};
    const buildings=plan.lines.filter(x=>x.action==='place').length;
    if(!Number.isSafeInteger(plan.command+plan.lines.length)||plan.serial>=Number.MAX_SAFE_INTEGER-1||
        !Number.isSafeInteger(revision+1)||!hasPurchaseProofRoom(s,buildings))return {ok:false,reason:'capacity'};
    const next=structuredClone(s);
    for(const line of plan.lines){
        const view=macawRuntimeView(next);
        const n=next.economy.nextCommand;
        const {kind,action,revision:expected}=line;
        const result=kind==='food'?foodTransaction(view,action,expected,n)
            :kind==='water'?waterTransaction(view,action,expected,n)
            :action==='place'?perchTransaction(view,'place',expected,n):'invalid';
        if(result!=='ok')return {ok:false,reason:result==='busy'?'busy':'stale'};
        commitMacawRuntimeView(next,view);
        const installed=next.world.resources.find(r=>r.kind===kind&&r.habitatId===plan.habitat);
        if(!installed)return {ok:false,reason:'stale'};
        if(debit(next,line.cost,action==='place'?'build':'supplies','starter-care-'+n,installed.id)){
            return {ok:false,reason:'capacity'};
        }
        next.economy.nextCommand++;
    }
    next.park.nextOperation++;
    if(next.ledger.length>=MONEY_RULES.journalEntries)compactFinance(next,[]);
    reconcileWelfare(macawRuntimeView(next));
    const checked=validateParkRuntime(next);
    return checked.ok&&checked.value.currency===plan.after?{ok:true,state:checked.value}:{ok:false,reason:'stale'};
}
