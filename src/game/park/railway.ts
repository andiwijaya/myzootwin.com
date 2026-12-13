import type {Point,RuntimeState} from '../core/state.ts';
import {bridge,catalog,footprint,safe,sameCell,shape,tag,type Lot} from './catalog.ts';
import {landCell,parcelAt} from './land.ts';

export type Span=0|1|-1;
export interface Corner extends Point {span:Span}
export interface Route {nodes:Corner[];third:boolean}
export interface Sample extends Point {y:number;angle:number;grade:number;block:number}
export interface Station {
    stop:number;at:Point;door:Point;out:Point;angle:number;
}
export type RailProblem='track'|'turn'|'crossing'|'grade'|'platform'|'clearance'|'road'|'range';
const turnRadius=2,arcTicks=32;
export const stopNames=[['Gerbang','Gate'],['Savana','Savanna'],['Rimba','Forest']] as const;
export const trackStep=10;
export const corner=(x:number,z:number,span:Span=0):Corner=>({x,z,span});
export function circuit(large:boolean):Route{
    const west=large?-20:-14,south=large?24:22;
    return {nodes:[corner(west,11),corner(-3,11),corner(-3,south),corner(west,south)],third:false};
}
/** A two-parcel example of an independent outer extension. The south
 * trestle and the planted tunnel are different physical blocks. */
export function forestLoop():Route{
    return {nodes:[corner(-13,11),corner(-3,11),corner(-3,24,1),corner(-29,24),corner(-29,5,-1),corner(-13,5)],third:true};
}
const validNode=(n:Corner)=>shape(n,'span,x,z')&&safe(n.x,-72,-1)&&safe(n.z,-78,25)&&safe(n.span,-1,1);
const turn=(a:Point,b:Point)=>Math.atan2(b.x-a.x,b.z-a.z);
const plus=(a:Point,b:Point,d:number)=>({x:a.x+b.x*d,z:a.z+b.z*d});
const offset=(c:Point)=>({x:c.x+.5,z:c.z+.5});
export const along=(a:number)=>({x:Math.sin(a),z:Math.cos(a)});
export type Alignment={
    steps:Sample[];stops:Station[];cells:Map<string,{p:Point;cross:boolean}>;
    length:number;cost:number;blocks:number[];
};
type Geometry={ok:true;line:Alignment}|{ok:false;reason:RailProblem};
const fail=(reason:RailProblem)=>({ok:false,reason} as const);
const cache=new WeakMap<Route,{key:string;value:Alignment}>();
/** Long straight tangents meet true circular corners of radius two.
 * The timetable is indexed by distance, one tenth of a tile per tick.
 * Positions include the half-tile origin used by the 3D world. */
