import {admissionProofs} from '../economy/journal.ts';
import {commuting} from './fares.ts';
import type {RuntimeState,Point} from '../core/state.ts';
import type {ZooSaveV5} from '../core/zebra-state.ts';
import type {ParkState} from '../core/park-state.ts';
import {funds,transfer} from './accounts.ts';
import {landReserve} from './land.ts';
import {front,shape,safe,sameCell,type Lot} from './catalog.ts';
import {careerLevel} from './progress.ts';
import {findWay,type Network} from './paths.ts';
import {profiles,roleOf} from './parties.ts';
import type {ParkGuest} from './guests.ts';
import {
    type Branch,type ShopKind,type Rejection,shops,isShop,isBranch,charge,reasons,choices,recipe,
    termsFor,menuWanted,affinity,suitable,ORDER_TICK,HANDOFF_TICK,MAX_STOCK,MOVE_FEE
} from './menu.ts';

export interface Order {
    shop:ShopKind;place:number;item:number;price:number;number:number;
}
export interface Sale extends Order {guest:number;tick:number;post:number}
export interface Counter {
    shop:ShopKind;item:number;value:boolean;auto:boolean;start:number;moves:number;
    stock:number;purchased:number;normal:number;discount:number;
    visits:number;passers:number;misses:Record<Rejection,number>;
}
export interface Market {
    serial:number;chains:Counter[];receipts:Sale[];first:Sale[];claimed:boolean;
}
export const counter=(p:ParkState,k:ShopKind)=>p.market?.chains.find(row=>row.shop===k);
export const sold=(row:Counter)=>row.normal+row.discount;
export const sales=(row:Counter)=>row.normal*charge(row.shop,false)+row.discount*charge(row.shop,true);
export const supplies=(row:Counter)=>row.purchased*termsFor[row.shop].cost;
export const used=(row:Counter)=>sold(row)*termsFor[row.shop].cost;
export const moving=(row:Counter)=>Math.max(0,row.moves-1)*MOVE_FEE;
export const saleStop=(p:ParkState,g:ParkGuest)=>g.order?p.layout?.lots.find((l):l is Branch=>l.id===g.lot&&isBranch(l)):undefined;
export const eligible=(s:RuntimeState,k:ShopKind)=>careerLevel(s)>=termsFor[k].level;
export function syncMarket(s:RuntimeState,restore:Lot[],moved?:Lot){
    for(const lot of restore){
        if(!isBranch(lot))continue;
        const p=s.park!,market:Market=p.market??={serial:0,claimed:false,receipts:[],first:[],chains:[]};
        let row=counter(p,lot.kind);
        if(!row){
            row={shop:lot.kind,item:0,value:false,auto:true,start:s.tick,moves:0,
                stock:0,purchased:0,normal:0,discount:0,visits:0,passers:0,
                misses:{closed:0,satisfied:0,unsuitable:0,wallet:0,cost:0,stock:0,full:0,far:0,cancel:0}};
            market.chains.push(row);
        }
        if(moved?.id===lot.id&&p.slot!=='sandbox')row.moves++;
    }
}
export function purchase(s:RuntimeState,row:Counter,units:number,manual:boolean){
    const amount=units*termsFor[row.shop].cost;
    if(!safe(units,1,MAX_STOCK-row.stock)||s.currency-amount<landReserve(s))return false;
    if(!transfer(s,'inventory',amount,row.purchased+1,manual))return false;
    row.purchased+=units;row.stock+=units;
    return true;
}
function available(s:RuntimeState,row:Counter,count:number):Rejection|null{
    if(row.stock>count)return null;
    if(!row.auto)return 'stock';
    if(s.currency-landReserve(s)<termsFor[row.shop].cost*(count+1-row.stock))return 'cost';
    return null;
}
export function assess(s:RuntimeState,g:ParkGuest,l:Branch,row:Counter,distance:number):Rejection|null{
    if(l.closed)return 'closed';
    if(distance>26)return 'far';
    if(!menuWanted(g.needs,l.kind,row.item))return 'satisfied';
    if(!suitable(roleOf(g),l.kind,row.item))return 'unsuitable';
    if(g.wallet<charge(l.kind,row.value))return 'wallet';
    const others=s.park?.flow?.guests??[];
    if(others.filter(o=>o.lot===l.id).length>=termsFor[l.kind].places)return 'full';
    return available(s,row,others.filter(o=>o.order?.shop===l.kind&&!o.order.number&&o.serial!==g.serial).length);
}
function distanceTo(path:Point[],p:Point){
    return path.reduce((d,c)=>Math.min(d,Math.abs(p.x-c.x)+Math.abs(p.z-c.z)),Infinity);
}
/** One purchase opportunity per completed observation. Compare each
 * branch to this guest's actual return corridor, including detours. */
