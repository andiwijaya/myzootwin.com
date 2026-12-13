import {Vector3,type Bone} from 'three';
import {animals} from '../park/regions.ts';
import type {Path} from '../park/zone-route.ts';
import type {Puppet} from './wildlife-rig.ts';
import {forms,sides,type Limb} from './wildlife-shapes.ts';

const down=new Vector3(0,-1,0),delta=new Vector3();
const start=new Vector3(),knee=new Vector3(),end=new Vector3(),out=new Vector3();
const tau=2*Math.PI;
function span(b:Bone,from:Vector3,to:Vector3,length:number){
    b.position.copy(from);
    delta.subVectors(to,from);
    b.scale.y=delta.length()/length;
    b.quaternion.setFromUnitVectors(down,delta.normalize());
}
const base=new Vector3(),tip=new Vector3();
function placeLimb(rig:Puppet,body:Bone,l:Limb,pair:string,i:number,
    phase:number,walk:number,amplitude:number,rest:number,air:number,lift:number,swing:number,grip:number){
    const {get,kind}=rig,b=animals[kind].body,fore=pair==='front';
    const lizard=b==='varanid',hand=b==='ape'&&fore,bird=b==='penguin';
    const n=pair+i,foot=get(n+'Foot');
    start.set(l.x*i,l.y,l.z).applyQuaternion(body.quaternion).add(body.position);
    const step=phase+(i===-1?Math.PI:0)+(fore?bird?0:Math.PI*.77:0);
    const cycle=(step/tau+1)%1,stance=.63;
    const flight=Math.max(0,(cycle-stance)/(1-stance));
    const stride=cycle<stance?.5-cycle/stance:flight*flight*(3-2*flight)-.5;
    const reach=Math.sin(Math.PI*flight);
    const stepZ=amplitude*stride*stance*walk;
    const pitch=walk*reach;
    end.set(i*(l.x+(lizard?.142:hand?.027:.01)),
        l.foot+pitch*(bird?.053:.12)+air,
        l.z+stepZ+(fore?.044:-.028)+l.bend*.16*rest);
    if(bird)end.z-=rest*.09;
    if(hand){
        end.z+=.155;
        end.lerp(tip.set(i*.37,grip,.058-.195*swing),lift);
    }
    if(lift&&!fore){
        end.y+=lift*(.706+.09*i*swing);
        end.z+=swing*.131+lift*.173;
    }
    if(b==='cat')end.z+=air*(fore?.7:-.6);
    // Solve a two-link bend, preserving the support limb's foot contact.
    // The varanid has splayed elbows and the cat's front elbow folds back.
    const distance=delta.subVectors(end,start).length(),length=l.length;
    const h=Math.sqrt(Math.max(.0007,length*length-distance*distance))*.5;
    out.set(i*(lizard?1:hand?.67:.15),.02,l.bend*(lizard?.43:1));
    delta.normalize();out.addScaledVector(delta,-out.dot(delta)).normalize();
    knee.lerpVectors(start,end,.5).addScaledVector(out,h);
    span(get(n+'Upper'),start,knee,length*.5);
    span(get(n+'Lower'),knee,end,length*.5);
    foot.position.copy(end);
    foot.rotation.set(.28*pitch+(hand?-1.5*lift:0),i*(lizard?.37:.073),0);
}

/** The same pose drives the nursery, the overview and a still photograph.
 * Simulation time and distance are inputs so a paused frame never drifts. */
