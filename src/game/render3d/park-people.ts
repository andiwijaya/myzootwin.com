import {isWild} from '../park/regions.ts';
import {between} from '../park/transit-view.ts';
import {jobs} from '../park/roles.ts';
import {handheld} from './park-market-goods.ts';
import {HANDOFF_TICK,termsFor,type Goods,recipe} from '../park/menu.ts';
import { Color,Group,InstancedMesh,Matrix4,MeshLambertMaterial,Object3D,type BufferGeometry } from 'three';
import { profiles } from '../park/parties.ts';
import { sculpt } from './park-sculpt.ts';
import { toScene,type MapSize } from '../world/scene-coordinates.ts';
import type { VisitView } from '../park/guests.ts';

type Person=VisitView['actors'][number];
const tau=Math.PI*2;
const smooth=(t:number)=>t*t*(3-2*t);
export function servicePose(actor:Person,time:number,reduced=false){
    const shop=actor.merchant,site=actor.site??shop,kind=actor.site?.kind;
    const serving=actor.phase==='serve'&&!!site;
    const elapsed=shop?.elapsed??0;
    const duration=shop?termsFor[shop.shop].duration:0;
    const t=serving?(shop?elapsed/duration:actor.use):0;
    const enter=serving?smooth(Math.min(1,t*4,(1-t)*4)):0;
    const collect=serving&&shop&&shop.number>0;
    const reach=collect?smooth(Math.max(0,Math.min(1,(elapsed-12)/8,(34-elapsed)/8))):0;
    const carry=!!collect&&elapsed>=HANDOFF_TICK;
    const order=shop?recipe(shop.shop,shop.item):actor.keepsake;
    const keep=!!order?.kept;
    const showing=!!order&&(carry||!!actor.keepsake&&keep);
    const gifted=showing&&keep;
    const snap=!reduced&&shop?.shop==='studio'&&elapsed>=16&&elapsed<21;
    const cross=carry?smooth(Math.min(1,(elapsed-HANDOFF_TICK)/10)):0;
    const turn=site?-site.turn*Math.PI/2:0;
    const sit=kind==='bench'||kind==='picnic'||kind==='lounge';
    const inside=kind==='wc'||kind==='prayer'||kind==='aid';
    const forward=isWild(kind)?3.8:kind==='picnic' ? .332:kind==='lounge' ? .395:kind==='bench' ? .023:inside ? .02:kind==='plaza'||kind==='deck'||kind==='tower'?0:.44;
    const right=shop?-.164+.984*cross:0,along=shop ? .491-.135*cross:forward;
    const ride=actor.travel?between(actor.travel.start,actor.travel.end,(time%100)/100):undefined;
    const x=actor.at.x+(site?site.x+along*Math.sin(turn)+right*Math.cos(turn)-actor.at.x:0)*enter;
    const z=actor.at.z+(site?site.z+along*Math.cos(turn)-right*Math.sin(turn)-actor.at.z:0)*enter;
    const facing=turn+(kind==='bench'||kind==='deck'?0:Math.PI);
    const angle=actor.heading+Math.atan2(Math.sin(facing-actor.heading),Math.cos(facing-actor.heading))*enter;
    const dayStep=reduced?0:Math.sin(time*.011+actor.serial);
    const still=actor.wait>0||actor.phase==='line'||actor.phase==='meet'||actor.phase==='watch';
    const camera=actor.role==='photographer'&&actor.phase==='watch'?1:isWild(kind)?enter:0;
    const moving=still||ride?0:(1-enter)*dayStep,breath=reduced?0:Math.sin(time*.006+actor.serial);
    const effect=Math.sin(t*Math.PI),wave=reduced?0:Math.sin(t*tau*2);
    const seated=ride?ride.sit:sit?enter:shop&&!keep?enter*smooth(Math.max(0,Math.min(1,(elapsed-32)/5))):0;
    const attraction=!!ride&&actor.travel?.mode!=='train'&&actor.phase==='aboard';
    const playing=attraction&&ride.sit<.5&&!reduced;
    const stride=playing?Math.sin(time*.015+actor.serial):0;
    const excited=attraction&&!reduced?Math.sin(time*.01+actor.serial)*.16:0;
    const grip=actor.travel?.mode==='zipline'||actor.travel?.mode==='swings';
    const hands=attraction?(grip?-1.497:actor.travel?.mode==='coaster'?-1.656+excited:
        actor.travel?.mode==='splash'?-.93+excited:playing?-.174:0):0;
    const bite=carry&&!reduced?seated*Math.sin(Math.PI*(elapsed-33)/13)**2:0;
    const display=gifted?(order.goods==='tote' ? .36:order.goods==='heart'||order.goods==='balloon'?1.04:1.72):0;
    const pose=gifted&&serving&&elapsed>34?wave:0;
    const sip=kind==='spring'?effect:0,toss=kind==='bin'?effect:0;
    const celebrate=kind==='plaza'?enter:0;
    const stepUp=enter*(kind==='tower'?1.585:kind==='deck' ? .201:kind==='plaza' ? .067:0);
    const view=kind==='tower'?effect:0,sign=kind==='info'?effect:0;
    const photo=kind==='deck'?effect:0,bag=kind==='carpark'?effect:0;
    return {
        x:ride?.x??x,z:ride?.z??z,grade:ride?.grade??0,sit:ride?.sit??0,angle:ride?.angle??angle+pose*.285+view*wave*.51+celebrate*(reduced?0:t*tau),
        hips:ride?.hips??actor.height+.527-.222*seated+Math.abs(moving)*.022+stepUp,
        hidden:inside&&enter>.7,
        pitch:sip*.52+toss*.23+.27*bag+(kind==='lounge'?-.18*seated:0)+breath*.018,
        leftArm:hands-.47*stride-2.08*camera-2.26*view-1.68*sign-1.06*bag-.51*moving-.94*seated-1.63*sip+celebrate*(-2.51+wave*.3),
        rightArm:hands+.47*stride-Math.max((attraction?0:display)+pose*.18,1.55*reach)-1.25*bite-2.08*camera-2.29*view+photo*(-2.62+wave*.36)-.83*bag+.51*moving-.98*seated-1.52*toss+celebrate*(-2.61+wave*.38),
        thighs:[.52*moving+.43*stride,-.52*moving-.43*stride].map(a=>a-seated*Math.PI/2),
        knee:seated*1.53+Math.abs(stride)*.27,
        carry:!attraction&&showing&&(keep||elapsed<duration-8)?order.goods:null,
        snap,
        exchange:!!collect&&elapsed<HANDOFF_TICK?reach:0,
        badge:serving&&enter>.3&&(!shop||carry),
        raised:inside?2.17:kind==='lounge'?2:1.33+stepUp
    };
}
type Part='body'|'shirt'|'arm'|'thigh'|'shin'|'note'|'camera'|'crowd'|'flash'|'uniform'|'broom'|'spade'|'pail'|'medicine'|'toolbox'|'crate'|'pennant'|'clipboard'|Goods|'payment';
function figure(part:Part){
    const {oval,drum,box,beam,finish}=sculpt(),skin='#cf8757',hair='#452f28',navy='#355363';
    if(part==='uniform'){
        drum('#ffffff',0,.688,0,.147,.119,.124);
        box('#ffffff',0,.634,.109,.279,.036,.174);
    }else if(part==='broom'||part==='spade'){
        beam('#ac6337',0,-.412,.124,0,.421,-.079,.019);
        if(part==='broom'){
            for(let i=-2;i<=2;i++)beam('#f0c653',i*.026,-.379,.127,i*.041,-.581,.182,.028);
        }else box('#637e81',0,-.456,.134,.164,.216,.044);
    }else if(part==='pail'){
        drum('#567584',0,-.098,0,.092,.218,.147);
        drum('#71c7ea',0,.014,0,.139,.013);
        for(const side of [-1,1])beam('#c8d5cf',side*.139,0,0,0,.122,0,.009);
    }else if(part==='pennant'){
        drum('#b98651',0,.103,0,.018,.593);
        box('#e85234',.133,.31,0,.268,.168,.036);
        box('#ffde63',.078,.31,0,.069,.168,.041);
    }else if(part==='clipboard'){
        box('#845632',0,.042,0,.226,.303,.036);
        box('#fff6d9',0,.036,-.021,.185,.24,.009);
    }else if(part==='medicine'||part==='toolbox'||part==='crate'){
        box(part==='medicine'?'#fff5db':part==='toolbox'?'#51668b':'#b16934',0,-.067,0,.29,.194,.175);
        if(part==='medicine'){
            box('#298863',0,-.059,0,.038,.139,.18);
            box('#298863',0,-.059,0,.137,.04,.182);
        }else if(part==='toolbox')box('#efaf45',0,-.031,0,.299,.028,.182);
        else for(const side of [-1,1])oval(side===1?'#5caf42':'#e35331',.06*side,.03,0,.071,.075,.078);
    }else if(part==='flash'){
        oval('#fff7cc',0,0,0,.158,.158,.158);
        for(let i=0;i<8;i++)beam('#ffffdd',0,0,0,.274*Math.cos(i*tau/8),.274*Math.sin(i*tau/8),0,.043,.009);
    }else if(part==='payment'){
        drum('#ffbd23',0,.013,0,.089,.042);
    }else if(part==='camera'){
        box('#293e41',0,0,0,.238,.167,.122);
        drum('#ebcd81',.067,.088,0,.024,.035);
        oval('#56999b',0,0,.063,.071,.068,.071);
    }else if(part==='crowd'){
        // A single tinted figure for the distant crowd. The full set of
        // reservations and payments remains active at all densities.
        box('#ffffff',0,.175,0,.279,.36,.19);
        box('#ffe8bc',0,.471,.01,.228,.26,.229);
        box('#ffdb93',0,.612,.03,.291,.067,.299);
        for(const side of [-1,1])box('#727e9a',side*.069,-.246,0,.107,.502,.126);
    }else if(part==='body'){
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
    }else if(part==='note'){
        drum('#fff4bc',0,.012,0,.12,.052,.057,6);
        oval('#57b582',0,.129,0,.18,.167,.18);
        box('#f0ffd5',0,.134,0,.058,.191,.338);
        box('#f0ffd5',0,.134,0,.183,.058,.339);
    }else return handheld(part);
    return finish();
}
/** Hip, thigh, knee, torso and shoulder pivots share a small set of buffers.
 * Changing a pose only updates matrices. No per-guest scene clones. */
