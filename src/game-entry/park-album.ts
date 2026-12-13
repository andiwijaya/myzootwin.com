import {parkTime,skyAt} from '../game/core/park-time.ts';
import {ALBUM_LIMIT,MAX_BYTES,albumAccess,type Gallery,type Photograph} from '../game/persistence/album.ts';
import {actionText} from '../game/park/field-notes.ts';
import {facts} from '../game/park/species-facts.ts';
import {RECENT,type JournalView} from '../game/park/journal.ts';
import type {ResidentView} from '../game/park/residents.ts';

type Language='id'|'en';
const empty=():Gallery=>({status:'ready',items:[]});

export function openBook(panel:HTMLDetailsElement,signal:AbortSignal){
    function append<K extends keyof HTMLElementTagNameMap>(type:K,parent:HTMLElement=panel){
        const el=document.createElement(type);parent.append(el);return el;
    }
    function btn(key:string,parent:HTMLElement=panel){
        const b=append('button',parent);b.type='button';b.dataset.book=key;return b;
    }
    const heading=append('summary'),title=append('strong',heading),sub=append('span',heading);
    const tabs=append('div'),log=btn('log',tabs),photos=btn('photos',tabs);
    const border=btn('border');
    let chosen:'gold'|'sunset'|'plain'|null=null;
    const info=append('p'),retry=btn('retry'),page=append('article');
    const name=append('strong',page),date=append('small',page),frame=append('figure',page),image=append('img',frame);
    const broken=append('p',frame),fact=append('p',page),source=append('a',page);
    const expand=btn('view',frame),dialog=append('dialog'),large=append('img',dialog);
    const caption=append('p',dialog),dismiss=btn('close',dialog);
    dialog.dataset.photoView='';
    const nav=append('div'),prev=btn('prev',nav),count=append('span',nav),next=btn('next',nav);
    const trash=btn('trash'),remove=append('section'),message=append('p',remove);
    const confirm=btn('delete',remove),cancel=btn('cancel',remove),response=append('p'),space=append('p');
    response.setAttribute('role','status');source.target='_blank';source.rel='noopener noreferrer';
    space.className='resident-terms';
    let pictures=false,gallery=empty(),loading=false,token=0,url='',current='',roll='',key='',lang:Language='id';
    let journal:JournalView|undefined,members:ResidentView[]=[],index=0;
    let deleting='',notice:''|'failed'|'removed'='';
    function release(){
        if(dialog.open)dialog.close();
        large.removeAttribute('src');
        if(url)URL.revokeObjectURL(url);
        image.removeAttribute('src');url=current='';
    }
    function select(shot:Photograph|undefined){
        frame.hidden=!shot;
        if(!shot){if(url)release();return}
        const id=shot.stamp.picture!;
        if(current===id)return;
        release();current=id;
        image.hidden=broken.hidden=true;expand.hidden=false;
        try{
            url=URL.createObjectURL(shot.image);
            image.src=url;image.hidden=false;
        }catch{expand.hidden=true;broken.hidden=false}
    }
    image.addEventListener('error',()=>{
        if(current&&image.src===url){image.hidden=expand.hidden=true;broken.hidden=false}
    },{signal});
    function draw(){
        if(!panel.open||!journal||signal.aborted)return;
        const id=lang==='id',i=id?0:1,items=gallery.items,failed=gallery.status==='unavailable';
        border.hidden=!journal.gilt&&!journal.sunset;
        const style=chosen??(journal.sunset?'sunset':journal.gilt?'gold':'plain');
        panel.dataset.frame=style;
        const title=style==='gold'?(id?'Emas':'Gold'):style==='sunset'?(id?'Senja':'Sunset'):(id?'Polos':'Plain');
        border.textContent=(id?'Ganti bingkai · ':'Switch frame · ')+title;
        log.textContent=id?'Catatan':'Notes';
        photos.textContent=id?'Album lokal':'Local photos';
        log.setAttribute('aria-pressed',String(!pictures));photos.setAttribute('aria-pressed',String(pictures));
        const length=pictures?items.length:journal.entries.length;
        index=Math.min(Math.max(0,length-1),index);
        const shot=pictures?items[index]:undefined;
        const entry=shot?.stamp??(!pictures?journal.entries[length-1-index]:undefined);
        const person=members.find(a=>a.id===entry?.subject);
        page.hidden=!entry||loading;
        if(entry){
            const label=(person?.label||person?.name||entry.subject)+' · '+actionText[entry.action][i];
            name.textContent=label;
            date.textContent=parkTime(skyAt(entry.tick*100),lang).label;
            image.alt=label;
            expand.textContent=id?'Perbesar foto':'Enlarge photo';
            dismiss.textContent=id?'Tutup foto':'Close photo';
            dialog.setAttribute('aria-label',label);
            broken.textContent=id?'Gambar gagal dibuka.':'The picture could not be opened.';
            fact.hidden=source.hidden=!person;
            if(person){
                const text=facts[person.species];
                fact.textContent=person.kind[i]+' · '+text.text[i];
                source.href=text.url;
                source.textContent=(id?'Baca di ':'Read at ')+text.source+' ↗';
            }
        }
        select(shot);
        info.textContent=loading?(id?'Membuka…':'Opening…'):
            pictures&&failed?(id?'Album belum dapat dibuka. Catatan tetap tersedia.':'The album is unavailable. Your notes are still here.'):
            entry?'':pictures?(id?'Lihat satwa dari dekat, lalu tekan Foto di layar permainan.':'Find an animal, then use Photo in the game view.'):
            id?'Temukan satwa di Kenali satwa, lalu catat kegiatannya.':'Choose an animal in Meet the animals to record an activity.';
        info.hidden=!info.textContent;retry.hidden=!pictures||!failed||loading;
        retry.textContent=id?'Coba lagi':'Retry';
        nav.hidden=length<2||loading;
        prev.textContent=id?'← Baru':'← Newer';next.textContent=id?'Lama →':'Older →';
        prev.disabled=!index;next.disabled=index>=length-1;
        count.textContent=(index+1)+' / '+length;
        trash.hidden=loading||!shot||!!deleting;trash.textContent=id?'Hapus foto ini':'Delete this photo';
        remove.hidden=loading||!deleting;
        message.textContent=id?'Hapus foto dari perangkat ini? Catatan jurnal tetap disimpan.':'Delete this photo from this device? Journal notes are kept.';
        confirm.textContent=id?'Ya, hapus':'Yes, delete';cancel.textContent=id?'Batal':'Cancel';
        response.textContent=notice==='removed'?(id?'Foto dihapus.':'Photo deleted.'):
            notice==='failed'?(id?'Belum dapat menghapus. Muat ulang album.':'Could not delete. Reload the album.'):'';
        const kb=Math.ceil(items.reduce((sum,e)=>sum+e.image.size,0)/1024);
        space.textContent=pictures?
            (!failed&&!loading?items.length+' / '+ALBUM_LIMIT+' · '+kb+' KiB. ':'')+
            (id?'Foto hanya di perangkat ini, maks. ':'Photos stay on this device, up to ')+(MAX_BYTES/1024)+(id?' KiB per foto.':' KiB per photo.'):
            (id?'Tersimpan otomatis saat kamu menekan Catat atau Foto. Jurnal menyimpan '+RECENT+' catatan terbaru, pertemuan pertama tiap jenis dan bukti misi.':
                'Use Record or Photo to keep a note. The journal keeps the latest '+RECENT+' entries, first sightings of each species and mission evidence.');
    }
    async function refresh(removeId?:string){
        if(!pictures||!journal?.album||!panel.open){draw();return}
        const id=++token;
        loading=true;notice='';draw();
        const data=await albumAccess({slot:journal.slot,album:journal.album},removeId?{remove:removeId}:undefined);
        if(signal.aborted||token!==id)return;
        loading=false;gallery=data;
        if(removeId)notice=data.status==='ready'?'removed':'failed';
        draw();
    }
    function change(tab:boolean){
        token++;index=0;pictures=tab;loading=false;deleting=notice='';
        if(tab)void refresh();else draw();
    }
    function move(to:number){
        index=Math.max(0,to);deleting=notice='';draw();
    }
    const on=(b:HTMLButtonElement,fn:()=>void)=>b.addEventListener('click',fn,{signal});
    function enlarge(){
        if(!url||!image.naturalWidth||dialog.open)return;
        caption.textContent=image.alt+' · '+date.textContent;
        large.alt=image.alt;large.src=url;
        dialog.showModal();dismiss.focus();
    }
    on(expand,enlarge);on(dismiss,()=>dialog.close());
    image.addEventListener('click',enlarge,{signal});
    dialog.addEventListener('close',()=>large.removeAttribute('src'),{signal});
    dialog.addEventListener('keydown',e=>{
        if(e.key==='Escape'){e.preventDefault();e.stopPropagation();dialog.close()}
    },{signal});
    on(border,()=>{
        const style=panel.dataset.frame;
        chosen=style==='plain'&&journal?.gilt?'gold':style!=='sunset'&&journal?.sunset?'sunset':'plain';
        draw();
    });
    on(log,()=>change(false));on(photos,()=>change(true));
    on(retry,()=>change(true));
    on(prev,()=>move(index-1));on(next,()=>move(index+1));
    on(trash,()=>{deleting=gallery.items[index]?.stamp.picture??'';notice='';draw();cancel.focus()});
    on(cancel,()=>{deleting='';draw();trash.focus()});
    on(confirm,()=>{
        if(!deleting||loading||deleting!==gallery.items[index]?.stamp.picture)return;
        const id=deleting;deleting='';
        void refresh(id);photos.focus();
    });
    function close(){
        token++;loading=false;gallery=empty();release();
    }
    panel.addEventListener('toggle',()=>{if(!panel.open)close();else change(pictures)},{signal});
    signal.addEventListener('abort',close,{once:true});
    return {
        update(v:JournalView,all:ResidentView[],locale:Language){
            journal=v;lang=locale;members=all;
            const rollId=v.slot+'/'+v.album;
            if(rollId!==roll){close();chosen=null;roll=rollId;deleting='';index=0}
            const signature=[lang,v.version,roll,v.entries.length,all.length].join('/');
            if(key===signature)return;
            key=signature;
            title.textContent=lang==='id'?'Jurnal & foto':'Journal & photos';
            sub.textContent=(lang==='id'?'Catatan':'Notes')+' · '+v.entries.length;
            draw();
        },
        saved(photo:Gallery|null){
            index=0;deleting=notice='';token++;loading=false;
            if(photo&&panel.open)gallery=photo;
            draw();
        }
    };
}
