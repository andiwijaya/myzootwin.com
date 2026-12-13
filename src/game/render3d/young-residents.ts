import {Box3,Group,Mesh,MeshBasicMaterial,MeshLambertMaterial,CircleGeometry,Vector3,type BufferGeometry} from 'three';
import type {Nest} from '../park/family.ts';
import {life} from '../park/life.ts';
import {route} from '../park/nursery-path.ts';
import {toScene,type MapSize} from '../world/scene-coordinates.ts';
import type {AnimalLibrary} from './glb/animal-library.ts';
import {createGLBResidentRig,type GLBResidentRig} from './glb/resident-rig.ts';
import {MACAW_SCALE} from './macaw/macaw-geometry.ts';
import {sampleMacawPose} from './macaw/macaw-animation.ts';
import {solveElephantTrunk} from './elephant/elephant-consumption.ts';
import {sculpt} from './park-sculpt.ts';

const forms={
    'ara-ararauna':['macaw','one','two',.136,.143],
    'elephas-maximus':['elephant','ayu','nara',.36,.36],
    'panthera-leo':['lion','sena','tala',.19,.19],
    'giraffa-sp':['giraffe','dira','sora',.61,1.96],
    'equus-quagga':['zebra','zuri','zaki',.235,.235]
} as const;
type Shape=typeof forms[keyof typeof forms];
type Species=Shape[0];
const ground=.089,station=2.64;
type Route=ReturnType<typeof route>;
const cache=new Map<Species,number[]>();

function feedingArea(form:Shape,side:1|-1){
    const [species,,,water,food]=form;
    const {drum,oval,leaf,finish}=sculpt();
    const r=species==='macaw'?.19:species==='elephant'?.53:.35;
    const z=0,h=side===1?food:water;
    const rim=Math.min(.15,h*.67);
    drum('#825039',0,(h-rim)*.5,z,r*.6,h-rim,r*.47);
    drum('#a86b45',0,h-rim*.56,z,r*.77,rim,r);
    drum('#f6d38a',0,h-rim*.12,z,r,.18*rim,r);
    drum(side===1?'#905032':'#55caea',0,h,z,.91*r,.016,.91*r);
    if(side===-1){
        oval('#c8faf5',.46*r,h+.01,z,.062*r,.014,.34*r);
    }else{
        for(let i=0;i<7;i++){
            const t=i*Math.PI*2/7,x=r*.55*Math.cos(t),u=z+r*.55*Math.sin(t);
            if(species==='lion')oval(i%2?'#b95245':'#da8068',x,h+.044,u,r*.36,.073,r*.28);
            else if(species==='macaw')oval(i%2?'#ffb64f':'#ed7161',x,h+.025,u,.04,.043,.043);
            else leaf(i%2?'#76b949':'#adcf51',0,h,z,t,r*.9,.125+.08*(i%3),.27*r);
        }
    }
    return finish();
}
function pose(rig:GLBResidentRig,form:Shape,p:Route,timeMs:number,reduced:boolean){
    const [species,,,water,food]=form;
    const {action,moving,scale,travel}=p;
    const feeding=['drink','eat','graze','browse'].includes(action),rest=action==='rest';
    const t=reduced?0:timeMs*.001;
    rig.setFrame({behavior:action,reduced,moving,timeMs,distance:travel*2.55});
    if(species==='macaw'){
        const clip=moving?'walk':action==='drink'||action==='eat'||action==='rest'?action:'perch';
        const sample=sampleMacawPose(clip,moving?travel*6200:t*1000);
        sample.grip=0;
        sample.tailPitch=1.15;
        rig.apply(sample);
    }else{
        const h=action==='drink'?water:food;
        if(species==='elephant'&&feeding&&!cache.has(species))cache.set(species,solveElephantTrunk({y:h,z:1.36}));
        const mouth=feeding&&(species==='zebra'||species==='giraffe')?
            {y:h+.025+.018*Math.sin(5*t),z:species==='zebra'?.77:1.21}:undefined;
        const effort=species==='lion'&&feeding;
        rig.apply({
            headYaw:feeding?0:Math.sin(t*.85)*.135,
            headPitch:rest?.22:effort?.65:mouth?(action==='browse'?.1:.78):.04*Math.sin(t*1.3),
            weightShift:effort?.115:0,headDrop:effort?-.068:0,bodyDrop:species==='lion'?(rest?-.19:effort?-.08:0):0,
            breath:.008*Math.sin(t*1.18),bodyBreath:.01*Math.sin(t*1.68),
            earLeft:.17*Math.sin(t*1.37),earRight:.12*Math.cos(t*1.52),
            tail:.24*Math.sin(t*1.13),jaw:feeding?.07+.06*Math.sin(t*7):0,
            mouth,spread:species==='giraffe'&&action==='drink'?.22:0,
            trunk:feeding?cache.get(species):[.077*Math.sin(t*2),-.05,.02,0,.04,.04,.11,.14]
        });
    }
    // Juveniles have a larger head-to-body ratio. Keep the full reach
    // and ground contacts during feeding and preserve the adult bind pose.
    const head=rig.bones.get('head');
    if(head&&scale<1){
        const k=(1-scale)*.23;
        head.scale.set(1+k,1+(species==='elephant'?0:k*.6),1+(species==='elephant'?0:k*.3));
        head.updateMatrixWorld(true);rig.skeleton.update();
    }
}

