import type {HabitatView} from '../game/park/zone-care.ts';
import {mountPassport} from './park-contracts.ts';
import type {ContractView} from '../game/park/contracts.ts';
import type {JournalView} from '../game/park/journal.ts';
import {mountFamilies} from './park-family.ts';
import type {FamilyView} from '../game/park/family.ts';
import {mountResidents} from './park-residents.ts';
import type {ResidentView} from '../game/park/residents.ts';
import {mountCareer} from './park-career.ts';
import type {CareerView} from '../game/park/progress.ts';
import {isRide,rides} from '../game/park/rides.ts';
import {mountRail} from './park-train.ts';
import type {Train,fieldNotes} from '../game/park/train.ts';
import type {RailDraft,RailQuote} from '../game/park/rail-editor.ts';
import {mountStaff} from './park-staff.ts';
import type {Profession} from '../game/park/roles.ts';
import type {StaffView} from '../game/park/work.ts';
import {productName,HANDOFF_TICK} from '../game/park/menu.ts';
import { profiles } from '../game/park/parties.ts';
import { amenities } from '../game/park/amenities.ts';
import { catalog } from '../game/park/catalog.ts';
import type { VisitView } from '../game/park/guests.ts';
import { mountParkEditor,type EditUI } from './park-editor.ts';
import { PARCEL } from '../game/core/park-state.ts';
import { count,survey,type LandView,type Survey } from '../game/park/land.ts';

