import {alignment,corner,circuit,type Route,type Span} from '../game/park/railway.ts';

const tagPoint=(p:{x:number;z:number})=>'('+p.x+', '+p.z+')';
function part<K extends keyof HTMLElementTagNameMap>(p:HTMLElement,tag:K){
    const a=document.createElement(tag);p.append(a);return a;
}
export function railDesigner(host:HTMLElement,signal:AbortSignal,read:()=>Route,
    edit:(next:Route)=>void,installed:()=>Route|null){
    const sheet=part(host,'details'),heading=part(sheet,'summary'),guide=part(sheet,'p');
    sheet.dataset.railDesign='';
    const level=part(sheet,'p'),toggle=part(sheet,'label'),third=part(toggle,'input'),thirdName=part(toggle,'span');
    third.type='checkbox';third.dataset.railThird='';
    const point=part(sheet,'select'),controls=part(sheet,'div');
    point.dataset.railCorner='';controls.className='rail-pos';
    const numeric=(axis:'x'|'z',min:number,max:number)=>{
        const l=part(controls,'label');l.textContent=axis.toUpperCase();
        const field=part(l,'input');field.type='number';field.required=true;field.step='1';
        field.dataset.railAxis=axis;field.min=String(min);field.max=String(max);
        return field;
    };
    const x=numeric('x',-72,-1),z=numeric('z',-78,25),surface=part(sheet,'select');
    surface.dataset.railSpan='';
    const choices=[0,1,-1].map(k=>{const a=part(surface,'option');a.value=String(k);return a});
    const row=part(sheet,'div');row.className='park-tools';
    const events={signal};
    let index=0,lang='id',key='',prev:Route[]=[];
    const title=(id:string,en:string)=>lang==='id'?id:en;
    function update(){
        const route=read(),n=route.nodes.length;
        index=Math.max(0,Math.min(n-1,index));
        const value=route.nodes[index],stamp=JSON.stringify([route,index,lang,prev.length,!!installed()]);
        if(key===stamp)return;
        key=stamp;
        heading.textContent=title('Rancang rel sendiri','Design your own track');
        guide.textContent=title(
            'Setiap titik adalah sudut. X ke timur, Z ke selatan. Pertahankan arah dari Gerbang (−8, 11) ke timur dan Savana (−3, 17) ke selatan. Rimba di sisi barat menuju utara. Beri jarak minimal lima petak antarbelokan.',
            'Each point is a turn. X goes east, Z goes south. Head east past Gate (−8, 11), south at Savanna (−3, 17) and north at Forest on the west side. Leave at least five tiles between turns.');
        level.textContent=title(
            'Rimba terbuka di level 19. Jembatan dan terowongan di level 23. Akses panjang bisa dipasang bertahap. Rancangan baru dibayar saat dipasang.',
            'Forest opens at level 19. Bridges and tunnels at level 23. Build long approaches in stages. Drafts cost nothing until you build.');
        third.checked=route.third;thirdName.textContent=title('3 · Stasiun Rimba','3 · Forest station');
        point.replaceChildren();point.setAttribute('aria-label',title('Titik belok','Bend'));
        route.nodes.forEach((p,i)=>{
            const option=part(point,'option');option.value=String(i);
            option.textContent=String.fromCharCode(65+i)+' · '+tagPoint(p)+' → '+tagPoint(route.nodes[(i+1)%n]);
        });
        point.value=String(index);
        x.value=String(value.x);z.value=String(value.z);surface.value=String(value.span);
        surface.setAttribute('aria-label',title('Jenis ruas setelah titik','Section after bend'));
        for(const [i,option] of choices.entries())option.textContent=lang==='id'?
            ['Rel datar','Jembatan','Terowongan'][i]:['Level rail','Bridge','Tunnel'][i];
        apply.textContent=title('Ubah titik','Move point');
        more.textContent=title('Sisipkan','Insert');more.disabled=n>=16;
        drop.textContent=title('Hapus titik','Delete point');drop.disabled=n<=4;
        back.textContent=title('Urungkan','Undo');back.disabled=!prev.length;
        cancel.textContent=title('Batalkan rancangan','Discard draft');
        outline.textContent=title('Ruas ','Section ')+String.fromCharCode(65+index)+' · '+title('Panjang ','Length ')+
            (Math.abs(value.x-route.nodes[(index+1)%n].x)+Math.abs(value.z-route.nodes[(index+1)%n].z))+
            title(' petak',' tiles');
    }
    function command(name:string,click:()=>void){
        const b=part(row,'button');b.type='button';b.dataset.railDraft=name;
        b.addEventListener('click',click,events);return b;
    }
    function replace(next:Route){
        prev.push(structuredClone(read()));if(prev.length>32)prev.shift();
        edit(next);update();
    }
    function fields(){
        if(!x.reportValidity()||!z.reportValidity())return;
        return corner(x.valueAsNumber,z.valueAsNumber,Number(surface.value) as Span);
    }
    const apply=command('apply',()=>{
        const p=fields();if(!p)return;
        const next=structuredClone(read()),nodes=next.nodes,old=nodes[index],n=nodes.length;
        // Slide both ends of a connected straight. An unfinished free
        // drawing can still be edited point by point.
        if(alignment(next).ok){
            for(const other of [nodes[(index+1)%n],nodes[(index+n-1)%n]]){
                if(other.x===old.x)other.x=p.x;
                if(other.z===old.z)other.z=p.z;
            }
        }
        nodes[index]=p;replace(next);
    });
    const more=command('add',()=>{
        const p=fields(),next=structuredClone(read());
        if(!p||next.nodes.length>=16)return;
        next.nodes.splice(++index,0,p);replace(next);
    });
    const drop=command('delete',()=>{
        const next=structuredClone(read());if(next.nodes.length<=4)return;
        next.nodes.splice(index,1);replace(next);
    });
    const back=command('undo',()=>{const next=prev.pop();if(next){edit(next);update()}});
    const cancel=command('cancel',()=>{
        index=0;prev=[];edit(installed()??circuit(false));update();sheet.open=false;
    });
    const outline=part(sheet,'p');
    point.addEventListener('change',()=>{index=Number(point.value);update()},events);
    third.addEventListener('change',()=>{const next=structuredClone(read());next.third=third.checked;replace(next)},events);
    sheet.addEventListener('toggle',update,events);
    return {refresh(locale:string){const changed=lang!==locale;lang=locale;if(sheet.open||!key||changed)update()},
        reset(open=false){if(open)sheet.open=true;prev=[];index=0;key='';update()}};
}