export function animate(rig:Puppet,p:Path,seconds:number,reduced=false){
    const {get,kind}=rig,spec=animals[kind],f=forms[kind];
    const t=reduced?0:seconds,b=spec.body,wave=Math.sin(t*1.95);
    const stop=p.pose,act=p.activity;
    const food=act==='eat'||act==='drink'||act==='graze'||act==='checkWater'?stop:0;
    const rest=act==='rest'?stop:0;
    const excite=p.boost?1.18:1,weight=act===spec.gesture||act==='display'?stop:0;
    const flight=act==='fly'?stop:0,bough=act==='balance'||act==='display'?stop:0;
    const water=act==='swim'||act==='wallow'?stop:0;
    const rush=act==='sprint'?stop:0;
    const swing=b==='ape'?weight:0,bask=b==='varanid'?weight:0;
    const jump=act==='pounce'?stop:0,dive=act==='dive'?stop:0;
    const stroke=reduced?0:Math.sin(tau*p.fraction*2);
    const air=jump*Math.sin(p.fraction*Math.PI)**4*.312*excite;
    const drag=swing*stroke*excite;
    const walk=p.moving?p.walk:rush?rush:b==='monkey'?bough:.157*water;
    const phase=p.travel*tau/(f.stride*Math.max(.65,p.size))+
        (bough||water?2*tau*p.fraction:0),step=Math.sin(phase)*walk;
    const bird=b==='penguin';
    const lean=b==='elephant'?.067*food:b==='ungulate'||b==='ratite'?.361*food:bird?.893*food+.395*rest:b==='ape'?.446*food:.183*food;
    const crouch=f.drop*(rest+.46*food+.41*jump+.53*bask);
    const bob=(bird?.042:.026)*Math.abs(step);
    const body=get('body'),head=get('head'),root=get('root');
    root.rotation.x=dive*(1.43+.21*stroke);
    const branch=b==='monkey'?.519:.483;
    root.position.set(bough*.084*stroke+flight*.143*stroke,bough*branch+
        flight*(.691+.118*stroke)-water*(b==='elephant'?.571:.401)+dive*(.255-.154*Math.sin(Math.PI*p.fraction)),
        .195*drag+jump*.21*Math.sin(p.fraction*Math.PI)+dive*(-.466+.15*Math.sin(p.fraction*Math.PI)));
    const tilt=lean-.145*swing+.134*jump*stroke;
    const h=f.y+bob+.011*wave-crouch+air+.611*swing;
    body.position.set(step*(bird?.044:.009),h,-.053*food);
    body.rotation.set(tilt,step*(b==='varanid'?.219:.047),step*(bird?.129:.027)+.038*drag+.132*water*stroke);
    body.scale.set(1+wave*.012,1+wave*.014,1);
    const pitch=food*(bird?.89:b==='varanid'?.33:.649)+rest*.27+wave*.038*(1-food)-
        weight*(b==='varanid'?.246:.116);
    const blink=reduced?0:Math.max(0,Math.cos(t*1.79+spec.ticks))**102;
    const chew=food*(.5+.5*Math.sin(8*t));
    head.rotation.set(pitch,(1-food)*(.179*Math.sin(t*.86)+.084*step+bask*.2),
        (bird?.103:.039)*step+.038*wave);
    head.scale.setScalar(1+.23*(1-p.size)*(1-food));
    head.position.set(body.position.x,
        f.head+h-f.y-.08*rest+.009*Math.sin(1.91*t),f.forward+.024*wave+.034*step);
    base.set(0,f.lip,f.nose).applyQuaternion(head.quaternion);
    end.set(0,f.dish+.02+.017*chew,spec.reach).sub(base);
    if(b==='elephant')head.position.lerp(tip.set(0,1.087,.649),food);
    else head.position.lerp(end,food);
    if(kind==='rusa')head.rotation.y+=.433*weight*stroke;
    if(kind==='sunBear'){
        head.position.y-=.282*weight;
        head.rotation.x+=.346*weight;
    }
    if(kind==='cassowary')head.rotation.y+=.251*step;
    get('eyes').scale.set(1,1-.89*blink,1);
    get('eyes').position.y=-.012*blink;
    get('jaw').position.y=-.024*chew;
    start.set(0,f.shoulder,f.anchor).applyQuaternion(body.quaternion).add(body.position);
    end.set(0,-f.neck*.15,-f.neck*.28).applyQuaternion(head.quaternion).add(head.position);
    span(get('neck'),start,end,.36);
    islandPose(rig,t,food,rest,weight,stroke,chew);
    for(const i of sides){
        placeLimb(rig,body,f.rear,'rear',i,phase,walk,f.stride,rest,air,swing,drag,0);
        if(f.front)placeLimb(rig,body,f.front,'front',i,phase,walk,f.stride,rest,air,swing,drag,2.214);
        if(bird){
            const wing=get('wing'+i);
            wing.position.set(i*.191,.277,.034).applyQuaternion(body.quaternion).add(body.position);
            wing.rotation.set(.304+tilt+.147*step*i+dive*.46*stroke,.08*i,
                i*(.285+.094*wave+.186*walk+.857*dive+rest*.183));
        }
    }
    if(b==='varanid'){
        const tongue=get('tongue');
        const extend=food*.48+(1-food)*(1-rest)*Math.max(0,Math.cos(t*3.76))**8;
        tongue.scale.z=.04+.96*extend;
        tongue.position.z=.216*(1-tongue.scale.z);tongue.position.y=.014*extend*wave;
    }
    if(f.tail){
        const [z,y,length,,count]=f.tail;
        start.set(0,y,z).applyQuaternion(body.quaternion).add(body.position);
        for(let j=0;j<count;j++){
            const v=(j+.5)/count;
            const angle=(b==='cat'?.388:.155)*Math.sin(t*1.68+v*3.15)+step*.19+rest*v*.76;
            const lift=b==='cat'?-.617+.85*v*v+.22*wave*excite:b==='varanid'?-.266+.128*v:
                b==='elephant'?-1.228+.21*v:b==='monkey'?.136+.451*stroke*weight+.256*wave:0;
            const dz=-Math.cos(angle)*Math.cos(lift),w=length/count;
            end.copy(start);end.x+=w*Math.sin(angle)*Math.cos(lift);
            end.z+=w*dz;end.y=Math.max(.038,end.y+w*Math.sin(lift));
            span(get('tail'+j),start,end,w);start.copy(end);
        }
    }
    return {food,rest,weight,dive,air,swing};
}
function islandPose(rig:Puppet,t:number,bite:number,rest:number,gesture:number,stroke:number,chew:number){
    const {kind,get,male}=rig,head=get('head'),body=get('body');
    const wave=Math.sin(t*1.64),f=forms[kind],party=animals[kind].body;
    const active=gesture*stroke;
    if(kind==='rusa'||kind==='sumatranElephant')for(const i of sides){
        const ear=get('ear'+i);
        ear.rotation.y=(kind==='rusa'?.162:.102)*i*(wave+active*1.43);
        ear.rotation.z=.054*wave-.131*active*i;
    }
    if(kind==='sunBear'){
        const tongue=get('tongue');
        const out=(1.06+.12*wave)*gesture+.4*chew;
        tongue.scale.setScalar(.01+out);
        tongue.position.set(0,-.117*(1-out),.186*(1-out));
    }
    if(kind==='tapir')get('snout').rotation.set((1-bite)*.146*wave,.068*active,0);
    if(party==='bird'){
        for(const i of sides){
            const wing=get('wing'+i);
            wing.position.set(i*.105,.083,.011).applyQuaternion(body.quaternion).add(body.position);
            const soar=kind==='cockatoo'?gesture:0;
            wing.rotation.set(.917+.12*wave-.736*soar,.151*i,
                i*(.104+soar*(1.3+.943*stroke)+(kind==='paradise'?.236*gesture:0)));
            if(kind==='paradise'&&male){
                const fan=get('fan'+i);
                fan.position.set(.066*i,.059,-.075).add(body.position);
                fan.rotation.set(.213+gesture*(1.774+.276*stroke),i*(-.04-.231*gesture),.315*active*i);
            }
        }
        if(kind==='cockatoo')get('crest').rotation.x=-.734-.241*wave+.864*gesture;
    }
    if(party==='elephant'){
        // Trace a drooping curve from the nose down to the actual dish.
        // Each section follows its two endpoint samples, even on a turn.
        start.set(0,f.lip,f.nose).applyQuaternion(head.quaternion).add(head.position);
        const x=start.x,y=start.y,z=start.z;
        const tx=(1-bite)*(.187*wave+.324*active);
        const ty=(1-bite)*(.253+.138*wave+.367*gesture)+bite*(f.dish+.024+.01*chew);
        const tz=(1-bite)*(.906+.265*gesture)+bite*animals[kind].reach;
        for(let j=0;j<9;j++){
            const u=(j+1)/9,bulge=Math.sin(u*Math.PI);
            end.set(x+(tx-x)*u,y+(ty-y)*u-.054*bulge*(1-bite-rest),
                z+(tz-z)*u+bulge*(.187+.083*gesture));
            span(get('trunk'+j),start,end,.124);start.copy(end);
        }
    }
}
