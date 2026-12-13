import type {Sculpt} from './wildlife-rig.ts';
import {gaze,sides} from './wildlife-eyes.ts';
import {animals} from '../park/regions.ts';

const black='#20202b';
function seal(s:Sculpt){
    const {joint,oval,stripe}=s,{coat,belly,detail}=animals.seal;
    joint('body');
    oval(coat,0,0,-.041,.251,.226,.583,-.026,0,0,.074,3);
    oval(belly,0,-.097,.046,.231,.154,.462,.032,0,0,.027,2);
    oval(coat,0,.043,-.421,.181,.154,.303,-.115);
    for(const i of sides){
        for(let j=0;j<24;j++){
            const z=-.526+j*.042,x=Math.sqrt(Math.max(0,1-(z+.051)**2/.36));
            const t=.196+j*2.389,r=.023+.017*Math.cos(1.86*j);
            oval(j%4?detail:belly,x*Math.sin(t)*.236*i,x*Math.abs(Math.cos(t))*.217,z,r,r,r*1.1);
        }
        joint('fin'+i);
        oval(detail,i*.149,0,0,.218,.055,.096,.08,.08*i,.416*i,-.137,2);
        for(let j=0;j<4;j++)oval(coat,i*(.196+j*.023),.006,.033-.047*j,.127,.036,.033,0,0,.35*i);
        joint('fluke'+i);
        oval(detail,.089*i,0,-.134,.088,.047,.209,0,0,-.399*i,0,2);
        joint('body');
    }
    joint('head');
    oval(coat,0,.023,0,.169,.17,.2,.196,0,0,0,3);
    for(const i of sides){
        oval(belly,i*.054,-.039,.154,.081,.063,.081,.073);
        for(let j=0;j<6;j++)stripe('#ebe6d2',i*.081,-.027-j*.008,.213,i*(.204+.022*j),.039-j*.024,.219-.01*j,.004,.002);
    }
    oval(black,0,.003,.206,.052,.033,.026,0,0,0,.356);
    gaze(s,.104,.049,.148,.039,'#6a4c43',.587);
    joint('jaw','head');oval('#e3e4df',0,-.094,.123,.091,.054,.081);
}
function polarBear(s:Sculpt){
    const {joint,oval}=s,{coat,belly,detail}=animals.polarBear;
    joint('body');
    oval(coat,0,.053,-.131,.391,.429,.691,-.033,0,0,.032,3);
    oval(coat,0,.03,.28,.351,.383,.462,.022,0,0,0,2);
    oval(belly,0,-.122,-.093,.338,.318,.542,.089);
    oval(coat,0,.082,-.785,.118,.104,.111);
    joint('head');
    oval(coat,0,.022,-.036,.211,.226,.282,.121,0,0,0,3);
    oval('#f4e5c9',0,-.028,.148,.163,.159,.221,.219,0,0,-.126,2);
    for(const i of sides){
        oval(belly,.145*i,.147,-.116,.082,.082,.049,.014,-.17*i);
        oval('#c6aa90',.148*i,.15,-.088,.047,.056,.037);
    }
    oval(detail,0,-.021,.319,.091,.064,.054,.196);
    gaze(s,.125,.062,.168,.027,'#69544a',.654);
    joint('jaw','head');oval('#b6a590',0,-.135,.181,.119,.064,.132,.271);
    oval(belly,0,-.159,.15,.113,.062,.154,.23);
}
function turtle(s:Sculpt){
    const {joint,oval}=s,{coat,belly,detail}=animals.turtle;
    joint('body');
    oval(belly,0,-.045,0,.419,.13,.502,0,0,0,0,3);
    oval(detail,0,-.008,0,.437,.185,.519,0,0,0,0,3);
    // Scutes follow the shell curvature. Dark valleys separate the panels.
    for(let j=-2;j<=2;j++){
        const t=j*.412;
        oval(j%2?'#628141':'#7d904a',0,.173*Math.cos(t),.49*Math.sin(t),.128,.033,.101,-.4*t,0,0,0,2);
    }
    for(const i of sides){
        for(let j=-3;j<=3;j++){
            const t=j*.316,x=i*.392*Math.cos(t);
            oval(j%2?'#9d9b48':'#adad59',x,.061,.442*Math.sin(t),.071,.059,.077,0,-.58*i,.81*t*i);
        }
        for(let j=-2;j<=2;j++){
            const t=j*.407,x=.213*i*Math.cos(t);
            oval(j%2?'#607946':'#7b893c',x,.143*Math.cos(t),.436*Math.sin(t),
                .102,.043,.123,-.318*t,-.243*i,.271*t*i,0,2);
        }
        joint('fin'+i);
        oval(coat,.295*i,.007,0,.383,.049,.114,0,0,.258*i,0,2);
        for(let j=0;j<8;j++)oval(j%2?detail:'#8cb170',(.112+j*.067)*i,.047,-.018*j,.028,.011,.042);
        joint('fluke'+i);
        oval(coat,.079*i,0,-.126,.11,.038,.192,0,0,-.493*i,0,2);
        joint('body');
    }
    joint('head');
    oval(coat,0,.017,0,.143,.138,.173,.13,0,0,.028,3);
    oval('#98b26d',0,.087,.029,.128,.071,.136,.112);
    for(let j=0;j<5;j++)oval(detail,.086*Math.cos(j*1.257),.133,.088*Math.sin(j*1.257),.024,.021,.024);
    oval(belly,0,-.012,.143,.071,.04,.051);
    gaze(s,.128,.023,.069,.034,'#9d6a31',.922);
    joint('jaw','head');oval(belly,0,-.067,.056,.126,.063,.125,.137);
}
function ray(s:Sculpt){
    const {joint,oval}=s,{coat,belly,detail}=animals.ray;
    joint('body');
    oval(coat,0,.021,0,.277,.134,.453,-.055,0,0,0,3);
    oval(belly,0,-.039,.028,.282,.099,.441,-.052);
    oval(detail,0,.074,-.324,.026,.087,.086,.392);
    for(const i of sides){
        s.pectoral(i,coat,belly);
    }
    joint('head');
    oval(coat,0,.01,-.023,.208,.111,.156,0,0,0,0,2);
    for(const i of sides){
        oval(coat,.148*i,.056,-.031,.064,.072,.086);
        oval(detail,.156*i,.102,-.064,.033,.015,.037);
    }
    gaze(s,.18,.069,.011,.027,'#b09b6b',.925);
    joint('jaw','head');oval(belly,0,-.053,.025,.173,.05,.098);
    oval(detail,0,-.082,.088,.062,.012,.019);
}
function clownfish(s:Sculpt){
    const {joint,oval,male}=s,{belly,detail}=animals.clownfish;
    const orange=male?'#ef7627':'#fc581b';
    joint('body');
    oval(orange,0,.01,.009,.099,.174,.267,.045,0,0,-.061,3);
    oval(detail,0,.13,-.046,.025,.079,.182,-.096);
    oval(orange,0,.131,-.043,.026,.066,.177,-.095);
    for(const z of [-.188,-.026,.143]){
        const scale=z<-.14?.737:z>0?.889:1;
        oval(detail,0,.011,z,.104*scale,.181*scale,.057,-.089);
        oval(belly,0,.011,z,.108*scale,.184*scale,.042,-.091);
    }
    joint('head');
    oval(orange,0,.003,.052,.088,.119,.108,.047,0,0,0,3);
    gaze(s,.076,.039,.078,.033,'#cc9227',1.017);
    joint('jaw','head');oval('#ffad41',0,-.033,.133,.043,.027,.034);
    joint('caudal');
    oval(detail,0,0,-.081,.024,.112,.098);
    oval(orange,0,0,-.074,.029,.093,.084);
    for(const i of sides){
        joint('fin'+i);
        oval(detail,.044*i,-.017,-.065,.023,.063,.1,.065,0,.562*i);
        oval(orange,.044*i,-.017,-.058,.027,.049,.093,.071,0,.569*i);
    }
}
export const seas={seal,polarBear,turtle,ray,clownfish};
