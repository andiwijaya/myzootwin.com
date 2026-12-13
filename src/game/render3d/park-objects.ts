import {isWild} from '../park/regions.ts';
import {habitatModel} from './park-habitats.ts';
import {nurseryModel} from './park-nursery.ts';
import {botanicalModel} from './park-botany.ts';
import {isReward} from '../park/collections.ts';
import {isRide,rides} from '../park/rides.ts';
import {returnDoor,noise,venue} from '../park/ride-layout.ts';
import {rideModel} from './park-ride-models.ts';
import {isShop} from '../park/menu.ts';
import {marketModel} from './park-market-art.ts';
import { amenityModel } from './park-amenity-art.ts';
import { isAmenity } from '../park/amenities.ts';
import { gardenModel } from './park-garden-art.ts';
import { gardenLights } from './park-garden-effects.ts';
import { roadModel,crossing } from './park-road-art.ts';
import { pathMask,type Network } from '../park/paths.ts';
import {step,street,tag} from '../park/catalog.ts';
import {
    Box3,BoxGeometry,CylinderGeometry,Group,IcosahedronGeometry,InstancedMesh,MeshBasicMaterial,MeshLambertMaterial,
    Object3D,Plane,Raycaster,Vector2,Vector3,type BufferGeometry,type OrthographicCamera
} from 'three';
import { Batch } from './tropical-diorama.ts';
import { catalog,dimensions,front,type Lot,type Kind } from '../park/catalog.ts';
import { sceneToCell,toScene,type MapSize } from '../world/scene-coordinates.ts';
import type { Point } from '../core/state.ts';

export interface ParkGhost {target:Point;lots:Lot[];danger:boolean;showModel:boolean}
// Heights include moving cabins, riders, the upright flags and the
// highest point of the track. The usual frame only fits a small kiosk.
const height:Record<keyof typeof rides,number>={
    playground:3.4,slide:4,swings:2.9,carousel:4.6,miniTrain:2.2,wheel:7,
    dodgems:3.6,treehouse:5.5,boats:2.2,splash:2,zipline:4.8,trail:2.9,
    cableCar:4.6,coaster:3.6,waterPark:3.9
};
export function workFrame(p:Point,map:MapSize,focus?:Pick<Lot,'kind'|'turn'>,compact=false){
    const {x,z}=toScene(p,map);
    if(focus&&(focus.kind==='nursery'||isWild(focus.kind))){
        const r=compact?4.6:4.12;
        return {bounds:new Box3(new Vector3(x-r,-.08,z-r),new Vector3(x+r,3.35,z+r)),
            area:{x:x-16,z:z-16,width:32,depth:32},azimuth:(19-90*focus.turn+720)%360,tilt:6};
    }
    if(focus&&isRide(focus.kind)){
        const k=focus.kind,{width,depth}=dimensions(focus);
        // Frame the wheel face-on and long crossings across the screen.
        // The left approach to small rides keeps the next queue in sight.
        const long=rides[k].through,flat=k==='wheel'||k==='carousel';
        const yaw=flat?-20:long?32:-76;
        const azimuth=(yaw-90*focus.turn+720)%360;
        const top=height[k]+.15,margin=compact?1.3:.35;
        const w=width/2+margin,d=depth/2+margin;
        const bottom=compact?-(width+depth)*.18:-.15;
        return {bounds:new Box3(new Vector3(x-w,bottom,z-d),new Vector3(x+w,top,z+d)),
            area:{x:x-22,z:z-22,width:44,depth:44},
            azimuth,tilt:flat?-5:long?4:11};
    }
    return {
        bounds:new Box3(new Vector3(x-4.4,0,z-4.4),new Vector3(x+4.4,1.7,z+4.4)),
        area:{x:x-15,z:z-15,width:30,depth:30}
    };
}
export function pickLand(point:{x:number;y:number},canvas:HTMLCanvasElement,camera:OrthographicCamera,map:MapSize){
    const {left,top,width,height}=canvas.getBoundingClientRect();
    if(!width||!height)return;
    const x=(point.x-left)/width,z=(point.y-top)/height;
    if(x<0||x>1||z<0||z>1)return;
    const ray=new Raycaster();
    ray.setFromCamera(new Vector2(2*x-1,1-2*z),camera);
    const hit=ray.ray.intersectPlane(new Plane(new Vector3(0,1,0),-.03),new Vector3());
    if(hit)return sceneToCell(hit,map);
}
export function parkModel(kind:Kind,mask=10,covered=false){
    if(isWild(kind))return habitatModel(kind);
    if(kind==='nursery')return nurseryModel();
    if(isReward(kind))return botanicalModel(kind);
    if(isRide(kind))return rideModel(kind);
    if(isShop(kind))return marketModel(kind,covered);
    if(isAmenity(kind)&&kind!=='bench')return amenityModel(kind);
    if(street(kind))return roadModel(kind,mask);
    if(kind==='bridge'||kind==='rope'||kind==='river')return crossing(kind,mask);
    if(catalog[kind].family==='garden'&&kind!=='border')return gardenModel(kind);
    const b=new Batch();
    const box=(color:string,x:number,y:number,z:number,w:number,h:number,d:number,yaw=0)=>
        b.add(new BoxGeometry(1,1,1),color,[x,y,z],[w,h,d],yaw);
    const bud=(color:string,x:number,y:number,z:number,w:number,h:number,d:number)=>
        b.add(new IcosahedronGeometry(1,0),color,[x,y,z],[w,h,d]);
    const post=(color:string,x:number,y:number,z:number,r:number,h:number)=>
        b.add(new CylinderGeometry(r,r*1.13,h,7),color,[x,y,z]);
    const plank='#ce8850',wood='#955132',iron='#37574c',leaf='#57883a';
    switch(kind){
        case 'border':
            box(wood,0,.107,0,1.98,.132,.73);
            box('#724e35',0,.169,0,1.83,.04,.61);
            for(const z of [-.35,.35])box(plank,0,.165,z,1.98,.1,.06);
            for(let i=0;i<9;i++){
                const x=-.81+.202*i,y=.27+.04*Math.sin(3*i+1),z=.134*Math.cos(i*8);
                bud(i%2?'#306f44':leaf,x,y,z,.21,.15,.23);
                bud(['#f48f54','#fff6d1','#e25157','#ffcc35'][i%4],x,y+.13,z,.102,.078,.112);
                bud('#ffce46',x,y+.19,z,.05,.043,.052);
            }
            break;
        case 'bench':
            for(const x of [-.34,.34]){
                for(const z of [-.13,.14])post(iron,x,.164,z,.036,.27);
                post(iron,x,.416,-.16,.032,.34);
                box(iron,x,.26,0,.075,.07,.45);
            }
            for(let i=-1;i<=1;i++)box(i?plank:'#e3a05a',0,.32,i*.13,.94,.05,.115);
            for(let i=0;i<2;i++)box(plank,0,.45+.12*i,-.145,.94,.092,.05);
            for(const x of [-.34,.34])bud('#f8d8a5',x,.57,-.117,.021,.02,.018);
            break;
    }
    return b.geometry();
}
/** Instance repeated artwork instead of rebuilding it with each brush move.
 * Ghost plates are independent of the world mesh and never become scenery. */
