import {sculpt} from './park-sculpt.ts';
import {circle,wheelCentre} from '../park/ride-motion.ts';

const wood='#a25c32',cream='#fff1bc',teal='#168687',mint='#60c393',ink='#263d46',blue='#278fc6';
const gold='#ffc93f',red='#da4c39',shell='#e2fff9',orange='#ff8046';
export type MovingPart='swing'|'mare'|'zebra'|'ring'|'cabin'|'coach'|'engine'|'cart'|'dodgem'|
    'tube'|'skiff'|'rope'|'zip'|'sky'|'jet'|'signal';
export function movingModel(part:MovingPart){
    const {box,beam,oval,drum,finish}=sculpt();
    function seat(colour:string,w:number,d:number){
        box(colour,0,-.107,0,w,.104,d);
        box(wood,0,-.061,0,w*.911,.03,d*.888);
    }
    const sides=[-1,1];
    if(part==='signal'){
        oval('#ffffff',0,0,0,.129,.129,.129);
        return finish();
    }
    if(part==='jet'){
        oval('#9aeaf1',0,.391,0,.043,.423,.043);
        for(let i=0;i<4;i++){
            const angle=circle*i/4;
            oval(shell,.078*Math.sin(angle),.832+.054*Math.cos(i),.078*Math.cos(angle),.037,.079,.031);
        }
    }else if(part==='swing'){
        seat(red,.757,.394);
        for(const side of sides)box(gold,side*.352,-.032,0,.045,.068,.403);
    }else if(part==='rope'){
        for(const side of sides)drum(wood,side*.341,.5,0,.023,1);
    }else if(part==='mare'||part==='zebra'){
        const zebra=part==='zebra',coat=zebra?shell:'#c2763e';
        oval(coat,0,-.199,0,.244,.229,.523);
        beam(coat,0,-.246,.278,0,.276,.468,.143,.134);
        oval(coat,0,.263,.526,.147,.144,.242);
        oval(ink,0,.223,.69,.113,.086,.101);
        for(const side of sides){
            oval(ink,side*.123,.315,.558,.039,.04,.043);
            oval(coat,side*.08,.407,.483,.043,.106,.052);
            for(const end of sides){
                const x=side*.127;
                beam(coat,x,-.239,end*.229,x,-.444,end*.335,.056);
                oval(ink,x,-.449,end*.335,.064,.051,.082);
            }
            if(zebra)for(let j=-2;j<=2;j++)
                box(ink,side*(.233-.021*Math.abs(j)),-.197,j*.124,.048,.226,.066);
        }
        box(teal,0,-.089,0,.452,.067,.348);
        drum(gold,0,.481,-.378,.035,2.021);
    }else if(part==='ring'){
        for(const side of sides){
            const z=side*1.327;
            for(let i=0;i<24;i++){
                const a=i*circle/24,q=(i+1)*circle/24,r=wheelCentre.r;
                beam(i%2?red:gold,r*Math.sin(a),-r*Math.cos(a),z,r*Math.sin(q),-r*Math.cos(q),z,.087);
                if(i%2===0){
                    beam(cream,0,0,z,r*Math.sin(a),-r*Math.cos(a),z,.042);
                    beam(teal,r*Math.sin(a),-r*Math.cos(a),z,r*Math.sin(q),-r*Math.cos(q),z,.043);
                }
                oval(cream,r*Math.sin(a),-r*Math.cos(a),z+side*.086,.081,.081,.081);
            }
            beam(gold,0,0,z-.127,0,0,z+.127,.313);
        }
    }else if(part==='cabin'){
        // Pivot below the axle. The bench always hangs level.
        box(teal,0,-.095,0,.516,.114,2.474);
        box(orange,-.258,.063,0,.115,.326,2.443);
        for(const side of sides){
            box(red,0,.055,side*1.179,.758,.467,.102);
            for(const k of sides)drum(cream,.313*k,.48,side*1.189,.038,1.063);
        }
        for(let j=-3;j<=3;j++)box(j%2?red:cream,0,1.033,j*.342,.847,.109,.342);
        beam(gold,.309,.224,-1.23,.309,.224,1.23,.029);
    }else if(part==='engine'||part==='coach'||part==='cart'){
        const train=part==='engine';
        seat(part==='coach'?teal:red,.661,.738);
        for(const side of sides){
            box(train?ink:gold,side*.321,.016,0,.068,.162,.709);
            for(const v of [-.224,.224])beam(ink,side*.301,-.213,v,side*.36,-.213,v,.106);
        }
        if(train){
            beam(teal,0,.084,-.145,0,.084,.377,.217);
            drum(ink,0,.383,.183,.078,.246,.121);
            box(wood,0,.283,-.268,.52,.55,.243);
            box(red,0,.58,-.268,.689,.093,.412);
            oval(gold,0,.109,.422,.103,.103,.043);
        }else{
            box(part==='coach'?teal:red,0,.113,-.288,.612,.396,.103);
            beam(cream,-.312,.138,.252,.312,.138,.252,.033);
        }
    }else if(part==='dodgem'){
        drum(ink,0,-.205,0,.535,.159,.538,16);
        drum(orange,0,-.085,0,.514,.155,.438,16);
        seat(blue,.469,.441);
        oval(gold,0,.025,.303,.315,.138,.201);
        drum(ink,0,.075,.234,.019,.239);
        drum(ink,0,.187,.233,.164,.047);
        drum(cream,0,.869,-.378,.024,1.866);
        oval(red,0,1.827,-.378,.066,.066,.066);
    }else if(part==='tube'||part==='skiff'){
        const boat=part==='skiff';
        seat(teal,.437,.41);
        for(let j=0;j<14;j++){
            const a=j*circle/14,q=(j+1)*circle/14,z=boat ? .665:.379;
            beam(boat?red:j%2?cream:orange,.364*Math.cos(a),-.051,z*Math.sin(a),
                .364*Math.cos(q),-.051,z*Math.sin(q),boat ? .134:.101);
        }
        if(boat){
            oval(blue,0,-.212,0,.452,.168,.735);
            oval(cream,0,.034,.479,.213,.132,.198);
            beam(gold,-.282,.134,.34,.282,.134,.34,.028);
        }
    }else if(part==='sky'){
        seat(teal,2.467,.825);
        box(mint,0,.042,-.423,2.523,.483,.122);
        for(const side of sides){
            box(gold,side*1.227,.046,0,.101,.479,.871);
            for(const end of sides)drum(ink,side*1.175,.495,end*.393,.039,1.211);
        }
        box(red,0,1.028,0,2.635,.139,1.02);
        beam(cream,-1.22,.213,.407,1.22,.213,.407,.033);
        beam(ink,-.62,1.082,0,0,1.39,0,.049);beam(ink,.62,1.082,0,0,1.39,0,.049);
        oval(gold,0,1.398,0,.117,.097,.102);
    }else if(part==='zip'){
        seat(red,.468,.427);
        for(const side of sides)beam(ink,side*.212,-.084,0,0,1.105,0,.028);
        beam(gold,-.341,.426,.194,.341,.426,.194,.038);
        oval(orange,0,1.105,0,.069,.069,.082);
    }
    return finish();
}
