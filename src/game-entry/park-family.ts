import {cycles as life,stageLabels} from '../game/park/life.ts';
import {fieldGuide} from '../game/park/field-notes.ts';
import {READY,type FamilyView} from '../game/park/family.ts';
import type {ParkUI} from './park-panel.ts';

const messages={
    missing:['Pilih keluarga dan taman asuh.','Choose a family and nursery.'],
    incompatible:['Pilih induk dan pejantan sejenis.','Select parents of the same species.'],
    related:['Masih berkerabat. Pilih pasangan lain.','Shared ancestry. Choose another mate.'],
    age:['Hanya pasangan dewasa.','Both parents must be adults.'],
    care:['Rawat kedua calon induk hingga kesejahteraan minimal '+READY+'.','Care for both parents until welfare reaches '+READY+'.'],
    pending:['Tunggu hingga bayi memasuki tahap anak.','Wait for the baby to reach the Young stage.'],
    space:['Taman ini penuh. Bangun taman lain.','Full. Build another nursery.'],
    quiet:['Taman sudah dihuni jenis lain.','Another species already lives here.'],
    limit:['Batas keluarga tercapai.','Family limit reached.'],
    paused:['Lanjutkan untuk mendaftar.','Resume to register.'],
    storage:['Gagal menyimpan. Cek ruang lalu coba lagi.','Save failed. Check storage and retry.'],
    stale:['Pilihan berubah. Periksa lagi.','Selection changed. Check again.'],
    reserved:['Tempat sudah dipesan.','Space reserved.']
};
export function mountFamilies(root:HTMLElement,hooks:ParkUI,signal:AbortSignal){
    const pane=root.querySelector<HTMLElement>('[data-residents]');
    const panel=document.createElement('details');
    panel.dataset.families='';panel.hidden=true;
    pane?.after(panel);
    function append<K extends keyof HTMLElementTagNameMap>(type:K,parent:HTMLElement=panel){
        const node=document.createElement(type);parent.append(node);return node;
    }
    const summary=append('summary'),title=append('strong',summary),tag=append('span',summary);
    const intro=append('p'),form=append('section');
    function field(key:string){
        const wrap=append('label',form),label=append('span',wrap),control=append('select',wrap);
        control.dataset.pair=key;return {label,control};
    }
    const ma=field('mother'),pa=field('father'),nest=field('nursery');
    const clock=append('p',form),submit=append('button',form),note=append('p'),list=append('ul');
    const back=append('button');
    submit.type=back.type='button';submit.dataset.register='';
    back.dataset.findNursery='';
    note.setAttribute('role','status');
    let busy=false,result:keyof typeof messages|null=null,key='',current:FamilyView|undefined;
    function options(row:ReturnType<typeof field>,label:string,items:[string,string][],value:string){
        row.label.textContent=label;
        const ctrl=row.control;
        // Keep a native dropdown open while the simulation advances.
        if(ctrl.options.length!==items.length||items.some(([id],i)=>ctrl.options[i].value!==id)){
            ctrl.replaceChildren(...items.map(([id,name])=>new Option(name,id)));
        }else items.forEach(([,name],i)=>{if(ctrl.options[i].text!==name)ctrl.options[i].text=name});
        if(ctrl.value!==value)ctrl.value=value;
        ctrl.disabled=busy||!items.length;
    }
    function refresh(lang=root.lang){
        if(signal.aborted||root.dataset.hudTab!=='care')return;
        const v=hooks.family(ma.control.value,pa.control.value,Number(nest.control.value));
        current=v;
        const {q,issue,births,rooms}=v;
        panel.hidden=!v.mothers.length&&!rooms.length;
        if(panel.hidden)return;
        const id=lang!=='en',i=id?0:1,block=hooks.blocked(),ready=!!rooms.length&&!!v.mothers.length;
        const next=JSON.stringify([lang,block,busy,result,v]);
        if(next===key)return;
        key=next;
        const count=births.filter(r=>r.child).length;
        title.textContent=(id?'Keluarga':'Families')+' · '+rooms.length+' '+(id?'taman asuh':rooms.length===1?'nursery':'nurseries');
        tag.textContent=births.length?(id?'Lahir ':'Born ')+count+(id?' · Menunggu ':' · Waiting ')+(births.length-count):
            id?'Dampingi sejak lahir':'Watch them grow';
        intro.textContent=id?'Bangun Taman asuh di Fasilitas (8 × 8, 160 ZC). Satu jenis per taman. Pakan dan air termasuk. Tempat disediakan seumur hidup.':
            'Build a Wildlife nursery under Facility (8 × 8, 160 ZC). One species per pen. Food and water included. Space is reserved for life.';
        form.hidden=!ready;
        if(ready){
            const describe=(p:FamilyView['mothers'][number]):[string,string]=>[p.id,p.name+' · '+
                (p.home==='partner'?(id?'Mitra konservasi':'Conservation partner'):fieldGuide[p.species].kind[i]+' · '+stageLabels[p.stage][i]+' · '+Math.floor(p.welfare))];
            options(ma,id?'Induk · kesejahteraan':'Mother · welfare',v.mothers.map(describe),q.mother);
            options(pa,id?'Pejantan · kesejahteraan':'Father · welfare',v.fathers.map(describe),q.father);
            options(nest,id?'Taman asuh · penghuni':'Nursery · residents',rooms.map(r=>[String(r.id),
                '#'+r.id+' ('+r.x+', '+r.z+') · '+(r.kind&&r.used?fieldGuide[r.kind].kind[i]+' ':'')+r.used+'/'+r.capacity]),String(q.nursery));
            const kind=v.mothers.find(a=>a.id===q.mother)!.species,l=life[kind];
            clock.textContent=(l.hatch?(id?'Menetas':'Hatch'):(id?'Lahir':'Birth'))+' ≥ '+l.arrival/10+
                (id?' dtk · Dewasa setelah ':' s · Adult after ')+l.adult/10+(id?' dtk. Waktu game. Kedua induk perlu nilai ≥ ':' s. Game time. Both parents need ≥ ')+READY+'.';
        }
        submit.disabled=busy||!!issue||!!block||!ready;
        submit.textContent=busy?(id?'Menyimpan…':'Saving…'):(id?'Pesan tempat':'Reserve space');
        const status=result??(ready?issue??block:null);
        note.dataset.result=status??'';
        note.textContent=(status?messages[status][i]:'')+(result==='reserved'&&issue?' '+messages[issue][i]:'');
        list.hidden=!births.length;
        const lines=births.map(({child,kind,waiting,ready,mother,father,lot})=>'#'+lot+' · '+mother+' × '+father+' · '+
            (child?child.name+' · '+stageLabels[child.stage][i]:!ready?(id?'Rawat kedua induk':'Check parent welfare'):
                (life[kind].hatch?(id?'Menetas':'Hatching'):(id?'Lahir':'Birth'))+' · '+waiting+(id?' dtk':' s')));
        if(list.children.length!==lines.length||lines.some((v,i)=>list.children[i].textContent!==v)){
            list.replaceChildren();
            for(const text of lines)append('li',list).textContent=text;
        }
        back.hidden=!rooms.length;
        back.textContent=id?'Lihat taman asuh':'View nursery';
    }
    for(const row of [ma,pa,nest]){
        row.control.addEventListener('change',()=>{
            key='';
            if(row===ma&&current?.q.mother!==ma.control.value){pa.control.value='';nest.control.value=''}
            result=null;refresh();
        },{signal});
    }
    submit.addEventListener('click',async()=>{
        const v=current;
        if(!v||v.issue||busy||hooks.blocked())return;
        const {command,operation}=hooks.view();
        busy=true;result=null;refresh();
        try{
            const status=await hooks.submit({...v.q,command,operation});
            result=status==='ok'?'reserved':status==='paused'||status==='storage'?status:'stale';
        }catch{result='storage'}
        finally{busy=false;refresh()}
    },{signal});
    back.addEventListener('click',()=>{
        if(current?.q.nursery)hooks.spotlight('nursery-'+current.q.nursery);
    },{signal});
    return {refresh,dispose(){panel.remove()}};
}