export type ParkCommit = 'ok'|'stale'|'storage'|'paused';
export interface ParkUI extends EditUI {
    viewport:HTMLElement;
    career:()=>CareerView;
    habitats:()=>HabitatView;
    family:(mother:string,father:string,nursery:number)=>FamilyView;
    residents:()=>ResidentView[];
    journal:()=>JournalView;
    contracts:()=>ContractView;
    spotlight(id:string,subject?:string):void;
    train:()=>Train|null;
    railQuote:(d:RailDraft)=>RailQuote;
    sightings:()=>ReturnType<typeof fieldNotes>;
    ride:(on:boolean)=>void;
    staff:(role:Profession)=>StaffView;
    focus(id:number|null):void;
    buy(offer:Survey):Promise<ParkCommit>;
    view():LandView;
    blocked():'paused'|'storage'|null;
}
const copy={
    id:{
        expand:'Tata taman',back:'Kembali ke kebun',map:'Pilih bidang · utara di atas',home:'Kebun',land:'Lahan',
        here:'Milikmu',link:'Terhubung',far:'Terkunci',cells:'petak',cost:'Beli lahan',bought:'Pembelian tersimpan.',
        edge:'Beli lahan yang berbatasan sisi dengan milikmu dulu.',owned:'Lahan ini sudah menjadi milikmu.',
        funds:'Koin belum cukup. Sisakan dana untuk merawat satwa.',stale:'Penawaran berubah. Periksa kembali harga.',
        paused:'Lanjutkan permainan untuk membeli.',storage:'Penyimpanan belum siap. Periksa progres lalu coba lagi.',
        remaining:'Sisa',reserve:'Cadangan perawatan',total:'Investasi lahan',saving:'Menyimpan…'
    },
    en:{
        expand:'Plan park',back:'Return to zoo',map:'Choose a plot · north is up',home:'Zoo',land:'Plot',
        here:'Owned',link:'Adjacent',far:'Locked',cells:'tiles',cost:'Buy land',bought:'Purchase saved.',
        edge:'Buy a plot sharing an edge with your land first.',owned:'You already own this land.',
        funds:'More coins needed. Keep enough for animal care.',stale:'Offer changed. Check the new price.',
        paused:'Resume the game to buy.',storage:'Storage is not ready. Check your progress and try again.',
        remaining:'Left',reserve:'Care reserve',total:'Land investment',saving:'Saving…'
    }
};
export function parcelName(id:number){
    return String.fromCharCode(65+id%PARCEL.columns)+(1+Math.floor(id/PARCEL.columns));
}
export function mountParkPanel(root:HTMLElement,hooks:ParkUI){
    const pane=root.querySelector<HTMLElement>('[data-hud-pane="build"]');
    if(!pane)return;
    const career=mountCareer(root);
    const wrapper=document.createElement('section');
    wrapper.hidden=true;
    wrapper.dataset.parkPanel='';
    pane.prepend(wrapper);
    function appendControl<K extends keyof HTMLElementTagNameMap>(tag:K,parent:HTMLElement){
        const node=document.createElement(tag);
        parent.append(node);
        return node;
    }
    const button=(parent:HTMLElement)=>{
        const b=appendControl('button',parent);b.type='button';return b;
    };
    const toggle=button(wrapper);
    toggle.dataset.parkToggle='';
    const body=appendControl('div',wrapper);
    body.hidden=true;
    const title=appendControl('h4',body),grid=appendControl('div',body);
    grid.className='park-grid';
    grid.setAttribute('role','group');
    const summary=appendControl('h4',body),note=appendControl('p',body),purchase=button(body),receipt=appendControl('p',body);
    note.setAttribute('role','status');
    purchase.dataset.parkBuy='';
    const keys=new AbortController(),events={signal:keys.signal};
    const passport=mountPassport(root,hooks,keys.signal);
    const friends=mountResidents(root,hooks,keys.signal);
    const families=mountFamilies(root,hooks,keys.signal);
    let active=false,busy=false,disposed=false,selected=1,last='';
    let result:ParkCommit|null=null,displayed:Survey|null=null;
    const cells=Array.from({length:count},(_,i)=>{
        const id=count-1-i;
        const b=button(grid);
        b.dataset.parkParcel=String(id);
        b.addEventListener('click',()=>{
            if(busy)return;
            selected=id;result=null;refresh();hooks.focus(id);
        },events);
        return {b,id,name:appendControl('strong',b),state:appendControl('span',b)};
    });
    const editor=mountParkEditor(wrapper,body,hooks,keys,()=>{
        last='';refresh();hooks.focus(selected);
    });
    const staff=mountStaff(body,hooks,keys.signal,parcelName);
    const rail=mountRail(body,hooks,keys.signal);
    const log=appendControl('p',wrapper);log.dataset.parkService='';
    const visitorPane=root.querySelector<HTMLElement>('[data-hud-pane="visitors"]');
    const history=document.createElement('section');
    history.dataset.parkHistory='';
    history.hidden=true;
    visitorPane?.prepend(history);
    const guestTitle=appendControl('h4',history),roster=appendControl('select',history);
    roster.dataset.parkRoster='';
    const personal=appendControl('div',history);
    const facts=appendControl('p',personal),quote=appendControl('p',personal);
    quote.dataset.guestThought='';
    const grades=appendControl('p',personal),gauges=appendControl('div',personal);
    gauges.dataset.guestNeeds='';
    const rows=Array.from({length:6},()=>{
        const row=appendControl('label',gauges),text=appendControl('span',row),level=appendControl('meter',row);
        level.min=0;level.max=100;
        return {text,level};
    });
    const record=appendControl('p',history);
    let summaryKey='',lineup='',picked=0,latest:VisitView|undefined;
    roster.addEventListener('change',()=>{
        picked=Number(roster.value);if(latest)visits(latest);
    },events);
    function visits(view:VisitView){
        if(latest!==view&&!body.hidden){
            const locale=root.lang==='en'?'en':'id';
            staff(locale);rail.update(locale,view);
        }
        if(latest!==view&&editor.active())editor.business();
        latest=view;
        const lang=root.lang==='en'?'en':'id',id=lang==='id';
        const actor=view.actors.find(a=>a.serial===picked)??view.actors[0],site=actor?.site;
        const labels=profiles,options=view.actors.map(a=>'#'+a.serial+' · '+labels[a.role][lang]+
            (a.party?(id?' · Grup ':' · Group ')+a.party:''));
        const list=lang+options.join('/');
        if(list!==lineup){
            lineup=list;
            roster.replaceChildren();
            view.actors.forEach((a,i)=>{
                const o=appendControl('option',roster);o.value=String(a.serial);o.textContent=options[i];
            });
        }
        const counts=view.usage.map(row=>catalog[row.kind][lang]+' × '+row.count+' (+'+row.gain+')');
        const ride=actor?.trip?.mode;
        const riding=isRide(ride)?rides[ride][lang]:null;
        const current=actor?('#'+actor.serial+' · '+(actor.phase==='approach'?(id?'Menuju habitat':'To the habitat'):
            actor.phase==='watch'?(id?'Mengamati satwa':'Watching wildlife'):
            actor.phase==='transfer'&&riding?(id?'Menuju ':'To ')+riding:
            actor.phase==='platform'&&riding?(id?'Antre ':'Waiting for ')+riding:
            actor.phase==='transfer'?(id?'Menuju peron':'Walking to platform'):
            actor.phase==='platform'?(id?'Menunggu kereta':'Waiting for train'):
            actor.phase==='aboard'?(riding?riding+' · ':'')+(id?'Kursi ':'Seat ')+((actor.trip?.seat??0)+1)+' · '+(actor.trip?.price??0)+' ZC':
            actor.phase==='alight'?(id?'Turun':'Getting off'):
            actor.phase==='meet'?(id?'Titik kumpul':'Meeting point'):
            actor.phase==='line'?(id?'Mengantre':'In line'):
            actor.merchant?(actor.phase==='walk'?(id?'Menuju kios':'To the shop'):
                actor.merchant.elapsed>=HANDOFF_TICK?(id?'Menikmati pesanan':'Enjoying order'):
                actor.merchant.number?(id?'Sudah bayar':'Paid'):(id?'Memesan':'Ordering'))+
                ' · '+productName(actor.merchant.shop,actor.merchant.item,lang):
            site?actor.phase==='serve'?amenities[site.kind][lang]:
            (id?'Menuju ':'Visiting ')+catalog[site.kind][lang]:(id?'Pulang':'Going home'))+' · '+
            (id?'Satwa ':'Wildlife ')+(actor.phase==='approach'||actor.phase==='watch'?'…':actor.animal)+' · '+
            (id?'Fasilitas +':'Facilities +')+actor.score):'';
        const key=[lang,view.entrance,list,current,actor?.wallet,actor?.thought[0],...Object.values(actor?.needs??{}),...counts].join('/');
        if(summaryKey===key)return;
        summaryKey=key;
        log.hidden=!current;log.textContent=current;
        log.dataset.phase=actor?.phase??'';
        history.hidden=!current&&!counts.length;
        roster.hidden=personal.hidden=!actor;
        record.hidden=!counts.length;
        if(history.hidden)return;
        guestTitle.textContent=(id?'Di taman ':'In park ')+view.actors.length+
            (view.entrance?(id?' · Gerbang ':' · Entrance ')+view.entrance:'');
        roster.setAttribute('aria-label',id?'Ikuti kabar tamu':'Follow a visitor');
        if(actor){
            roster.value=String(actor.serial);
            const pref=catalog[profiles[actor.role].favourite][lang];
            facts.textContent=actor.wallet+' ZC · '+(id?'Favorit ':'Favourite ')+pref;
            quote.textContent='“'+actor.thought[id?0:1]+'”';
            grades.textContent=current;
            const n=actor.needs;
            const names=id?['Lapar','Haus','Energi','Bahagia','Nyaman','Hiburan']:
                ['Hunger','Thirst','Energy','Happiness','Comfort','Fun'];
            [100-n.satiety,100-n.hydration,n.energy,n.joy,n.comfort,n.fun].forEach((v,i)=>{
                const row=rows[i];
                row.text.textContent=names[i]+' '+v;
                row.level.value=v;row.level.low=25;row.level.high=75;row.level.optimum=i<2?0:100;
            });
        }
        if(counts.length)record.textContent=(id?'Pemakaian dan manfaat · ':'Use and benefit · ')+counts.join(' · ');
    }
    function refresh(){
        const view=hooks.view(),lang=root.lang==='en'?'en':'id',c=copy[lang];
        const blocked=hooks.blocked();
        if(disposed)return;
        const rank=hooks.career();
        career.update(rank,lang);passport(lang);
        friends.refresh(lang,rank.level);families.refresh(lang);
        const key=[rank.level,view.open,view.operation,view.balance,view.reserve,view.command,lang,selected,active,busy,result,blocked].join('/');
        if(key===last)return;
        last=key;
        wrapper.hidden=!view.open;
        if(!view.open)return;
        toggle.setAttribute('aria-expanded',String(active));
        toggle.textContent=(active?c.back:c.expand)+' · '+view.owned.length+'/'+count;
        body.hidden=!active||editor.active();
        editor.update(active,selected,lang,view.owned.length>1&&view.owned.includes(selected));
        if(!active)return;
        if(!body.hidden){staff(lang);rail.update(lang,latest)}else rail.leave();
        title.textContent=c.map;
        grid.setAttribute('aria-label',c.map);
        for(const {id,b,name,state} of cells){
            const {reason}=survey(view,id);
            name.textContent=id?parcelName(id):c.home;
            state.textContent=reason==='owned'?'✓':reason==='edge'?'–':'+';
            b.dataset.land=reason==='owned'?'owned':reason==='edge'?'far':'link';
            b.setAttribute('aria-label',name.textContent+' · '+(reason==='owned'?c.here:reason==='edge'?c.far:c.link));
            b.setAttribute('aria-pressed',String(selected===id));
            b.disabled=busy;
        }
        const {reason,offer}=survey(view,selected);
        displayed=offer;
        const owned=reason==='owned';
        summary.textContent=(selected?c.land+' '+parcelName(selected):c.home)+' · '+PARCEL.width+' × '+PARCEL.height+' '+c.cells;
        note.textContent=busy?c.saving:result==='ok'?c.bought:result?c[result]:
            owned?c.owned:reason==='edge'?c.edge:reason==='funds'?c.funds:blocked?c[blocked]:
            c.remaining+' '+(view.balance-offer.price)+' ZC · '+c.reserve+' '+view.reserve+' ZC';
        receipt.textContent=c.total+' · '+view.paid+' ZC';
        purchase.hidden=owned;
        purchase.disabled=!!(busy||blocked||reason);
        purchase.textContent=c.cost+' · '+offer.price+' ZC';
    }
    function close(){
        if(!active)return;
        active=false;result=null;editor.hide();rail.leave();
        delete wrapper.dataset.open;delete root.dataset.parkOpen;
        refresh();hooks.focus(null);
    }
    toggle.addEventListener('click',()=>{
        if(active)return close();
        const view=hooks.view();
        if(!view.open||busy)return;
        if(!view.owned.includes(selected))selected=view.owned[1]??1;
        root.dispatchEvent(new Event('hud-input-cancel'));
        active=true;result=null;wrapper.dataset.open='';root.dataset.parkOpen='';
        refresh();hooks.focus(selected);
        if(window.innerWidth<900)root.querySelector('[data-guide-layout]')?.scrollIntoView({block:'start',behavior:'instant'});
    },events);
    purchase.addEventListener('click',async()=>{
        if(!displayed||busy||!active||purchase.disabled)return;
        const offer=displayed;
        busy=true;refresh();
        try{
            const status=await hooks.buy(offer);
            if(active&&!disposed)result=status;
        }finally{busy=false;refresh()}
    },events);
    root.addEventListener('zoo-ui-navigate',close,events);
    root.addEventListener('keydown',event=>{
        if(event.key==='Escape'&&active){event.preventDefault();close();toggle.focus()}
    },events);
    return {
        refresh,visits,friends,target:rail.target,retry:editor.retry,close,pick:editor.pick,ghost:editor.ghost,active:()=>active,selection:()=>active?selected:null,
        dispose(){disposed=true;keys.abort();career.dispose();families.dispose();friends.dispose();history.remove();wrapper.remove();delete root.dataset.parkOpen}
    };
}
