import {catalog} from '../game/park/catalog.ts';
import type {Operation,Action} from '../game/park/operations.ts';
import {choices,labelFor,effectNames,recipe,PACK,MAX_STOCK,productName,reasons,termsFor} from '../game/park/menu.ts';
import type {MarketView} from '../game/park/recommendation.ts';

export function mountMarket(parent:HTMLElement,signal:AbortSignal,submit:(q:Operation)=>void){
    function el<K extends keyof HTMLElementTagNameMap>(host:HTMLElement,k:K){
        const node=document.createElement(k);
        host.append(node);
        return node;
    }
    const panel=el(parent,'section');
    panel.hidden=true;panel.dataset.parkMarket='';
    let current:MarketView|null=null;
    const title=el(panel,'h4'),product=el(panel,'p'),actions=el(panel,'div');
    const benefits=el(panel,'p');benefits.dataset.shopBenefit='';
    actions.className='park-tools';
    function button(action:Action){
        const b=el(actions,'button');
        b.type='button';b.dataset.shopAction=action;
        b.addEventListener('click',e=>{
            if(!current||e.detail>1)return;
            const {kind:shop,command,operation}=current;
            submit({shop,action,command,operation});
        },{signal});
        return b;
    }
    const item=button('item'),price=button('price'),mode=button('mode'),pack=button('pack');
    const traffic=el(panel,'p'),costs=el(panel,'p'),returns=el(panel,'p'),missing=el(panel,'p');
    traffic.dataset.shopTraffic='';costs.dataset.shopEarnings='';missing.dataset.shopMissed='';
    const award=el(panel,'p'),claim=button('claim');
    award.dataset.shopAward='';
    const journal=el(panel,'details'),summary=el(journal,'summary'),cash=el(journal,'p'),detail=el(journal,'p');
    detail.dataset.shopJournal='';
    function write(n:HTMLElement,s:string){if(n.textContent!==s)n.textContent=s}
    return (v:MarketView|null,lang:'id'|'en',disabled:boolean)=>{
        current=v;
        const stats=v?.stats;
        panel.hidden=!stats;
        if(!v||!stats)return;
        const k=v.kind,id=lang==='id',i=id?0:1;
        const {auto,value,stock,unit,margin,buyers,income,materials,purchases,fees,earnings,forecast,remaining,rate,tickets}=stats;
        const options=choices(k),cost=termsFor[k].cost;
        write(title,catalog[k][lang]+' · '+v.open+'/'+v.branches+(id?' buka':' open'));
        write(product,productName(k,stats.item,lang)+' · '+(value?id?'Hemat':'Value':id?'Normal':'Regular')+' '+unit+
            ' ZC · '+(id?'Bahan ':'Supplies ')+cost+' ZC · '+(id?'Sisa ':'In stock ')+stock+'/'+MAX_STOCK+
            ' · '+(auto?id?'Beli saat perlu':'Buy as needed':id?'Isi sendiri':'Manual'));
        const {points,need}=recipe(k,stats.item),spec=termsFor[k];
        write(benefits,effectNames[need][i]+' +'+points+' · '+(id?'Kapasitas ':'Capacity ')+spec.places+
            (id?' per kios, termasuk antrean':' per stall incl. queue')+' · '+spec.duration/10+(id?' dtk':' s'));
        item.hidden=options<2;
        write(item,(id?'Ganti ke ':'Switch to ')+productName(k,(stats.item+1)%options,lang));
        write(price,(id?'Harga ':'Price ')+(unit+(value?1:-1))+' ZC');
        write(mode,auto?id?'Restok manual':'Restock manually':id?'Restok otomatis':'Auto restock');
        write(pack,'+'+PACK+(id?' bahan':' units')+' · '+PACK*cost+' ZC');
        for(const b of [item,price,mode,pack,claim])b.disabled=disabled||!v.branches;
        if(stock+PACK>MAX_STOCK)pack.disabled=true;
        write(traffic,(id?'Lewat ':'Passed ')+stats.passers+' · '+(id?'Peluang ':'Offers ')+stats.visits+
            ' · '+(id?'Pembeli ':'Buyers ')+buyers+' ('+rate+'%)');
        write(costs,(id?'Omzet ':'Sales ')+income+' − '+(id?'terpakai ':'used ')+materials+
            ' − '+(id?'pindah ':'moving ')+fees+' = '+(id?'laba ':'profit ')+earnings+' ZC');
        write(returns,(id?'Modal ':'Capital ')+stats.capital+' · '+(id?'Belanja stok ':'Stock spend ')+purchases+
            ' · '+(id?'Margin ':'Margin ')+margin+' ZC · '+(id?'Impas ':'Break-even ')+
            (remaining===0?(id?'tercapai':'reached'):(remaining??'–')+(id?' pesanan lagi':' more orders')+
                (forecast===null?'':' · ≈ '+forecast+(id?' menit sejak buka':' min from opening'))));
        const reasonsList=reasons.filter(r=>stats.misses[r]).map(r=>labelFor[r][i]+' × '+stats.misses[r]);
        const explain=!v.branches?(id?'Pasang kembali untuk berjualan.':'Rebuild this stall to sell again.'):
            !v.open?(id?'Buka kios untuk melayani tamu.':'Open the stall for business.'):
            !stats.visits?(id?'Belum ada tamu selesai mengamati satwa.':'Waiting for guests to finish watching wildlife.'):
            !stats.passers?(id?'Belum ada yang lewat. Cek jalur pulang.':'No foot traffic yet. Check the return path.'):'';
        write(missing,[explain,...reasonsList].filter(Boolean).join(' · '));
        missing.hidden=!missing.textContent;
        award.hidden=k!=='fruit';claim.hidden=k!=='fruit'||v.claimed||v.guests.length!==3;
        write(award,v.claimed?(id?'Kanopi dan meja piknik terpasang.':'Canopy and picnic table installed.'):
            (id?'Pelanggan berbeda ':'Unique guests ')+v.guests.length+'/3 · '+v.guests.map(n=>'#'+n).join(' '));
        write(claim,id?'Pasang kanopi dan meja piknik':'Claim canopy and picnic table');
        write(summary,id?'Kas kebun dan struk terbaru':'Zoo cash and recent receipts');
        const t=tickets;
        const totals=[
            [id?'Tiket':'Tickets',t.ticketIncome],[id?'Jual':'Sales',t.shopIncome??0],
            [id?'Hadiah':'Grants',t.grants],[id?'Kembali':'Refunds',t.refunds],
            [id?'Bangun':'Build',-t.construction],[id?'Perawatan':'Supplies',-t.supplies],
            [id?'Stok':'Stock',-(t.inventory??0)],[id?'Pindah':'Move',-(t.moving??0)],
            ...(t.wages!==undefined?[[id?'Upah':'Wages',-t.wages],[id?'Pelatihan':'Training',-(t.training??0)]]:[]),
            ...(t.fares!==undefined?[[id?'Tarif':'Fares',t.fares],[id?'Operasi kereta':'Rail operations',-(t.railcost??0)]]:[]),
            [id?'Pemeliharaan':'Upkeep',-t.upkeep],[id?'Pemulihan':'Restore',-t.undo]
        ];
        write(cash,totals.map(([name,amount])=>name+' '+amount).join(' · ')+' = '+t.balance+' ZC');
        write(detail,stats.recent.map(r=>'#'+r.number+' · '+(id?'Tamu ':'Guest ')+r.guest+' · '+
            productName(k,r.item,lang)+' · '+r.price+' ZC').join(' / '));
    };
}
