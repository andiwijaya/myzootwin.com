import {animals,regions,type Wild} from '../park/regions.ts';
import {aquatic,wet} from '../park/zone-route.ts';
import {sculpt} from './park-sculpt.ts';

type Tools=ReturnType<typeof sculpt>;
const bark='#835032',timber='#cf9755',shade='#376143',snow='#fffef6';
function canopy(g:Tools,x:number,z:number,h:number,palm:boolean){
    const {oval,beam,leaf}=g;
    beam(bark,x,.06,z,x+.08,h*.72,z+.08,.174,.108);
    for(let j=0;j<4;j++){
        const a=.54+j*1.57,u=Math.cos(a),v=Math.sin(a);
        beam(bark,x,.37,z,x+.43*u,.08,z+.43*v,.109,.027);
        beam('#926039',x+.08,h*.59,z+.08,x+u*.32,h*.91,z+v*.32,.094,.054);
        if(!palm){
            oval(['#3b7650','#398248','#669d42','#91b646'][j],x+.28*u,h*(.84+.054*j),z+.28*v,.635,.512,.665,1.28*j);
        }
    }
    if(palm){
        for(let i=0;i<15;i++)leaf(['#376c41','#569f45','#80b744'][i%3],x,h*.91,z,2.4*i,.88-(i%3)*.085,-.37+.39*(i%3),.18);
        for(let j=0;j<4;j++)oval('#eba935',x+.17*Math.sin(1.6*j),h*.817,z+.178*Math.cos(1.6*j),.11,.135,.104);
    }else{
        oval('#93ba47',x,h*1.12,z,.55,.41,.568,.87);
        for(let i=0;i<7;i++)leaf('#bed556',x+.11,h*1.186,z,2.4*i,.58,.038,.131);
    }
}
function bank(g:Tools,k:Wild,close:boolean){
    const a=animals[k],{zone}=a,{oval,drum,beam,leaf}=g;
    const ice=zone==='polar',dry=zone==='komodoIsland'||zone==='outback',blue=aquatic(k);
    const stone=ice?'#93bad8':dry?'#a76847':'#777c65';
    for(let j=0;j<29;j++){
        const x=j<15?-3.39+j*.48:j<22?-3.39:3.39;
        const z=j<15?-3.36:-2.73+.855*((j-15)%7);
        if(close&&(j>14||k==='komodo')){
            oval(ice?snow:stone,x,.095,z,.388,.116,.382,j);
            continue;
        }
        const h=(j<6&&!close?.561:.207)+.094*(j%3);
        const c=ice?'#e7f6fc':dry?'#cc8d55':'#95976d';
        oval(stone,x,.09+h*.27,z,.489,h*.74,.422,j);
        oval(c,x,.096+h*.61,z,.409,h*.61,.387,j);
        if(ice){
            oval(snow,x,.122+h*.88,z,.411,h*.41,.397,j);
            continue;
        }
        if(blue)continue;
        const f=dry?['#c59c44','#b6a34b','#8a8a3e']:['#52973b','#72aa41','#a1bd42'];
        for(let n=0;n<5;n++)leaf(f[(n+j)%3],x,.10+h,z,n*2.4+j,.39,.144+(n%3)*.155,.119);
        if(j%3===0)beam(shade,x,h,z,x+.084,h+.548,z,.022);
        if(j%3===0)oval(j%2?'#ff7849':'#ffda5f',x+.084,h+.548,z,.09,.146,.11);
    }
    if(close)return;
    if(ice){
        for(let i=0;i<8;i++){
            const x=-3.21+i*.852,h=1.21+.675*Math.cos(i*2.52);
            drum('#7baace',x,.102+h*.5,-3.304,.646,h,.41,5,i);
            drum('#cdeafa',x,.046+h,-3.304,.427,.281,.368,5,i);
            drum(snow,x,.189+h,-3.304,.373,.058,.352,5,i);
        }
    }else if(dry){
        for(let j=0;j<5;j++){
            const h=.993+.45*Math.sin(j*2.34);
            const x=-3.274+j*.76;
            drum('#a75939',x,h*.5,-3.118,.648,h,.55,6,j);
            drum('#d9914f',x,h,-3.118,.591,.173,.643,6,j);
            drum('#c17449',x,h+.216,-3.118,.596,.309,.381,6,j);
        }
        if(zone==='komodoIsland')canopy(g,2.92,-2.98,2.33,true);
    }else if(!blue&&zone!=='safari'&&zone!=='petting'){
        canopy(g,-2.974,-2.887,3.10,false);
        canopy(g,2.964,-2.91,2.67,zone!=='rainforest');
        canopy(g,-2.974,1.678,2.34,true);
    }
}
function reef(g:Tools,k:Wild,close:boolean){
    const {oval,beam,leaf,box}=g;
    const coral=k==='clownfish',lagoon=k==='ray';
    const edge=lagoon?'#88caca':coral?'#64c5c8':'#77cfc5';
    for(let i=0;i<7;i++){
        const x=-3+i,z=-3.329+.193*Math.sin(i*4.13),a=.433*i;
        const h=close?.12:.43+.18*Math.sin(a*4);
        oval(edge,x,.091,z,.784,.013,.642,a);
        oval('#486d86',x,.104+h*.3,z,.616,h*.684,.427,a);
        oval('#85a493',x-.029,.115+h*.526,z,.511,h*.546,.419,a);
        if(lagoon){
            for(let j=-1;j<=1;j++){
                const px=x+j*.174;
                oval(j%2?'#ffe1b3':'#eb9969',px,.127+h*.826,z+.321,.11,.082,.178,-a);
                oval('#ffeacf',px,.114+h*.872,z+.353,.065,.047,.113,-a);
            }
        }else if(!close){
            for(let j=-2;j<=2;j++){
                const px=x+j*.127,top=h+.41+.153*Math.cos(i*2+j*3.5);
                const ink=coral?['#eb5d56','#ee854b','#e65077'][Math.abs(i+j)%3]:'#35896d';
                beam(ink,x,h*.63,z,px,top,z+.04,.057,.038);
                beam(ink,px,top-.121,z+.04,px+.082,top+.052,z-.036,.044,.034);
                oval(coral?'#ffb280':'#93c55a',px,top,z+.04,.072,.107,.084);
            }
        }
    }
    for(const side of [-1,1]){
        for(let i=0;i<7;i++){
            const x=3.074*side,z=-2.39+.811*i;
            const h=close?.082:.301;
            if(i===3&&side===1)continue;
            oval(lagoon?'#caad7c':'#93ceb4',x,.108,z,.501,.02,.523,i);
            if(coral){
                for(let j=0;j<13;j++){
                    const a=j*2.4,r=.32*Math.sqrt(j/13),u=x+r*Math.sin(a),v=z+r*Math.cos(a);
                    const y=.127+h*(.66+.48*Math.cos(j*1.6));
                    beam(i%2?'#d57597':'#bc7bb6',u,.112,v,u+.073,y,v,.033,.038);
                    oval(i%2?'#ffbd9f':'#e6a9cf',u+.073,y,v,.057,.059,.054);
                }
            }else for(let j=0;j<9;j++){
                const length=(j%3)*.096+.085;
                leaf(j%2?'#57b762':'#89b840',x,.112,z,j*2.4+i,length,h+length*.774,.071);
            }
        }
        box('#def6f0',3.689*side,.15,0,.098,.119,7.37);
        if(!close)box('#77d8d0',3.689*side,1.145,0,.092,.075,7.37);
    }
    for(let j=0;j<39;j++){
        const theta=j*2.4,r=.58+.078*j,x=Math.cos(theta)*r,z=Math.sin(theta)*r;
        oval('#94dad7',x,.103,z,.129+(j%6)*.04,.005,.026,-theta);
        if(j%5===0)oval('#c6eee0',x+.076,.103,z+.082,.113,.008,.018,-theta);
    }
}
function grassland(g:Tools,k:Wild,close:boolean){
    const {beam,oval,leaf,drum,box}=g;
    const {zone}=animals[k];
    const savanna=zone==='safari',farm=zone==='petting';
    if(!close&&savanna){
        for(const [x,z,h] of [[-2.867,-2.763,2.144],[2.928,-3.012,1.727]]){
            beam('#815736',x,.08,z,x-.124,h*.611,z,.165,.102);
            for(let i=0;i<5;i++){
                const a=i*2.4,xx=x+Math.sin(a)*.49,zz=z+Math.cos(a)*.48;
                beam('#98744e',x-.124,h*.611,z,xx,h+.091*i,zz,.089,.045);
                oval(i%2?'#8b993d':'#668143',xx,h+.125*i,zz,.623,.208,.545,a);
                oval('#a9b64b',xx,h+.141*i+.087,zz,.508,.133,.433,a);
            }
        }
    }
    if(!close&&zone==='outback'){
        for(let i=0;i<4;i++){
            const x=-3.096+i*.889,h=1.576+.324*i;
            beam('#e8ce9c',x,.093,-2.888,x+.082,h,-2.824,.085,.053);
            for(let j=0;j<6;j++){
                const u=x+.383*Math.cos(2.4*j),z=-2.824+.313*Math.sin(2.4*j);
                beam(timber,x,h*.613,-2.835,u,h*.912+.095*j,z,.043,.028);
                oval(j%2?'#52896e':'#77a674',u,h+.091*j,z,.344,.327,.321,j);
                leaf('#a8c580',u,h+.073*j,z,2.4*j,.387,-.381,.116);
            }
        }
    }
    if(farm){
        const ink=k==='rabbit'?'#508080':k==='goat'?'#ad4b36':k==='sheep'?'#68834d':'#ae7642';
        if(!close){
            const z=-3.051;
            for(const d of [-1,1]){
                for(const x of [-3.257,-1.298])box(bark,x,.688,z+d*.522,.119,1.231,.117);
                beam('#904932',-3.416,1.317,z+d*.773,-1.113,1.317,z+d*.773,.091);
            }
            for(let j=0;j<8;j++){
                const x=-3.428+.328*j;
                beam(ink,x,1.221,z-.792,x,1.731,z,.199);
                beam(ink,x,1.731,z,x,1.233,z+.792,.199);
            }
            for(let j=0;j<3;j++)box('#d7a36c',-2.219,.311+.278*j,z-.526,1.966,.233,.076);
        }
        for(let j=0;j<5;j++){
            const x=-3.171+.107*(j%2),z=-2.76+1.315*j;
            box('#bf8138',x,.176,z,.69,.145,.511);
            box('#f8c85d',x,.211,z,.672,.206,.461);
            for(const i of [-1,1])box('#cf9f52',x+.164*i,.219,z,.046,.211,.468);
            if(k==='rabbit')for(let i=-1;i<=1;i++){
                oval('#f47636',x+.119*i,.346,z,.074,.094,.072);
                leaf('#6aa839',x+.119*i,.418,z,i*2.4,.146,.209,.052);
            }
        }
    }
    if(k==='meerkat'){
        for(let j=0;j<4;j++){
            const x=-3.122,z=-2.623+1.472*j,h=close?.276:.712+.231*(j%2);
            drum('#996740',x,.069+h*.47,z,.611,h,.364,6);
            drum('#e0aa69',x,h,z,.457,.131,.314,6);
            oval('#573927',x+.303,.213,z,.119,.18,.172);
        }
    }
    if(!farm)for(let i=0;i<17;i++){
        const x=3.126*(i%2?1:-1),z=-2.956+.36*i;
        for(let j=0;j<5;j++)leaf(savanna?'#e5bc56':'#a0a448',x,.095,z,j*2.4+i,.271,.112+(i%3)*.068,.065);
    }
}
function deck(g:Tools,zone:keyof typeof regions,close:boolean){
    const {drum,box,oval}=g,c=regions[zone].accent;
    const wood=zone==='polar'||zone==='ocean'?'#466887':bark;
    for(const side of [-1,1]){
        for(let i=-4;i<=4;i++){
            const u=i*.93;
            if(!close){
                drum(wood,side*3.72,.542,u,.074,1.033,.063,7);
                drum(timber,side*3.72,1.068,u,.082,.11);
                if(Math.abs(i)!==4&&i!==0)drum(wood,u,side===1?.38:.58,side*3.72,.07,side===1?.705:1.141);
            }
            if(i===4)continue;
            for(const y of close?[.119]:[.34,.729]){
                box(timber,side*3.72,y,u+.465,.069,.086,.935);
                if(i===-1||i===0)continue;
                box(wood,u+.465,y,side*3.72,.936,.077,.068);
            }
        }
        if(!close){
            box(c,side*.923,.651,3.648,.173,1.224,.173);
            drum('#ffc751',side*.923,1.304,3.648,.113,.105);
            oval(snow,side*.923,1.423,3.648,.114,.153,.114);
        }
    }
    for(let j=0;j<4;j++)box(j%2?timber:'#dea367',0,.093,3.366+j*.161,2.128,.075,.152);
    if(close)return;
    box(wood,0,.31,3.287,1.993,.49,.11);
    box(timber,0,.581,3.287,2.16,.105,.18);
    box(c,0,.348,3.359,1.111,.365,.093);
    oval('#ffdc87',0,.307,3.404,.115,.076,.034);
    for(let j=-1;j<=1;j++)oval('#ffdf86',.09*j,.434-.029*Math.abs(j),3.404,.038,.052,.03);
}
/** Habitat landmarks stay clear of the service path. Geometry occluding
 * a selected animal can be removed without changing its lot or route. */
