import {SkinnedMesh} from 'three';
import {speciesKinds,type ResidentLayers} from './contact-shade.ts';
import type {HabitatKind} from '../core/species.ts';
import type {AnimalSpecies} from './glb/articulation.ts';

type Detail='all'|HabitatKind|null;
interface View {cameraZoom:number;cameraFocusX:number;cameraFocusZ:number}

/** High is an explicit choice. Auto on desktop borrows detail only for the
 * viewed habitat. Zoom thresholds differ in each direction to avoid churn. */
export function activeDetail(low:boolean,high:boolean,focus:HabitatKind|null,
        view:View|undefined,layers:ResidentLayers,prior:Detail):Detail{
    if(low)return null;
    if(high)return 'all';
    if(focus)return focus;
    if(!view||view.cameraZoom<(prior&&prior!=='all'?1.48:1.85))return null;
    let target:HabitatKind|null=null,best=7;
    for(const species of Object.keys(speciesKinds) as AnimalSpecies[]){
        const habitat=speciesKinds[species];
        const layer=layers[species];
        if(!layer)continue;
        for(const actor of layer.children){
            if(!(actor instanceof SkinnedMesh)||!actor.visible)continue;
            const p=actor.position;
            const weight=Math.hypot(view.cameraFocusX-p.x,view.cameraFocusZ-p.z)-(habitat===prior?1.25:0);
            if(weight<best){best=weight;target=habitat;}
        }
    }
    return target;
}
export function economical(detail:Detail,kind:HabitatKind){
    return detail!=='all'&&detail!==kind;
}
export function renderScale(width:number,height:number,dpr:number,low:boolean,high:boolean,closeBirds:boolean){
    if(width<=0||height<=0||!Number.isFinite(dpr)||dpr<=0)return 1;
    const screenBudget=low
        ?width<600&&height>width?closeBirds?96000:125000:280000
        :high?1540000:495000;
    return Math.min(dpr,Math.sqrt(screenBudget/(width*height)));
}
