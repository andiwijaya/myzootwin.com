import { Color,Group,InstancedMesh,Matrix4,MeshLambertMaterial,Object3D,type BufferGeometry } from 'three';
import { sculpt } from './park-sculpt.ts';
import { toScene,type MapSize } from '../world/scene-coordinates.ts';
import type { VisitView } from '../park/guests.ts';

type Person=VisitView['actors'][number];
const tau=Math.PI*2;
const smooth=(t:number)=>t*t*(3-2*t);
export function servicePose(actor:Person,time:number,reduced=false){
    const site=actor.site,kind=site?.kind;
    const serving=actor.phase==='serve'&&!!site;
    const t=serving?actor.use:0;
    const enter=serving?smooth(Math.min(1,t*4,(1-t)*4)):0;
    const turn=site?-site.turn*Math.PI/2:0;
    const sit=kind==='bench'||kind==='picnic'||kind==='lounge';
    const inside=kind==='wc'||kind==='prayer'||kind==='aid';
    const forward=kind==='picnic' ? .332:kind==='lounge' ? .395:kind==='bench' ? .023:inside ? .02:kind==='plaza'||kind==='deck'||kind==='tower'?0:.44;
    const x=actor.at.x+(site?site.x+forward*Math.sin(turn)-actor.at.x:0)*enter;
    const z=actor.at.z+(site?site.z+forward*Math.cos(turn)-actor.at.z:0)*enter;
    const facing=turn+(kind==='bench'||kind==='deck'?0:Math.PI);
    const angle=actor.heading+Math.atan2(Math.sin(facing-actor.heading),Math.cos(facing-actor.heading))*enter;
    const dayStep=reduced?0:Math.sin(time*.011+actor.serial);
    const moving=(1-enter)*dayStep,breath=reduced?0:Math.sin(time*.006+actor.serial);
    const effect=Math.sin(t*Math.PI),wave=reduced?0:Math.sin(t*tau*2);
    const seated=sit?enter:0;
    const sip=kind==='spring'?effect:0,toss=kind==='bin'?effect:0;
    const celebrate=kind==='plaza'?enter:0;
    const stepUp=enter*(kind==='tower'?1.585:kind==='deck' ? .201:kind==='plaza' ? .067:0);
    const view=kind==='tower'?effect:0,sign=kind==='info'?effect:0;
    const photo=kind==='deck'?effect:0,bag=kind==='carpark'?effect:0;
    return {
        x,z,angle:angle+view*wave*.51+celebrate*(reduced?0:t*tau),
        hips:actor.height+.527-.222*seated+Math.abs(moving)*.022+stepUp,
        hidden:inside&&enter>.7,
        pitch:sip*.52+toss*.23+.27*bag+(kind==='lounge'?-.18*seated:0)+breath*.018,
        leftArm:-2.26*view-1.68*sign-1.06*bag-.51*moving-.94*seated-1.63*sip+celebrate*(-2.51+wave*.3),
        rightArm:-2.29*view+photo*(-2.62+wave*.36)-.83*bag+.51*moving-.98*seated-1.52*toss+celebrate*(-2.61+wave*.38),
        thighs:[.52*moving,-.52*moving].map(a=>a-seated*Math.PI/2),
        knee:seated*1.53,
        badge:serving&&enter>.3,
        raised:inside?2.17:kind==='lounge'?2:1.33+stepUp
    };
}
type Part='body'|'shirt'|'arm'|'thigh'|'shin'|'note';
function figure(part:Part){
    const {oval,drum,box,finish}=sculpt(),skin='#cf8757',hair='#452f28',navy='#355363';
    if(part==='body'){
        drum(skin,0,.366,0,.062,.12);
        oval(skin,0,.504,.018,.141,.163,.141);
        oval(hair,0,.561,-.046,.163,.137,.123);
        for(const sign of [-1,1])oval(hair,sign*.051,.519,.132,.013,.022,.014);
        drum('#efa74a',0,.633,0,.181,.039);
        drum('#f3ba5b',0,.682,0,.132,.093,.116);
        box('#995735',0,.222,-.118,.219,.246,.111);
        box('#dc9851',0,.266,-.174,.205,.074,.036);
    }else if(part==='shirt'){
        drum('#ffffff',0,.196,0,.137,.333,.168,9);
        for(const side of [-1,1])oval('#ffffff',side*.16,.293,0,.076,.081,.082);
    }else if(part==='arm'){
        drum(skin,0,-.155,0,.041,.281,.051,7);
        oval(skin,0,-.313,.022,.056,.071,.059);
    }else if(part==='thigh'){
        drum(navy,0,-.119,0,.062,.25,.078,7);
    }else if(part==='shin'){
        drum('#537786',0,-.125,0,.056,.264,.061,7);
        box('#543d2c',0,-.253,.028,.123,.076,.19);
        box('#eee1b7',0,-.291,.028,.126,.023,.191);
    }else{
        drum('#fff4bc',0,.012,0,.12,.052,.057,6);
        oval('#57b582',0,.129,0,.18,.167,.18);
        box('#f0ffd5',0,.134,0,.058,.191,.338);
        box('#f0ffd5',0,.134,0,.183,.058,.339);
    }
    return finish();
}
const paint=['#efb255','#48a298','#de7665','#83ab56','#6180c5','#916494'];
/** Hip, thigh, knee, torso and shoulder pivots share a small set of buffers.
 * Changing a pose only updates matrices. No per-guest scene clones. */
