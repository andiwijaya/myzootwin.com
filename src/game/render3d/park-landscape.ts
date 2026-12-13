import {
    Box3, BoxGeometry, Color, CylinderGeometry, Group, IcosahedronGeometry, Mesh,
    MeshLambertMaterial, Vector3, type BufferGeometry
} from 'three';
import { sceneOrigin,type MapSize } from '../world/scene-coordinates.ts';
import {dimensions,type Lot} from '../park/catalog.ts';
import {alignment,type Route} from '../park/railway.ts';
import { boundsOf } from '../park/land.ts';
import { Batch } from './tropical-diorama.ts';

/** Include the actual built footprint, including track beyond the stations.
 * Empty land stays accessible from the plan, without shrinking a new park.
 * Called when the camera opens, leaves an edit, or resets, never per tick. */
export function parkOverview(map:MapSize,lots:readonly Lot[],route?:Route|null){
    let left=0,top=0,right=map.width,bottom=map.height;
    function include(x:number,z:number,w:number,h:number){
        left=Math.min(left,x);top=Math.min(top,z);
        right=Math.max(right,x+w);bottom=Math.max(bottom,z+h);
    }
    for(const lot of lots){
        const {width,depth}=dimensions(lot);
        include(lot.x,lot.z,width,depth);
    }
    if(route){
        const rail=alignment(route);
        if(rail.ok)for(const {p} of rail.line.cells.values())include(p.x,p.z,1,1);
    }
    if(!left&&!top&&right===map.width&&bottom===map.height)return null;
    const o=sceneOrigin(map),x=left-o.x,z=top-o.z,width=right-left,depth=bottom-top;
    const bounds=new Box3(new Vector3(x,-.55,z),new Vector3(x+width,8.5,z+depth));
    // Keep roughly the same maximum pixels per tile as the starting map.
    return {bounds,area:{x,z,width,depth},maxZoom:Math.min(12,Math.max(3,Math.ceil(Math.max(width,depth)/9)))};
}

export function parcelFrame(id:number,map:MapSize){
    const plot=boundsOf(id),o=sceneOrigin(map),x=plot.x-o.x,z=plot.z-o.z;
    const {width,height:depth}=plot;
    const bounds=new Box3(new Vector3(x,-.5,z),new Vector3(x+width,3,z+depth));
    return {bounds,area:{x,z,width,depth}};
}
function rectangle(batch:Batch,color:string,x:number,y:number,z:number,width:number,depth:number){
    const a=[x,y,z],b=[x,y,z+depth],c=[x+width,y,z+depth],d=[x+width,y,z];
    batch.triangle([a,b,c],color);
    batch.triangle([a,c,d],color);
}
// Shared world-space shading across parcel boundaries. Reuse the exact
// mesh budget of the construction grid without the checkerboard in play.
const leaf=new Color('#76aa67'),meadowLight=new Color('#b2cc75');
function lawn(b:Batch,x:number,z:number){
    const tint=new Color(),first=b.positions.length/9;
    for(const [dx,dz] of [[0,0],[0,2],[4,2],[0,0],[4,2],[4,0]]){
        const u=x+dx,v=z+dz;
        const wave=.48+.20*Math.sin(u*.29+.17*v)+.16*Math.cos(.47*v-.13*u)+.12*Math.sin(.67*v-.32*u);
        tint.copy(leaf).lerp(meadowLight,wave);
        b.positions.push(u,.022,v);b.normals.push(0,1,0);b.colors.push(tint.r,tint.g,tint.b);
    }
    b.ranges.push({first,count:2,id:b.owner});
}
function lagoon(b:Batch){
    const deep=new Color('#247989'),shoal=new Color('#71b6a6'),tint=new Color();
    const first=b.positions.length/9;
    for(let z=-175;z<175;z+=35)for(let x=-175;x<175;x+=35){
        for(const [u,v] of [[x,z],[x,z+35],[x+35,z+35],[x,z],[x+35,z+35],[x+35,z]]){
            const d=Math.hypot((u+33)*.85,v+28);
            tint.copy(deep).lerp(shoal,Math.max(.05,Math.min(.94,1.64-.016*d+.08*Math.sin(u*.17+v*.26))));
            b.positions.push(u,-.48,v);b.normals.push(0,1,0);b.colors.push(tint.r,tint.g,tint.b);
        }
    }
    b.ranges.push({first,count:200,id:b.owner});
}
function marker(b:Batch,x:number,z:number,side:number,tint:string){
    b.add(new CylinderGeometry(.043,.065,1.7,6),'#8f573d',[x,.85,z]);
    b.add(new IcosahedronGeometry(.12,0),'#ffdd8b',[x,1.74,z]);
    const points=[[x,1.66,z],[x,1.1,z],[x+.87*side,1.46,z+.12]];
    b.triangle(points,tint);
    b.triangle(points.reverse(),tint);
}
/** Only redraw on a changed outline. Hide the historic hills while an extension
 * covers them, and keep the gate trail at its original world coordinates. */
