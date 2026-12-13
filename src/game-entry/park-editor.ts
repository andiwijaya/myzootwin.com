import {animals,isWild,regions,wildlife} from '../game/park/regions.ts';
import {collections,isReward} from '../game/park/collections.ts';
import {isRide,rides,type RideKind} from '../game/park/rides.ts';
import type {RideView} from '../game/park/ride-operations.ts';
import {ridePanel} from './park-rides.ts';
import {isShop,termsFor,type ShopKind} from '../game/park/menu.ts';
import type {MarketView,Suggested} from '../game/park/recommendation.ts';
import type {ParkCommand} from '../game/park/operations.ts';
import {mountMarket} from './park-market.ts';
import type {Point} from '../game/core/state.ts';
import {catalog,dimensions,kinds,type Kind,type Lot} from '../game/park/catalog.ts';
import {brush,lotAt,type Draft,type Plan,type Reason,type Quote,type Tool} from '../game/park/planner.ts';
import {boundsOf,parcelAt,type LandView} from '../game/park/land.ts';
import type {ParkGhost} from '../game/render3d/park-objects.ts';

export interface EditUI {
    view():LandView;
    blocked():'paused'|'storage'|null;
    preview(d:Draft):Plan;
    lots():Lot[];
    drive(id:number):RideView;
    rideSite(k:RideKind,id:number):Draft|null;
    market(k:ShopKind):MarketView;
    recommend(k:ShopKind,id:number):Suggested;
    submit(q:ParkCommand):Promise<'ok'|Reason>;
    frame(point:Point,focus?:Pick<Lot,'kind'|'turn'>):void;
    redraw():void;
}
const issues:Record<Reason,[string,string]>={
    oneHabitat:['Sudah ada habitat jenis ini. Gunakan Pindah.','This habitat is already here. Use Move.'],
    familyHome:['Ada keluarga di sini. Gunakan Pindah untuk menjaga penghuninya.','Reserved by a family. Use Move to keep the residents together.'],
    noise:['Zona tenang. Jauhkan radius oranye dari lahan satwa.','Quiet area. Keep the orange buffer clear of wildlife.'],
    shared:['Sediakan pintu tersendiri untuk tiap wahana.','Give each ride its own entrance.'],
    returnPath:['Hubungkan jalan pulang di pintu seberang.','Connect the exit path at the far end.'],
    serviceDue:['Servis sebelum bongkar agar nilai kembali penuh.','Service before removal for a full refund.'],
    invalid:['Pilihan tidak sah.','Invalid selection.'],
    bounds:['Di luar peta.','Outside the map.'],
    unowned:['Beli lahannya dulu.','Buy this land first.'],
    entry:['Sisakan pintu masuk untuk tamu.','Keep the entry clear for guests.'],
    occupied:['Petak terisi. Pilih objek atau geser.','Occupied. Select the object or move.'],
    reserved:['Lahan satwa. Gunakan lahan baru.','Wildlife land. Use an expansion.'],
    creek:['Air perlu jembatan.','Water needs a bridge.'],
    path:['Jalan kebun sudah ada di sini.','The original zoo path is here.'],
    access:['Sambungkan seluruh jalan ke gerbang.','Connect all paths to the gate.'],
    service:['Hubungkan pintu kuning ke jalan.','Connect the yellow entrance to a path.'],
    bank:['Sisakan kedua ujung jembatan untuk jalan.','Keep both ends of the bridge clear.'],
    water:['Letakkan di atas sungai. Putar agar kedua ujung menapak di darat.','Place over water and turn the ends towards land.'],
    busy:['Masih dipakai tamu. Tunggu hingga kosong.','Still in use. Wait for guests to clear.'],
    stale:['Peta berubah. Periksa kembali.','Layout changed. Check your plan.'],
    limit:['Sapuan maksimal 48 petak. Periksa kapasitas.','Brush limit is 48. Check capacity.'],
    locked:['Buka lahan baru dulu.','Unlock an expansion first.'],
    missing:['Pilih objek taman di peta.','Select a park object on the map.'],
    unchanged:['Pilih petak tujuan.','Choose a new location.'],
    funds:['Jaga cadangan perawatan satwa.','Protect your animal care reserve.'],
    undo:['Belum ada perubahan untuk dibatalkan.','Nothing to undo yet.'],
    paused:['Lanjutkan untuk membangun.','Resume to build.'],
    storage:['Gagal menyimpan. Periksa progres.','Could not save. Check your progress.']
};
type Mode=Tool|'pick';
const actions:Record<Mode,[string,string]>={
    place:['Pasang','Place'],sweep:['Sapu','Brush'],pick:['Pilih','Select'],
    move:['Pindah','Move'],copy:['Gandakan','Copy'],rotate:['Putar','Rotate'],
    hours:['Tutup','Close'],remove:['Bongkar','Remove'],undo:['Urungkan','Undo']
};
const label={
    id:{garden:'Dekorasi',facility:'Fasilitas',path:'Jalan',open:'Rancang di sini',close:'Lihat lahan',
        link:'Sambung gerbang',cost:'Bayar',refund:'Kembali',aim:'Pusatkan',turn:'Putar',coord:'Petak',
        confirm:'Terapkan',done:'Tersimpan',start:'Pilih titik awal.',end:'Pilih titik akhir.',saving:'Menyimpan…',
        facing:['Selatan','Barat','Utara','Timur'],decoration:'Dekorasi visual. Tidak melayani tamu.',select:'Pilih atau ketuk objek untuk mengubahnya.',items:'objek'},
    en:{garden:'Decor',facility:'Facility',path:'Path',open:'Design here',close:'View plots',
        link:'Connect gate',cost:'Cost',refund:'Refund',aim:'Centre',turn:'Turn',coord:'Tile',
        confirm:'Apply',done:'Saved',start:'Pick the first tile.',end:'Choose the end tile.',saving:'Saving…',
        facing:['South','West','North','East'],decoration:'Scenery only. No guest service.',select:'Select or tap an object to change it.',items:'items'}
};