export function createParkPeople(map:MapSize){
    const group=new Group(),material=new MeshLambertMaterial({vertexColors:true});
    const parts=new Map<Part,InstancedMesh<BufferGeometry,MeshLambertMaterial>>();
    const root=new Object3D(),joint=new Object3D(),matrix=new Matrix4(),tint=new Color();
    function place(part:Part,parent:Matrix4,x:number,y:number,z:number,pitch:number,color?:string){
        let mesh=parts.get(part);
        if(!mesh){
            mesh=new InstancedMesh(figure(part),material,216);
            mesh.count=0;mesh.frustumCulled=false;mesh.name='Visitor '+part;
            group.add(mesh);parts.set(part,mesh);
        }
        joint.position.set(x,y,z);joint.rotation.set(pitch,0,0);joint.updateMatrix();
        matrix.multiplyMatrices(parent,joint.matrix);
        mesh.setMatrixAt(mesh.count,matrix);
        if(color)mesh.setColorAt(mesh.count,tint.set(color));
        mesh.count++;
    }
    const torso=new Matrix4(),knee=new Matrix4(),hand=new Matrix4();
    function update(view:VisitView,time:number,reduced:boolean){
        for(const m of parts.values())m.count=0;
        let detailed=0;
        for(const a of view.actors){
            const pose=servicePose(a,time,reduced),pos=toScene(pose,map,0);
            const size=a.role==='child' ? .71:a.role==='student' ? .9:1;
            const colour=profiles[a.role].colour;
            root.position.set(pos.x,pose.hips-(1-size)*(.527-.468*pose.sit),pos.z);
            root.scale.setScalar(size);
            root.rotation.set(-pose.grade,pose.angle,0,'YXZ');root.updateMatrix();
            if(pose.snap)place('flash',root.matrix,0,.587,.456,0);
            if(pose.badge)place('note',root.matrix,0,pose.raised-pose.hips,0,0);
            if(pose.hidden)continue;
            if(detailed>=24&&!a.travel&&!pose.carry&&!pose.badge&&a.phase!=='watch'&&a.phase!=='serve'){
                place('crowd',root.matrix,0,0,0,0,colour);continue;
            }
            detailed++;
            place('body',root.matrix,0,0,0,pose.pitch);
            torso.copy(matrix);
            place('shirt',torso,0,0,0,0,colour);
            if(a.role==='photographer')place('camera',torso,0,a.phase==='watch' ? .464:.199,.212,0);
            for(const side of [-1,1]){
                place('arm',torso,side*.175,.293,0,side<0?pose.leftArm:pose.rightArm);
                if(side===1&&(pose.carry||pose.exchange>.28)){
                    hand.copy(matrix);
                    place(pose.carry??'payment',hand,0,-.326,.023,-pose.rightArm-pose.pitch);
                }
                place('thigh',root.matrix,side*.079,0,0,pose.thighs[side<0?0:1]);
                knee.copy(matrix);
                place('shin',knee,0,-.245,0,pose.knee);
            }
        }
        // A short uniformed work animation marks the actual service cell.
        // Cosmetic movement never creates another guest or path reservation.
        const busy=new Map<string,number>();
        for(const w of view.staff??[]){
            const key=w.x+','+w.z,index=busy.get(key)??0;
            busy.set(key,index+1);
            const point={x:w.x+(index%2 ? .08:.92),z:w.z+.15+Math.floor(index/2)*.31};
            const pos=toScene(point,map,0);
            const duty=jobs[w.role],prop:Part=w.role==='keeper'?'pail':w.role==='gardener'?'spade':
                w.role==='cleaner'?'broom':w.role==='guide'?'pennant':w.role==='manager'?'clipboard':
                w.role==='vendor'?'crate':w.role==='vet'?'medicine':'toolbox';
            const stroke=reduced?0:Math.sin(w.age*.41);
            // Ease into the work pose without scaling the adult rig or
            // carrying a child's transform into the next service call.
            const progress=reduced?1:Math.max(0,Math.min(1,w.age/3,(24-w.age)/4));
            const lean=progress*progress*(3-2*progress);
            root.position.set(pos.x,.606+stroke*.013*lean,pos.z);
            root.scale.setScalar(1);
            root.rotation.set(0,(index%2?1:-1)*.92,0,'YXZ');root.updateMatrix();
            place('body',root.matrix,0,0,0,(.08+stroke*.055)*lean);
            torso.copy(matrix);
            place('shirt',torso,0,0,0,0,duty.tint);
            place('uniform',torso,0,0,0,0,duty.tint);
            for(const side of [-1,1]){
                const angle=(prop==='pennant'?-1.86:prop==='clipboard'?-1.53:-1.08)+stroke*.35*side;
                const reach=-.86+(angle+.86)*lean;
                place('arm',torso,side*.176,.293,0,reach);
                if(side===1){
                    hand.copy(matrix);
                    place(prop,hand,.05,-.326,.037,-reach+(-.08+stroke*.166)*lean);
                }
                place('thigh',root.matrix,side*.078,0,0,-.17);
                knee.copy(matrix);
                place('shin',knee,0,-.245,0,.26);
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