export function createParkLandscape(map:MapSize & {gate:{x:number;z:number}}){
    const group=new Group(),material=new MeshLambertMaterial({vertexColors:true});
    group.name='Tidal meadow';
    let geometry:BufferGeometry|undefined,key='';
    function clear(){
        geometry?.dispose();
        geometry=undefined;group.clear();
    }
    function update(owned:number[],selected:number|null){
        const next=owned.join(',')+'/'+selected;
        if(next===key)return;
        clear();key=next;
        if(owned.length===1&&!selected)return;
        const batch=new Batch(),o=sceneOrigin(map);
        lagoon(batch);
        const plots=owned.slice();
        if(selected&&!plots.includes(selected))plots.push(selected);
        for(const id of plots){
            if(!id)continue;
            const {x,z,width:w,depth:h}=parcelFrame(id,map).area;
            const preview=!owned.includes(id);
            const under=(color:string,top:number,thickness:number,spread:number)=>{
                batch.add(new BoxGeometry(1,1,1),color,[x+w/2,top-thickness*.5,z+h/2],[w+spread,thickness,h+spread]);
            };
            under('#a1cbaf',-.43,.07,1.55);
            under('#ebcd93',-.34,.12,.87);
            under('#a77956',-.10,.27,.14);
            under(preview?'#c7af7c':'#aec884',.018,.15,0);
            for(let u=0;u<w;u+=4)for(let v=0;v<h;v+=2){
                if(preview)rectangle(batch,(u/4+v/2)%2?'#ccbf88':'#c6bb80',x+u,.022,z+v,4,2);
                else lawn(batch,x+u,z+v);
            }
            if(selected===id){
                const ink=preview?'#fff0b9':'#deefb1';
                for(const side of [0,1]){
                    rectangle(batch,ink,x,.042,z+side*(h-.12),w,.12);
                    rectangle(batch,ink,x+side*(w-.12),.044,z,.12,h);
                    for(const row of [0,1])marker(batch,x+.18+(w-.36)*side,z+.18+(h-.36)*row,side?-1:1,preview?'#bf6738':'#266659');
                }
                for(let j=1;j<h;j++)rectangle(batch,ink,x,.03,z+j,w,.022);
                for(let i=1;i<w;i++)rectangle(batch,ink,x+i,.031,z,.022,h);
            }
        }
        if(plots.includes(1)){
            const z=map.gate.z-o.z;
            rectangle(batch,'#bd9766',-o.x-6,.052,z+.08,6,.84);
            rectangle(batch,'#e2ca93',-o.x-6,.054,z+.16,6,.68);
        }
        geometry=batch.geometry();
        group.add(new Mesh(geometry,material));
    }
    return {group,update,expanded:()=>!!geometry,dispose(){clear();material.dispose()}};
}
