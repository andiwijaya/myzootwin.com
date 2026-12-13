import {adjacentParcels,deedPrice,PARCEL,type Deed,type ParkState} from '../core/park-state.ts';
import type {RuntimeState,Point} from '../core/state.ts';
import type {ZooSaveV5} from '../core/zebra-state.ts';
import type {ParkRuntime} from '../persistence/save-v6.ts';
import {debit,maintenanceDue,PRICES} from '../economy/spending.ts';
import {habitatBlockerKeys} from '../world/build-habitat.ts';
import {cellKey} from '../world/placement-preview.ts';

export const count=PARCEL.columns*PARCEL.rows;
const {columns,width,height}=PARCEL;
export const validParcel=(id:number)=>Number.isSafeInteger(id)&&id>=0&&id<count;
export const boundsOf=(parcel:number)=>{
    if(!validParcel(parcel))throw RangeError('Invalid park parcel');
    const x=-(parcel%columns)*width||0,z=-Math.floor(parcel/columns)*height||0;
    return {x,z,width,height};
};
/** The original animal areas extend south and east over time. Park parcels
 * extend in the other directions from the permanent origin of the first cell. */
export function parcelAt(p:Point){
    if(!Number.isSafeInteger(p?.x)||!Number.isSafeInteger(p?.z))return -1;
    const col=-Math.floor(p.x/width),row=-Math.floor(p.z/height);
    return col>=0&&col<columns&&row>=0&&row<PARCEL.rows?row*columns+col||0:-1;
}
export const inLand=(park:ParkState,p:Point)=>park.parcels.includes(parcelAt(p));

const obstacles=habitatBlockerKeys();
/** Returning the reason, rather than a clamped coordinate, keeps a swipe
 * outside the park from purchasing on its last affordable boundary cell. */
export function landCell(s:RuntimeState,p:Point){
    const id=parcelAt(p);
    if(id<0)return 'bounds';
    if(!s.park?.parcels.includes(id))return 'unowned';
    if(id){
        // Keep the approach to the old gate free for the incoming queue.
        if(p.z===s.world.gate.z&&p.x>=-6&&p.x<0)return 'entry';
        return 'free';
    }
    const w=s.world;
    if(p.x>=w.width||p.z>=w.height)return 'reserved';
    const tile=w.tiles.find(t=>t.cell.x===p.x&&t.cell.z===p.z);
    if(!tile)return 'bounds';
    if(tile.path)return 'path';
    if(tile.terrain==='creek')return 'creek';
    if(tile.occupantId!==null||obstacles.has(cellKey(p)))return 'occupied';
    return 'free';
}

export type Survey={parcel:number;price:number;command:number;operation:number};
export function landEnabled(s:RuntimeState){
    return !!s.park&&s.park.slot!=='explorer'&&(s.park.slot==='sandbox'||s.missions.rewards.some(r=>r.missionId==='Q01'));
}
export function describeLand(s:RuntimeState){
    const park=s.park;
    return {
        open:landEnabled(s),free:park?.slot==='sandbox',owned:park?[...park.parcels]:[0],
        width:s.world.width,height:s.world.height,
        balance:s.currency,reserve:landReserve(s),operation:park?.nextOperation??0,
        command:s.economy.nextCommand,
        paid:park?.deeds?.reduce((n,d)=>n+d.cost,0)??0
    };
}
export type LandView=ReturnType<typeof describeLand>;
export function landReserve(s:RuntimeState){
    // Keep money available for both basic macaw facilities and a top-up.
    const installed=(kind:'food'|'water')=>s.world.resources.some(r=>r.kind===kind);
    return maintenanceDue(s)+PRICES.foodRefill+PRICES.waterRefill+
        (installed('food')?0:PRICES.food)+(installed('water')?0:PRICES.water);
}
export function survey(view:LandView,parcel:number){
    const price=validParcel(parcel)?deedPrice(parcel):0;
    const reason=!view.open?'locked':!validParcel(parcel)?'bounds':
        view.owned.includes(parcel)?'owned':!view.owned.some(id=>adjacentParcels(id,parcel))?'edge':
        view.balance<price+view.reserve?'funds':null;
    return {reason,offer:{parcel,price,command:view.command,operation:view.operation}};
}
const landRef=(d:Deed)=>'park-land-'+d.parcel+'-'+d.operation;
/** The old supplies debit pays for clearing and surveying land. V6 retains
 * its permanent capital receipt across V5 journal compaction. No new wallet
 * or refundable V5 purchase slot is allocated. */
export function validDeedPayments(core:ZooSaveV5,park:ParkState){
    const journal=core.economy.checkpoint,deeds=park.deeds??[];
    const recent=core.ledger.filter(e=>e.relatedId?.startsWith('park-land-'));
    if(!deeds.length)return recent.length===0;
    if(!core.missions.rewards.some(r=>r.missionId==='Q01'))return false;
    let folded=0,spent=0,index=0;
    for(const d of deeds){
        if(d.tick>core.tick||d.command>=core.economy.nextCommand)return false;
        if(d.command<=journal.commandThrough){
            if(d.tick>journal.lastTick)return false;
            spent+=d.cost;folded++;continue;
        }
        const entry=recent[index++],id='cmd-'+d.command;
        if(!entry||entry.id!==id||entry.operationId!==id||entry.relatedId!==landRef(d)||
           entry.kind!=='supplies'||entry.tick!==d.tick||entry.amount!==-d.cost)return false;
    }
    return index===recent.length&&folded<=journal.counts.supplies&&spent<=-journal.totals.supplies;
}
export function prepareLand(s:RuntimeState,offer:Survey){
    if(!s.park||s.schemaVersion!==5||!offer||typeof offer!=='object'||Object.keys(offer).sort().join(',')!=='command,operation,parcel,price')
        return {ok:false,reason:'invalid'} as const;
    const view=describeLand(s);
    const {parcel,price,operation,command}=offer;
    if(command!==view.command||operation!==view.operation||command>=Number.MAX_SAFE_INTEGER-1||
        operation>=Number.MAX_SAFE_INTEGER-1)return {ok:false,reason:'stale'} as const;
    const checked=survey(view,parcel);
    if(checked.reason)return {ok:false,reason:checked.reason} as const;
    if(price!==checked.offer.price)return {ok:false,reason:'stale'} as const;
    const state=structuredClone(s) as ParkRuntime;
    const deed:Deed={parcel,command,operation,cost:price,tick:s.tick};
    const charge=debit(state,price,'supplies','land',landRef(deed));
    if(charge)return {ok:false,reason:'funds'} as const;
    state.economy.nextCommand++;state.park.nextOperation++;
    state.park.parcels.push(parcel);
    (state.park.deeds??=[]).push(deed);
    return {ok:true,state} as const;
}
