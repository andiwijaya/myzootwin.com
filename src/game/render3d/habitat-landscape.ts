import {Color, DoubleSide, Group, Mesh, MeshStandardMaterial} from 'three';
import type {RuntimeWorld} from '../core/state.ts';
import type {HabitatKind} from '../core/species.ts';
import {sceneOrigin} from '../world/scene-coordinates.ts';
import {habitatFocusArea,habitatKind,type FocusHabitat} from './habitat-focus.ts';
import {Garden, variation, type XYZ} from './garden.ts';

const colours:Record<HabitatKind,[string,string,string]> = {
    'macaw-aviary':['#316c48','#96ba52','#dabc74'],
    'elephant-grove':['#688542','#a1ae54','#c7975b'],
    'lion-savanna':['#8d733a','#d19b40','#e1b772'],
    'giraffe-plains':['#5b8539','#b0bb48','#dcae60'],
    'zebra-grasslands':['#477e41','#99b63e','#db9e57'],
};
const soil=.078;
const clamp=(v:number)=>Math.min(1,Math.max(0,v));

function relief(g:Garden,kind:HabitatKind,x:number,z:number,w:number,d:number){
    const [moss,grass,sand]=colours[kind].map(c=>new Color(c));
    const bird=kind==='macaw-aviary',track=kind==='zebra-grasslands';
    const n=bird?16:w*3,rows=bird?16:d*3;
    let prior:{p:XYZ;c:Color}[]=[];
    for(let j=0;j<=rows;j++){
        const line:typeof prior=[];
        for(let i=0;i<=n;i++){
            const edge=i===0||i===n||j===0||j===rows;
            const u=(i+(edge?0:.21*Math.sin(i*13+j*17)))/n,v=(j+(edge?0:.21*Math.cos(i*31-j*29)))/rows;
            const noise=.12*Math.cos(12*u-4*v)+.065*Math.sin(24*v+31*u);
            const rim=clamp(7*Math.min(u,v,1-u,1-v));
            const path=Math.abs((u-.50)+Math.sin(v*5)*.17);
            const trail=track?clamp((.15-path)*10):0;
            const patch=clamp(1.48-Math.hypot((u-.51)*2,(v-.57)*2)+noise);
            const c=moss.clone().lerp(grass,clamp(.26+rim*.62+noise));
            c.lerp(sand,clamp(.85*patch*rim*(track?.3:1)+trail)).multiplyScalar(1+noise*.35);
            // At or below the true sole, above the legacy cell surface.
            const p:XYZ=[x+u*w,soil-.0004*(1-rim),z+v*d];
            line.push({p,c});
            if(i&&j){
                const a=prior[i-1],b=prior[i],e=line[i-1];
                g.face(a.p,e.p,p,a.c,e.c,c);
                g.face(p,b.p,a.p,c,b.c,a.c);
            }
        }
        prior=line;
    }
    // Paired tracks fan towards the shelter. Earth paint has no collision.
    if(!bird){
        for(let i=0;i<10;i++){
            const u=.42+.09*Math.sin(i*.36)+(i%2?.022:-.022),v=.25+i*.047;
            const size=kind==='elephant-grove'?.112:.064;
            const cx=x+u*w,cz=z+v*d,ink=kind==='lion-savanna'?'#b88848':'#9a8446';
            g.oval(cx,.079,cz,size,size*1.16,ink,ink,.12,7);
            if(kind==='lion-savanna')for(const dx of [-1,0,1])
                g.oval(cx+.047*dx,.079,cz+.094-.011*Math.abs(dx),.018,.027,ink,ink,0,5);
        }
    }
}

