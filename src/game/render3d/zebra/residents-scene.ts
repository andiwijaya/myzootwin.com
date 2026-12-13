import {individualBeat} from '../glb/expressions.ts';
import{zebraGroomAmount}from'../../animals/zebras/groom-contact.ts';
import {ZEBRA_NEEDS as N,ZEBRA_GROUND as G,ZEBRA_SOCIAL as S} from '../../animals/zebras/rules.ts';
import {Box3,Group,MeshStandardMaterial} from 'three';
import type {ZebraAnimal} from '../../core/zebra-state.ts';
import {sceneOrigin} from '../../world/scene-coordinates.ts';
import type {SceneCatalog} from '../scene-selection.ts';
import {createZebraGeometry,createZebraRig,type ZebraPose} from './rig.ts';
export function zebraPose(previous:ZebraAnimal,a:ZebraAnimal,alpha:number,timeMs:number,reduced=false):ZebraPose&{headYaw:number}{
 const blend=Math.max(0,Math.min(1,alpha)),moving=(b:ZebraAnimal)=>Math.hypot(b.motion.lastStep.x,b.motion.lastStep.z)>1e-8,trotting=(b:ZebraAnimal)=>b.currentBehavior==='trot'||b.currentBehavior==='follow-herd'&&Math.hypot(b.motion.lastStep.x,b.motion.lastStep.z)>G.speed+.005;
 const d=previous.motion.distanceWalked+(a.motion.distanceWalked-previous.motion.distanceWalked)*blend,phase=d*9,offsets=(b:ZebraAnimal)=>trotting(b)?[0,Math.PI,Math.PI,0]:[0,Math.PI,Math.PI/2,Math.PI*1.5],before=offsets(previous),after=offsets(a),transition=trotting(previous)!==trotting(a)||moving(previous)!==moving(a);
 // Diagonal pairs and actual distance give a light, faster cadence. Keep the
 // proven walk amplitudes inside the original collision capsule; blend changes.
 const gait=(knee=false)=>after.map((offset,i)=>{const value=(b:ZebraAnimal,o:number)=>moving(b)?(knee?Math.max(0,-Math.sin(phase+o))*.24:Math.sin(phase+o)*.20):0,next=value(a,offset),old=value(previous,before[i]!);return transition?old+(next-old)*blend:next;});
 const grooming=a.currentBehavior==='groom',groomAmount=grooming?zebraGroomAmount(a,blend):zebraGroomAmount(previous,0)*(1-blend);
 const grazing=a.currentBehavior==='graze',drinking=a.currentBehavior==='drink',sniffing=a.currentBehavior==='enrich',resting=a.currentBehavior==='rest',contact=grazing||drinking||sniffing,elapsed=(drinking?N.drinkTicks:sniffing?N.enrichTicks:N.grazeTicks)-a.motion.ticksLeft+blend,lower=contact?Math.max(0,Math.min(1,elapsed/N.headLowerTicks)):0;
 const beat=individualBeat(a.id),clock=timeMs+beat;
 const tailCycle=3400+beat%1201;
 const flick=(clock%tailCycle)/680;
 const swish=flick<1?Math.sin(2*Math.PI*flick)*Math.sin(Math.PI*flick)**2:0;
 const angle=a.motion.heading-previous.motion.heading;
 const follow=a.currentBehavior==='follow-herd';
 // Only the gaze trails a bend. Moving the root off its true route would
 // weaken clearance, introduce sliding hooves and shift feeding contacts.
 const lag=(1-blend*.6)*(.42+(beat%550)/1000);
 const glance=follow?-Math.atan2(Math.sin(angle),Math.cos(angle))*lag:Math.sin(clock/1160)*.032;
 // Once down, the lip target stays on the actual port in both rig families.
 // Chewing rotates the jaw independently of the head and planted legs.
 return{headYaw:reduced||contact||groomAmount>0?0:glance,mouth:groomAmount>0?{x:S.mouthX*groomAmount,y:1.31+(S.mouthY-1.31)*groomAmount,z:.8+(S.mouthZ-.8)*groomAmount}:contact?{y:1.31+((drinking||sniffing?N.waterHeight:N.feedHeight)-1.31)*lower,z:.8+(N.feedReach-.8)*lower}:undefined,bodyDrop:-.05*lower,neckPitch:resting?.025:!reduced&&a.currentBehavior==='idle'?.012*Math.sin(clock/2200):0,headPitch:resting?.035:0,jaw:grooming?(reduced?.015:.015+Math.sin(clock/190)*.01):contact&&!sniffing&&lower>=1?(reduced?.02:grazing?.064+.049*Math.sin(clock/107):.02+Math.sin(clock/150)*.015):0,legs:gait(),knees:gait(true),tail:reduced?0:Math.sin(clock/1550)*(resting?.03:.09)+swish*(resting?.12:.41),
 earLeft:reduced?0:Math.sin(clock/820)*.055+Math.abs(swish)*.17,earRight:reduced?0:Math.sin(clock/970)*.05-Math.abs(swish)*.16};
}
/** Render-only canonical residents. No spawning, counters, RNG or behavior invention. */
export function createZebraResidentsScene(catalog:SceneCatalog){
 const group=new Group();group.name='Zaki Zuri Mira and Kira';const assets=new Map<string,ReturnType<typeof createZebraGeometry>>(),models=new Map<string,{rig:ReturnType<typeof createZebraRig>;material:MeshStandardMaterial;current:ZebraAnimal;previous:ZebraAnimal;entry:SceneCatalog['batches'][number];low:boolean}>();let origin={x:6,z:5},disposed=false;
 const remove=(id:string)=>{const m=models.get(id);if(!m)return;catalog.batches=catalog.batches.filter(b=>b!==m.entry);catalog.identities.delete(id);catalog.bounds.delete(id);group.remove(m.rig.mesh);m.rig.dispose();m.material.dispose();models.delete(id);};
 return{group,sync(animals:readonly ZebraAnimal[],width:number,height:number,low=false,previousAnimals?:readonly ZebraAnimal[]){if(disposed)return;origin=sceneOrigin({width,height});for(const id of models.keys())if(!animals.some(a=>a.id===id))remove(id);for(const [i,a]of animals.slice(0,4).entries()){let m=models.get(a.id);if(m&&m.low!==low){remove(a.id);m=undefined;}if(!m){const key=a.id+':'+low;let asset=assets.get(key);if(!asset){asset=createZebraGeometry(a.id,low);assets.set(key,asset);}const material=new MeshStandardMaterial({vertexColors:true,roughness:.96}),rig=createZebraRig(asset.geometry,material),entry={mesh:rig.mesh,ranges:[{first:0,count:asset.triangles,id:a.id}]};rig.mesh.name=a.id;m={rig,material,current:structuredClone(a),previous:structuredClone(a),entry,low};models.set(a.id,m);catalog.batches.push(entry);group.add(rig.mesh);}m.previous=structuredClone(previousAnimals?.find(p=>p.id===a.id)??m.current);m.current=structuredClone(a);catalog.identities.set(a.id,{id:a.id,category:'object',kind:'zebra',residentName:a.name,ordinal:i+1,cell:{x:Math.floor(a.position.x),z:Math.floor(a.position.z)}});}},
 update(alpha:number,timeMs=0,reduced=false){if(disposed)return;const t=Math.max(0,Math.min(1,Number.isFinite(alpha)?alpha:0));for(const [id,m]of models){const p=m.previous,a=m.current,mesh=m.rig.mesh;mesh.position.set(p.position.x+(a.position.x-p.position.x)*t-origin.x,.079,p.position.z+(a.position.z-p.position.z)*t-origin.z);mesh.rotation.y=p.motion.heading+Math.atan2(Math.sin(a.motion.heading-p.motion.heading),Math.cos(a.motion.heading-p.motion.heading))*t;m.rig.apply(zebraPose(p,a,t,timeMs,reduced));catalog.bounds.set(id,new Box3().copy(mesh.boundingBox!).applyMatrix4(mesh.matrixWorld));}},
 dispose(){if(disposed)return;disposed=true;for(const id of [...models.keys()])remove(id);for(const asset of assets.values())asset.geometry.dispose();assets.clear();group.clear();},inspect:()=>({liveZebraModels:models.size,zebraGeometries:assets.size,zebraMaterials:models.size,zebraBones:[...models.values()].reduce((n,m)=>n+m.rig.bones.size,0),zebraTriangles:[...models.values()].reduce((n,m)=>n+m.rig.mesh.geometry.getAttribute('position').count/3,0),zebraSceneDisposed:disposed})};
}
