import type {Sculpt} from './wildlife-rig.ts';
import {animals} from '../park/regions.ts';
import {gaze,sides} from './wildlife-eyes.ts';
const black='#1a1b20',ivory='#fff4da';
function proboscis(s:Sculpt){
    const {joint,oval,kind,male}=s,{coat,belly,detail}=animals[kind];
    joint('body');
    oval(coat,0,.003,-.023,.168,.224,.336,.299,0,0,0,3);
    oval(belly,0,-.056,.019,.17,.193,.289,.37,0,0,0,2);
    oval('#8b4026',0,.154,.116,.174,.105,.182,.314);
    joint('head');
    oval(coat,0,.014,0,.151,.179,.153,0,0,0,0,3);
    oval('#d58455',0,-.021,.097,.125,.125,.079,0,0,0,0,2);
    for(const i of sides){
        oval(detail,i*.129,.019,.022,.054,.066,.033,.1);
        oval('#e7ad76',i*.115,-.081,.059,.051,.119,.041,.183,i*.218,.13*i,.49);
        oval('#a84b2c',i*.055,.056,.142,.069,.023,.044,.142,-i*.105);
        oval(belly,i*.078,.111,.089,.038,.091,.055,-.059,-i*.427);
    }
    oval(detail,0,.134,.008,.105,.071,.131);
    gaze(s,.056,.013,.157,.023,'#7e432d',.261);
    if(male)oval('#df9264',0,-.037,.19,.053,.127,.065,-.076,0,0,-.326,2);
    else oval('#e4a575',0,-.026,.188,.036,.052,.055,-.28,0,0,-.093);
    joint('jaw','head');
    oval('#733a2d',0,-.099,.139,.051,.018,.021);
    oval('#d68660',0,-.114,.117,.062,.033,.039);
}
function tapir(s:Sculpt){
    const {joint,oval,kind}=s,{coat,belly,detail}=animals[kind];
    joint('body');
    oval(coat,0,.004,.14,.315,.344,.444,.036,0,0,0,3);
    oval(belly,0,.038,-.183,.348,.374,.448,-.119,0,0,.061,3);
    oval(coat,0,-.048,-.454,.277,.239,.205);
    oval(detail,0,.281,.238,.127,.119,.257,-.054);
    joint('head');
    oval(coat,0,0,0,.189,.212,.283,.308,0,0,0,3);
    for(const i of sides){
        oval(ivory,i*.142,.169,-.091,.067,.114,.043,-.295,-.29*i);
        oval(detail,i*.142,.152,-.077,.064,.104,.042,-.25,-.289*i);
        oval('#b18b8a',i*.142,.145,-.045,.041,.067,.024,-.25,-.289*i);
    }
    gaze(s,.147,.002,.13,.029,'#8d6555',.587);
    oval('#454251',0,-.083,.232,.112,.128,.134,.626);
    joint('snout','head');
    oval(coat,0,-.139,.31,.088,.129,.085,-.29,0,0,.206,2);
    oval('#474251',0,-.201,.354,.074,.048,.047);
    for(const i of sides)oval(black,i*.033,-.217,.392,.019,.018,.012);
    joint('jaw','head');oval('#534d54',0,-.155,.191,.089,.049,.072);
}
function sunBear(s:Sculpt){
    const {joint,oval,kind,stripe}=s,{coat,belly,detail}=animals[kind];
    joint('body');
    oval(coat,0,.007,-.031,.296,.291,.514,.121,0,0,.06,3);
    oval(coat,0,.063,.208,.261,.282,.293,-.157,0,0,0,2);
    for(const i of sides){
        oval(belly,.056*i,-.097,.452,.061,.095,.037,-.521,-.641*i,.123*i);
        oval(belly,.129*i,-.038,.455,.036,.091,.031,-.213,-.435*i);
    }
    joint('head');
    oval(coat,0,.024,0,.213,.219,.202,0,0,0,0,3);
    for(const i of sides){
        oval(black,.152*i,.16,-.049,.082,.084,.048);
        oval(detail,.156*i,.16,-.023,.051,.058,.033);
        oval('#b68658',.083*i,.064,.167,.038,.014,.024);
    }
    gaze(s,.083,.021,.183,.026,'#ad763e',.282);
    oval('#cc935b',0,-.054,.171,.102,.107,.118,.287,0,0,-.03,2);
    oval(black,0,-.039,.251,.068,.053,.051,.267);
    joint('jaw','head');
    oval(detail,0,-.133,.164,.077,.039,.097);
    joint('tongue','head');
    stripe('#e9887b',0,-.12,.193,0,-.19,.371,.031,.021);
    oval('#f09586',0,-.19,.371,.021,.023,.021);
}
function rusa(s:Sculpt){
    const {joint,oval,stripe,kind,male}=s,{coat,belly,detail}=animals[kind];
    joint('body');
    oval(coat,0,.01,0,.207,.227,.553,0,0,0,.044,3);
    oval(belly,0,-.094,.037,.181,.142,.422);
    oval(coat,0,.022,-.291,.209,.223,.251);
    oval(belly,0,.024,-.481,.136,.119,.097);
    oval(detail,0,.075,-.526,.054,.13,.048,.374);
    joint('head');
    oval(coat,0,-.007,0,.121,.158,.182,.162,0,0,.054,3);
    oval('#b37c49',0,-.063,.147,.085,.094,.138,.37);
    oval(black,0,-.091,.247,.072,.044,.044,.325);
    for(const i of sides){
        oval(belly,i*.101,.025,.101,.041,.053,.077);
        if(male){
            const x=i*.102;
            stripe('#654226',x,.103,-.066,x*1.43,.284,-.135,.032,.022);
            stripe('#946742',x*1.43,.284,-.135,x*1.986,.43,-.234,.027,.019);
            stripe('#e1c395',x*1.986,.43,-.234,x*1.735,.59,-.307,.021);
            stripe('#bb864c',x*1.36,.27,-.125,x*1.26,.384,.084,.022);
            stripe('#bf9557',x*1.932,.424,-.219,x*2.61,.582,-.172,.018);
        }
        joint('ear'+i,'head');
        oval(coat,i*.159,.112,-.094,.069,.14,.043,-.073,-.99*i);
        oval(belly,i*.159,.112,-.078,.046,.114,.038,-.073,-.99*i);
        joint('head');
    }
    gaze(s,.112,.022,.093,.032,'#834d32',.68);
    joint('jaw','head');
    oval(belly,0,-.143,.14,.069,.043,.105,.19);
}
function canopyBird(s:Sculpt){
    const {joint,oval,stripe,kind,male}=s,a=animals[kind],white=kind==='cockatoo';
    const fan=male&&!white,coat=white?a.coat:fan?a.coat:'#825540';
    const throat=white?'#fffdf0':fan?a.detail:'#d5b289';
    const crown=white?'#fdfce9':fan?'#ffdc65':'#ba8762';
    const beak=white?a.detail:'#8eb0b9';
    joint('body');
    oval(coat,0,.027,0,.126,.159,.229,.439,0,0,.033,3);
    oval(white?'#dedfce':fan?'#8c4833':'#d6b98f',0,.006,.025,.118,.159,.164,.215);
    for(let j=-2;j<=2;j++)
        oval(white?'#efeab8':'#563426',.029*j,-.041,-.243,.039,.025,.185,-.13,0,-.077*j);
    if(fan)for(const i of sides){
        joint('body');
        stripe('#352226',0,-.031,-.314,i*.029,.084,-.583,.006,.004);
        stripe('#392624',i*.029,.084,-.583,i*.087,.26,-.701,.004,.002);
        joint('fan'+i);
        for(let j=0;j<13;j++){
            const angle=.074*j;
            const color=j%3===1?'#f5ab24':j%3===2?'#fff3b9':'#ffd955';
            oval(color,i*(.027+.104*angle),-.014-.137*angle,-.289+.138*angle,
                .033,.041,.368-.092*angle,-.693*angle-.097,.06*j,-i*(.162+.014*j));
        }
    }
    for(const i of sides){
        joint('wing'+i);
        oval(coat,0,-.099,-.058,.047,.183,.116,.58,0,0,.19,2);
        for(let j=0;j<7;j++){
            const feather=white?j%2?'#fffce6':'#dadfd2':j%2?'#83452e':'#592d25';
            oval(feather,i*(.01+j*.003),-.227+.016*j,-.064+.019*j,
                .021,.192-.006*j,.041,.57-.066*j,i*.063,0,.06);
            if(white)oval('#f8df72',-i*.011,-.207+.016*j,-.064+.019*j,
                .018,.129-.006*j,.031,.57-.066*j,i*.061);
        }
    }
    joint('head');
    oval(crown,0,.007,0,.115,.132,.132,.14,0,0,.094,2);
    oval(throat,0,-.039,.033,.108,.114,.101,.15);
    if(!white){
        for(const i of sides)oval(fan?'#244440':'#65402e',i*.082,.012,.051,.041,.037,.082,-.182,-.177*i);
        stripe(beak,0,-.012,.095,0,-.021,.204,.044,.006);
    }else{
        oval(beak,0,-.017,.108,.059,.071,.072,.44);
        stripe(beak,0,-.021,.15,0,-.107,.123,.042);
        joint('crest','head');
        for(let j=0;j<7;j++){
            const x=(j-3)*.009;
            oval(a.belly,x,.126-.018*j,-.067-.022*j,.018,.16-.009*j,.028,-.49-.071*j,-x*3,0,-.51);
        }
    }
    gaze(s,white?.079:.103,.017,white?.089:.092,.023,white?'#965544':'#d2a453',.781);
    joint('jaw','head');
    oval(beak,0,white?-.079:-.037,.125,.029,.023,.049);
}
function cassowary(s:Sculpt){
    const {joint,oval,stripe}=s,{coat,belly,detail}=animals.cassowary;
    joint('body');
    oval(coat,0,-.008,-.046,.265,.332,.477,.334,0,0,0,3);
    for(const i of sides)for(let j=0;j<11;j++){
        const n=j/10;
        oval(j%2?'#282b32':'#191d26',i*(.135+Math.sin(Math.PI*n)*.086),
            .08-.194*n,-.326+.578*n,.065,.258,.118,.372,0,0,.544);
    }
    joint('neck');
    oval('#3483c3',0,-.198,0,.092,.295,.099,.016);
    oval(detail,0,-.192,-.051,.083,.242,.054);
    joint('head');
    oval('#2278c0',0,.01,-.021,.128,.136,.162,.04,0,0,-.1,3);
    oval(belly,0,-.076,-.017,.11,.159,.115);
    oval('#784b36',0,.151,-.015,.074,.181,.121,-.258,0,0,.048,2);
    oval('#c48954',0,.186,-.004,.072,.164,.087,-.404,0,0,-.425);
    for(const i of sides){
        oval('#7ac3cd',.102*i,.006,.056,.028,.076,.069,.426);
        oval(detail,.057*i,-.202,.061,.039,.131,.034,-.02,-i*.103);
    }
    stripe('#3e414b',0,.003,.048,0,-.054,.26,.073,.016);
    gaze(s,.118,.039,.036,.029,'#b96526',1.06);
    joint('jaw','head');oval(black,0,-.064,.135,.047,.026,.114,.078);
}
function sumatranElephant(s:Sculpt){
    const {joint,oval,kind}=s,{coat,belly,detail}=animals[kind];
    joint('body');
    oval(coat,0,.018,-.057,.426,.457,.73,.06,0,0,0,3);
    oval(coat,0,-.038,.282,.438,.433,.465,.222,0,0,0,2);
    joint('head');
    oval(coat,0,.024,.02,.34,.372,.345,.156,0,0,0,3);
    oval(coat,0,.177,.087,.323,.242,.205,0,0,0,0,2);
    for(const i of sides){
        oval('#aa9585',i*.137,.227,.088,.149,.177,.171);
        oval(coat,i*.189,.068,.253,.093,.048,.079,.183);
        joint('ear'+i,'head');
        oval(detail,i*.367,-.023,-.067,.215,.339,.087,-.03,-.263*i,.46*i,.082,2);
        oval(coat,i*.366,-.019,-.044,.204,.332,.083,-.03,-.263*i,.461*i,.079,2);
        oval(belly,i*.388,-.013,-.02,.154,.249,.076,-.035,-.27*i,.46*i,.22,2);
        if(s.fine)for(let j=0;j<12;j++){
            oval('#a17e73',i*(.354+.081*Math.sin(j*2)),.019+.163*Math.cos(j),.077-.036*Math.sin(j*2),.016,.013,.016);
        }
        joint('head');
    }
    gaze(s,.217,.007,.268,.036,'#754c37',.56);
    joint('jaw','head');oval(detail,0,-.221,.208,.111,.103,.102);
    for(let j=0;j<9;j++){
        const width=.133-.00876*j;
        joint('trunk'+j);
        oval(j===8?belly:coat,0,-.062,0,width,.108,width,0,0,0,.066);
        oval('#7d706a',0,-.079,0,width,.02,width);
    }
}
export const islands={proboscis,tapir,sunBear,rusa,paradise:canopyBird,cassowary,cockatoo:canopyBird,sumatranElephant};