export function createParkPeople(map:MapSize){
    const group=new Group(),material=new MeshLambertMaterial({vertexColors:true});
    const parts=new Map<Part,InstancedMesh<BufferGeometry,MeshLambertMaterial>>();
    const root=new Object3D(),joint=new Object3D(),matrix=new Matrix4(),tint=new Color();
    function place(part:Part,parent:Matrix4,x:number,y:number,z:number,pitch:number,color?:string){
        let mesh=parts.get(part);
        if(!mesh){
            mesh=new InstancedMesh(figure(part),material,200);
            mesh.count=0;mesh.frustumCulled=false;mesh.name='Visitor '+part;
            group.add(mesh);parts.set(part,mesh);
        }
        joint.position.set(x,y,z);joint.rotation.set(pitch,0,0);joint.updateMatrix();
        matrix.multiplyMatrices(parent,joint.matrix);
        mesh.setMatrixAt(mesh.count,matrix);
        if(color)mesh.setColorAt(mesh.count,tint.set(color));
        mesh.count++;
    }
    const torso=new Matrix4(),knee=new Matrix4();
    function update(view:VisitView,time:number,reduced:boolean){
        for(const m of parts.values())m.count=0;
        for(const a of view.actors){
            const pose=servicePose(a,time,reduced),pos=toScene(pose,map,0);
            root.position.set(pos.x,pose.hips,pos.z);
            root.rotation.y=pose.angle;root.updateMatrix();
            if(pose.badge)place('note',root.matrix,0,pose.raised-pose.hips,0,0);
            if(pose.hidden)continue;
            place('body',root.matrix,0,0,0,pose.pitch);
            torso.copy(matrix);
            place('shirt',torso,0,0,0,0,paint[(a.serial-1)%paint.length]);
            for(const side of [-1,1]){
                place('arm',torso,side*.175,.293,0,side<0?pose.leftArm:pose.rightArm);
                place('thigh',root.matrix,side*.079,0,0,pose.thighs[side<0?0:1]);
                knee.copy(matrix);
                place('shin',knee,0,-.245,0,pose.knee);
            }
        }
        for(const part of parts.values()){
            part.visible=!!part.count;
            if(!part.count)continue;
            part.instanceMatrix.needsUpdate=true;
            if(part.instanceColor)part.instanceColor.needsUpdate=true;
        }
    }
    return {group,update,dispose(){
        for(const part of parts.values()){part.dispose();part.geometry.dispose()}
        parts.clear();material.dispose();group.clear();
    }};
}