export function offerOrder(s:RuntimeState,g:ParkGuest,nav:Network){
    const p=s.park;
    if(!p?.market||!p.layout||g.order)return;
    const returning=findWay(nav,g.at,nav.gate);
    const options=p.layout.lots.filter(isBranch).map(l=>{
        const row=counter(p,l.kind)!,target=front(l);
        const route=findWay(nav,g.at,target);
        const distance=route.length?Math.max(0,route.length-returning.length)+distanceTo(returning,target):Infinity;
        const need=g.needs[recipe(l.kind,row.item).need];
        return {l,row,distance,score:need+distance*2-affinity(roleOf(g),l.kind)};
    }).sort((a,b)=>a.score-b.score||a.l.id-b.l.id);
    for(const {l,row,distance} of options){
        const why=assess(s,g,l,row,distance);
        row.visits++;
        if(why){row.misses[why]++;continue}
        g.order={shop:l.kind,place:l.id,item:row.item,price:charge(l.kind,row.value),number:0};
        return l;
    }
}
/** All decisions up to the counter can be cancelled with no debit. */
export function cancelOrder(p:ParkState,v:ParkGuest,why:Rejection='cancel'){
    if(!v.order||v.order.number)return;
    counter(p,v.order.shop)!.misses[why]++;
    delete v.order;
}
function remember(p:ParkState,r:Sale){
    const m=p.market!;
    m.receipts.push(r);
    if(r.shop==='fruit'&&m.first.length<3&&!m.first.some(x=>x.guest===r.guest))m.first.push({...r});
    // Protect active payments even if a very long journey outlives recent history.
    if(m.receipts.length>160){
        const active=new Set(p.flow?.guests.flatMap(g=>g.order?.number?[g.order.number]:[]));
        const removable=m.receipts.findIndex(x=>!active.has(x.number));
        if(removable>=0)m.receipts.splice(removable,1);
    }
}
export function checkout(s:RuntimeState,v:ParkGuest,l:Branch):Rejection|null{
    const p=s.park!,m=p.market!,o=v.order;
    if(!o||o.place!==l.id||o.shop!==l.kind||v.phase!=='serve'||v.elapsed<ORDER_TICK||!sameCell(v.at,front(l)))return 'cancel';
    if(o.number)return null;
    if(l.closed||!s.visitorFlow.open)return 'closed';
    if(m.receipts.some(r=>r.guest===v.serial)||m.first.some(r=>r.guest===v.serial))return 'cancel';
    const row=counter(p,l.kind)!;
    if(!menuWanted(v.needs,o.shop,o.item))return 'satisfied';
    if(v.wallet<o.price)return 'wallet';
    const reason=available(s,row,0);
    if(reason)return reason;
    const serial=m.serial+1;
    if(!safe(serial,1)||!safe(s.currency+o.price))return 'cost';
    if(!safe((p.accounts?.serial??0)+(!row.stock?2:1),1)||!safe(funds(p).sales+o.price))return 'cost';
    if(!row.stock&&!purchase(s,row,1,false))return 'cost';
    if(!transfer(s,'sales',o.price,serial,false,v.serial))return 'cost';
    row.stock--;
    if(o.price===charge(o.shop,false))row.normal++;else row.discount++;
    m.serial=serial;o.number=serial;v.wallet-=o.price;
    remember(p,{...o,guest:v.serial,tick:s.tick,post:p.accounts!.serial});
    return null;
}
export function serveOrder(s:RuntimeState,v:ParkGuest,l:Branch){
    const order=v.order!;
    if(++v.elapsed===ORDER_TICK||(l.closed||!s.visitorFlow.open)&&!order.number){
        const why=checkout(s,v,l);
        if(why){cancelOrder(s.park!,v,why);return 'cancel'}
    }
    if(v.elapsed===HANDOFF_TICK&&order.number){
        const {need,points}=recipe(order.shop,order.item);
        const gain=Math.min(100-v.needs[need],points);
        v.needs[need]+=gain;
        v.score=Math.min(100,v.score+gain);
    }
    return v.elapsed>=termsFor[l.kind].duration?'done':'busy';
}

