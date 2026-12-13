import {islands} from './park-island-wildlife.ts';
import {gaze,sides} from './wildlife-eyes.ts';
import type {MeshLambertMaterial} from 'three';
import {animals,type Wild} from '../park/regions.ts';
import {skin,type Sculpt} from './wildlife-rig.ts';

export {sides} from './wildlife-eyes.ts';
const eye='#201e22';

export interface Limb {
    x:number;y:number;z:number;length:number;upper:number;lower:number;
    foot:number;bend:number;
}
function legs(x:number,y:number,z:number,length:number,upper:number,lower:number,foot:number,bend=1):Limb{
    return {x,y,z,length,upper,lower,foot,bend};
}
export interface Form {
    // Local body and head centres, lip point, height of the food dish.
    y:number;head:number;forward:number;lip:number;nose:number;dish:number;
    neck:number;anchor:number;shoulder:number;stride:number;drop:number;shadow:number;
    depth:number;top:number;radius:number;rear:Limb;front?:Limb;
    tail?:[number,number,number,number,number];
}
export const forms:Record<Wild,Form>={
    proboscis:{y:.448,head:.664,forward:.285,lip:-.069,nose:.174,dish:.159,
        neck:.116,anchor:.135,shoulder:.127,stride:.512,drop:.184,shadow:.214,depth:.409,top:.928,radius:1.01,
        rear:legs(.111,-.076,-.113,.48,.085,.044,.034),front:legs(.152,.097,.15,.661,.071,.044,.043,-1),
        tail:[-.242,-.072,.602,.031,8]},
    tapir:{y:.646,head:.716,forward:.603,lip:-.19,nose:.371,dish:.124,
        neck:.182,anchor:.301,shoulder:.04,stride:.732,drop:.298,shadow:.372,depth:.746,top:1.15,radius:1.256,
        rear:legs(.174,.011,-.322,.651,.138,.066,.049),front:legs(.164,-.005,.337,.628,.116,.066,.051,-1)},
    sunBear:{y:.569,head:.742,forward:.537,lip:-.099,nose:.243,dish:.164,
        neck:.193,anchor:.275,shoulder:.083,stride:.713,drop:.209,shadow:.346,depth:.592,top:1.12,radius:1.123,
        rear:legs(.147,-.021,-.293,.584,.148,.083,.049),front:legs(.161,.048,.281,.664,.121,.074,.05,-1)},
    rusa:{y:.79,head:1.202,forward:.62,lip:-.118,nose:.262,dish:.135,
        neck:.119,anchor:.292,shoulder:.078,stride:.738,drop:.415,shadow:.251,depth:.651,top:1.941,radius:1.182,
        rear:legs(.125,.019,-.328,.911,.102,.039,.046),front:legs(.118,-.036,.311,.808,.083,.04,.049,-1)},
    paradise:{y:.249,head:.424,forward:.157,lip:-.021,nose:.185,dish:.107,
        neck:.084,anchor:.083,shoulder:.055,stride:.254,drop:.097,shadow:.138,depth:.193,top:1.132,radius:.914,
        rear:legs(.052,-.084,0,.19,.032,.014,.015)},
    cassowary:{y:.82,head:1.471,forward:.394,lip:-.062,nose:.238,dish:.157,
        neck:.088,anchor:.203,shoulder:.093,stride:.817,drop:.353,shadow:.294,depth:.429,top:1.834,radius:1.336,
        rear:legs(.139,-.038,.01,.89,.105,.052,.048)},
    cockatoo:{y:.294,head:.472,forward:.152,lip:-.069,nose:.145,dish:.102,
        neck:.106,anchor:.076,shoulder:.075,stride:.283,drop:.079,shadow:.164,depth:.212,top:1.166,radius:1.034,
        rear:legs(.069,-.139,-.034,.195,.048,.025,.019)},
    sumatranElephant:{y:.913,head:1.09,forward:.608,lip:-.078,nose:.319,dish:.158,
        neck:.322,anchor:.39,shoulder:.008,stride:.883,drop:.274,shadow:.531,depth:.785,top:1.68,radius:1.587,
        rear:legs(.235,-.005,-.437,.925,.169,.118,.092),front:legs(.242,.03,.384,.941,.163,.125,.096,-1),
        tail:[-.663,-.032,.657,.029,7]},
    orangutan:{y:.68,head:1.07,forward:.274,lip:-.102,nose:.248,dish:.29,
        neck:.177,anchor:.142,shoulder:.18,stride:.64,drop:.226,shadow:.41,depth:.43,top:1.84,radius:1.04,
        rear:legs(.144,-.159,-.14,.57,.121,.079,.054),front:legs(.296,.179,.123,.89,.134,.085,.074,-1)},
    komodo:{y:.301,head:.43,forward:.837,lip:-.05,nose:.278,dish:.126,
        neck:.136,anchor:.45,shoulder:.012,stride:.73,drop:.115,shadow:.29,depth:.838,top:.735,radius:1.78,
        rear:legs(.159,-.04,-.34,.43,.091,.057,.036),front:legs(.176,-.04,.36,.40,.077,.052,.036,-1),
        tail:[-.41,-.016,1.091,.159,9]},
    sumatranTiger:{y:.626,head:.817,forward:.656,lip:-.116,nose:.265,dish:.157,
        neck:.194,anchor:.314,shoulder:.046,stride:.82,drop:.304,shadow:.305,depth:.714,top:1.18,radius:1.60,
        rear:legs(.153,.016,-.375,.688,.135,.068,.056),front:legs(.156,.036,.378,.666,.12,.066,.056,-1),
        tail:[-.484,.096,.913,.048,9]},
    penguin:{y:.536,head:1.148,forward:.1,lip:-.045,nose:.363,dish:.193,
        neck:.182,anchor:.013,shoulder:.274,stride:.32,drop:.139,shadow:.266,depth:.298,top:1.411,radius:.958,
        rear:legs(.097,-.35,0,.191,.074,.049,.036)}
};
function tiger(s:Sculpt){
    const {joint,oval,stripe,fine}=s,{coat,belly,detail}=animals[s.kind];
    joint('body');
    s.tigerCoat(coat,belly,detail);
    joint('head');
    oval(coat,0,.004,.008,.218,.212,.211,-.084,0,0,.022,3);
    oval(belly,0,-.135,.111,.137,.071,.118);
    for(const i of sides){
        oval(detail,i*.164,.142,-.046,.079,.093,.046,.23,-i*.41);
        oval('#dd985f',i*.164,.14,-.018,.055,.063,.029,.23,-i*.41);
        oval(belly,i*.164,.165,-.084,.043,.044,.014);
        oval(belly,i*.148,-.054,.066,.084,.136,.117,-.22,i*.33);
        oval(coat,i*.105,.046,.141,.109,.065,.06,0,-i*.26);
        oval(belly,i*.082,.042,.182,.068,.031,.027,0,-i*.41);
        oval(belly,i*.081,-.02,.164,.071,.041,.037);
        oval(detail,i*.082,.007,.181,.073,.027,.034,0,i*.27);
        stripe(detail,i*.054,-.009,.194,i*.027,-.078,.21,.018);
        oval(belly,i*.067,-.107,.189,.081,.063,.081);
        for(let j=0;j<3;j++){
            stripe(detail,i*.08,.18-j*.055,.118+j*.036,i*.21,.093-j*.065,.068,.024);
            stripe(detail,i*.225,-.023-j*.036,.104,i*.127,-.052-j*.025,.17,.023,.006);
            if(fine){
                stripe('#fff2d8',i*.091,-.109+j*.017,.247,i*.289,-.118+j*.028,.292,.003);
                oval(detail,i*(.079+j*.014),-.116+j*.016,.263,.006,.005,.006);
            }
        }
    }
    for(let j=0;j<3;j++){
        oval(detail,(j-1)*.049,.142,.138,.019,.092,.02,-.71,-.19*(j-1),0,.36);
    }
    oval('#e99b54',0,-.038,.191,.063,.082,.058,-.45);
    oval(detail,0,-.083,.251,.059,.034,.028,0,0,0,.44);
    oval('#9e5446',0,-.076,.263,.05,.023,.02,0,0,0,.43);
    gaze(s,.084,.001,.203,.029,'#d99e33',.22);
    joint('jaw','head');
    oval(detail,0,-.142,.196,.085,.024,.068);
    oval(belly,0,-.161,.18,.087,.034,.071);
}
function ape(s:Sculpt){
    const {joint,oval,fine}=s,{coat,belly,detail}=animals[s.kind];
    joint('body');
    oval(coat,0,.006,0,.292,.442,.287,.42,0,0,.113,3);
    oval('#823218',0,.018,.123,.234,.33,.201,.335,0,0,.11,2);
    for(const i of sides){
        oval(coat,i*.169,.16,.095,.202,.179,.241,.19,0,0,0,2);
        for(let j=0;j<6;j++)oval(j%2?belly:coat,i*(.245+.044*Math.sin(j)),.032+j*.024,
            -.197+.065*j,.045,.18,.060,.31-i*.11,i*.09,0,.74);
    }
    joint('head');
    oval('#be5025',0,0,0,.253,.272,.214,.21,0,0,0,3);
    oval(detail,0,-.011,.121,.193,.194,.09,0,0,0,.084,2);
    for(const i of sides){
        oval('#7d361c',i*.219,.003,.011,.061,.088,.048);
        oval('#ee9040',i*.174,-.054,.091,.065,.173,.057,.142,i*.13,.16*i,.47);
        oval('#58302a',i*.074,.014,.175,.084,.071,.048);
        oval('#9d5741',i*.084,.073,.179,.088,.029,.037,-.07,-i*.216,.22*i);
        oval('#773321',i*.06,.134,.146,.117,.046,.045,.12,i*.32);
        if(fine)for(let j=0;j<5;j++){
            oval(j%2?coat:belly,i*(.167+.013*j),-.078+.018*j,.126-.017*j,
                .021,.144,.026,.13-i*.041,i*(.26-j*.08),0,.66);
        }
    }
    oval('#b76233',0,.184,.054,.155,.102,.112);
    for(let j=0;j<5;j++)oval(j%2?belly:coat,(j-2)*.041,.239,.081,.042,.087,.038,-.41,-.24,0,-.57);
    oval('#986047',0,-.086,.181,.134,.094,.081,.12,0,0,-.04,2);
    oval('#54322b',0,-.036,.222,.066,.042,.041);
    for(const i of sides)oval(eye,.029*i,-.044,.257,.019,.011,.016,0,-.23*i);
    gaze(s,.078,.014,.208,.036,'#ac6b3f',.18);
    joint('jaw','head');
    oval('#4b2c29',0,-.114,.249,.084,.014,.019);
    oval('#a66a50',0,-.139,.197,.108,.05,.066);
}
function monitorLizard(s:Sculpt){
    const {joint,oval,stripe,fine}=s,{coat,belly,detail}=animals[s.kind];
    joint('body');
    oval(coat,0,.006,0,.242,.193,.615,-.04,0,0,0,3);
    oval(belly,0,-.094,.06,.22,.106,.494,0,0,0,0,2);
    for(const i of sides)for(let j=0;j<10;j++){
        const z=-.43+j*.094,w=Math.sqrt(1-(z/.636)**2);
        oval(j%2?detail:'#94845a',i*.197*w,.114*w,z,.028,.025,.041,0,i*.61);
        if(fine){
            for(let l=0;l<3;l++)oval('#817754',i*(.07*l+.021)*w,(.207-.037*l)*w,z+.036,
                .028,.014,.036,0,-i*.24*l);
            oval(detail,i*.235*w,.022,z,.019,.017,.03);
        }
    }
    joint('head');
    oval(coat,0,.012,.031,.157,.123,.242,-.078,0,0,0,3);
    oval('#827252',0,.009,.152,.129,.079,.137,0,0,0,.02,2);
    oval(belly,0,-.082,-.083,.129,.115,.162,-.37);
    for(const i of sides){
        oval(detail,i*.146,-.022,-.029,.021,.034,.039);
        oval('#93845d',i*.111,.076,.067,.043,.036,.088,.08,0,.12*i);
        oval(eye,i*.071,.047,.243,.015,.011,.017);
        stripe('#433529',i*.139,-.03,.03,i*.088,-.041,.248,.011,.008);
    }
    gaze(s,.133,.052,.101,.024,'#ccaa38',.97);
    joint('jaw','head');
    oval('#c9ae72',0,-.064,.1,.123,.042,.177);
    joint('tongue','head');
    stripe('#ffbd34',0,-.044,.192,0,-.044,.382,.016,.011);
    for(const i of sides)stripe('#ffca4a',0,-.044,.376,.044*i,-.07,.46,.012,.002);
}
function emperor(s:Sculpt){
    const {joint,oval,fine}=s,{coat,belly,detail}=animals[s.kind];
    joint('body');
    oval(coat,0,.032,-.014,.27,.592,.303,.148,0,0,-.146,3);
    oval(belly,0,.024,.057,.244,.533,.286,.13,0,0,-.115,3);
    oval('#ffde80',0,.332,.136,.184,.216,.132,.158,0,0,0,2);
    oval(coat,0,-.382,-.236,.138,.196,.127,.73,0,0,-.46);
    for(const i of sides){
        oval('#384a62',i*.202,-.002,-.08,.062,.435,.212,.212,0,0,-.1);
        joint('wing'+i);
        oval(coat,0,-.237,-.022,.064,.354,.115,.167,0,0,.35,2);
        if(fine)oval('#7c96a2',.012*i,-.206,.03,.039,.279,.066,.19,0,0,.27);
        oval(belly,-.028*i,-.255,.015,.035,.318,.082,.2,0,0,.12);
        joint('body');
    }
    joint('head');
    oval(coat,0,0,0,.177,.183,.186,-.069,0,0,0,3);
    for(const i of sides){
        oval(detail,i*.116,-.114,-.042,.065,.14,.081,.11,.21*i,0,-.21,2);
        oval('#ffce52',i*.143,-.117,-.032,.041,.098,.069,.035,.15*i);
    }
    oval('#192037',0,.011,.202,.07,.055,.184,.255,0,0,0,2);
    oval('#1c2332',0,-.012,.316,.034,.025,.074,.367);
    gaze(s,.109,.036,.131,.021,'#7f97ac',.49);
    joint('jaw','head');
    oval('#ff9042',0,-.034,.222,.049,.022,.129,.10);
    oval(coat,0,-.056,.204,.046,.014,.124,.102);
}
function legsOf(s:Sculpt,limb:Limb,pair:'front'|'rear'){
    const {kind,joint,oval,stripe,fine}=s,{body,coat,belly,detail}=animals[kind];
    const {upper:u,lower:r,foot:h,length:l}=limb;
    const paw=body==='cat',hand=body==='ape',bird=body==='penguin',lizard=body==='varanid';
    for(const i of sides){
        const n=pair+i;
        joint(n+'Upper');
        oval(coat,0,-l*.154,0,u,l*.362,u*1.11,0,0,0,.182,2);
        joint(n+'Lower');
        oval(body==='ratite'||body==='bird'?'#695951':body==='monkey'?belly:coat,0,-l*.232,0,r*1.12,l*.329,r*1.19,0,0,0,.148,2);
        if(paw){
            oval(belly,0,-l*.413,.01,r*1.07,l*.152,r);
            for(const [j,bone] of ['Upper','Lower'].entries()){
                joint(n+bone);
                const w=j?r*1.088:u;
                for(let m=0;m<3;m++){
                    oval(detail,i*w*(.86-.08*m),-l*(.035+.116*m),0,
                        w*.212,.024,w*.946,-.36+.286*m,0,0,0,1);
                }
            }
        }
        if(hand&&fine)for(let m=0;m<5;m++){
            joint(n+'Upper');
            oval(m%2?coat:belly,i*u*.788,-l*(.13+m*.037),u*(.46-.25*m),
                .04,l*.201,.039,-.16,i*.113,0,.75);
        }
        joint(n+'Foot');
        if(body==='bird'||body==='ratite'){
            const y=body==='bird'?.69:1.66,ink=body==='ratite'?'#695951':'#546274';
            oval(ink,0,0,0,.044*y,h,.074*y);
            for(const j of [-1,0,1]){
                stripe(ink,j*.018*y,0,0,.058*j*y,-.004*y,.122*y,.018*y,.01*y);
                stripe('#302927',.058*j*y,-.004*y,.118*y,.077*j*y,-.016*y,.15*y,.011*y);
            }
            if(body==='bird')stripe(ink,0,0,.03,0,0,-.066,.019,.007);
            continue;
        }
        if(body==='elephant'){
            oval(coat,0,.021,.035,.137,.133,.164);
            for(const j of [-1,0,1])oval('#cfc1a2',j*.059,-.032,.161-.022*Math.abs(j),.037,.045,.027);
            continue;
        }
        if(body==='ungulate'){
            const tapir=kind==='tapir',w=tapir?.079:.047;
            oval(detail,0,h*.482,.021,w,h*1.61,w*1.221);
            for(const j of tapir?[-1,0,1]:[-1,1])
                oval('#332d2a',j*w*.46,0,w*.811,w*(tapir?.416:.496),h,w*.813);
            continue;
        }
        if(body==='monkey'){
            oval(detail,0,0,.011,.041,h,.084);
            for(let j=-1;j<=1;j++)oval(detail,j*.021,0,.064,.013,.026,.046);
            continue;
        }
        if(body==='bear'){
            oval(coat,0,.021,.013,.096,.069,.112);
            for(let j=-2;j<=2;j++)stripe('#d5bda7',j*.031,.015,.093,j*.041,-.021,.165-.02*Math.abs(j),.014);
            continue;
        }
        const flat=lizard||bird;
        const toe=flat?.125:.076;
        const base=hand||bird?detail:lizard?'#655739':paw?belly:coat;
        oval(bird?'#282d40':base,0,0,.037,flat?.086:.082,h,flat?.127:.107,0,0,0,0,1);
        for(let j=-1;j<=1;j++){
            const x=j*(lizard?.049:.041);
            if(lizard||bird){
                stripe(bird?'#293447':'#756a46',x*.64,0,toe*.52,x*1.93,-.015,.186-Math.abs(x)*.32,.022,.013);
                stripe('#3b3731',x*1.93,-.015,.17,x*2.33,-.026,.22-Math.abs(x)*.38,.014);
            }else oval(base,x,-h*.217,.114-Math.abs(x)*.42,.026,h*.68,.046);
        }
    }
}
function tailOf(s:Sculpt,f:Form){
    if(!f.tail)return;
    const {joint,oval,kind,fine}=s,{coat,body,detail}=animals[kind];
    const [,,length,width,count]=f.tail;
    const l=length/count;
    for(let i=0;i<count;i++){
        const t=i/count,w=width*(body==='varanid'?1-.98*t:1-.37*t);
        joint('tail'+i);
        oval(body==='cat'&&i+1===count?detail:coat,0,-l*.46,0,w,l*.87,w,0,0,0,.137);
        if(body==='cat')oval(detail,0,-l*.768,0,w,l*.24,w);
        else if(fine&&body==='varanid')oval(detail,0,-l*.5,w*.88,w*.34,l*.42,w*.177);
    }
}
export function buildPuppet(kind:Wild,fine:boolean,paint:MeshLambertMaterial,male=false){
    const s=skin(kind,fine,male),f=forms[kind],{body,coat,belly}=animals[kind];
    s.joint('neck');
    s.oval(coat,0,-.18,0,f.neck,.287,f.neck,-.016,0,0,.11,2);
    if(body==='cat'||body==='varanid'||body==='penguin')
        s.oval(body==='penguin'?'#ffca5a':belly,0,-.17,f.neck*.47,f.neck*.81,.269,f.neck*.65);
    const draw:Record<Wild,(sculpt:Sculpt)=>void>={...islands,orangutan:ape,sumatranTiger:tiger,komodo:monitorLizard,penguin:emperor};
    draw[kind](s);
    legsOf(s,f.rear,'rear');
    if(f.front)legsOf(s,f.front,'front');
    tailOf(s,f);
    return s.finish(paint);
}
