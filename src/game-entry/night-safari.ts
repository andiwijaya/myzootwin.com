import {actionText} from '../game/park/field-notes.ts';
import {TOP} from '../game/park/progress.ts';
import {itinerary,nightOf,stops} from '../game/park/night-safari.ts';
import type {ResidentView} from '../game/park/residents.ts';
import type {ParkUI} from './park-panel.ts';
import {scrollHudTarget} from './hud-layout.ts';

type Language='id'|'en';
export function mountSafari(root:HTMLElement,pane:HTMLElement|null,h:ParkUI,signal:AbortSignal,look:(id:string)=>void){
    const guide=document.createElement('details'),launch=document.createElement('button');
    launch.dataset.nightLaunch='';launch.type='button';guide.dataset.nightGuide='';
    launch.hidden=guide.hidden=true;
    root.querySelector('.zoo-intents')?.append(launch);
    pane?.prepend(guide);
    function appendField<K extends keyof HTMLElementTagNameMap>(tag:K,parent:HTMLElement=guide){
        const node=document.createElement(tag);parent.append(node);return node;
    }
    // Keep both touch targets above the changing itinerary. A walk-to-rest
    // transition must never move another action under the player's finger.
    const head=appendField('summary'),hours=appendField('p'),focus=appendField('button'),record=appendField('button');
    const station=appendField('strong'),task=appendField('p'),status=appendField('p'),steps=appendField('ol');
    const rows=Array.from({length:stops},()=>appendField('li',steps));
    focus.type=record.type='button';focus.dataset.nightFocus='';record.dataset.nightNote='';
    status.setAttribute('role','status');
    let lang:Language='id',unlocked=false,busy=false,projected='',chosen='',active:ResidentView|undefined;
    let notice:'stale'|'storage'|'saved'|null=null,last='';
    const text=(n:HTMLElement,value:string)=>{if(n.textContent!==value)n.textContent=value};
    const wake=()=>{last='';update(lang,unlocked)};
    launch.addEventListener('click',()=>{
        root.dispatchEvent(new CustomEvent('hud-reveal',{detail:'care'}));
        guide.open=true;wake();
        head.focus({preventScroll:true});scrollHudTarget(guide);
    },{signal});
    guide.addEventListener('toggle',wake,{signal});
    focus.addEventListener('click',()=>{
        if(busy||!active)return;
        notice=null;chosen=active.id;look(chosen);wake();
    },{signal});
    record.addEventListener('click',async()=>{
        if(busy||!active||chosen!==active.id||projected!==chosen||h.blocked())return;
        const {command,operation}=h.view(),tick=h.journal().tick;
        const q={command,operation,tick,subject:chosen,action:active.action,picture:null,safari:true as const};
        busy=true;notice=null;wake();
        try{
            const result=await h.submit(q);
            notice=result==='ok'?'saved':result==='storage'?'storage':'stale';
            if(result==='ok')chosen='';
        }catch{notice='storage'}
        finally{busy=false;if(!signal.aborted)wake()}
    },{signal});
    function update(language:Language,allowed:boolean){
        lang=language;unlocked=allowed;
        if(guide.hidden===unlocked)guide.hidden=!unlocked;
        if(!unlocked){launch.hidden=true;return}
        const j=h.journal(),night=nightOf(j.tick);
        if(launch.hidden===(night!==null))launch.hidden=night===null;
        const id=lang==='id',i=id?0:1;
        const title=id?'Safari Malam':'Night Safari';
        text(launch,'☾ '+title);
        text(head,title+' · 19:30 – 05:00');
        if(!guide.open)return;
        const block=h.blocked();
        const key=[j.tick,j.version,lang,projected,busy,block].join('/');
        if(last===key)return;
        last=key;
        const members=h.residents();
        const closed=new Set<string>(h.habitats().filter(a=>a.closed).map(a=>a.kind));
        const {visited,available,wait}=itinerary(j.tick,j.entries,members,closed);
        const ready=night!==null,done=visited.length===stops;
        const pick=available.find(a=>a.id===chosen)??available.find(a=>a.id===active?.id)??available[0];
        active=pick;
        const fullName=(a:ResidentView)=>(a.label||a.name)+' · '+a.kind[i];
        const viewing=!!pick&&chosen===pick.id&&projected===chosen;
        const pending=available.filter(a=>a.species!==pick?.species);
        const plan=[...new Map(pending.map(a=>[a.species,a])).values()];
        text(hours,id?'Ikuti pemandu ke tiga habitat berbeda. Amati dari jauh tanpa kilat. Tur berganti setiap malam.':
            'Follow your guide to three different habitats. Stay back and keep the flash off. A new tour starts each night.');
        rows.forEach((row,index)=>{
            const past=visited[index],next=index===visited.length;
            const target=past??(next?pick:plan[index-visited.length-1]);
            const label=past?(id?'Tercatat':'Logged'):next?(id?'Pos berikut':'Next stop'):(id?'Lalu':'Then');
            text(row,target?label+' · '+fullName(target):(id?'Menunggu satwa aktif':'Waiting for wildlife'));
            row.dataset.stop=past?'logged':next?'next':'later';
        });
        text(station,done?(id?'Lengkap · Penjelajah malam':'Complete · Night explorer'):
            !ready?(id?'Tur dimulai pukul 19:30':'Tours begin at 19:30'):
            pick?fullName(pick)+' · '+actionText[pick.action][i]:(id?'Jalur sedang tenang':'The trail is quiet'));
        const rest=id?'Pilih satwa dewasa yang aktif dan sehat. Pemandu melewati habitat tutup dan satwa yang beristirahat.':
            'Watch healthy active adults. Your guide skips resting animals and closed habitats.';
        const advice=done?(id?'Tiga pengamatan disimpan di jurnal. Kembali besok malam untuk rute baru.':
            'Three sightings saved in the journal. Return tomorrow night for a new route.'):
            wait?(id?'Jaga suasana hening · ':'Keep quiet · ')+Math.ceil(wait/10)+(id?' dtk':' s'):
            !pick?rest:block==='storage'?(id?'Periksa penyimpanan':'Check storage'):
            block?(id?'Lanjutkan permainan untuk mencatat.':'Resume play to log a sighting.'):
            viewing?(id?'Catat perilakunya sebelum ia beristirahat.':'Log its activity before it rests.'):
            (id?'Dekati pos dengan kamera. Pemandu akan berganti sasaran bila satwa beristirahat.':
                'Focus the camera on this stop. Your guide will skip any animal that settles down.');
        text(task,advice);
        focus.hidden=record.hidden=done;
        text(focus,id?'Lihat dari jalur':'Focus from trail');
        text(record,(id?'Catat pos ':'Log stop ')+Math.min(stops,visited.length+1)+' / '+stops);
        focus.disabled=busy||!pick;
        record.disabled=!!block||!!wait||!viewing||busy;
        const msg=busy?(id?'Menyimpan…':'Saving…'):notice==='saved'?(id?'Pos tersimpan':'Stop logged'):
            notice==='storage'?(id?'Gagal menyimpan, coba lagi.':'Save failed, please retry.'):
            notice==='stale'?(id?'Aktivitas berubah, periksa kembali.':'Activity changed, check again.'):'';
        text(status,msg);
        guide.dataset.progress=String(visited.length);
    }
    return {
        refresh(language:Language,level:number){update(language,level>=TOP)},
        project(id:string){if(id!==projected){projected=id;if(unlocked&&guide.open)wake()}},
        dispose(){guide.remove();launch.remove()}
    };
}
