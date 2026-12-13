import {careSound,heard,type Note,type Signal} from './signals.ts';
import type {SimulationEvent} from '../core/events.ts';

type Point={x:number;z:number};
type Subject={id:string;name?:string;habitatId:string|null;position:Point|null;motion?:{phase:string}|null};
type Frame={time:number;speed:number;weather?:'clear'|'overcast'|'rain';night?:boolean;listener:Point;habitat:string|null;locale:'id'|'en';active:boolean};
type Mark={actor:string;note:Note;id:string;event:string;tick:number};
const cues={
    'animal-fed':['makan','ate'],'animal-drank':['minum','drank'],
    'elephant-bathed':['selesai mandi','finished bathing'],'lion-roared':['mengaum','roared'],
    'giraffe-enriched':['meraih ranting','reached a branch'],'zebra-groomed':['saling merawat','groomed together']
} as const;
const call:Record<string,Note>={elephant:'rumble',giraffe:'chirp',macaw:'call',lion:'chirp',zebra:'whinny'};
const number=(id:string)=>id.slice(id.lastIndexOf('-')+1);
function title(a:Subject,locale:'id'|'en'){return a.name??((locale==='id'?'Makaw ':'Macaw ')+number(a.id));}
function groupOf(a:Subject){return a.id.split('-')[0]!;}
function distance(a:Subject,p:Point){
    if(!a.position||!a.habitatId)return Infinity;
    return Math.hypot(a.position.x-p.x,a.position.z-p.z);
}

/** Completion cues are tied to committed simulation events. A shared portion
 * or a second species-specific event never fabricates another purchase/bite.
 * Motion accents have separate identities and do not confer completion. */
export function createNatureSignals(emit:(s:Signal)=>void,caption:(text:string)=>void){
    const pending:Mark[]=[],seen=new Set<string>(),positions=new Map<string,{x:number;z:number;phase:string;distance:number}>();
    const notices:{text:string;expires:number}[]=[];
    let now=0,previous:number|undefined,zone:string|null=null,nextCall=5600,nextStep=0;
    let nextWeather=0;
    let disposed=false,lastText='',hits=0,steps=0,calls=0,locale='id';
    function accept(e:SimulationEvent){
        if(disposed||e.type==='tick')return;
        const note=careSound(e);
        if(!note)return;
        const ids=e.type==='zebra-groomed'?e.animalIds:'animalId' in e?[e.animalId]:[];
        if(!ids.length)return;
        const key=[e.tick,e.type,...ids,'resourceId' in e?e.resourceId:''].join('/');
        if(seen.has(key))return;
        seen.add(key);
        if(seen.size>192)seen.delete(seen.values().next().value!);
        pending.push({actor:ids.join('+'),note,id:key,event:e.type,tick:e.tick});
    }
    function say(){
        const text=notices.map(n=>n.text).join('  ·  ');
        if(text===lastText)return;
        caption(text);lastText=text;
    }
    function update(f:Frame,animals:readonly Subject[]){
        if(disposed)return;
        const dt=previous===undefined?0:Math.max(0,f.time-previous);
        previous=f.time;
        if(f.active)now+=dt/Math.max(1,f.speed);
        if(zone!==f.habitat||locale!==f.locale){
            notices.length=0;zone=f.habitat;locale=f.locale;nextCall=now+1400;
        }
        while(notices.length&&notices[0]!.expires<=now)notices.shift();
        const sound=(a:Subject)=>heard(distance(a,f.listener),!!zone,!!zone&&zone!==a.habitatId);
        let primary=false;
        for(const mark of pending){
            const owners=mark.actor.split('+').map(id=>animals.find(a=>a.id===id));
            const subject=owners[0];
            if(!subject||owners.some(a=>!a?.position||a.habitatId!==subject.habitatId))continue;
            const gain=sound(subject);
            if(gain<=0)continue;
            const name=owners.map(a=>title(a!,f.locale)).join(' & ');
            const detail=cues[mark.event as keyof typeof cues][f.locale==='id'?0:1];
            notices.push({text:name+' '+detail,expires:now+2650});
            if(notices.length>2)notices.shift();
            emit({actor:mark.actor,id:mark.id,note:mark.note,gain,name,detail});hits++;primary=true;
        }
        pending.length=0;say();
        let best:Signal|undefined,nearest:Subject|undefined,closest=0;
        for(const a of animals){
            if(!a.position||!a.habitatId){positions.delete(a.id);continue;}
            const {x,z}=a.position,phase=a.motion?.phase??'',amplitude=sound(a);
            if(amplitude>closest){nearest=a;closest=amplitude;}
            const last=positions.get(a.id);
            if(!last){positions.set(a.id,{x,z,phase,distance:0});continue;}
            const delta=Math.hypot(x-last.x,z-last.z);
            const bird=groupOf(a)==='macaw';
            const wing=bird&&last.phase!==phase&&(phase==='ascend'||phase==='descend');
            last.x=x;last.z=z;last.phase=phase;
            last.distance=delta<.0001||delta>2?0:last.distance+delta;
            if(!wing&&(bird||last.distance<.45))continue;
            last.distance=0;
            if(!f.active||dt<=0||now<nextStep||primary||amplitude<.14)continue;
            const note=wing?'wing':groupOf(a)==='lion'||groupOf(a)==='elephant'?'paw':'hoof';
            const gain=amplitude*(wing?1:.53);
            if(!best||gain>best.gain)best={actor:a.id,name:title(a,f.locale),id:note+'/'+a.id+'/'+f.time,note,gain};
        }
        if(!f.active||dt<=0||primary)return;
        if((f.night||f.weather==='rain')&&now>=nextWeather){
            const note=f.weather==='rain'?'rain':'cricket';
            emit({actor:'sky',id:note+'/'+f.time,note,gain:note==='rain'?.42:.11,name:''});
            nextWeather=now+(note==='rain'?4200:11500);nextCall=Math.max(nextCall,now+900);nextStep=now+600;
        }else if(nearest&&closest>.12&&now>=nextCall){
            const note=call[groupOf(nearest)]??'chirp';
            emit({actor:nearest.id,id:'zone/'+nearest.id+'/'+f.time,note,gain:closest*.33,name:title(nearest,f.locale)});
            calls++;nextCall=now+10000+(f.time%2700);nextStep=now+700;
        }else if(best){
            emit(best);steps++;nextStep=now+375;
        }
    }
    return {accept,update,
        inspect:()=>({careCues:hits,stepCues:steps,zoneCues:calls,signalListeners:positions.size,pendingCues:pending.length}),
        dispose(){
            if(disposed)return;
            disposed=true;seen.clear();positions.clear();pending.length=notices.length=0;say();
        }
    };
}