export function alignment(route:Route):Geometry{
    if(!shape(route,'nodes,third')||typeof route.third!=='boolean'||!Array.isArray(route.nodes)||
        route.nodes.length<4||route.nodes.length>16||!route.nodes.every(validNode))return fail('track');
    const nodes=route.nodes,n=nodes.length,key=JSON.stringify(route);
    const memo=cache.get(route);
    if(memo?.key===key)return {ok:true,line:memo.value};
    const axis:Point[]=[],lens:number[]=[],taken=new Map<string,number>();
    let price=120+(route.third?135:90);
    for(let i=0;i<n;i++){
        const p=nodes[i],q=nodes[(i+1)%n],dx=q.x-p.x,dz=q.z-p.z;
        if(!!dx===!!dz)return fail('track');
        const len=Math.abs(dx)+Math.abs(dz),dir={x:Math.sign(dx),z:Math.sign(dz)};
        if(len<2*turnRadius+1)return fail('turn');
        if(p.span&&len<16)return fail('grade');
        for(let j=0;j<len;j++){
            const cell=tag(plus(p,dir,j));
            if(taken.has(cell))return fail('crossing');
            taken.set(cell,i);
        }
        lens.push(len);axis.push(dir);price+=len*4+(p.span?56:0);
    }
    for(let i=0;i<n;i++){
        const a=axis[i],b=axis[(i+1)%n];
        if(a.x*b.x+a.z*b.z!==0)return fail('turn');
        // Detect near misses between non-neighbouring parallel blocks.
        for(let j=1;j<lens[i];j++){
            const t=plus(nodes[i],a,j);
            for(const d of [-1,1]){
                const other=taken.get(tag({x:t.x+a.z*d,z:t.z+a.x*d}));
                if(other!==undefined&&other!==(i+1)%n&&other!==(i+n-1)%n)return fail('crossing');
            }
        }
    }
    const steps:Sample[]=[],stops:Station[]=[],cells:Alignment['cells']=new Map(),blocks:number[]=[];
    function reserve(p:Point,cross=false){
        const k=tag(p);
        cells.set(k,{p,cross:cross&&(cells.get(k)?.cross??true)});
    }
    function add(t:Point,y:number,heading:number,grade:number,i:number,cross=false){
        steps.push({...t,y,angle:heading,grade,block:i});
        for(const x of [-.46,.46])for(const z of [-.46,.46])
            reserve({x:Math.floor(t.x+x),z:Math.floor(t.z+z)},cross);
    }
    const west=Math.min(...nodes.map(v=>v.x));
    const platforms=[
        {at:{x:-8,z:11},dir:{x:1,z:0}},
        {at:{x:-3,z:17},dir:{x:0,z:1}},
        ...(route.third?[{at:{x:west,z:17},dir:{x:0,z:-1}}]:[])
    ];
    for(let i=0;i<n;i++){
        const p=nodes[i],q=nodes[(i+1)%n],d=axis[i],f=axis[(i+1)%n],length=lens[i]-turnRadius*2;
        const start=plus(offset(p),d,turnRadius),angle=turn(p,q);
        blocks.push(steps.length);
        for(let j=0;j<length*trackStep;j++){
            const a=j/trackStep,v=plus(start,d,a),x=Math.min(a,length-a);
            // Five-cell smooth ramps on both sides. Only the level central
            // section has headroom for a path below a bridge. Tunnels run at grade through a planted hill.
            const u=Math.min(1,x/5);
            const rise=p.span===1?1.55:0;
            const y=rise*u*u*(3-2*u);
            const grade=Math.atan(rise*6*u*(1-u)/5*(a<length/2?1:-1));
            if(!p.span&&j%trackStep===0)platforms.forEach(({at,dir},index)=>{
                if(!sameCell(v,offset(at))||!sameCell(dir,d)||a<2||length-a<2)return;
                const out={x:d.z,z:-d.x};
                stops[index]={stop:steps.length,at,angle,out,door:plus(at,out,2)};
            });
            add(v,y,angle,grade,i,p.span===1&&x>=5);
        }
        const centre=plus(plus(offset(q),d,-turnRadius),f,turnRadius);
        for(let j=0;j<arcTicks;j++){
            const a=j/arcTicks*Math.PI/2;
            const v=plus(plus(centre,f,-turnRadius*Math.cos(a)),d,turnRadius*Math.sin(a));
            const tangent=plus(plus({x:0,z:0},d,Math.cos(a)),f,Math.sin(a));
            add(v,0,Math.atan2(tangent.x,tangent.z),0,i);
        }
    }
    // A roof of earth needs a tile of clearance on both sides. Keep
    // approaches outside the retaining walls, even underneath foliage.
    for(let i=0;i<n;i++){
        if(nodes[i].span!==-1)continue;
        const d=axis[i];
        for(let j=turnRadius;j<=lens[i]-turnRadius;j++){
            const p=plus(nodes[i],d,j);
            for(const side of [-1,1]){
                const v={x:p.x+side*d.z,z:p.z-side*d.x};
                // The rounded approach already reserves part of an end tile.
                if(taken.has(tag(v))||j>turnRadius&&j<lens[i]-turnRadius&&cells.has(tag(v)))return fail('clearance');
                reserve(v);
            }
        }
    }
    if(platforms.some((_,i)=>!stops[i]))return fail('platform');
    for(const station of stops){
        for(let j=-2;j<=2;j++){
            const normal=station.out,p=plus(plus(station.at,normal,1),{x:-normal.z,z:normal.x},j);
            if(cells.has(tag(p)))return fail('clearance');
            reserve(p);
        }
    }
    if(stops.some(s=>cells.has(tag(s.door))))return fail('platform');
    if(steps.length>1600)return fail('range');
    const line={steps,stops,cells,blocks,length:steps.length,cost:price};
    cache.set(route,{key,value:line});return {ok:true,line};
}
export function railPoint(line:Alignment,t:number):Sample{
    const u=((t%line.length)+line.length)%line.length,i=Math.floor(u),a=line.steps[i],b=line.steps[(i+1)%line.length],k=u-i;
    const diff=b.angle-a.angle;
    return {x:a.x+k*(b.x-a.x),y:a.y+k*(b.y-a.y),z:a.z+k*(b.z-a.z),
        angle:a.angle+k*Math.atan2(Math.sin(diff),Math.cos(diff)),grade:a.grade+k*(b.grade-a.grade),block:a.block};
}
export function clearance(s:RuntimeState,lots:Lot[],line:Alignment,parent:Map<string,string|null>):RailProblem|null{
    for(const c of line.cells.values()){
        if(parcelAt(c.p)<=0||landCell(s,c.p)!=='free')return 'clearance';
    }
    for(const lot of lots)for(const cell of footprint(lot)){
        const hit=line.cells.get(tag(cell));
        if(hit&&!(hit.cross&&(catalog[lot.kind].family==='path'&&!bridge(lot.kind)||lot.kind==='river')))return 'clearance';
    }
    for(const stop of line.stops){
        if(!parent.has(tag(stop.door))||lots.some(l=>sameCell(l,stop.door)&&bridge(l.kind)))return 'road';
    }
    return null;
}
