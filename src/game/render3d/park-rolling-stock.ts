import {Group,Mesh,MeshLambertMaterial,InstancedMesh,Object3D,Matrix4,type BufferGeometry} from 'three';
import {sculpt} from './park-sculpt.ts';
import {liveries,type Train} from '../park/train.ts';
import {carriage,rolling,wheelRadius} from '../park/transit-view.ts';
import type {Alignment} from '../park/railway.ts';

const charcoal='#193842',brass='#ffbd45',cream='#ffe8ae',rubber='#243238';
const trim=['#9cd5a7','#ff9970','#80d2f4'];
function rollingBody(t:Train,engine:boolean){
    const paint=liveries[t.paint],accent=trim[t.theme],gold=t.seen.length===3;
    const {box,beam,oval,drum,finish}=sculpt();
    box(charcoal,0,.386,0,.759,.088,engine?1.54:1.38);
    box(paint,0,.458,0,.786,.083,engine?1.51:1.35);
    for(const side of [-1,1]){
        box(brass,side*.394,.454,0,.014,.037,1.33);
        box(rubber,0,.322,side*.74,.131,.086,.23);
    }
    if(engine){
        // Rounded boiler, smoke box, stack and three brass bands.
        beam(paint,0,.782,-.36,0,.782,.668,.309);
        for(const z of [-.08,.29,.57])beam(brass,0,.782,z,0,.782,z+.037,.317);
        beam(charcoal,0,.782,.637,0,.782,.746,.315);
        beam('#496169',0,.782,.743,0,.782,.77,.224);
        beam(cream,0,.782,.768,0,.782,.801,.144);
        beam('#fff5a1',0,.782,.8,0,.782,.815,.113);
        drum(charcoal,0,1.205,.446,.128,.362,.101);
        drum(charcoal,0,1.441,.446,.11,.157,.198);
        drum(brass,0,1.499,.446,.192,.034);
        drum('#213437',0,1.53,.446,.144,.02);
        drum(brass,0,1.115,.092,.094,.204);
        oval('#ffe17d',0,1.232,.092,.117,.068,.117);
        box(paint,0,.71,-.477,.8,.49,.516);
        for(const sign of [-1,1]){
            for(const z of [-.706,-.252])box(cream,sign*.337,1.169,z,.068,.594,.063);
            box(accent,sign*.371,1.138,-.496,.02,.361,.394);
            box(brass,sign*.386,1.139,-.494,.022,.386,.023);
            beam(brass,sign*.413,.667,-.458,sign*.413,.667,-.523,.151);
            beam(cream,sign*.432,.667,-.458,sign*.432,.667,-.476,.096);
            beam(charcoal,sign*.325,.457,.734,sign*.39,.194,.875,.03);
            for(let i=0;i<3;i++)beam('#cb4733',sign*(i+.45)*.096,.403,.756,sign*(i+.45)*.128,.21,.878,.026);
        }
        box('#e65538',0,.186,.867,.852,.067,.162);
        box(charcoal,0,1.458,-.478,.941,.108,.747);
        box(gold?brass:paint,0,1.525,-.478,.812,.072,.667);
        for(let i=-1;i<=1;i++)box(cream,i*.074,1.19,-.216,.037,.437,.053);
        if(gold)for(let i=-1;i<=1;i++)oval(brass,i*.176,1.589,-.478,.074,i===0 ? .146 : .098,.074);
    }else{
        box('#e3a866',0,.508,0,.721,.03,1.316);
        for(const z of [.265,-.347]){
            // Match the rider hip transform in transit-view.
            box(accent,0,.639,z,.658,.139,.341);
            box(paint,0,.776,z-.228,.691,.391,.072);
            box(cream,0,.978,z-.228,.72,.046,.098);
        }
        for(const sign of [-1,1]){
            box(paint,sign*.389,.579,0,.047,.169,1.34);
            for(const z of [-.622,.623]){
                beam(cream,sign*.375,.586,z,sign*.375,1.542,z,.024);
                beam(brass,-.369,.87,z,.369,.87,z,.022);
            }
            // Rolled-back cloth sunshades leave the two seats visible.
            beam(accent,sign*.367,1.568,-.68,sign*.367,1.568,.68,.063);
            box(gold?brass:cream,sign*.372,1.506,0,.042,.072,1.339);
        }
        for(const z of [-.625,.625]){
            beam(brass,-.365,1.548,z,.365,1.548,z,.026);
            box(paint,0,.655,z,.703,.217,.064);
        }
    }
    return finish();
}
function wheel(){
    const {beam,finish}=sculpt();
    beam(rubber,-.053,0,0,.053,0,0,wheelRadius);
    for(const s of [-1,1]){
        beam('#af5134',.05*s,0,0,.06*s,0,0,.115);
        for(let i=0;i<6;i++){
            const a=i*Math.PI/3;
            beam(brass,.061*s,0,0,.062*s,.108*Math.cos(a),.108*Math.sin(a),.013);
        }
        beam(cream,.061*s,0,0,.079*s,0,0,.037);
    }
    return finish();
}
/** Body frames follow the tangent and gradient independently. All twelve
 * wheels share one draw call and rotate by the actual distance traveled. */
export function rollingStock(t:Train,material:MeshLambertMaterial){
    const group=new Group(),engine=rollingBody(t,true),coach=rollingBody(t,false);
    const cars=[engine,coach,coach].map((g,i)=>{
        const m=new Mesh(g,material);
        m.name=i?'Safari coach '+i:'Safari locomotive';
        group.add(m);return m;
    });
    const rims=new InstancedMesh<BufferGeometry,MeshLambertMaterial>(wheel(),material,12);
    rims.name='Safari wheels';rims.frustumCulled=false;group.add(rims);
    const turn=new Object3D(),m=new Matrix4();
    function update(line:Alignment,train:Train,fraction:number){
        const x=rolling(line,train,fraction);
        const spin=Math.round(line.length/10/(Math.PI*2*wheelRadius))*Math.PI*2*x/line.length;
        let j=0;
        cars.forEach((body,i)=>{
            const p=carriage(line,x,i);
            body.position.set(p.x,p.y,p.z);
            body.rotation.set(-p.grade,p.angle,0,'YXZ');body.updateMatrix();
            for(const side of [-1,1])for(const end of [-1,1]){
                turn.position.set(side*.317,.255,end*(i ? .416 : .475));
                turn.rotation.set(spin,0,0);turn.updateMatrix();
                rims.setMatrixAt(j++,m.multiplyMatrices(body.matrix,turn.matrix));
            }
        });
        rims.instanceMatrix.needsUpdate=true;
    }
    return {group,update,dispose(){
        group.clear();engine.dispose();coach.dispose();rims.geometry.dispose();rims.dispose();
    }};
}
