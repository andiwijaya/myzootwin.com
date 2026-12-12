import type { Point } from '../core/state.ts';
import type { ZooSave } from '../core/zoo-state.ts';
import type { ZooSaveV5 } from '../core/zebra-state.ts';
import { gateRoutes, starterSites } from '../world/starter-route.ts';
import { prepareSpeciesHabitat } from '../world/species-habitat.ts';
import { preparePath, reconcilePathAccess } from '../world/paths.ts';
import { reconcileJourneys } from '../visitors/navigation.ts';
import { parkRuntime, validateParkRuntime } from '../persistence/save-v6.ts';
import { debit, PRICES } from './spending.ts';
import { hasPurchaseProofRoom, compactFinance } from './journal.ts';
import { MONEY_RULES } from './prices.ts';

export interface StarterQuote {
    type:'aviary-and-route'|'route';
    command:number;
    revision:number;
    serial:number;
    anchor:Point;
    habitatId:string;
    footprint:Point[];
    route:Point[];
    missing:Point[];
    habitatCost:number;
    pathCost:number;
    total:number;
    before:number;
    after:number;
    alternatives:number;
}

export function quoteStarter(s:ZooSave,revision:number,chosen?:Point):StarterQuote|null {
    if(s.schemaVersion!==5||!parkRuntime(s)||s.missions.completedIds.includes('Q01'))return null;
    const home=s.world.habitats.find(h=>h.kind==='macaw-aviary');
    let footprint:Point[],anchor:Point,route:Point[],missing:Point[],alternatives=0;
    if(!home){
        const {sites}=starterSites(s.world);
        const option=chosen?sites.find(site=>site.anchor.x===chosen.x&&site.anchor.z===chosen.z):sites[0];
        if(!option)return null;
        ({anchor,route,missing,cells:footprint}=option);
        alternatives=sites.length-1;
    }else{
        const access=gateRoutes(s.world)(home.cells);
        if(!access||!access.missing.length)return null;
        ({route,missing}=access);
        footprint=home.cells.map(p=>({...p}));
        anchor={...footprint[0]};
    }
    const command=s.economy.nextCommand,serial=s.park.nextOperation;
    const habitatCost=home?0:PRICES.habitat,pathCost=missing.length*PRICES.path,total=habitatCost+pathCost;
    const habitatId=home?.id??'habitat-starter-'+command;
    return {type:home?'route':'aviary-and-route',command,revision,serial,anchor,habitatId,footprint,
        route,missing,habitatCost,pathCost,total,before:s.currency,after:s.currency-total,alternatives};
}

export function alternativeStarter(s:ZooSave,revision:number,quote:StarterQuote) {
    if(s.schemaVersion!==5||quote.type!=='aviary-and-route')return null;
    const {sites}=starterSites(s.world);
    const index=sites.findIndex(p=>p.anchor.x===quote.anchor.x&&p.anchor.z===quote.anchor.z);
    if(index<0||sites.length<2)return null;
    return quoteStarter(s,revision,sites[(index+1)%sites.length].anchor);
}

type Result={ok:false;reason:'stale'|'funds'|'capacity'|'access'}|{ok:true;state:ZooSaveV5};
/** Requote the entire route on a detached copy. Each object keeps its own refundable
 * ledger entry. The caller submits one checkpoint and publishes only its readback. */
export function prepareStarter(s:ZooSave,revision:number,offered:StarterQuote):Result {
    if(s.schemaVersion!==5||!parkRuntime(s)||!offered||!validateParkRuntime(s).ok)return {ok:false,reason:'stale'};
    const q=quoteStarter(s,revision,offered.anchor);
    if(!q||JSON.stringify(q)!==JSON.stringify(offered))return {ok:false,reason:'stale'};
    if(q.after<0)return {ok:false,reason:'funds'};
    const charges=q.missing.length+Number(q.habitatCost>0);
    if(!hasPurchaseProofRoom(s,charges)||!Number.isSafeInteger(q.command+charges)
        ||!Number.isSafeInteger(revision+1)||q.serial>=Number.MAX_SAFE_INTEGER-1)return {ok:false,reason:'capacity'};
    const next=structuredClone(s);
    const pay=(amount:number,id:string)=>{
        if(debit(next,amount,'build','starter-'+q.serial,id))return false;
        next.economy.nextCommand++;
        return true;
    };
    if(q.habitatCost){
        const prepared=prepareSpeciesHabitat(next.world,q.anchor,q.habitatId,'macaw-aviary');
        if(!prepared.ok||prepared.duplicate)return {ok:false,reason:'access'};
        next.world=prepared.world;
        if(!pay(q.habitatCost,q.habitatId))return {ok:false,reason:'capacity'};
    }
    for(const p of q.missing){
        const prepared=preparePath(next.world,p);
        if(!prepared.ok||prepared.duplicate)return {ok:false,reason:'access'};
        next.world=prepared.world;
        if(!pay(PRICES.path,'path-'+p.x+'-'+p.z))return {ok:false,reason:'capacity'};
    }
    const linked=reconcilePathAccess(next.world);
    if(!linked.topology.habitats.some(h=>h.habitatId===q.habitatId&&h.connected))return {ok:false,reason:'access'};
    next.world=linked.world;
    next.park.nextOperation++;
    if(next.ledger.length>=MONEY_RULES.journalEntries)compactFinance(next,[]);
    const checked=validateParkRuntime(reconcileJourneys(next));
    if(!checked.ok||checked.value.currency!==q.after)return {ok:false,reason:'stale'};
    return {ok:true,state:checked.value};
}
