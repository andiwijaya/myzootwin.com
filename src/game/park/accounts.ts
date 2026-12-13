import type {RuntimeState} from '../core/state.ts';
import type {ParkState} from '../core/park-state.ts';
import type {ZooSaveV5} from '../core/zebra-state.ts';
import {safe,shape} from './catalog.ts';

// The unchanged historical ledger records positive external transfers in
// 'starter' and negative service transfers in 'supplies'. V6 labels these
// entries explicitly, so neither a resale nor operating revenue is a grant.
const signs={construction:-1,resale:1,sales:1,inventory:-1,moving:-1,refills:-1,wages:-1,training:-1,fares:1,railcost:-1,ridecost:-1} as const;
export type Account=keyof typeof signs;
export type Amounts=Record<Account,number>;
const categories=Object.keys(signs) as Account[];
export interface ParkAccounts {serial:number;amounts:Amounts}
export const emptyAmounts=():Amounts=>({construction:0,resale:0,sales:0,inventory:0,moving:0,refills:0,wages:0,training:0,fares:0,railcost:0,ridecost:0});
export function funds(park?:ParkState){
    const a=park?.accounts?.amounts;
    return a?.ridecost!==undefined?a:{...emptyAmounts(),...a};
}
const journalId=(n:number)=>'park-flow-'+n;

/** Post only to a private candidate. Automatic entries use their own sequence
 * so a visitor payment need not invalidate a player's editor command. */
export function transfer(s:RuntimeState,code:Account,amount:number,ref:number,manual=true,guest?:number){
    if(code==='sales'||code==='fares'?!safe(guest,1)||manual:guest!==undefined)return false;
    if(!s.park||!safe(amount,1)||!safe(ref,1)||!Object.hasOwn(signs,code))return false;
    const book={serial:s.park.accounts?.serial??0,amounts:funds(s.park)};
    const number=book.serial+1,signed=signs[code]*amount,next=s.currency+signed;
    if(!safe(number,1)||!safe(next)||!safe(book.amounts[code]+amount))return false;
    const id=journalId(number),operationId=manual?'cmd-'+s.economy.nextCommand:id;
    if(s.ledger.some(e=>e.operationId===operationId||e.id===id))return false;
    s.ledger.push({id,operationId,amount:signed,kind:signed<0?'supplies':'starter',
        balanceAfter:next,tick:s.tick,relatedId:'park-'+code+'-'+ref+(guest?'-'+guest:'')});
    book.amounts[code]+=amount;book.serial=number;
    s.park.accounts=book;s.currency=next;
    return true;
}
export function validAccounts(core:ZooSaveV5,park:ParkState){
    const entries=core.ledger.filter(e=>e.id.startsWith('park-flow-')||e.relatedId?.startsWith('park-')&&!e.relatedId.startsWith('park-land-'));
    const book=park.accounts;
    if(!book)return !Object.hasOwn(park,'accounts')&&!entries.length;
    if(!shape(book,'amounts,serial')||!safe(book.serial,1)||!shape(book.amounts,[...categories].sort().join(','))&&
        !shape(book.amounts,'construction,fares,inventory,moving,railcost,refills,resale,sales,training,wages')&&
        !shape(book.amounts,'construction,inventory,moving,refills,resale,sales,training,wages')&&
        !shape(book.amounts,'construction,inventory,moving,resale,sales'))return false;
    const journal=core.economy.checkpoint;
    let cursor=book.serial-entries.length;
    if(!safe(cursor)||cursor>journal.counts.supplies+journal.counts.starter)return false;
    const active=emptyAmounts();
    for(const e of entries){
        const match=/^park-([a-z]+)-([1-9][0-9]*)(?:-([1-9][0-9]*))?$/.exec(e.relatedId??'');
        if(!match||e.id!==journalId(++cursor)||!Object.hasOwn(signs,match[1])||!safe(Number(match[2]),1))return false;
        const code=match[1] as Account;
        if(e.kind!==(signs[code]<0?'supplies':'starter')||Math.sign(e.amount)!==signs[code])return false;
        if((code==='construction'||code==='resale')&&(!/^cmd-[1-9][0-9]*$/.test(e.operationId)||Number(match[2])>=park.nextOperation))return false;
        if(code==='sales'||code==='fares'?e.operationId!==e.id||!safe(Number(match[3]),1,core.visitorFlow.nextSerial-1):match[3]!==undefined)return false;
        if((code==='wages'||code==='refills')&&e.operationId!==e.id)return false;
        if(code==='training'&&!/^cmd-[1-9][0-9]*$/.test(e.operationId))return false;
        if(code==='moving'&&!/^cmd-[1-9][0-9]*$/.test(e.operationId))return false;
        if((code==='inventory'||code==='railcost'||code==='ridecost')&&e.operationId!==e.id&&!/^cmd-[1-9][0-9]*$/.test(e.operationId))return false;
        active[code]+=Math.abs(e.amount);
    }
    let credit=0,debit=0;
    for(const code of categories){
        const recorded=funds(park)[code];
        if(!safe(recorded,active[code]))return false;
        const previous=recorded-active[code];
        if(signs[code]>0)credit+=previous;
        else debit+=previous;
    }
    const deeds=park.deeds?.reduce((n,d)=>n+(d.command<=journal.commandThrough?d.cost:0),0)??0;
    const folded=book.serial-entries.length;
    return (folded===0)===(credit+debit===0)&&folded<=credit+debit
        &&credit<=journal.totals.starter&&debit+deeds<=-journal.totals.supplies;
}