function fanPalm(g:Garden,x:number,z:number,s:number){
    const top:XYZ=[x+s*.1,.08+s*.7,z];
    g.stem([x,.06,z],top,s*.045,s*.028,'#8d5b2b');
    for(let k=0;k<11;k++){
        const t=k*2.4;
        g.leaf(top[0],top[1],z,t,s*.085,s*(k<7?.45:.27),s*(k<7?.1:.28),s*(k<7?.22:.15),
            k%2?'#184b35':'#215b35',k%3?'#72af46':'#9ac348');
    }
    g.rosette(x,.076,z,s*.23,.46,true);
}
function flatCrown(g:Garden,x:number,z:number,size:number,rust=false){
    const base:XYZ=[x,.036,z],fork:XYZ=[x-.08*size,size*.56,z];
    g.stem(base,fork,size*.061,size*.037,'#83502b');
    const inks=rust?['#b44b29','#d67b2e','#963d22']:['#3d7436','#77a739','#528635'];
    for(let i=0;i<3;i++){
        const a=i*2.1,tip:XYZ=[x+Math.sin(a)*size*.24,size*(i===0?.96:.78),z+Math.cos(a)*size*.18];
        g.stem(fork,tip,size*.031,size*.016,'#935a27',5);
        g.mound(tip[0],tip[1]-.045*size,tip[2],size*.44,size*.20,size*.37,inks[i],a);
    }
}

function gardenBed(home:FocusHabitat,world:RuntimeWorld){
    const {x,z,width:w,depth:d}=habitatFocusArea(home,world);
    const kind=habitatKind(home),bird=kind==='macaw-aviary',dry=kind==='lion-savanna';
    const g=new Garden();
    relief(g,kind,x,z,w,d);
    const origin=sceneOrigin(world);
    const resources=world.resources.filter(r=>r.habitatId===home.id);
    const protectedSpots=resources.flatMap(r=>[r.cell,...('approaches' in r?r.approaches:[])]);
    const clear=(cx:number,cz:number)=>!protectedSpots.some(p=>
        Math.hypot(p.x-origin.x+.5-cx,p.z-origin.z+.5-cz)<.49);
    const count=bird?5:Math.round(w*1.7);
    for(let edge=0;edge<4;edge++)for(let i=0;i<count;i++){
        const a=variation(kind+'-'+edge+'-'+i),t=(i+.44+a*.18)/count;
        const inset=(bird?.075:.092)+a*(bird?.032:.11);
        const px=x+(edge===0?inset:edge===2?w-inset:t*w);
        const pz=z+(edge===1?inset:edge===3?d-inset:t*d);
        if(bird){
            if(edge===3&&Math.abs(t-.5)<.31)continue;
            if(edge<2||i%2===0)g.rosette(px,soil,pz,(edge<2?.15:.085)*(.78+a*.4),i,i%3===0);
            continue;
        }
        if(!clear(px,pz))continue;
        if(a>.28)g.grass(px,soil,pz,(.15+a*.29)*(edge<2?1:.7),t*16,dry);
        if(i%4===1)g.mound(px,.068,pz,.135,.11+a*.06,.12,dry?'#a9653a':'#958363',a,5);
    }
    // Sealed timber caps, inside the existing four corner-post footprints.
    const top=bird?1.16:kind==='elephant-grove'?.695:dry?.845:kind==='giraffe-plains'?1.575:1.445;
    const inset=bird?.04:kind==='elephant-grove'?.07:0;
    const span=bird?.085:.142;
    for(const X of [x+inset,x+w-inset])for(const Z of [z+inset,z+d-inset]){
        g.board(X,top-.089,Z,span,.052,span,'#21604e');
        g.board(X,top-.011,Z,span*1.1,.039,span*1.1,'#f0ab49');
    }
    if(bird){
        fanPalm(g,x+.145,z+.16,.93);
        fanPalm(g,x+w-.135,z+.16,.64);
        g.rosette(x+.14,.078,z+.46,.19,.35,true);
        // Canopy limbs sit behind the two usable foot bars at y=.3394.
        // The pair of lower stations remains aligned to the rig's toes.
        g.stem([x+.2,.08,z+.128],[x+.29,.79,z+.13],.047,.032,'#714127');
        g.stem([x+.27,.65,z+.13],[x+.95,.72,z+.13],.032,.018,'#8d5d2c');
        g.stem([x+1.8,.08,z+.135],[x+1.68,.92,z+.135],.043,.025,'#6f442e');
        g.stem([x+1.68,.87,z+.135],[x+1.1,.83,z+.14],.031,.019,'#ac7138');
        for(let i=0;i<3;i++)g.leaf(x+.32,.775,z+.14,i*.67,.055,.26,.098,.12,'#175636','#91c134');
    }
    if(kind==='zebra-grasslands'){
        g.oval(x+1.56,.0791,z+d-1.22,.81,.41,'#ac884d','#b79953',-.29);
        g.oval(x+1.56,.0805,z+d-1.22,.66,.31,'#579d98','#88b79c',-.29);
        g.oval(x+1.62,.082,z+d-1.27,.19,.025,'#b7e1bb','#b7e1bb',-.24,6);
    }
    for(const r of resources){
        const px=r.cell.x+.5-origin.x,pz=r.cell.z+.5-origin.z;
        if(r.kind==='elephant-pond'){
            g.oval(px,.0798,pz,.73,.48,'#89603a','#aa7848',.04);
            for(let i=0;i<4;i++){
                g.grass(px-.52+i*.04,soil,pz-.26+i*.16,.26+i*.03,i);
                g.mound(px+.48,.074,pz-.27+i*.16,.12,.081+i*.019,.114,'#887455',i,5);
            }
        }
        if(r.kind==='lion-kopje'){
            // Keep the existing kopje's vertical profile and approach ramp clear.
            for(const dir of [-1,1])for(let i=0;i<3;i++){
                const s=(3-i)*.075;
                g.mound(px+dir*(.48-s*.42),.08+i*.143,pz-.21,s,.17,s*1.21,i===1?'#a26237':'#a67141',i,6);
            }
        }
    }
    return g.buffer();
}