export function createParkObjects(map:MapSize,roads?:()=>Pick<Network,'gate'|'paths'|'sites'>,canopy?:()=>boolean){
    const group=new Group(),built=new Group(),preview=new Group();
    const gardens=gardenLights(map);
    group.name='Park furniture';group.add(built,preview,gardens.group);
    const material=new MeshLambertMaterial({vertexColors:true});
    const pending=new MeshLambertMaterial({vertexColors:true,transparent:true,opacity:.74,depthWrite:false});
    const legal=new MeshBasicMaterial({color:'#4be4bc',transparent:true,opacity:.68,depthWrite:false});
    const error=new MeshBasicMaterial({color:'#e64c37',transparent:true,opacity:.75,depthWrite:false});
    const sound=new MeshBasicMaterial({color:'#fd8738',transparent:true,opacity:.29,depthWrite:false});
    const access=new MeshBasicMaterial({color:'#ffe286',transparent:true,opacity:.82,depthWrite:false});
    const plate=new BoxGeometry(1,.026,1),models=new Map<string,BufferGeometry>();
    let net:Pick<Network,'gate'|'paths'|'sites'>|undefined;
    // Retain the water cell even when a bridge owns the path at that point.
    // Only edit previews need a transient copy of this map.
    const streams=new Set<string>();
    function banks(lot:Lot,water:Set<string>){
        let mask=0;
        for(const [i,d] of step.entries()){
            if(water.has(tag({x:lot.x+d.x,z:lot.z+d.z})))mask|=1<<i;
        }
        return mask;
    }
    const object=new Object3D();
    let revision:number|string=-1,last:ParkGhost|null=null,portrait=0;
    function clear(layer:Group){
        for(const child of layer.children)if(child instanceof InstancedMesh)child.dispose();
        layer.clear();
    }
    function modelsFor(layer:Group,lots:Lot[],pendingOnly:boolean){
        const groups=new Map<string,Lot[]>();
        const water=pendingOnly&&lots.some(l=>l.kind==='river')?new Set(streams):streams;
        if(!pendingOnly||water!==streams)for(const item of lots)if(item.kind==='river')water.add(tag(item));
        const active=net&&pendingOnly?{gate:net.gate,paths:new Map(net.paths),sites:new Map(net.sites)}:net;
        if(active&&pendingOnly)for(const item of lots){
            if(catalog[item.kind].family==='path'){
                active.paths.set(tag(item),item);
                active.sites.set(tag(item),item);
            }
        }
        for(const lot of lots){
            const mask=lot.kind==='river'?banks(lot,water):street(lot.kind)&&active?pathMask(lot,active):10;
            const covered=lot.kind==='fruit'&&!!canopy?.();
            const close=!pendingOnly&&(lot.kind==='nursery'||isWild(lot.kind))&&lot.id===portrait;
            const key=lot.kind+'/'+mask+(covered?'/shade':close?'/portrait':'');
            if(!models.has(key))models.set(key,close?(isWild(lot.kind)?habitatModel(lot.kind,true):nurseryModel(true)):parkModel(lot.kind,mask,covered));
            const list=groups.get(key)??[];
            list.push(lot);groups.set(key,list);
        }
        for(const [key,items] of groups){
            const kind=items[0].kind;
            const mesh=new InstancedMesh(models.get(key)!,pendingOnly?pending:material,items.length);
            mesh.name=kind;
            items.forEach((lot,i)=>{
                const {width,depth}=dimensions(lot),o=toScene(lot,map,0);
                object.position.set(o.x+width/2,pendingOnly ? .06 : 0,o.z+depth/2);
                object.rotation.set(0,lot.kind==='river'||street(lot.kind)?0:-lot.turn*Math.PI/2,0);
                object.scale.setScalar(1);object.updateMatrix();
                mesh.setMatrixAt(i,object.matrix);
            });
            mesh.computeBoundingSphere();
            layer.add(mesh);
        }
    }
    function plates(list:(Point & {width?:number;depth?:number})[],color:MeshBasicMaterial){
        if(!list.length)return;
        const mesh=new InstancedMesh(plate,color,list.length);
        list.forEach(({x,z,width=1,depth=1},i)=>{
            const p=toScene({x,z},map,0);
            object.position.set(p.x+width/2,.107,p.z+depth/2);
            object.rotation.set(0,0,0);object.scale.set(width-.04,1,depth-.04);object.updateMatrix();
            mesh.setMatrixAt(i,object.matrix);
        });
        mesh.computeBoundingSphere();
        preview.add(mesh);
    }
    return {
        group,animate:gardens.animate,
        sync(version:number|string,read:()=>Lot[],ghost:ParkGhost|null,selected=0){
            if(version!==revision||portrait!==selected){
                portrait=selected;
                revision=version;clear(built);streams.clear();last=null;clear(preview);
                const lots=read();net=lots.length?roads?.():undefined;
                const focus=portrait&&lots.find(l=>l.id===portrait);
                // A neighbouring canopy can be much taller than a drinking
                // animal. Isolate the portrait and restore all plots on exit.
                const shown=focus&&isWild(focus.kind)?lots.filter(l=>l===focus||street(l.kind)):lots;
                modelsFor(built,shown,false);gardens.reset(shown);
            }
            if(ghost===last)return;
            last=ghost;clear(preview);
            if(!ghost)return;
            const {target,lots,danger,showModel}=ghost;
            plates(lots.length?lots.map(l=>({...l,...dimensions(l)})):[target],danger?error:legal);
            const ring=new Map<string,Point>();
            for(const l of lots.filter(venue)){
                const {width,depth}=dimensions(l),r=rides[l.kind].noise;
                for(let x=-r;x<width+r;x++)for(let z=-r;z<depth+r;z++){
                    if(x>=0&&z>=0&&x<width&&z<depth)continue;
                    const p={x:l.x+x,z:l.z+z};
                    if(noise(l,p))ring.set(tag(p),p);
                }
            }
            plates([...ring.values()],sound);
            plates(lots.flatMap(l=>catalog[l.kind].family!=='facility'?[]:
                venue(l)&&rides[l.kind].through?[front(l),returnDoor(l)]:[front(l)]),access);
            if(showModel&&lots.length)modelsFor(preview,lots,true);
        },
        dispose(){
            gardens.dispose();clear(built);clear(preview);group.clear();plate.dispose();
            for(const model of models.values())model.dispose();
            models.clear();streams.clear();
            for(const paint of [material,pending,legal,error,access,sound])paint.dispose();
        }
    };
}
