import { sculpt } from './park-sculpt.ts';
import type { Amenity } from '../park/amenities.ts';

export function amenityModel(kind:Exclude<Amenity,'bench'>){
    const {box,oval,beam,drum,leaf,finish}=sculpt();
    const clay='#c47143',timber='#956039',honey='#e2a05b',green='#267057',deep='#215346',cream='#fff0c6',stone='#9c9a86';
    const signs=[-1,1];
    const floor=(w:number,d:number)=>box(stone,0,.068,0,w,.085,d);
    function seat(x:number,z:number,w:number){
        for(const side of signs)box(deep,x+side*w*.35,.177,z,.076,.274,.17);
        box(honey,x,.313,z,w,.064,.213);
    }
    function room(size:number){
        floor(size+.1,size+.1);
        box(cream,0,.595,0,size,1.045,size);
        for(const side of signs)for(const end of signs)
            box(timber,(size-.04)*side/2,.65,(size-.05)*end/2,.082,1.17,.081);
        box(green,0,.511,size/2,.392,.874,.051);
        box('#235445',0,.509,size/2+.025,.285,.741,.028);
        oval(honey,.09,.48,size/2+.045,.032,.035,.04);
        box(deep,0,1.153,0,size+.126,.092,size+.126);
    }
    switch(kind){
        case 'plaza':
            floor(1.98,1.98);
            for(let x=0;x<5;x++)for(let z=0;z<5;z++){
                const edge=Math.abs(x-2)+Math.abs(z-2);
                box(edge===2?clay:edge===4?green:'#e1bd84',(x-2)*.389,.127,(z-2)*.389,.369,.04,.37);
            }
            drum(green,0,.15,0,.384,.034,.384,16);
            for(let i=0;i<8;i++)leaf(i%2?cream:honey,0,.178,0,i*Math.PI/4,.341,-.006,.067);
            for(const x of signs){
                drum(clay,x*.762,.278,-.777,.112,.258,.165);
                oval('#6a9d43',x*.762,.482,-.777,.218,.232,.216);
            }
            break;
        case 'picnic':
            floor(1.79,.905);
            for(const side of signs){
                seat(0,side*.325,1.564);
                beam(timber,side*.612,.065,-.346,side*.612,.523,.173,.05);
                beam(timber,side*.612,.065,.346,side*.612,.523,-.173,.05);
            }
            for(let i=-1;i<=1;i++)box(i?honey:'#d58a46',0,.56,.137*i,1.621,.075,.127);
            drum(cream,.43,.658,0,.066,.129);
            oval(clay,.423,.773,0,.077,.082,.068);
            break;
        case 'bin':
            drum(deep,0,.343,0,.194,.62,.238,8);
            drum('#4a9568',0,.586,0,.242,.197,.236,8);
            drum('#233e36',0,.686,0,.155,.022,.151,8);
            for(let i=0;i<8;i++){
                const a=i*Math.PI/4;
                box(honey,.2*Math.sin(a),.292,.2*Math.cos(a),.117,.46,.031,a);
            }
            box(cream,0,.563,.231,.193,.123,.021);
            box(green,0,.568,.249,.115,.058,.018);
            break;
        case 'wc':
            room(.806);
            box('#2a7080',0,.991,.443,.378,.167,.026);
            for(const side of signs){
                const x=side*.072;
                oval(cream,x,1.032,.466,.025,.026,.015);
                box(cream,x,.974,.466,.033,.064,.015);
            }
            for(let i=-1;i<=1;i++)box('#4e8274',0,1.252,i*.265,.94,.144,.247);
            break;
        case 'prayer':
            room(1.6);
            for(const x of signs){
                box(timber,x*.519,.659,.813,.31,.384,.045);
                box('#8abcb6',x*.519,.659,.844,.253,.323,.032);
                box(honey,x*.519,.657,.871,.022,.327,.018);
                drum(cream,x*.63,1.4,-.65,.11,.532);
                drum(green,x*.63,1.771,-.65,.162,.282,.006);
            }
            drum(green,0,1.321,0,.89,.26,.44,8);
            oval('#77b195',0,1.512,0,.472,.411,.472);
            drum('#f2c264',0,1.92,0,.025,.323);
            oval('#ffd76d',0,2.067,0,.068,.07,.068);
            break;
        case 'lounge':
            floor(1.95,1.93);
            for(const side of signs){
                seat(0,side*.39,1.527);
                box('#548f75',0,.454,side*.499,1.542,.391,.086);
                for(const z of signs)drum(timber,side*.8,.768,z*.716,.055,1.419);
            }
            for(let i=-3;i<=3;i++){
                const h=1.58-.014*i*i;
                box(i%2?'#e69b42':cream,i*.263,h,0,.266,.094,1.843);
                box(i%2?clay:honey,i*.263,h-.099,.906,.263,.159,.046);
            }
            break;
        case 'spring':
            floor(.762,.777);
            drum('#408d83',0,.337,-.065,.164,.495,.195,8);
            drum('#bdbab2',0,.614,-.065,.201,.171,.327);
            drum('#5db0c1',0,.706,-.065,.262,.018);
            beam(deep,0,.699,-.311,0,.849,-.311,.034);
            beam(deep,0,.846,-.31,0,.85,-.151,.034);
            beam('#a2dcf5',0,.85,-.139,0,.711,-.072,.021);
            break;
    }
    return finish();
}
