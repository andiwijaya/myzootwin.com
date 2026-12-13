import {Box3,CircleGeometry,Group,Mesh,MeshBasicMaterial,MeshLambertMaterial,Vector3,
    type BufferGeometry,type OrthographicCamera} from 'three';
import {animals,type Wild} from '../park/regions.ts';
import {sizeAt} from '../park/life.ts';
import {STATION,path,aquatic,wet} from '../park/zone-route.ts';
import type {RangeActor} from '../park/wildlife.ts';
import {toScene,type MapSize} from '../world/scene-coordinates.ts';
import {sculpt} from './park-sculpt.ts';
import {animate} from './wildlife-motion.ts';
import {buildPuppet,forms} from './wildlife-shapes.ts';
import type {Puppet} from './wildlife-rig.ts';

const ground=.089;
function bowl(k:Wild,food:boolean,full:boolean){
    const {oval,drum,leaf,finish}=sculpt(),a=animals[k];
    const r=Math.min(.286,a.reach*.357),h=forms[k].dish;
    const ice=a.zone==='polar'||aquatic(k);
    drum(ice?'#417393':'#915e44',0,h*.43,0,r*.82,h*.86,r);
    drum(ice?'#c4f4fd':'#e5ae67',0,h*.916,0,r,h*.168,r*1.014);
    drum(!full?'#765a47':food?'#b45d3a':'#47bdd9',0,h,0,r*.874,.008);
    if(!full)return finish();
    if(!food){
        oval('#cefff8',r*.42,h+.009,0,r*.079,.012,r*.46);
        if(aquatic(k))for(let i=0;i<4;i++)oval('#c3f6fd',.08*Math.sin(i*4.7),h+.05+.1*i,.07*Math.cos(i),.04,.04,.038);
    }else if(ice){
        for(let i=-1;i<=1;i++)oval(i?'#6e9daa':'#b0c9c5',i*r*.43,h+.038,0,r*.29,.056,r*.82,.21*i);
    }else for(let i=0;i<7;i++){
        const t=i*2.398,x=r*.57*Math.cos(t),z=r*.57*Math.sin(t);
        if(a.body==='varanid'||a.body==='cat')oval(i%2?'#d48166':'#b65a50',x,h+.025,z,r*.34,.057,r*.26);
        else if(a.body==='ape'||a.body==='monkey'||a.body==='bird'||a.body==='ratite'||k==='sunBear')oval(i%2?'#ffca4b':'#e6573a',x,h+.043,z,.058,.061,.058);
        else leaf(i%2?'#67aa3c':'#acdb4f',0,h,0,t,r,.12,.062);
    }
    return finish();
}
function plaything(k:Wild,nursery:boolean){
    const {oval,beam,drum,leaf,finish}=sculpt(),spec=animals[k];
    if(spec.body==='ape'&&nursery){
        beam('#925637',0,0,-.81,0,2.216,-.81,.057);
        beam('#925637',0,0,.81,0,2.216,.81,.057);
        beam('#bd894a',0,2.216,-.86,0,2.216,.86,.058);
    }else if(spec.gesture==='balance'){
        for(const i of [-1,1]){
            const z=i*.46;
            beam('#785039',-.44,.036,z,.27,.359,z,.058,.039);
            beam('#bf8b45',-.46,.376,z,.46,.376,z,.071,.064);
            for(let j=0;j<5;j++)leaf(j%2?'#539742':'#a5c54c',-.43,.393,z,2.4*j,.26,.07*j,.083);
        }
        for(let j=-3;j<=3;j++)beam(j%2?'#cf9a5c':'#ae7235',j*.14,.423,-.54,j*.14,.423,.54,.065);
    }else if(k==='sunBear'){
        beam('#6e472e',0,.131,-.38,0,.131,.38,.142,.129);
        for(let i=-1;i<=1;i++)drum(i?'#d38d26':'#f7ba3c',0,.294,.106*i,.069,.066,undefined,6);
        for(const z of [-.379,.379])oval('#d3a765',0,.128,z,.111,.105,.016);
    }else if(spec.gesture==='pounce'){
        oval('#e76336',0,0,0,.18,.18,.18);
        drum('#ffe09a',0,0,0,.163,.063);
    }else if(wet(k)){
        for(let j=0;j<8;j++){
            const t=j*.7854;
            oval('#cfefeb',Math.cos(t)*.523,.014,Math.sin(t)*.46,.096,.025,.039,-t);
        }
    }else{
        oval('#e5a941',0,0,0,.122,.124,.121);
        oval('#f4c263',.027,.029,0,.105,.112,.105);
    }
    return finish();
}

