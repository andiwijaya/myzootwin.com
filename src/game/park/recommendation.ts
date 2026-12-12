import type {RuntimeState,Point} from '../core/state.ts';
import {economyView} from '../economy/spending.ts';
import {catalog,footprint,front,tag} from './catalog.ts';
import {inLand,parcelAt} from './land.ts';
import {counter,eligible,moving,sales,sold,supplies,used} from './market.ts';
import {charge,termsFor,MOVE_FEE,type ShopKind} from './menu.ts';
import {brush,plan} from './planner.ts';
import {network} from './paths.ts';
import {careerLevel} from './progress.ts';

/** Rank by observed traffic around the door, with the shortest walk
 * from the gate breaking ties. Every suggestion is an editable quote. */
export function recommend(s:RuntimeState,k:ShopKind,parcel:number){
    const p=s.park;
    if(!p||!eligible(s,k)||!p.parcels.includes(parcel))return null;
    const nav=network(s),trail=p.flow?.trail??[],lots=p.layout?.lots??[];
    const occupied=new Set(lots.flatMap(l=>footprint(l).map(tag)));
    function steps(a:Point,b:Point){return Math.abs(a.x-b.x)+Math.abs(a.z-b.z)}
    const list=[];
    for(const key of nav.parent.keys()){
        const pt=nav.paths.get(key)!;
        if(parcelAt(pt)!==parcel)continue;
        const hits=trail.filter(t=>steps(pt,t)<=3).length;
        const distance=steps(pt,nav.gate);
        for(let turn=0;turn<4;turn++){
            const delta=front({kind:k,id:1,turn,x:0,z:0});
            const anchor={x:pt.x-delta.x,z:pt.z-delta.z};
            if(parcelAt(anchor)!==parcel)continue;
            const lot={...anchor,kind:k,turn,id:1};
            if(footprint(lot).some(c=>!inLand(p,c)||!parcelAt(c)||occupied.has(tag(c))))continue;
            list.push({draft:brush(k,anchor,turn),hits,distance,samples:trail.length});
        }
    }
    list.sort((a,b)=>b.hits-a.hits||a.distance-b.distance);
    return list.find(it=>!plan(s,it.draft).reason)??null;
}
export function marketView(s:RuntimeState,kind:ShopKind){
    const p=s.park,m=p?.market,row=p&&counter(p,kind);
    const permitted=eligible(s,kind),level=careerLevel(s);
    const branches=p?.layout?.lots.filter(l=>l.kind===kind)??[];
    const basic={level,permitted,kind,command:s.economy.nextCommand,operation:p?.nextOperation??0,
        move:row?.moves?MOVE_FEE:0,open:branches.filter(l=>!l.closed).length,branches:branches.length,
        guests:m?.first.map(r=>r.guest)??[],claimed:!!m?.claimed};
    if(!row)return {...basic,stats:null};
    const buyers=sold(row),income=sales(row),materials=used(row),purchases=supplies(row),fees=moving(row);
    const earnings=income-materials-fees,capital=catalog[kind].price*branches.length;
    const forecast=earnings>0?Math.ceil(capital*(s.tick-row.start)/earnings/600):null;
    const unit=charge(kind,row.value),margin=unit-termsFor[kind].cost;
    const remaining=margin>0?Math.max(0,Math.ceil((capital-earnings)/margin)):null;
    const rate=row.visits?Math.round(buyers*100/row.visits):0;
    const tickets=economyView(s);
    const recent=m?.receipts.filter(r=>r.shop===kind).slice(-3).map(r=>({...r}))??[];
    return {...basic,stats:{...structuredClone(row),buyers,income,materials,purchases,fees,earnings,
        capital,unit,margin,remaining,forecast,rate,recent,tickets}};
}
export type MarketView=ReturnType<typeof marketView>;
export type Suggested=ReturnType<typeof recommend>;
