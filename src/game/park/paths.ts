import type {Point,RuntimeState} from '../core/state.ts';
import { visitorPaths,visitorCell } from '../visitors/graph.ts';
import { landCell,parcelAt } from './land.ts';
import { catalog,front,footprint,tag,step,sameCell,type Lot } from './catalog.ts';

export type Network={paths:Map<string,Point>;gate:Point;parent:Map<string,string|null>;sites:Map<string,Lot>};
export function joined(gate:Point,from:Point,to:Point){
    // Only the north and south entrances can pass between the gate pillars.
    return from.x===to.x||!sameCell(from,gate)&&!sameCell(to,gate);
}
function tree(gate:Point,paths:Network['paths'],start:Point){
    const parent=new Map<string,string|null>();
    if(!paths.has(tag(start)))return parent;
    parent.set(tag(start),null);
    const queue=[start];
    for(let i=0;i<queue.length;i++){
        const p=queue[i],prev=tag(p);
        for(const d of step){
            const f={x:p.x+d.x,z:p.z+d.z},key=tag(f);
            if(!paths.has(key)||parent.has(key)||!joined(gate,p,f))continue;
            parent.set(key,prev);queue.push(f);
        }
    }
    return parent;
}
export function findWay(net:Network,from:Point,to:Point){
    const parent=sameCell(from,net.gate)?net.parent:tree(net.gate,net.paths,from);
    if(!parent.has(tag(to)))return [];
    const route:Point[]=[];
    for(let k:string|null=tag(to);k!==null;k=parent.get(k)??null)route.push({...net.paths.get(k)!});
    return route.reverse();
}
export function network(s:RuntimeState,lots:Lot[]=s.park?.layout?.lots??[]):Network{
    const paths=visitorPaths(s.world),gate=s.world.gate,sites=new Map<string,Lot>();
    for(const item of lots)for(const p of footprint(item)){
        sites.set(tag(p),item);
        if(catalog[item.kind].family==='path')paths.set(tag(p),p);
    }
    return {paths,gate,sites,parent:tree(gate,paths,gate)};
}
export type Block='bounds'|'unowned'|'entry'|'occupied'|'reserved'|'creek'|'path'|'access'|'service'|'busy';
export function invalidTerrain(s:RuntimeState,lots:Lot[]):Block|null{
    const seen=new Set<string>();
    for(const item of lots){
        const family=catalog[item.kind].family;
        for(const p of footprint(item)){
            const reason=landCell(s,p),key=tag(p);
            if(reason!=='free')return reason;
            if(seen.has(key))return 'occupied';
            seen.add(key);
            // Protect sites required by the five fixed animal missions.
            if(parcelAt(p)===0&&family!=='path')return 'reserved';
        }
    }
    const nav=network(s,lots);
    for(const item of lots){
        const family=catalog[item.kind].family;
        if(family==='path'&&footprint(item).some(p=>!nav.parent.has(tag(p))))return 'access';
        if(family==='facility'&&!nav.parent.has(tag(front(item))))return 'service';
    }
    return null;
}
/** Protect the footprint and the service cell when access changes. */
export function reserved(s:RuntimeState,changes:Lot[]){
    const cells=new Set<string>();
    for(const lot of changes){
        for(const p of footprint(lot))cells.add(tag(p));
        if(catalog[lot.kind].family==='facility')cells.add(tag(front(lot)));
    }
    return s.visitors.some(v=>cells.has(tag(visitorCell(v)))||v.route.slice(v.routeIndex).some(p=>cells.has(tag(p))));
}