/** Record one footfall per visitor and product family, not per tick.
 * Trail samples are past activity. The park may have changed since. */
export function footfall(p:ParkState,v:ParkGuest){
    if(!p.flow)return;
    const trail=p.flow.trail??=[];
    trail.push({...v.at});
    if(trail.length>128)trail.shift();
    if(!p.market)return;
    for(const l of p.layout?.lots??[]){
        if(!isBranch(l)||v.passed?.includes(l.kind)||!sameCell(v.at,front(l)))continue;
        counter(p,l.kind)!.passers++;
        (v.passed??=[]).push(l.kind);
    }
}

function validChoice(o:Order){
    return isShop(o.shop)&&safe(o.place,1)&&safe(o.item,0,choices(o.shop)-1)&&
        (o.price===charge(o.shop,true)||o.price===charge(o.shop,false))&&safe(o.number);
}
export function validOrder(s:ZooSaveV5,p:ParkState,v:ParkGuest){
    const order=v.order;
    if(v.passed!==undefined){
        if(!Array.isArray(v.passed)||v.passed.length>shops.length||new Set(v.passed).size!==v.passed.length||
            !v.passed.every(k=>isShop(k)&&p.market?.chains.some(r=>r.shop===k&&r.passers)))return false;
    }
    if(!order)return !Object.hasOwn(v,'order');
    if(!p.market||!shape(order,'item,number,place,price,shop')||!validChoice(order)||!suitable(roleOf(v),order.shop,order.item))return false;
    const leaving=v.phase==='home'||v.phase==='meet'||commuting(v);
    if(!leaving&&(order.place!==v.lot||saleStop(p,v)?.kind!==order.shop||!['walk','line','serve'].includes(v.phase)))return false;
    if(!order.number)return !leaving&&(v.phase!=='serve'||v.elapsed<ORDER_TICK);
    const row=p.market.receipts.find(r=>r.number===order.number);
    if(!row||row.place!==order.place||row.shop!==order.shop||row.item!==order.item||row.price!==order.price||
        row.guest!==v.serial||row.tick<v.paid||v.wallet+row.price+(v.trip?.price??0)!==profiles[roleOf(v)].budget)return false;
    return leaving?s.tick-row.tick>=termsFor[row.shop].duration-ORDER_TICK:
        v.phase==='serve'&&s.tick-row.tick===v.elapsed-ORDER_TICK;
}
export function validMarket(s:ZooSaveV5,p:ParkState){
    const m=p.market,book=funds(p),sites=p.layout?.lots.filter(isBranch)??[];
    if(!m)return !Object.hasOwn(p,'market')&&!sites.length&&!book.sales&&!book.inventory&&!book.moving;
    if(!p.accounts&&p.slot!=='sandbox'||!p.layout||p.flow&&!Array.isArray(p.flow.guests))return false;
    if(!shape(m,'chains,claimed,first,receipts,serial')||!safe(m.serial,0,p.flow?.entered??0)||typeof m.claimed!=='boolean'||
        !Array.isArray(m.chains)||!m.chains.length||m.chains.length>shops.length||
        !Array.isArray(m.first)||m.first.length>3||!Array.isArray(m.receipts)||m.receipts.length!==Math.min(160,m.serial))return false;
    const kinds=new Set<ShopKind>();
    let income=0,goods=0,fees=0,count=0;
    for(const row of m.chains){
        const keys=row?.shop==='fruit'&&row.misses&&!Object.hasOwn(row.misses,'unsuitable')?
            reasons.filter(k=>k!=='unsuitable'):reasons;
        if(!shape(row,'auto,discount,item,misses,moves,normal,passers,purchased,shop,start,stock,value,visits')||
            !isShop(row.shop)||!eligible(s,row.shop)||kinds.has(row.shop)||!safe(row.item,0,choices(row.shop)-1)||
            typeof row.value!=='boolean'||typeof row.auto!=='boolean'||!safe(row.start,0,s.tick)||
            !safe(row.normal)||!safe(row.discount)||!safe(row.moves,0,p.nextOperation-1)||!safe(row.purchased)||
            !safe(row.stock,0,MAX_STOCK)||row.purchased!==sold(row)+row.stock||!safe(row.visits)||
            !safe(row.passers,0,p.flow?.entered??0)||!shape(row.misses,[...keys].sort().join(','))||
            !keys.every(k=>safe(row.misses[k])))return false;
        const pending=p.flow?.guests.filter(g=>g?.order?.shop===row.shop&&g.order.number===0).length??0;
        if(row.visits!==sold(row)+pending+keys.reduce((n,k)=>n+row.misses[k],0))return false;
        income+=sales(row);goods+=supplies(row);fees+=moving(row);count+=sold(row);kinds.add(row.shop);
    }
    if(income!==book.sales||goods!==book.inventory||fees!==book.moving||count!==m.serial||
       sites.some(l=>!kinds.has(l.kind)))return false;
    const fruit=counter(p,'fruit');
    if(m.first.length!==Math.min(3,fruit?sold(fruit):0)||m.claimed&&m.first.length!==3)return false;
    const admitted=new Map(admissionProofs(s).map(a=>[a.visitorId,a.tick]));
    function validSale(r:Sale){
        if(!shape(r,'guest,item,number,place,post,price,shop,tick')||!validChoice(r)||!r.number||
            !kinds.has(r.shop)||!safe(r.number,1,count)||!safe(r.guest,1,s.visitorFlow.nextSerial-1)||
            !safe(r.tick,counter(p,r.shop)!.start,s.tick)||!safe(r.post,1,(p.accounts?.serial??0))||
            !safe(r.place,1,(p.layout?.next??1)-1))return false;
        const arrived=admitted.get('arrival-'+r.guest);
        if(arrived===undefined?r.guest>s.economy.checkpoint.visitorThrough:arrived>=r.tick)return false;
        const receipt=s.ledger.find(e=>e.id==='park-flow-'+r.post);
        return receipt?receipt.tick===r.tick&&receipt.relatedId==='park-sales-'+r.number+'-'+r.guest&&
            receipt.amount===r.price&&receipt.operationId===receipt.id:
            r.tick<=s.economy.checkpoint.lastTick&&r.post<=(p.accounts?.serial??0)-s.ledger.filter(e=>e.id.startsWith('park-flow-')).length;
    }
    for(const rows of [m.first,m.receipts]){
        const seen=new Set<number>();
        for(let i=0;i<rows.length;i++){
            const r=rows[i],prev=rows[i-1];
            if(!validSale(r)||seen.has(r.guest)||prev&&(prev.number>=r.number||prev.tick>r.tick||prev.post>=r.post))return false;
            seen.add(r.guest);
        }
    }
    if(m.serial&&m.receipts.at(-1)?.number!==m.serial)return false;
    // A receipt may never claim a more expensive product than its chain
    // recorded. Before trimming the window the counts must be exact.
    for(const row of m.chains){
        const assigned=m.receipts.filter(r=>r.shop===row.shop);
        const regular=assigned.filter(r=>r.price===termsFor[row.shop].price).length;
        if(regular>row.normal||assigned.length-regular>row.discount)return false;
    }
    const fruitSales=m.receipts.filter(r=>r.shop==='fruit');
    if(m.serial<=160&&m.first.some((r,i)=>fruitSales[i]?.number!==r.number))return false;
    return m.first.every(r=>{
        const linked=m.receipts.find(a=>a.number===r.number);
        return r.shop==='fruit'&&(linked?linked.guest===r.guest&&linked.item===r.item&&linked.price===r.price&&
            linked.post===r.post&&linked.place===r.place&&linked.tick===r.tick:m.serial>160);
    });
}
