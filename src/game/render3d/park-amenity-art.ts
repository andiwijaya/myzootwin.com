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
        case 'info':
            floor(1.92,.93);
            for(const x of signs)drum(timber,x*.826,.749,-.14,.072,1.318);
            box(honey,0,.614,-.17,1.73,1.079,.12);
            box(cream,0,.786,-.103,1.384,.605,.041);
            for(let i=-2;i<=2;i++){
                const y=.781+Math.sin(i)*.123;
                oval(i%2?'#68a9a0':'#71a15f',i*.22,y,-.071,.16,.093,.02);
                if(i%2)oval(clay,i*.22,y,-.041,.041,.055,.017);
            }
            box(green,0,1.352,-.029,1.947,.126,.803);
            box('#2c7797',0,1.43,.341,.322,.368,.081);
            box(cream,0,1.399,.392,.045,.137,.024);
            oval(cream,0,1.507,.392,.033,.035,.019);
            break;
        case 'carpark':
            box('#72797a',0,.065,0,2.956,.07,1.958);
            for(const x of [-1.334,-.404,.489,1.346])box(cream,x,.101,0,.04,.016,1.672);
            for(const side of signs){
                const x=side*.89,z=-.143;
                for(const ax of signs)for(const az of signs){
                    const wheel=x+ax*.321;
                    beam('#313b41',wheel-.052,.248,z+az*.414,wheel+.052,.248,z+az*.414,.138);
                }
                box(side>0?'#e1a432':'#5687bf',x,.378,z,.694,.306,1.31);
                box('#415b63',x,.614,z-.063,.634,.247,.803);
                box(side>0?'#f3b24e':'#8bb8c6',x,.742,z-.05,.669,.062,.744);
                for(const ax of signs)box('#ffe193',x+ax*.23,.382,z+.651,.124,.088,.032);
            }
            drum(deep,0,.62,-.706,.032,1.07);
            box('#387ba0',0,1.267,-.712,.389,.446,.051);
            box(cream,-.071,1.27,-.673,.051,.284,.019);
            box(cream,.005,1.32,-.672,.176,.163,.031);
            box('#387ba0',.018,1.322,-.651,.075,.068,.026);
            break;
        case 'aid':
            room(1.54);
            for(const x of signs){
                box('#558d8e',x*.47,.708,.791,.346,.438,.039);
                box(cream,x*.47,.692,.825,.036,.412,.021);
            }
            box('#df8d60',0,1.263,0,1.893,.149,1.872);
            box('#fbf6dc',0,1.279,.913,.54,.522,.092);
            box('#31805a',0,1.279,.972,.364,.1,.024);
            box('#31805a',0,1.279,.984,.1,.364,.024);
            break;
        case 'deck':
        case 'tower': {
            const raised=kind==='tower',y=raised?1.59:.22;
            for(const side of signs)for(const x of signs)
                box(timber,x*.837,(y+.5)/2,side*.81,.114,y+.463,.114);
            for(let i=-4;i<=4;i++)box(i%2?honey:'#c28759',0,y,i*.207,1.863,.09,.199);
            for(const side of signs){
                box(timber,side*.837,y+.431,0,.092,.089,1.817);
                box(timber,side*.663,y+.436,.817,.43,.084,.084);
            }
            box(timber,0,y+.432,-.812,1.834,.093,.099);
            if(raised){
                for(const x of signs){
                    beam(honey,x*.321,.123,.945,x*.321,y,.63,.045);
                    beam(honey,x*.833,.109,-.798,x*.833,y,.796,.045);
                    beam(honey,x*.833,.109,.796,x*.833,y,-.798,.045);
                }
                for(let i=0;i<9;i++)box(honey,0,.18+i*.17,.906-i*.036,.664,.055,.119);
                drum(deep,.415,y+.367,-.544,.061,.694);
                beam('#456063',.415,y+.658,-.321,.415,y+.825,-.867,.117,.177);
            }else{
                for(const side of signs)drum(green,.81*side,1.053,-.65,.069,1.71);
                box(green,0,1.85,-.646,1.834,.137,.129);
                for(let i=-3;i<=3;i++){
                    oval('#8ab845',i*.229,1.936,-.654,.15,.13,.154);
                    oval(i%2?'#df655b':cream,i*.229,1.928,-.527,.084,.082,.075);
                }
                drum(deep,.54,.694,.654,.046,.89);
                box('#4d5654',.52,1.19,.65,.314,.234,.159);
                beam('#333e44',.52,1.2,.613,.52,1.2,.454,.08);
            }
            break;
        }
    }
    return finish();
}