type Row={rig:Puppet;bowls:Mesh[];shadow:Mesh;toy:Mesh;nursery:boolean};
export function createExhibits(map:MapSize){
    const group=new Group(),bounds=new Map<string,Box3>(),rows=new Map<string,Row>();
    const paint=new MeshLambertMaterial({vertexColors:true});
    const shade=new MeshBasicMaterial({color:'#283421',transparent:true,opacity:.257,depthWrite:false});
    const circle=new CircleGeometry(1,18);circle.rotateX(-Math.PI/2);
    const stock=new Map<string,BufferGeometry>();
    function cached(key:string,build:()=>BufferGeometry){
        if(!stock.has(key))stock.set(key,build());
        return stock.get(key)!;
    }
    function remove(id:string){
        const row=rows.get(id);
        if(!row)return;
        group.remove(row.rig.mesh,...row.bowls,row.toy,row.shadow);
        row.rig.dispose();rows.delete(id);bounds.delete(id);
    }
    function spawn(id:string,kind:Wild,nursery:boolean,fine:boolean,male:boolean){
        const rig=buildPuppet(kind,fine,paint,male);
        rig.mesh.name=id;
        const bowls=[new Mesh(circle,paint),new Mesh(circle,paint)];
        const toy=new Mesh(cached(kind+'/toy/'+nursery,()=>plaything(kind,nursery)),paint);
        const shadow=new Mesh(circle,shade);
        group.add(...bowls,toy,shadow,rig.mesh);
        const row={rig,bowls,toy,shadow,nursery};
        rows.set(id,row);bounds.set(id,new Box3());
        return row;
    }
    const clip=new Vector3();
    function update(actors:RangeActor[],fraction:number,timeMs:number,reduced:boolean,selected=0,camera?:OrthographicCamera,low=false){
        for(const id of rows.keys())if(!actors.some(a=>a.id===id))remove(id);
        for(const a of actors){
            const {id,kind,lane,supply}=a,form=forms[kind],spec=animals[kind],young=lane>=0;
            const origin=toScene(a,map,4),close=selected===a.lot;
            // The full body and both food stands remain within a four-unit
            // margin. Avoid detailed meshes for distant and invisible lots.
            let fine=close&&!low;
            if(!low&&!close&&camera){
                const width=(camera.right-camera.left)/camera.zoom;
                if(width<(rows.get(id)?.rig.fine?15:11)){
                    clip.set(origin.x,1,origin.z).project(camera);
                    fine=Math.abs(clip.x)<1.7&&Math.abs(clip.y)<1.7;
                }
            }
            const size=young?sizeAt(kind,a.ticks+fraction):1,male=!!a.male&&size===1;
            let row=rows.get(id);
            if(!row||row.rig.kind!==kind||row.rig.fine!==fine||row.rig.male!==male||row.nursery!==young){
                remove(id);row=spawn(id,kind,young,fine,male);
            }
            const {rig,shadow,bowls,toy}=row,mesh=rig.mesh;
            const seen=!selected||close;
            for(const item of [mesh,shadow,...bowls])item.visible=seen;
            const p=path(kind,a.ticks+fraction,supply,size,lane),az=a.turn*Math.PI/2;
            const s=Math.sin(az),c=Math.cos(az);
            function at(o:Mesh,x:number,y:number,z:number){
                o.position.set(origin.x+c*x-s*z,ground+y,origin.z+s*x+c*z);
                o.rotation.set(0,-az,0);o.scale.setScalar(size);
            }
            at(mesh,p.x,0,p.z);mesh.rotation.y+=p.yaw;
            const m=animate(rig,p,timeMs/1000,reduced);
            for(const [i,b] of bowls.entries()){
                b.visible=seen&&lane!==-2;
                if(!b.visible)continue;
                const full=(i?supply.food:supply.water)>0;
                b.geometry=cached(kind+'/'+i+'/'+full,()=>bowl(kind,i===1,full));
                at(b,p.baseX,0,i?STATION:-STATION);
            }
            const sig=p.activity===spec.gesture||p.activity==='display'?p.pose:0;
            const perch=spec.gesture==='balance',honey=kind==='sunBear';
            const x=young&&spec.growth.space!==3?.54:1.86;
            const bar=young&&spec.body==='ape';
            const ball=spec.gesture==='pounce';
            toy.visible=seen&&(lane!==-2||perch&&!!sig)&&
                (perch?!!sig:bar||ball||(wet(kind)?!!sig:supply.play||honey&&!!sig));
            const h=wet(kind)||bar||perch||honey?0:ball?.165+.325*m.air:.12;
            const dx=perch?0:honey?.824:bar?.058:wet(kind)?.215:ball?.786+.168*m.air:.846;
            at(toy,p.baseX+x+dx*size,size*h,ball?.19*sig:0);
            if(perch)toy.scale.y*=sig*(spec.body==='monkey'?1.065:1);
            else if(ball)toy.rotation.x=.41+sig*2;
            else if(wet(kind))toy.scale.multiplyScalar(.75+.71*p.fraction);
            shadow.position.copy(mesh.position);
            shadow.position.y=ground+(wet(kind)?.02:spec.body==='varanid'?.052:.004);
            shadow.rotation.y=mesh.rotation.y;
            const w=size*(1-.45*m.air-.20*m.swing);
            shadow.scale.set(form.shadow*w,1,form.depth*w);
            const box=bounds.get(id)!;
            box.min.set(-form.shadow,0,-form.shadow).multiplyScalar(size).add(mesh.position);
            box.max.set(form.shadow,form.top+.571*m.swing+m.air,form.shadow).multiplyScalar(size).add(mesh.position);
        }
    }
    function portrait(id:string,turn:number,lane:number){
        const row=rows.get(id);
        if(!row)return;
        const {mesh,kind}=row.rig,{radius:r,top:h}=forms[kind];
        const origin=mesh.position.clone(),scale=mesh.scale.x;
        const b=new Box3(new Vector3(-r,-.355,-r),new Vector3(r,h+.365,r));
        b.min.multiplyScalar(scale).add(origin);b.max.multiplyScalar(scale).add(origin);
        const offset=new Vector3(),phase=row.rig.mesh.rotation.y+turn*Math.PI/2;
        // fitIsometricCamera already has an azimuth of atan2(14,16).
        const yaw=(phase-Math.atan2(14,16))*180/Math.PI+(lane===1?-44:43);
        return {bounds:b,azimuth:(yaw-turn*90+1080)%360,tilt:-13,
            area:{x:origin.x-14,z:origin.z-14,width:28,depth:28},
            follow(){
                const now=rows.get(id)?.rig.mesh;
                if(!now)return;
                offset.subVectors(now.position,origin);
                offset.y+=h*.5*(now.scale.x-scale);
                return {offset,zoom:scale/now.scale.x};
            }};
    }
    function dispose(){
        for(const id of rows.keys())remove(id);
        for(const g of stock.values())g.dispose();
        stock.clear();group.clear();circle.dispose();paint.dispose();shade.dispose();
    }
    return {group,bounds,update,portrait,dispose};
}
