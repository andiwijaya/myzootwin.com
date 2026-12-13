import type { HabitatKind } from '../game/core/species.ts';

export type Supply = {
    id:string;
    kind:string;
    revision:number;
    stock:number;
    capacity:number;
    refillPrice:number;
    portions?: readonly number[];
};
export type Refill=Supply & {home:HabitatKind; command:number; action:'refill'};
export type Objective={id:string; command:number; home:HabitatKind; action:'claim'|'guide'; coins:number};
export type Choice=Refill|Objective;

export function urgent(s:Supply){
    return !s.stock || Boolean(s.portions?.includes(0)) || s.stock*4<=s.capacity;
}
export function supplyType(s:Supply){
    if(s.kind.endsWith('water'))return 'water';
    if(s.kind.endsWith('pond'))return 'pond';
    if(s.kind.endsWith('scent'))return 'scent';
    if(s.kind.endsWith('enrichment')||s.kind.endsWith('toy'))return 'enrichment';
    return 'food';
}
function rank(v:Choice){
    if(v.action!=='refill')return v.action==='claim'?2:4;
    return v.stock===0?0:urgent(v)?1:3;
}
function compare(a:Choice,b:Choice) {
    const diff=rank(a)-rank(b);
    if(diff)return diff;
    if(a.action==='refill'&&b.action==='refill'){
        const order={water:0,food:1,pond:2,scent:3,enrichment:4};
        return a.stock*b.capacity-b.stock*a.capacity||order[supplyType(a)]-order[supplyType(b)]||
            a.id.localeCompare(b.id,'en');
    }
    return 0;
}
/** A focused habitat never offers spending in a different habitat. */
export function priority(choices:readonly Choice[],scope:HabitatKind|null):Choice|null{
    let best:Choice|null=null;
    for(const item of choices){
        if(scope&&scope!==item.home)continue;
        if(item.action==='refill'&&(!item.refillPrice||item.stock>=item.capacity))continue;
        if(!best||compare(item,best)<0)best=item;
    }
    return best;
}
export function lockReason(action:Choice,paused:boolean,busy:boolean,balance:number){
    if(action.action==='guide')return null;
    if(paused)return 'paused';
    if(busy)return 'wait';
    if(action.action==='refill'&&balance<action.refillPrice)return 'funds';
    return null;
}