export function createYoungResidents(map:MapSize,library:AnimalLibrary){
    const group=new Group(),bounds=new Map<string,Box3>();
    group.name='Nursery residents';
    const furniture=new Map<Species,[BufferGeometry,BufferGeometry]>();
    const material=new MeshLambertMaterial({vertexColors:true});
    const soft=new MeshBasicMaterial({color:'#143e2c',transparent:true,opacity:.27,depthWrite:false});
    const base=new CircleGeometry(1,16);base.rotateX(-Math.PI/2);
    const rows=new Map<string,{rig:GLBResidentRig;tables:Mesh[];shadow:Mesh}>();
    function remove(id:string){
        const row=rows.get(id);
        if(!row)return;
        group.remove(row.rig.mesh,...row.tables,row.shadow);row.rig.dispose();
        bounds.delete(id);rows.delete(id);
    }
    function update(nests:Nest[],fraction:number,timeMs:number,reduced:boolean){
        for(const id of rows.keys())if(!nests.some(n=>n.id===id))remove(id);
        for(const a of nests){
            const {id,kind,lane}=a,form=forms[kind],species=form[0];
            const frame=route(kind,a.ticks,lane),p=route(kind,a.ticks+fraction,lane);
            p.action=frame.action;
            const man=a.sex==='male',adult=p.stage==='adult'||p.stage==='senior';
            const variant=species==='lion'&&man&&adult?'raka':form[man?2:1];
            let row=rows.get(id);
            if(!row||row.rig.sourceId!==library.modelId(species,variant,true)){
                const rig=createGLBResidentRig(library,species,variant,id,true);
                if(rig){
                    remove(id);
                    if(!furniture.has(species))furniture.set(species,[feedingArea(form,-1),feedingArea(form,1)]);
                    const tables=furniture.get(species)!.map(g=>new Mesh(g,material));
                    rig.mesh.name=id;
                    const shadow=new Mesh(base,soft);
                    group.add(rig.mesh,...tables,shadow);
                    row={rig,tables,shadow};rows.set(id,row);bounds.set(id,new Box3());
                }
            }
            if(!row)continue;
            const {rig,tables}=row,root=rig.mesh;
            const origin=toScene(a,map,4),az=a.turn*Math.PI/2,c=Math.cos(az),s=Math.sin(az);
            const laneX=life[kind].room===1?0:lane===0?-1.85:1.85;
            // Scale each feeder about its own centre. The station belongs
            // to the lane, so a small animal never stands inside a full-size bowl.
            for(const [i,table] of tables.entries()){
                const z=i?station:-station;
                table.position.set(origin.x+c*laneX-s*z,ground,origin.z+s*laneX+c*z);
                table.rotation.y=-az;table.scale.setScalar(p.scale);
            }
            root.position.set(origin.x+c*p.x-s*p.z,ground,origin.z+s*p.x+c*p.z);
            root.scale.setScalar(p.scale*(species==='macaw'?MACAW_SCALE:1));
            root.rotation.y=p.yaw-az;
            root.updateMatrixWorld(true);
            const radius=species==='elephant'?.64:species==='macaw'?.18:.32;
            row.shadow.position.copy(root.position);row.shadow.position.y=ground+.003;
            row.shadow.rotation.y=root.rotation.y;
            row.shadow.scale.set(radius*root.scale.x,1,radius*1.68*root.scale.x);
            pose(rig,form,p,timeMs,reduced);
            const box=bounds.get(id)!.copy(root.boundingBox!);
            if(species==='macaw'){box.min.y=-.02;box.max.y=1}
            box.applyMatrix4(root.matrixWorld);
        }
    }
    function portrait(id:string,turn:number,lane:number){
        const rig=rows.get(id)?.rig;
        if(!rig)return;
        const target=rig.mesh,scale=target.scale.x;
        const [width,height]=rig.sourceId.startsWith('macaw-')?[.93,1]:
            rig.sourceId.startsWith('elephant-')?[2.1,2.15]:
            rig.sourceId.startsWith('giraffe-')?[2.12,3.29]:
            rig.sourceId.startsWith('lion-')?[1.36,1.1]:[1.56,1.88];
        const origin=target.position.clone(),y=height*.51;
        const box=new Box3(new Vector3(-width,-.48,-width),new Vector3(width,height+.48,width));
        const working=new Vector3();
        box.min.multiplyScalar(scale).add(origin);
        box.max.multiplyScalar(scale).add(origin);
        return {bounds:box,azimuth:((lane?-126:53)-turn*90+720)%360,tilt:-5,
            area:{x:origin.x-14,z:origin.z-14,width:28,depth:28},
            follow(){
                const now=rows.get(id)?.rig.mesh;
                if(!now)return;
                working.subVectors(now.position,origin);
                working.y+=y*(now.scale.x-scale);
                return {offset:working,zoom:scale/now.scale.x};
            }};
    }
    function dispose(){
        for(const id of rows.keys())remove(id);
        for(const pair of furniture.values())for(const g of pair)g.dispose();
        furniture.clear();base.dispose();soft.dispose();material.dispose();
    }
    return {group,bounds,portrait,update,dispose};
}
