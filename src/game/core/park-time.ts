/** Phase is derived from the authoritative game clock, including after an
 * old save is opened. A day lasts twenty simulation minutes, starting at
 * 07:00 on the first visit. Weather never consumes gameplay randomness. */
export const PARK_DAY_MS=20*60*1000;
export type Weather='clear'|'overcast'|'rain';
export type DayPhase='morning'|'day'|'sunset'|'night';
export type Sky={day:number;minute:number;phase:DayPhase;weather:Weather;cloud:number;rain:number;night:number;warmth:number};
const front:Weather[]=['clear','overcast','rain','overcast','clear','clear','clear','rain','overcast','clear','overcast','rain'];
const smooth=(v:number)=>{const t=Math.max(0,Math.min(1,v));return t*t*(3-2*t);};
const cycle=(t:number)=>front[(t+front.length)%front.length]!;
const cover=(w:Weather)=>w==='clear'?0:w==='rain'?1:.66;
const weight=(w:Weather)=>w==='rain'?1:0;
export function skyAt(timeMs:number):Sky{
    if(!Number.isFinite(timeMs)||timeMs<0)throw RangeError('Invalid simulation time');
    const absolute=timeMs/PARK_DAY_MS+7/24;
    const day=Math.floor(absolute)+1;
    const hour=24*(absolute-Math.floor(absolute));
    const minute=Math.min(1439,Math.floor(hour*60+1e-7));
    const phase=minute<300||minute>=1170?'night':minute<600?'morning':minute<990?'day':'sunset';
    const night=1-smooth((hour-4.8)/2.3)+smooth((hour-17.4)/2.4);
    const warmth=Math.max(0,1-night)*(
        1-smooth(Math.abs(hour-6.5)/2.6)+1-smooth(Math.abs(hour-17.7)/2.55));
    const windowMs=PARK_DAY_MS/6,slot=Math.floor(timeMs/windowMs),into=timeMs%windowMs;
    const weather=cycle(slot),prev=cycle(Math.max(0,slot-1)),next=cycle(slot+1);
    const blend=(fn:(w:Weather)=>number)=>{
        // Bring cloud cover in over 12 seconds on either side of a front.
        const a=fn(prev),b=fn(weather),c=fn(next);
        if(into<12000)return a+(b-a)*smooth(.5+into/24000);
        return b+(c-b)*smooth((into-windowMs+12000)/24000);
    };
    const rain=weight(weather)*smooth(into/3600)*smooth((windowMs-into)/4400);
    return {day,minute,phase,weather,night,warmth,cloud:blend(cover),rain};
}
const labels={
    id:{dayLabel:'Hari',morning:'Pagi',day:'Siang',sunset:'Senja',night:'Malam',clear:'Cerah',rain:'Gerimis',overcast:'Mendung'},
    en:{dayLabel:'Day',morning:'Morning',day:'Daytime',sunset:'Dusk',night:'Night',clear:'Clear',rain:'Drizzle',overcast:'Cloudy'}
};
const pad=(n:number)=>String(n).padStart(2,'0');
export function parkTime(s:Sky,locale:'id'|'en'){
    const c=labels[locale];
    const time=pad(Math.floor(s.minute/60))+':'+pad(s.minute%60);
    const detail=c[s.phase]+' · '+c[s.weather];
    return {time,detail,label:c.dayLabel+' '+s.day+' · '+time+' · '+detail};
}
