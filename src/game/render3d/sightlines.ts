import {Material, SkinnedMesh, Vector3, Vector4, type Camera, type Group, type Object3D} from 'three';
import type {AnimalSpecies} from './glb/articulation.ts';
import type {HabitatKind} from '../core/species.ts';
import {speciesKinds,type ResidentLayers} from './contact-shade.ts';

const targets:Record<AnimalSpecies,[string,number][]> = {
    macaw:[['body',.196],['head',.215]],
    elephant:[['body',1.13],['head',.79],['trunk7',.32]],
    lion:[['body',.49],['head',.38]],
    giraffe:[['body',.64],['neckUpper',.35],['head',.42]],
    zebra:[['body',.63],['head',.44]]
};

// Both points are in camera space. The camera looks down negative Z.
export function coverAt(point:Vector3,target:Vector4){
    if(target.w<=0||point.z-target.z<=.45*target.w)return 1;
    const d=Math.hypot(point.x-target.x,point.y-target.y)/target.w;
    const f=Math.max(0,Math.min(1,(d-.74)/.26));
    return .10+.90*f*f*(3-2*f);
}

const common=`
varying vec3 vCreekView;
uniform vec4 creekSubjects[12];
uniform int creekCount;
`;
const fragment=`
float creekAlpha = 1.0;
if(creekCount>0){
    float cover=1.0;
    for(int i=0;i<12;++i){
        if(i>=creekCount) break;
        vec4 subject=creekSubjects[i];
        vec3 dp=vCreekView-subject.xyz;
        if(dp.z>.45*subject.w){
            float radius=length(dp.xy)/subject.w;
            cover=min(cover,.10+.90*smoothstep(.74,1.,radius));
        }
    }
    creekAlpha=cover;
}
`;

export function createSightlines(){
    const subjects=Array.from({length:12},()=>new Vector4());
    const count={value:0},point=new Vector3();
    let disposed=false;
    const owned=new Map<Material,{detach:()=>void;blend:(active:boolean)=>void}>();
    const centers=Array.from({length:12},()=>new Vector3());
    let blending=false;
    function project(camera:Camera){
        for(let i=0;i<count.value;i++){
            point.copy(centers[i]!).applyMatrix4(camera.matrixWorldInverse);
            const target=subjects[i]!;
            target.set(point.x,point.y,point.z,target.w);
        }
    }
    function protect(material:Material){
        if(disposed||owned.has(material))return;
        const compile=material.onBeforeCompile,key=material.customProgramCacheKey;
        const cache=key.call(material);
        const transparent=material.transparent,single=material.forceSinglePass;
        function blend(active:boolean){
            const next=active||transparent;
            if(next!==material.transparent){material.transparent=next;material.needsUpdate=true;}
            material.forceSinglePass=active||single;
        }
        function detach(){
            blend(false);
            material.removeEventListener('dispose',detach);
            material.onBeforeCompile=compile;
            material.customProgramCacheKey=key;
            material.needsUpdate=true;
            owned.delete(material);
        }
        material.onBeforeCompile=(shader,renderer)=>{
            compile.call(material,shader,renderer);
            shader.uniforms.creekSubjects={value:subjects};
            shader.uniforms.creekCount=count;
            shader.vertexShader='varying vec3 vCreekView;\n'+shader.vertexShader
                .replace('#include <project_vertex>','#include <project_vertex>\nvCreekView=mvPosition.xyz;');
            shader.fragmentShader=common+shader.fragmentShader
                .replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\n'+fragment)
                .replace('#include <opaque_fragment>','#include <opaque_fragment>\ngl_FragColor.a *= creekAlpha;');
        };
        material.customProgramCacheKey=()=>cache+'-creek-view-2';
        material.addEventListener('dispose',detach);
        owned.set(material,{blend,detach});blend(blending);
        material.needsUpdate=true;
    }
    function track(root?:Group,shadesOnly=false){
        root?.traverse(o=>{
            if(shadesOnly&&o.parent?.name!=='shade-roof')return;
            const material=(o as Object3D&{material?:Material|Material[]}).material;
            if(Array.isArray(material))material.forEach(protect);
            else if(material)protect(material);
        });
    }
    function update(camera:Camera,layers:ResidentLayers,kind:HabitatKind|null,edit:boolean){
        count.value=0;
        const visible=!disposed&&!!kind&&!edit;
        if(visible!==blending){
            for(const item of owned.values())item.blend(visible);
            blending=visible;
        }
        if(disposed||!kind||edit)return;
        for(const species of Object.keys(speciesKinds) as AnimalSpecies[]){
            if(speciesKinds[species]!==kind)continue;
            for(const actor of layers[species]?.children??[]){
                if(!(actor instanceof SkinnedMesh)||!actor.visible)continue;
                for(const [name,radius] of targets[species]){
                    const bone=actor.skeleton.getBoneByName(name);
                    if(!bone||count.value>=subjects.length)continue;
                    const point=centers[count.value]!;
                    if(name==='head'&&(species==='zebra'||species==='giraffe')){
                        // Halfway to the real lip anchor, including downward graze.
                        point.set(0,species==='zebra'?-.0725:-.035,.198).applyMatrix4(bone.matrixWorld);
                    }else point.setFromMatrixPosition(bone.matrixWorld);
                    subjects[count.value++]!.w=radius;
                }
                // A high body marker alone misses legs at steep angles. Protect the
                // lower silhouette without fading the entire length of the rail.
                if(species!=='macaw'&&count.value<subjects.length){
                    const radius=species==='elephant'?.92:species==='giraffe'?.70:species==='zebra'?.55:.46;
                    const base=centers[count.value]!.setFromMatrixPosition(actor.matrixWorld);
                    base.y+=radius*.55;
                    subjects[count.value++]!.w=radius;
                }
            }
        }
        project(camera);
    }
    function dispose(){
        if(disposed)return;
        disposed=true;count.value=0;
        for(const item of owned.values())item.detach();
    }
    return {protect,track,update,project,dispose,inspect:()=>({subjects:count.value,blending,materials:owned.size,disposed})};
}