export function habitatModel(k:Wild,close=false){
    const g=sculpt(),{box,oval,drum,leaf,beam,finish}=g,spec=animals[k];
    const r=regions[spec.zone],ice=spec.zone==='polar',blue=aquatic(k);
    box(r.accent,0,.032,0,7.954,.079,7.954);
    box(r.ground,0,.074,0,7.833,.02,7.833);
    const n=Object.keys(animals).indexOf(k);
    for(let j=0;j<33;j++){
        const t=j*2.39996+n*.82,d=Math.sqrt(j/33)*3.197;
        const x=Math.cos(t)*d,z=Math.sin(t)*d;
        const c=ice?(j%2?snow:'#bbe0f0'):blue?'#50aec0':j%3?r.ground:r.sand;
        drum(c,x,.084+j*.000088,z,.296+(j%5)*.101,.002,undefined,7,t);
    }
    if(!blue&&!ice){
        const d=spec.zone==='komodoIsland'?'#b59353':'#5f8b46';
        for(let j=0;j<9;j++){
            const z=-3.04+j*.69;
            oval(d,-3.005,.088,z,.792,.003,.672,j);
            oval(d,3.243,.088,z,.524,.003,.644,j);
        }
    }
    if(!blue&&!ice)for(let j=0;j<42;j++){
        const t=j*4.73+.67*n,d=.74*(j%5)/5+(j%3?2.62:0);
        const x=Math.sin(t)*d,z=Math.cos(t)*d;
        for(let l=0;l<4;l++)leaf(spec.zone==='komodoIsland'?'#e5bc64':l%2?'#7bb347':'#b2c351',
            x,.087,z,t+l*1.61,.178,(close?.019:.051)+.041*(j%4),.048);
    }
    if(wet(k)&&!blue){
        const rim=spec.gesture==='wallow'?['#bd8c54','#a57849','#836348']:['#76c4cc','#32a1b3','#2384a6'];
        for(let i=0;i<3;i++)oval(rim[i],2.123,.091+i*.002,-.212,1.586-i*.146,.005,1.73-i*.095);
        for(let i=0;i<7;i++)oval(spec.gesture==='wallow'?'#deb679':'#c2f4ef',2.098+1.21*Math.cos(i*1.08),.103,1.381*Math.sin(i*1.08),.171,.004,.036,-i);
    }
    bank(g,k,close);
    if(blue)reef(g,k,close);
    if(spec.zone==='safari'||spec.zone==='outback'||spec.zone==='petting')grassland(g,k,close);
    if(k==='seal'||k==='polarBear'){
        for(let j=0;j<6;j++){
            const x=-3.109,z=-2.61+1.011*j,h=k==='seal'?.201:.327;
            drum('#9bd3e6',x,h*.5,z,.523,h,.412,6,j);
            drum(snow,x,h,z,.463,.073,.393,6,j);
        }
    }
    if(spec.zone==='papua'){
        // Different canopy heights, the taller branches over the bird perches.
        for(let i=0;i<7;i++){
            const x=-2.59+i*.84,z=-3.31+.07*Math.cos(i*3);
            const h=(close?.56:1.417)+.34*Math.cos(i*1.895);
            beam(bark,x,.086,z,x+.21,h,z,.069,.041);
            for(let j=0;j<5;j++)leaf(j%2?'#6ab044':'#97c535',x+.21,h,z,i+j*2.4,.46,.12*(j-1),.15);
            if(k==='cassowary'){
                for(let j=0;j<5;j++)oval(j%2?'#684795':'#403884',x+.21+j*.078,h-.18-.132*(j%2),z+.21,.083,.102,.081);
            }else if(!close){
                beam('#906539',x,1.37,z,x+.298,2.61,z,.052,.043);
                beam('#735336',x-.546,2.588,z,x+.69,2.743,z,.071,.051);
                const c=k==='paradise'?'#ff754b':'#fcd651';
                for(let j=0;j<4;j++)oval(c,x+.238+j*.076,2.635-.06*j,z+.12,.056,.111,.071);
            }
        }
    }
    if(!close&&(k==='proboscis'||k==='tapir')){
        // A strip of mangrove roots and the shaded margin of the pool.
        for(let n=0;n<5;n++){
            const x=-3.32,z=-2.718+n*1.024,y=close?.467:.843;
            beam(bark,x,.304,z,x+.18,y+.167,z,.094,.048);
            for(let j=-1;j<=1;j++){
                beam('#97623c',x,y*.82,z,x+.27+j*.115,.07,z+j*.44,.061,.033);
                leaf('#a0bc3c',x+.16,y+.07,z,1.61*j,.53,.217,.111);
            }
        }
    }
    if(k==='rusa'){
        for(let j=0;j<16;j++)for(let i=0;i<6;i++){
            const x=j<8?-3.22:3.21,z=-2.869+(j%8)*.743;
            leaf(i%2?'#e7b751':'#f1d488',x,.09,z,j+i*2.42,.29,.21+(j%3)*.092,.063);
        }
    }
    if(k==='sunBear'||k==='sumatranElephant'){
        for(const i of [-1,1]){
            const z=-2.216*i;
            beam('#6a472e',-3.229,.267,z,-2.814,.295,z+.72,.211,.236);
            for(let j=0;j<5;j++)leaf('#65ad44',-2.814,.33,z+.72,1.27*j,.347,.214,.126);
        }
    }
    if(spec.body==='ape'){
        for(const i of [-1,1]){
            if(close)beam('#916839',1.56,3.87,3.79*i,2.069,2.319,1.634*i,.025,.027);
            else beam(bark,2.812,.087,1.631*i,2.069,2.319,1.634*i,.125,.078);
            beam(timber,2.069,2.319,1.634*i,1.917,2.31,1.078*i,.069);
            drum(timber,2.101,2.238,1.61*i,.145,.058,.145,7);
        }
        beam(bark,1.917,2.303,-1.831,1.917,2.303,1.831,.078);
        for(let j=0;j<2;j++)for(let m=-1;m<=1;m++)
            drum('#d39942',1.92,2.31,(j?1.17:-1.17)+m*.113,.114,.149);
    }else if(k==='sumatranTiger'){
        beam('#71432a',-2.941,.203,-2.676,-2.89,.317,.546,.205,.28);
        for(let j=0;j<12;j++)oval(j%2?'#f7af54':'#ed6244',-2.64+.133*Math.sin(j),.651,-2.521+j*.278,.121,.117,.136);
    }else if(spec.body==='varanid'){
        oval('#ac6a48',1.939,.101,0,1.022,.031,1.099);
        drum('#da9952',1.861,.123,0,.731,.025,.66,8);
    }
    deck(g,spec.zone,close);
    return finish();
}