function verge(world:RuntimeWorld,ranges:Map<string,[number,number]>){
    ranges.clear();
    const g=new Garden(),origin=sceneOrigin(world);
    const occupied=new Set(world.tiles.filter(t=>t.path||t.occupantId!==null||t.terrain!=='land').map(t=>t.cell.x+','+t.cell.z));
    for(const h of world.habitats)for(const c of h.cells)occupied.add(c.x+','+c.z);
    const available=(i:number,j:number)=>i>=0&&j>=0&&i<world.width&&j<world.height&&!occupied.has(i+','+j);
    for(const h of world.habitats){
        const first=g.vertices;
        const kind=habitatKind(h),bird=kind==='macaw-aviary',dry=kind==='lion-savanna';
        const {x,z,width:w,depth:d}=habitatFocusArea(h,world);
        const u=x+origin.x,v=z+origin.z;
        for(let edge=0;edge<4;edge++)for(let i=0;i<(edge%2?w:d);i++){
            const a=variation(kind+' border '+edge+'-'+i);
            const cx=u+(edge===0?-1:edge===2?w:i),cz=v+(edge===1?-1:edge===3?d:i);
            if(!available(cx,cz))continue;
            const px=cx+.5-origin.x+(edge===0?.21:edge===2?-.21:0);
            const pz=cz+.5-origin.z+(edge===1?.23:edge===3?-.22:0);
            const s=bird?.56:.85;
            const tall=i===0&&edge===1||edge===0&&i===d-1||edge===1&&i===w-1;
            g.oval(px,.029,pz,.38*s,.30*s,'#336040','#61863f',0,8);
            if(tall&&edge<2){
                if(bird)fanPalm(g,px,pz,.8+a*.62);
                else flatCrown(g,px,pz,(kind==='giraffe-plains'?2.6:1.35)+.42*a,dry);
            }
            if(a>.48||tall)g.mound(px,.03,pz,.37*s,(.36+a*.25)*s,.31*s,dry?'#ae772f':'#388343',a,6);
            g.rosette(px+.14*s,.034,pz-.21*s,(.23+a*.12)*s,i,!dry&&i%3===0);
            g.grass(px-.135,.032,pz+.17,.25*s,a,dry);
        }
        const view=h.viewingCell;
        if(view&&!bird){
            const px=view.x+.5-origin.x,pz=view.z+.5-origin.z;
            const north=view.z<v||view.z>=v+d;
            // The timber top is flush with the existing viewing path. The two
            // fascia steps stay below its surface and do not relocate visitors.
            for(let i=-3;i<=3;i++){
                const dx=north?0:i*.136,dz=north?i*.136:0;
                g.board(px+dx,.094,pz+dz,north?.946:.124,.005,north?.124:.946,i%2?'#c78b49':'#b7753c');
            }
            if(kind==='giraffe-plains'){
                const sign=north?(view.z<v?1:-1):(view.x<u?1:-1);
                for(const i of [0,1]){
                    const offset=(.37+i*.077)*sign;
                    g.board(px+(north?0:offset),.099,pz+(north?offset:0),north?.64:.072,.038+i*.045,north?.072:.64,'#91623d');
                }
            }
        }
        ranges.set(h.id,[first,g.vertices-first]);
    }
    for(const t of world.tiles){
        const px=t.cell.x+.5-origin.x,pz=t.cell.z+.5-origin.z;
        if(t.terrain==='land')continue;
        for(const side of [-1,1]){
            const a=variation('bank'+px+'-'+pz+'-'+side);
            const x=px+.43*side;
            if(a>.43)g.grass(x,.025,pz+.2,.19+a*.22,a);
            g.mound(x,.019,pz-.08,.085,.033+a*.082,.139,'#9a885b',a,5);
            g.oval(x-side*.135,.032,pz+.14,.06,.057,'#77b858','#89b956',0,7);
        }
    }
    return g.buffer();
}

