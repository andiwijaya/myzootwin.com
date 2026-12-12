import {Group,Mesh,MeshLambertMaterial,PerspectiveCamera,type BufferGeometry} from 'three';
import {createRailGarden} from './park-rail-garden.ts';
import type {Lot} from '../park/catalog.ts';
import {sculpt} from './park-sculpt.ts';
import {sceneOrigin,type MapSize} from '../world/scene-coordinates.ts';
import {along,railPoint,type Alignment,type Route,type Station} from '../park/railway.ts';
import {railLine,type Train} from '../park/train.ts';
import {rolling,carriage} from '../park/transit-view.ts';
import {rollingStock} from './park-rolling-stock.ts';

type Builder=ReturnType<typeof sculpt>;
const teak='#8c5331',oak='#b97746',sand='#fcd783',dark='#344149';
function station(b:Builder,stop:Station,n:number,open:boolean){
    const {box,beam,drum,oval}=b;
    const d=along(stop.angle),o=stop.out,paint=['#b64432','#178870','#2e719d'][n];
    const at=(u:number,v:number)=>({x:stop.at.x+.5+d.x*u+o.x*v,z:stop.at.z+.5+d.z*u+o.z*v});
    function slab(c:string,u:number,v:number,y:number,w:number,h:number,length:number){
        const p=at(u,v);
        box(c,p.x,y,p.z,w,h,length,stop.angle);
    }
    slab(teak,0,.998,.115,.994,.188,4.989);
    for(let i=0;i<20;i++)slab(i%2?'#dca069':'#e4ac6f',(i-9.5)*.25,1,.225,.984,.041,.238);
    slab(sand,0,.531,.245,.065,.014,4.87);
    for(let i=-1;i<=1;i++)slab(oak,0,1.55+(i+1)*.078,.206-i*.051,.079,.045,1.05);
    for(const side of [-1,1]){
        const p=at(side*2.18,1.341);
        drum(teak,p.x,.981,p.z,.066,1.552,.043);
        drum(sand,p.x,1.634,p.z,.069,.068);
        const q=at(side*2.18,.617);
        beam(teak,p.x,1.243,p.z,q.x,1.74,q.z,.047);
        for(let j=0;j<4;j++)slab(j%2?sand:paint,(1.49+j*.267)*side,1,1.753,.982,.086,.265);
        slab(paint,side*1.88,1.42,1.648,.083,.124,1.083);
        const point=at(side*1.803,.696);
        beam(dark,point.x,1.73,point.z,point.x,1.54,point.z,.012);
        oval('#fff2b3',point.x,1.48,point.z,.086,.1,.086);
    }
    // Block signal and a dot for each stop number on the fascia.
    const lamp=at(-2.31,.626);
    drum(dark,lamp.x,.758,lamp.z,.042,1.03);
    drum(open?'#aeeb69':'#ff6745',lamp.x,1.243,lamp.z,.094,.176);
    drum(dark,lamp.x,1.352,lamp.z,.119,.045);
    for(let i=0;i<=n;i++){
        const p=at(-1.977+i*.123,1.47);oval(sand,p.x,1.639,p.z,.046,.047,.045);
    }
}
function structures(b:Builder,r:Route,line:Alignment){
    const {beam,box,oval}=b;
    r.nodes.forEach((p,i)=>{
        if(!p.span)return;
        const begin=line.blocks[i],finish=(line.blocks[i+1]??line.length)-32;
        const extent=finish-begin;
        const start=railPoint(line,begin),d=along(start.angle);
        for(let j=0;j<extent;j+=10){
            const mid=railPoint(line,begin+j+5);
            if(p.span===1){
                for(const sign of [-1,1]){
                    const x=mid.x+sign*d.z*.475,z=mid.z-sign*d.x*.475;
                    if(j%20===0&&mid.y>.235)beam(teak,x,0,z,x,mid.y,z,.089,.063);
                    const u=railPoint(line,begin+j),v=railPoint(line,begin+j+10);
                    const side=(c:string,a:number,h:number,w:number)=>
                        beam(c,x-d.x*.503,u.y+a,z-d.z*.503,x+d.x*.503,v.y+h,z+d.z*.503,w);
                    side('#5f4032',-.08,-.08,.092);
                    side(oak,.481,.481,.045);
                    side(sand,.481,-.04,.021);side(sand,-.04,.481,.021);
                }
            }else{
                // Tunnels run level inside a covered cutting. Clear the full
                // window and the steam stack, including at both portals.
                box('#415557',mid.x,1.846,mid.z,1.01,.256,1.01,mid.angle);
                for(const sign of [-1,1]){
                    const x=mid.x+sign*d.z*.479,z=mid.z-sign*d.x*.479;
                    box('#7b8772',x,.903,z,.045,1.785,1.013,mid.angle);
                    if(j===0||j+10===extent||j%30===0){
                        box(teak,x,.93,z,.055,1.821,.138,mid.angle);
                        const lantern=railPoint(line,begin+j+5.98);
                        oval('#ffe498',lantern.x+d.z*.277,1.667,lantern.z-d.x*.277,.081,.096,.081);
                    }
                }
                oval(j%20?'#578557':'#72a152',mid.x,1.969,mid.z,.661,.388+.18*Math.cos(j),.679);
            }
        }
    });
}
function infrastructure(route:Route,line:Alignment,open:boolean[]){
    const b=sculpt(),{box,beam}=b;
    for(let i=0;i<line.length;i+=4){
        const a=railPoint(line,i),end=Math.min(line.length,i+4),v=railPoint(line,end);
        const d=along(a.angle),f=along(v.angle),mid=railPoint(line,(i+end)/2);
        box(a.y>.01?teak:'#908765',mid.x,mid.y+.041,mid.z,.851,.066,.475,mid.angle);
        box(i%8?teak:oak,a.x,a.y+.079,a.z,.836,.039,.122,a.angle);
        for(const sign of [-1,1]){
            const side=sign*.317;
            beam('#596063',a.x+d.z*side,a.y+.096,a.z-d.x*side,
                v.x+f.z*side,v.y+.096,v.z-f.x*side,.022);
        }
    }
    structures(b,route,line);
    line.stops.forEach((s,i)=>station(b,s,i,open[i]));
    return b.finish();
}
export function createParkTrain(map:MapSize){
    const group=new Group(),mat=new MeshLambertMaterial({vertexColors:true}),origin=sceneOrigin(map);
    group.name='Safari railway';group.position.set(-origin.x,0,-origin.z);
    const garden=createRailGarden();
    const camera=new PerspectiveCamera(68,1,.035,142);
    let ground:Mesh<BufferGeometry,MeshLambertMaterial>|undefined,cars:ReturnType<typeof rollingStock>|undefined;
    let trackKey='',vehicleKey='',line:Alignment|undefined;
    function clearGround(){if(ground){group.remove(ground);ground.geometry.dispose();ground=undefined}}
    function clearCars(){if(cars){group.remove(cars.group);cars.dispose();cars=undefined}}
    function update(t:Train|null,part:number,revision?:number,read?:()=>Lot[]){
        if(!t?.route){
            clearGround();clearCars();garden.clear();group.remove(garden.group);trackKey=vehicleKey='';line=undefined;
            return;
        }
        const key=JSON.stringify(t.route)+'/'+t.open.join(',');
        if(trackKey!==key){
            clearGround();trackKey=key;line=railLine(t);
            if(!line)return;
            ground=new Mesh(infrastructure(t.route,line,t.open),mat);
            ground.name='Safari track and platforms';group.add(ground);
        }
        if(read){
            if(garden.group.parent!==group)group.add(garden.group);
            garden.sync(line,JSON.stringify(t.route)+'/'+revision,read);
        }
        const body=[t.paint,t.theme,t.seen.length===3].join('/');
        if(vehicleKey!==body){
            clearCars();vehicleKey=body;cars=rollingStock(t,mat);group.add(cars.group);
        }
        if(line)cars?.update(line,t,part);
    }
    /** A reversible window view. Map zoom and orbit continue to belong to
     * the original orthographic camera and never enter the save. */
    function windowView(t:Train,part:number,aspect:number,target?:{x:number;z:number}){
        if(!line)return;
        const x=rolling(line,t,part),p=carriage(line,x,1),d=along(p.angle);
        const pan=target?Math.sign((target.x-p.x)*d.z-(target.z-p.z)*d.x)||1:1;
        camera.fov=target?(aspect>1.6?41:53):68;
        camera.aspect=Math.max(.2,aspect);camera.updateProjectionMatrix();
        const u=p.x-origin.x+d.z*.42*pan,v=p.z-origin.z-d.x*.42*pan;
        camera.position.set(u,p.y+1.278,v);
        if(target)camera.lookAt(target.x-origin.x,.848,target.z-origin.z);
        else camera.lookAt(u+d.x*4+d.z*3.7,p.y+1.02+d.x*0.05,v+d.z*4-d.x*3.7);
        camera.updateMatrixWorld();
        return camera;
    }
    return {group,update,windowView,dispose(){
        clearGround();clearCars();garden.dispose();mat.dispose();group.clear();line=undefined;
    }};
}
