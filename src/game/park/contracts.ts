import type {ParkState} from '../core/park-state.ts';
import type {RuntimeState} from '../core/state.ts';
import type {ZooSaveV5} from '../core/zebra-state.ts';
import type {ParkRuntime} from '../persistence/save-v6.ts';
import type {Reason} from './planner.ts';
import {safe,shape} from './catalog.ts';
import {careerLevel} from './progress.ts';
import {profiles} from './profiles.ts';
import {proof,regions} from './journal.ts';
import {fieldGuide,actionText,type Wording} from './field-notes.ts';

export const contracts=['photo','fruit','tour','atlas'] as const;
export type Contract=typeof contracts[number];
export const levels={photo:1,fruit:3,tour:9,atlas:28};
type AwardKey=Exclude<Contract,'fruit'>;
interface Award {key:AwardKey;tick:number;operation:number;command:number}
export interface Passport {pin:Contract|null;awards:Award[]}
export interface Choice {contract:Contract;action:'pin'|'collect';operation:number;command:number}

function inspect(s:RuntimeState){
    const p=s.park,level=careerLevel(s),notes=p?.journal??[];
    const animals=new Map(profiles(s).map(a=>[a.id,a]));
    const groups=regions(notes,animals),moments=proof(notes);
    const sales=p?.market?.first??[],views=p?.train?.trek?.visits??[];
    const list={photo:moments,fruit:sales,tour:views,atlas:groups};
    const ready=(key:Contract)=>level>=levels[key]&&list[key].length===(key==='tour'?2:3);
    const claimed=(key:Contract)=>key==='fruit'?!!p?.market?.claimed:
        !!p?.passport?.awards.some(a=>a.key===key);
    return {animals,level,ready,claimed,list};
}
function evidence(s:RuntimeState){
    const {animals,level,list,ready,claimed}=inspect(s);
    const pin=s.park?.passport?.pin??null;
    const details:Record<Contract,Wording[]>={
        photo:list.photo.map(e=>actionText[e.action]),
        fruit:list.fruit.map(r=>['Tamu #'+r.guest,'Guest #'+r.guest]),
        tour:list.tour.map(v=>fieldGuide[animals.get(v.animal)!.species].kind),
        atlas:list.atlas.map(e=>fieldGuide[animals.get(e.subject)!.species].kind)
    };
    const rows=contracts.map(key=>({key,level:levels[key],unlocked:level>=levels[key],claimed:claimed(key),
        ready:ready(key),target:key==='tour'?2:3,checked:details[key].map(label=>[...label]),
        placed:key!=='fruit'||!!s.park?.layout?.lots.some(l=>l.kind==='fruit')}));
    return {rows,pin,lap:list.tour[0]?.lap??null,
        open:!!s.park&&([...animals.values()].some(a=>a.home)||level>=2||rows.some(row=>row.checked.length))};
}
export const contractView=evidence;
export type ContractView=ReturnType<typeof contractView>;

export function validPassport(core:ZooSaveV5,p:ParkState){
    const pass=p.passport;
    if(!pass&&Object.hasOwn(p,'passport'))return false;
    const newPaint=p.train?.paint===4;
    if(!pass&&!p.train?.trek)return !newPaint;
    if(pass){
        if(!shape(pass,'awards,pin')||!Array.isArray(pass.awards)||pass.awards.length>3||
            pass.pin!==null&&!contracts.includes(pass.pin)||pass.pin===null&&!pass.awards.length)return false;
        const state={...core,park:p};
        const {list,level,ready}=inspect(state);
        if(pass.pin&&level<levels[pass.pin])return false;
        const keys=new Set<Contract>();
        let operation=0,command=0,tick=0;
        for(const reward of pass.awards){
            if(!shape(reward,'command,key,operation,tick')||!['photo','tour','atlas'].includes(reward.key)||
                keys.has(reward.key)||!ready(reward.key)||!safe(reward.tick,tick,core.tick)||
                !safe(reward.command,command+1,core.economy.nextCommand-1)||
                !safe(reward.operation,operation+1,p.nextOperation-1)||
                list[reward.key].some(e=>e.tick>reward.tick||e.command>=reward.command||e.operation>=reward.operation))return false;
            keys.add(reward.key);
            operation=reward.operation;command=reward.command;tick=reward.tick;
        }
        if(newPaint&&!keys.has('tour'))return false;
    }else if(newPaint)return false;
    const history=[...(pass?.awards??[]),...(p.train?.trek?.visits??[]),...(p.journal??[]),
        ...(p.bonds??[]).flatMap(b=>b.visits),
        ...(p.family??[]).map(e=>({tick:e.conceived,command:e.command,operation:e.operation}))];
    history.sort((a,b)=>a.operation-b.operation);
    return history.every((v,i)=>!i||v.command>history[i-1].command&&v.tick>=history[i-1].tick&&v.operation>history[i-1].operation);
}

/** An optional pin changes what is highlighted, never eligibility. The
 * first three customer receipts already own the original canopy reward. */
export function prepareChoice(s:RuntimeState,q:Choice){
    const fail=(reason:Reason)=>({ok:false,reason} as const);
    if(!s.park||s.schemaVersion!==5||!shape(q,'action,command,contract,operation')||
        !contracts.includes(q.contract)||!['collect','pin'].includes(q.action))return fail('invalid');
    if(q.operation!==s.park.nextOperation||q.command!==s.economy.nextCommand||
        !safe(q.operation+1)||!safe(q.command+1))return fail('stale');
    const {level,ready,claimed}=inspect(s),key=q.contract;
    if(level<levels[key])return fail('locked');
    const state=structuredClone(s) as ParkRuntime;
    const p=state.park,pass=p.passport??={pin:null,awards:[]};
    if(q.action==='pin'){
        if(pass.pin===key)pass.pin=null;
        else if(claimed(key))return fail('unchanged');
        else pass.pin=key;
    }else{
        if(claimed(key))return fail('unchanged');
        if(!ready(key))return fail('locked');
        if(key==='fruit'){
            if(!p.market||!p.layout?.lots.some(l=>l.kind==='fruit'))return fail('missing');
            p.market.claimed=true;
        }else pass.awards.push({key,tick:s.tick,operation:q.operation,command:q.command});
        if(pass.pin===key)pass.pin=null;
    }
    if(!pass.pin&&!pass.awards.length)delete p.passport;
    state.economy.nextCommand++;p.nextOperation++;
    return {ok:true,state} as const;
}