export function createHabitatLandscape(){
    const group=new Group(),material=new MeshStandardMaterial({roughness:.92,vertexColors:true,side:DoubleSide});
    const ranges=new Map<string,[number,number]>();
    const beds=new Map<string,{mesh:Mesh;key:string}>();
    let disposed=false,revision=0;
    group.name='Creek banks and habitat gardens';
    function remove(id:string){
        const old=beds.get(id);
        if(!old)return;
        old.mesh.removeFromParent();old.mesh.geometry.dispose();beds.delete(id);
    }
    function put(id:string,key:string,build:()=>ReturnType<Garden['buffer']>){
        if(beds.get(id)?.key===key)return;
        remove(id);
        const mesh=new Mesh(build(),material);
        mesh.receiveShadow=true;mesh.name=id;group.add(mesh);
        beds.set(id,{mesh,key});revision++;
    }
    function sync(world:RuntimeWorld){
        if(disposed)return;
        for(const id of beds.keys())if(id!=='verge'&&!world.habitats.some(h=>h.id===id))remove(id);
        const layout=world.habitats.map(h=>[h.id,h.cells,h.viewingCell]);
        for(const h of world.habitats){
            const geometry=world.resources.filter(r=>r.habitatId===h.id).map(r=>[r.id,r.kind,r.cell]);
            put(h.id,JSON.stringify([h.kind,h.cells,geometry]),()=>gardenBed(h,world));
        }
        const paths=world.tiles.filter(t=>t.path).map(t=>t.cell);
        put('verge',JSON.stringify([world.width,world.height,layout,paths]),()=>verge(world,ranges));
    }
    function display(home:FocusHabitat|null,edit:boolean){
        for(const [id,b] of beds){
            if(id!=='verge'){b.mesh.visible=!home||home.id===id;continue;}
            // The verge is one batch. Keep the bordering deck and plants of the
            // focused habitat, without showing outlines of the hidden neighbours.
            const range=home?ranges.get(home.id):undefined;
            b.mesh.visible=!edit&&(!home||!!range);
            b.mesh.geometry.setDrawRange(range?.[0]??0,range?.[1]??Infinity);
        }
    }
    function dispose(){
        if(disposed)return;
        disposed=true;
        for(const id of beds.keys())remove(id);
        ranges.clear();material.dispose();group.removeFromParent();
    }
    return {group,material,sync,display,dispose,inspect:()=>({beds:beds.size,revision,disposed,
        triangles:[...beds.values()].reduce((n,b)=>n+b.mesh.geometry.getAttribute('position').count/3,0)})};
}
