import { BoxGeometry,CylinderGeometry,Vector3 } from 'three';
import { Batch } from './tropical-diorama.ts';
import { broad,type Kind } from '../park/catalog.ts';
import { topology } from '../park/paths.ts';

const palette={
    dirt:['#a46a40','#d3a26b','#dba875','#c7925d'],
    stone:['#656e69','#b6ad91','#aca593','#bbb7a8'],
    paver:['#865f50','#cb8665','#d69368','#c57b60'],
    timber:['#714b35','#ae7648','#c38652','#bf895e']
};
const tau=Math.PI*2;
type XY=[number,number];
const spoke=(angle:number,d:number):XY=>[Math.sin(angle)*d,-Math.cos(angle)*d];
function strip(batch:Batch,a:XY,b:XY,c:XY,d:XY,y:number,tint:string){
    const top=([x,z]:XY)=>[x,y,z];
    const pts=[a,b,c,d].map(top);
    if((b[0]-a[0])*(c[1]-a[1])>(b[1]-a[1])*(c[0]-a[0]))pts.reverse();
    batch.triangle([pts[0],pts[1],pts[2]],tint);
    batch.triangle([pts[0],pts[2],pts[3]],tint);
}
/** Four neighbour bits in N E S W order, independent from the user's brush.
 * The inner and outer edges of a turn share the same centre of curvature. */
export function roadModel(kind:Kind,mask:number){
    const b=new Batch();
    const type=kind.replace('Wide','') as keyof typeof palette;
    const tones=palette[type],radius=broad(kind) ? .474:.298;
    const sections=type==='timber'?5:type==='paver'?4:type==='stone'?3:1;
    const gap=type==='dirt'?0:.012;
    const form=topology(mask);
    const band=(f:(k:number,r:number)=>XY,n:number,lane:number)=>{
        strip(b,f(0,-radius),f(1,-radius),f(1,radius),f(0,radius),.058,tones[0]);
        for(let i=0;i<n;i++){
            const t=i/n+gap,u=(i+1)/n-gap,r=radius-.031;
            const c=tones[1+(i+lane)%3];
            if(type==='paver'||type==='stone'){
                const off=(i%2 ? .19:-.19)*r;
                strip(b,f(t,-r),f(u,-r),f(u,off-.006),f(t,off-.006),.067,c);
                strip(b,f(t,off+.006),f(u,off+.006),f(u,r),f(t,r),.067,tones[1+(i+lane+1)%3]);
            }else strip(b,f(t,-r),f(u,-r),f(u,r),f(t,r),.067,c);
        }
    };
    if(form==='bend'){
        const angle=[0,1,2,3].find(i=>(mask&(1<<i))&&(mask&(1<<((i+1)%4))))!*Math.PI/2;
        const [x,z]=spoke(angle+tau/8,Math.SQRT1_2);
        const point=(t:number,r:number):XY=>{
            const [u,v]=spoke(angle-Math.PI/2-t*tau/4,.5+r);
            return [x+u,z+v];
        };
        for(let j=0;j<9;j++)band((t,r)=>point((j+t)/9,r),1,j);
    }else if(form==='straight'){
        if(mask===10)band((t,r)=>[t-.5,r],sections*2,0);
        else band((t,r)=>[r,t-.5],sections*2,0);
    }else{
        band((t,r)=>[(t-.5)*radius*2,r],sections,0);
        for(let i=0;i<4;i++)if(mask&(1<<i)){
            const [x,z]=spoke(i*tau/4,1);
            band((t,r)=>{
                const d=radius+(.5-radius)*t;
                return [x*d-z*r,z*d+x*r];
            },Math.max(1,Math.round((.5-radius)*sections*2)),i);
        }
    }
    return b.geometry();
}
export function crossing(kind:'river'|'bridge'|'rope',mask=5){
    const b=new Batch();
    const box=(color:string,x:number,y:number,z:number,w:number,h:number,d:number)=>
        b.add(new BoxGeometry(1,1,1),color,[x,y,z],[w,h,d]);
    if(kind==='river'){
        // Shared edges reach exactly half a tile, so a swept stream flows
        // through bends and broad pools without grass cutting across it.
        const fan=(height:number,inset:number,colour:string)=>{
            const edge=(bit:number)=>(mask&bit) ? .5 : .5-inset;
            const x=edge(2),z=edge(4),u=edge(8),v=edge(1);
            const cut=(bits:number)=>mask&bits?0:.12+inset*.22;
            const rim=[
                [-u+cut(9),-v],[-u,-v+cut(9)],[-u,z-cut(12)],[-u+cut(12),z],
                [x-cut(6),z],[x,z-cut(6)],[x,-v+cut(3)],[x-cut(3),-v]
            ];
            const point=([a,d]:number[])=>[a,height,d];
            for(const [i,a] of rim.entries()){
                const c=rim[(i+1)%rim.length];
                if(a[0]!==c[0]||a[1]!==c[1])b.triangle([[0,height,0],point(a),point(c)],colour);
            }
        };
        fan(.037,.008,'#71995e');
        fan(.049,.044,'#cbb883');
        fan(.056,.076,'#6ccabc');
        fan(.064,.135,'#279799');
        if(mask!==15){
            strip(b,[-.27,.068],[-.085,.079],[-.068,.096],[-.246,.09],.069,'#a3e5c8');
            strip(b,[.06,-.14],[.153,-.142],[.176,-.13],[.09,-.124],.07,'#86d3c4');
        }
        return b.geometry();
    }
    const hanging=kind==='rope',height=(x:number)=>hanging ? .142-.263*x*x:.11;
    for(let i=-4;i<=4;i++){
        const x=i/9;
        box(i%2?'#b47942':'#df9d5d',x,height(x),0,.104,.049,.74);
    }
    const segment=(a:Vector3,c:Vector3,r:number,tint:string)=>{
        const mid=a.clone().lerp(c,.5),tube=new CylinderGeometry(r,r,c.distanceTo(a),6);
        tube.rotateZ(-Math.atan2(c.x-a.x,c.y-a.y));
        b.add(tube,tint,mid.toArray());
    };
    for(const z of [-.345,.345]){
        for(const x of [-.437,.437]){
            box('#6f4631',x,hanging ? .34:.23,z,.073,hanging ? .58:.36,.073);
            box('#f1cc82',x,hanging ? .63:.416,z,.088,.037,.088);
        }
        if(hanging){
            for(let i=-4;i<4;i++){
                const x=i*.11,at=(u:number)=>new Vector3(u,.378+u*u,z);
                segment(at(x),at(x+.11),.018,'#684934');
                if(i%2===0)segment(new Vector3(x,height(x),z),at(x),.011,'#976237');
            }
        }else{
            box('#885335',0,.355,z,.98,.065,.068);
            box('#905d3d',0,.1,z,1,.1,.06);
        }
    }
    return b.geometry();
}