export function mountParkEditor(wrapper:HTMLElement,body:HTMLElement,hooks:EditUI,keys:AbortController,back:()=>void){
    const events={signal:keys.signal};
    const el=<T extends keyof HTMLElementTagNameMap>(parent:HTMLElement,name:T)=>{
        const c=document.createElement(name);parent.append(c);return c;
    };
    const button=(parent:HTMLElement,id:string,cb:()=>void)=>{
        const b=el(parent,'button');b.type='button';b.dataset.parkTool=id;b.addEventListener('click',cb,events);return b;
    };
    let id=0,lang:'en'|'id'='id',index=0,opened=false,busy=false,mode:Mode='place',kind:Kind='dirt',turn=0;
    let anchor:Point|null=null,target:Point={x:0,z:7},source:Lot|undefined,lots:Lot[]=[],version=-1;
    let status:Reason|'ok'|null=null,offer:Quote|null=null,ghost:ParkGhost|null=null,last='';
    const launch=button(body,'open',()=>{
        if(busy)return;
        opened=true;mode='place';suggestion='';kind='dirt';turn=0;anchor=null;source=undefined;status=null;
        const base=boundsOf(id);
        target=hooks.view().free&&id===1?{x:-14,z:8}:id===1||id===0?{x:0,z:7}:{x:base.x+base.width/2,z:base.z+Math.floor(base.height/2)};
        refresh(true);hooks.frame(target);editor.scrollIntoView({block:'nearest',behavior:'instant'});
    });
    const shortcut=button(body,'market',()=>{
        if(busy)return;
        const stand=hooks.lots().find(l=>l.kind==='fruit'&&parcelAt(l)===id);
        opened=true;suggestion='';kind='fruit';turn=stand?.turn??0;source=stand;
        anchor=null;mode=source?'pick':'place';status=null;
        const base=boundsOf(id);
        target=stand?{x:stand.x,z:stand.z}:id===1?{x:-4,z:5}:{x:base.x+10,z:base.z+8};
        refresh(true);hooks.frame(target);
        if(stand)editor.querySelector<HTMLElement>('[data-park-market]')?.scrollIntoView({block:'nearest',behavior:'instant'});
        else choice.scrollIntoView({block:'nearest',behavior:'instant'});
    });
    const editor=el(wrapper,'div');editor.hidden=true;editor.dataset.parkEditor='';
    const top=el(editor,'div');top.className='park-tools';
    const done=button(top,'end',()=>{hide();back()});
    const link=button(top,'link',()=>{
        for(const z of [7,9])for(const x of [0,1]){
            const d={...brush('dirt',{x,z}),tool:'sweep' as const,toX:-6};
            if(hooks.preview(d).reason===null){
                kind='dirt';turn=0;mode='sweep';source=undefined;
                anchor={x,z};target={x:-6,z};change();hooks.frame({x:-3,z});return;
            }
        }
        mode='pick';source=undefined;target={x:-1,z:7};change();hooks.frame(target);
    });
    const choice=el(editor,'select');choice.dataset.parkKind='';
    const categories=new Map<string,HTMLOptGroupElement>();
    for(const k of kinds){
        const family=isWild(k)?animals[k].zone:isReward(k)?'collections':isRide(k)?'rides':isShop(k)?'shops':catalog[k].family;
        if(!categories.has(family))categories.set(family,el(choice,'optgroup'));
        el(categories.get(family)!,'option').value=k;
    }
    choice.addEventListener('change',()=>{
        kind=choice.value as Kind;source=undefined;turn=0;mode='place';anchor=null;change();
    },events);
    const flowBox=el(editor,'div'),traffic=el(flowBox,'p'),where=el(flowBox,'p');
    flowBox.hidden=true;flowBox.dataset.shopLocation='';
    let suggestion='';
    const suggest=button(flowBox,'suggest',()=>{
        if(!isShop(kind)||busy)return;
        const spot=hooks.recommend(kind,id);
        if(!spot){
            suggestion=lang==='id'?'Perlu jalan tersambung dan lahan kosong di tepi jalan.':'Add a connected path with open land beside it.';
            where.textContent=suggestion;return;
        }
        const {draft,hits,samples}=spot;
        target={x:draft.x,z:draft.z};turn=draft.turn;mode='place';anchor=null;source=undefined;
        change();
        suggestion=samples?hits+'/'+samples+(lang==='id'?' langkah tamu dalam 3 petak.':' guest steps within 3 tiles.'):
            lang==='id'?'Belum ada riwayat. Dipilih dekat gerbang.':'No history yet. Chosen near the gate.';
        where.textContent=suggestion;hooks.frame(target);
    });
    const bar=el(editor,'div');bar.className='park-tools';
    const actionButtons=new Map<Mode,HTMLButtonElement>();
    for(const m of ['place','sweep','pick','undo','move','copy','rotate','hours','remove'] as const){
        actionButtons.set(m,button(bar,m,()=>{
            mode=m;anchor=null;
            if(m==='pick')selectAt(target);
            else if(m==='place'||m==='sweep'||m==='undo')source=undefined;
            else if(source){turn=source.turn;target={x:source.x,z:source.z}}
            change();
        }));
    }
    const controls=el(editor,'div');controls.className='park-tools';
    const spin=button(controls,'turn',()=>{turn=(turn+1)%4;change()});
    const aim=button(controls,'aim',()=>{
        const focus=ghost?.lots[0];
        if(focus&&(isWild(focus.kind)||focus.kind==='nursery')){
            const {width,depth}=dimensions(focus);
            hooks.frame({x:focus.x+(width-1)/2,z:focus.z+(depth-1)/2},focus);
        }else hooks.frame(target);
    });
    const coords=el(editor,'div');coords.className='park-tools';
    const inputs=(['x','z'] as const).map((axis,i)=>{
        const row=el(coords,'label');
        row.textContent=axis.toUpperCase();
        const input=el(row,'input');
        input.type='number';input.min=i?'-78':'-72';input.max=i?'25':'23';
        input.step='1';input.dataset.parkCoord=axis;
        input.addEventListener('change',()=>{
            if(!input.validity.valid||!Number.isInteger(input.valueAsNumber)){input.value=String(target[axis]);return}
            pick({...target,[axis]:input.valueAsNumber},false);
        },events);
        return input;
    });
    const start=button(coords,'start',()=>{anchor={...target};change()});
    const stats=el(editor,'h4'),hint=el(editor,'p');
    hint.setAttribute('role','status');hint.dataset.parkHint='';
    const submit=button(editor,'confirm',async()=>{
        if(!offer||busy)return;
        const q=offer;
        busy=true;refresh(true);
        try{
            const outcome=await hooks.submit(q);
            if(!opened||keys.signal.aborted)return;
            status=outcome;
            if(outcome==='ok'){
                version=-1;source=undefined;anchor=null;mode='pick';
                lots=hooks.lots();
                selectAt(target);
            }
        }finally{busy=false;refresh(true);hooks.redraw()}
    });
    const report=mountMarket(editor,keys.signal,async q=>{
        if(!opened||busy||hooks.blocked())return;
        busy=true;refresh(true);
        try{
            const result=await hooks.submit(q);
            if(opened&&!keys.signal.aborted)status=result;
        }finally{
            busy=false;refresh(true);hooks.redraw();
        }
    });
    const drive=ridePanel(editor,hooks,keys.signal,async q=>{
        if(!opened||busy||hooks.blocked())return;
        busy=true;refresh(true);
        try{
            const result=await hooks.submit(q);
            if(opened&&!keys.signal.aborted)status=result;
        }finally{busy=false;refresh(true);hooks.redraw()}
    },k=>{
        if(!opened||busy)return false;
        const spot=hooks.rideSite(k,id);
        if(!spot)return false;
        kind=k;turn=spot.turn;mode='place';anchor=null;source=undefined;
        const {width,depth}=dimensions(spot);
        target={x:spot.x,z:spot.z};change();hooks.frame({x:spot.x+(width-1)/2,z:spot.z+(depth-1)/2},spot);
        return true;
    });
    function fair(){
        drive(kind,source,ghost?.lots[0],lang,mode==='place',busy);
    }
    function business(){
        if(!opened||keys.signal.aborted)return;
        fair();
        report(isShop(kind)?hooks.market(kind):null,lang,busy||!!hooks.blocked());
    }
    function selectAt(p:Point){
        source=lotAt(lots,p);
        if(source){turn=source.turn;kind=source.kind}
    }
    function pick(point:Point,tapped=true){
        if(!opened||busy)return;
        target={x:point.x,z:point.z};
        if(mode==='pick'||mode==='remove'||mode==='hours'||mode==='rotate'||mode==='undo'){mode='pick';selectAt(target)}
        else if(tapped&&mode==='sweep'&&!anchor)anchor={...target};
        else if(tapped&&mode==='place'&&lotAt(lots,target)){mode='pick';selectAt(target)}
        change();
    }
    function change(){status=null;suggestion='';refresh(true);hooks.redraw()}
    function hide(){opened=false;editor.hidden=true;ghost=null;offer=null;status=null;last=''}
    function refresh(force=false){
        if(!opened||keys.signal.aborted)return;
        const view=hooks.view(),blocked=hooks.blocked(),c=label[lang];
        const key=[lang,view.operation,view.command,view.balance,view.reserve,blocked].join('/');
        if(!force&&last===key)return;
        last=key;
        if(version!==view.operation){lots=hooks.lots();version=view.operation}
        body.hidden=true;editor.hidden=false;
        done.textContent=c.close;link.textContent=c.link;link.hidden=view.free||!view.owned.includes(1)||lots.some(l=>l.x===-1&&l.z===7&&catalog[l.kind].family==='path');
        choice.setAttribute('aria-label',c.select);
        for(const family of ['garden','facility','path'] as const)categories.get(family)!.label=c[family];
        categories.get('rides')!.label=lang==='id'?'Taman hiburan':'Amusement park';
        categories.get('collections')!.label=lang==='id'?'Koleksi karier':'Career collection';
        categories.get('shops')!.label=lang==='id'?'Makanan dan toko':'Food and shops';
        for(const key of wildlife){
            const zone=animals[key].zone;
            categories.get(zone)!.label=regions[zone][lang];
        }
        for(const option of choice.options){
            const k=option.value as Kind,spec=catalog[k];
            if(view.free){
                option.textContent=(isWild(k)?animals[k].kind[lang==='id'?0:1]:spec[lang])+' · 0 ZC';
                continue;
            }
            if(isWild(k)){
                option.textContent='Lv '+regions[animals[k].zone].level+' · '+animals[k].kind[lang==='id'?0:1]+' · '+spec.price+' ZC';
                continue;
            }
            option.textContent=(isRide(k)?'Lv '+rides[k].level:isShop(k)?'Lv '+termsFor[k].level:isReward(k)?'Lv '+collections[k].level:c[spec.family])+' · '+spec[lang]+' · '+spec.price+' ZC';
        }
        choice.value=kind;
        const hours=source?.closed?['Buka kembali','Reopen']:actions.hours;
        for(const [m,b] of actionButtons){
            b.textContent=m==='hours'?hours[index]:actions[m][index];b.setAttribute('aria-pressed',String(mode===m));
            b.hidden=m==='hours'?!source||source.kind==='nursery'||catalog[source.kind].family!=='facility':!source&&['move','copy','rotate','remove'].includes(m);
        }
        spin.hidden=!['place','sweep','move','copy'].includes(mode);
        spin.textContent=c.turn+' · '+c.facing[turn];aim.textContent=c.aim;
        if(document.activeElement!==inputs[0]||force)inputs[0].value=String(target.x);
        if(document.activeElement!==inputs[1]||force)inputs[1].value=String(target.z);
        start.hidden=mode!=='sweep';start.textContent=c.start;
        const d:Draft={...brush(kind,anchor??target,turn),tool:mode==='pick'?'place':mode,source:source?.id??0,toX:target.x,toZ:target.z};
        const plan=mode==='pick'?null:hooks.preview(d);
        const issue=plan?.reason;
        const objects=plan?.ghost??(source?[source]:[]);
        const first=objects[0],size=first?dimensions(first):null;
        const details=objects.length>1?objects.length+' '+c.items:first&&size?
            catalog[first.kind][lang]+' · '+size.width+' × '+size.depth+' · '+c.facing[first.turn]:c.coord+' '+target.x+', '+target.z;
        stats.textContent=details+(first?.closed?(lang==='id'?' · Tutup':' · Closed'):'');
        const saving=busy;
        const problem=issue??blocked;
        const message=saving?c.saving:status==='ok'?c.done:status?issues[status][index]:problem?issues[problem][index]:
            mode==='sweep'?(anchor?c.end:c.start):catalog[kind].family==='garden'?c.decoration:c.select;
        const shop=isShop(kind)?hooks.market(kind):null;
        flowBox.hidden=!shop;
        if(shop){
            const id=lang==='id',level=termsFor[shop.kind].level;
            const lock='Level '+level+(shop.kind==='fruit'?(id?' · Klaim Q03 setelah tamu melihat satwa.':' · Claim Q03 once guests have watched wildlife.'):'');
            traffic.textContent=!shop.permitted?lock:(id?'Di tepi jalur pulang · ':'Along a return path · ')+
                (view.free?(id?'Pindah gratis':'Free moves'):shop.move?(id?'Pindah ':'Move ')+shop.move+' ZC':id?'Satu pindah gratis':'One free move');
            where.textContent=suggestion;
            suggest.textContent=id?'Cari lokasi ramai':'Find a busy spot';
            suggest.hidden=!shop.permitted||mode!=='place';
            if(!shop.permitted&&issue==='locked')hint.textContent=lock;
            else hint.textContent=message;
        }else hint.textContent=issue==='locked'&&(isRide(kind)||isReward(kind))?
            (lang==='id'?'Terbuka di level ':'Unlocks at level ')+(isReward(kind)?collections[kind]:rides[kind]).level:message;
        if(isWild(kind)&&!blocked&&!saving&&!status){
            if(issue==='locked')hint.textContent=(lang==='id'?'Terbuka di level ':'Unlocks at level ')+regions[animals[kind].zone].level;
            else if(!issue)hint.textContent=lang==='id'?
                'Satu habitat 8 × 8 dekat jalan. Buka Rawat › Zona satwa untuk mengisi pakan dan air.':
                'One 8 × 8 habitat along a path. Open Care › Wildlife zones for food and water.';
        }
        if(kind==='nursery'&&!issue&&!blocked&&!saving)hint.textContent=lang==='id'?
            'Satu jenis tiap taman. Perawatan termasuk. Buka Rawat › Keluarga.':
            'One species per pen. Care included. Open Care › Families.';
        hint.dataset.issue=issue??'';
        const price=plan?.price??0;
        offer=plan?.quote??null;
        for(const control of editor.querySelectorAll<HTMLButtonElement|HTMLInputElement|HTMLSelectElement>('button,input,select'))control.disabled=saving;
        report(shop,lang,busy||!!blocked);
        submit.hidden=mode==='pick';
        submit.disabled=saving||!offer||!!blocked;
        submit.textContent=(mode==='hours'?hours[index]:mode==='pick'?c.confirm:actions[mode][index])+' · '+(price<0?c.refund:c.cost)+' '+Math.abs(price)+' ZC';
        ghost={target,lots:objects,danger:!!issue,showModel:!!plan&&mode!=='remove'&&!(mode==='undo'&&price<0)};
        fair();
    }
    return {
        pick,hide,business,retry(){if(hint.dataset.issue==='busy')refresh(true)},active:()=>opened,ghost:()=>ghost,
        update(show:boolean,selected:number,language:'id'|'en',canOpen:boolean){
            id=selected;lang=language;index=lang==='id'?0:1;
            launch.hidden=!canOpen;launch.textContent=label[lang].open;launch.disabled=busy;
            shortcut.hidden=!canOpen;
            if(show&&canOpen){
                const available=hooks.market('fruit');
                shortcut.textContent=catalog.fruit[lang]+(available.permitted?'':' · Q03');
                shortcut.disabled=busy||!available.permitted;
            }
            if(!show&&opened)hide();
            else refresh();
        }
    };
}
