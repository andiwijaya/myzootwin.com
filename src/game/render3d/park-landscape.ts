import {
    Box3, BoxGeometry, CylinderGeometry, Group, IcosahedronGeometry, Mesh,
    MeshLambertMaterial, Vector3, type BufferGeometry
} from 'three';
import { sceneOrigin,type MapSize } from '../world/scene-coordinates.ts';
import { boundsOf } from '../park/land.ts';
import { Batch } from './tropical-diorama.ts';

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
        rectangle(batch,'#589b98',-175,-.48,-175,350,350);
        const plots=owned.slice();
        if(selected&&!plots.includes(selected))plots.push(selected);
        const grass=['#99b979','#a2c27e','#94b679','#98b77a','#9ac17e'];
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
                const seed=Math.abs(Math.sin((u+x)*17+(v+z)*91));
                rectangle(batch,preview?seed>.55?'#ccbf88':'#c6bb80':grass[Math.floor(seed*4.99)],x+u,.022,z+v,4,2);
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
